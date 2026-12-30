// Researcher (admin) tools:
//   GET  /admin/usage    – how full the database is + participant counts
//   GET  /admin/export   – everything as one Excel file (a sheet per table)
//   POST /admin/cleanup  – frees space after a download (see below)
// plus an e-mail to every admin account when the database is 85% full.
//
// What /admin/cleanup removes (only rows that were already in the download):
//   • participants who did NOT finish the first-visit questionnaires and were
//     not active today or yesterday (Israel time): everything, incl. account
//   • participants who finished: only their questionnaire answers. The
//     account, the Boggart image and the whole pain diary stay, so they keep
//     using the diary. Their participant number (Number_tested) never changes,
//     so a later 'after' questionnaire is matched to them by that number.
//   • finished 'after' questionnaires
// Admin accounts are never touched.

const ExcelJS = require('exceljs');
const { getStorageUsage } = require('./utils/azureStorage');
const nodemailer = require('nodemailer');

const ALERT_PERCENT = 85;
const ALERT_EVERY_DAYS = 7;
const CHECK_EVERY_MS = 60 * 60 * 1000; // at most once an hour

module.exports = function registerAdminRoutes(app, d) {
    const { sql, getDbConnection, requireAuth, dbErrorCode, FORM1_LAST_ID, FORM3_LAST_ID, FORM2_FIRST_ID, FORM2_LAST_ID } = d;

    const requireAdmin = (req, res, next) => requireAuth(req, res, () => {
        if (req.auth?.role !== 'admin') return res.status(403).json({ success: false, error: 'ADMIN_ONLY' });
        next();
    });
    const fail = (res, error, where) => {
        console.error(`❌ ${where}:`, error.message);
        res.status(500).json({ success: false, errorCode: dbErrorCode(error), message: error.message });
    };

    // ---- how full is the database -------------------------------------------
    async function readUsage(pool) {
        const r = await pool.request().query(`
            SELECT
                (SELECT SUM(CAST(FILEPROPERTY(name, 'SpaceUsed') AS BIGINT)) * 8192
                   FROM sys.database_files WHERE type_desc = 'ROWS') AS usedBytes,
                CAST(DATABASEPROPERTYEX(DB_NAME(), 'MaxSizeInBytes') AS BIGINT) AS maxBytes,
                SYSUTCDATETIME() AS serverNow`);
        const { usedBytes, maxBytes, serverNow } = r.recordset[0];
        const used = Number(usedBytes) || 0;
        const max = Number(maxBytes) || 0;
        return { usedBytes: used, maxBytes: max, percent: max > 0 ? Math.round((used / max) * 1000) / 10 : null, serverNow };
    }

    // participants with: finished the first visit? last activity?
    const PARTICIPANTS_SQL = `
        SELECT u.Number_tested, u.username,
            CASE WHEN f1.status = 'completed' AND f2.status = 'completed' AND p.status = 'completed' AND m.id IS NOT NULL
                 THEN 1 ELSE 0 END AS done,
            (SELECT MAX(v) FROM (VALUES
                (CAST(u.created_at AS DATETIME2)), (CAST(f1.created_at AS DATETIME2)), (f1.updated_at),
                (CAST(f2.created_at AS DATETIME2)), (f2.updated_at), (p.created_at), (p.updated_at), (m.created_at)
            ) AS x(v)) AS lastActivity
        FROM users u
        LEFT JOIN [form1-Questionnaire] f1 ON f1.Number_tested = u.Number_tested AND f1.[Before/After] = 'Before'
        LEFT JOIN [form2-Boggart]       f2 ON f2.Number_tested = u.Number_tested
        LEFT JOIN [form3-personal-info] p  ON p.Number_tested  = u.Number_tested
        LEFT JOIN [meetYourPain]        m  ON m.Number_tested  = u.Number_tested
        WHERE ISNULL(u.role, 'user') <> 'admin' AND u.Number_tested IS NOT NULL`;

    // start of yesterday, Israel time, as UTC (activity before it is "old")
    const CUTOFF_SQL = `
        DECLARE @todayIL DATE = CAST(SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Israel Standard Time' AS DATE);
        DECLARE @cutoff DATETIME2 = CAST((CAST(DATEADD(DAY, -1, @todayIL) AS DATETIME2) AT TIME ZONE 'Israel Standard Time') AT TIME ZONE 'UTC' AS DATETIME2);`;

    app.get('/admin/usage', requireAdmin, async (req, res) => {
        try {
            const pool = await getDbConnection();
            const usage = await readUsage(pool);
            const r = await pool.request().query(`
                ${CUTOFF_SQL}
                WITH p AS (${PARTICIPANTS_SQL})
                SELECT COUNT(*) AS total,
                       SUM(CASE WHEN done = 1 THEN 1 ELSE 0 END) AS done,
                       SUM(CASE WHEN done = 0 THEN 1 ELSE 0 END) AS inProgress,
                       SUM(CASE WHEN done = 0 AND lastActivity < @cutoff THEN 1 ELSE 0 END) AS staleUnfinished
                FROM p;
                SELECT COUNT(*) AS afterDone FROM [form1-Questionnaire] WHERE [Before/After] = 'After' AND status = 'completed';`);
            const c = r.recordsets[0][0] || {};
            // images in Azure Storage (no size limit there; it costs by volume)
            let storage = null;
            try { storage = await getStorageUsage(); }
            catch (e) { console.warn('⚠️ Could not read image storage size:', e.message); }
            res.json({
                storage,
                success: true, ...usage, alertPercent: ALERT_PERCENT,
                participants: {
                    total: c.total || 0, done: c.done || 0, inProgress: c.inProgress || 0,
                    staleUnfinished: c.staleUnfinished || 0, afterDone: r.recordsets[1][0]?.afterDone || 0,
                },
            });
        } catch (error) {
            fail(res, error, 'Admin usage');
        }
    });

    // ---- download everything as Excel ---------------------------------------
    const SHEETS = [
        { name: 'participants', sql: 'SELECT id, Number_tested, username, email, role, created_at FROM users ORDER BY id' },
        { name: 'before', sql: "SELECT * FROM [form1-Questionnaire] WHERE [Before/After] = 'Before' ORDER BY Number_tested" },
        { name: 'after', sql: "SELECT * FROM [form1-Questionnaire] WHERE [Before/After] = 'After' ORDER BY Number_tested, id" },
        { name: 'boggart', sql: 'SELECT * FROM [form2-Boggart] ORDER BY Number_tested' },
        { name: 'personal', sql: 'SELECT * FROM [form3-personal-info] ORDER BY Number_tested' },
        { name: 'meet_your_pain', sql: 'SELECT * FROM [meetYourPain] ORDER BY Number_tested' },
        { name: 'pain_diary', sql: 'SELECT * FROM UserCreatureHistory ORDER BY Number_tested, created_at' },
    ];
    const HIDDEN_COLUMNS = new Set(['answers_json', 'password']);

    // The database keeps times in UTC. In the Excel they appear in Israel time
    // (winter +2, summer +3), so the researcher reads the real hour and day.
    const israelWallClock = (d) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Jerusalem', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
        }).formatToParts(d).map(x => [x.type, x.value]));
        return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second));
    };

    app.get('/admin/export', requireAdmin, async (req, res) => {
        try {
            const pool = await getDbConnection();
            const { serverNow } = await readUsage(pool);
            const book = new ExcelJS.Workbook();
            book.creator = 'Boggart';
            book.created = new Date();

            for (const s of SHEETS) {
                const r = await pool.request().query(s.sql);
                const meta = r.recordset.columns || {};
                const columns = Object.keys(meta).length
                    ? Object.keys(meta).sort((a, b) => (meta[a].index ?? 0) - (meta[b].index ?? 0))
                    : (r.recordset[0] ? Object.keys(r.recordset[0]) : []);
                const keep = columns.filter(c => !HIDDEN_COLUMNS.has(c));
                const sheet = book.addWorksheet(s.name, { views: [{ state: 'frozen', ySplit: 1 }] });
                // date-only columns (e.g. a birth date) stay as they are; times move to Israel time
                const isTime = (c) => !(sql.Date && meta[c] && meta[c].type === sql.Date);
                sheet.columns = keep.map(c => ({ header: c, key: c, width: Math.min(Math.max(c.length + 2, 12), 40) }));
                r.recordset.forEach(row => sheet.addRow(Object.fromEntries(keep.map(c => {
                    const v = row[c];
                    return [c, v instanceof Date && isTime(c) ? israelWallClock(v) : v];
                }))));
                keep.forEach((c, i) => {
                    if (r.recordset.some(row => row[c] instanceof Date)) {
                        sheet.getColumn(i + 1).numFmt = isTime(c) ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
                        sheet.getColumn(i + 1).width = Math.max(sheet.getColumn(i + 1).width, 18);
                    }
                });
                sheet.getRow(1).font = { bold: true };
            }

            const stamp = new Date(serverNow).toISOString();
            const fileName = `boggart-data-${stamp.slice(0, 10)}.xlsx`;
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
            res.setHeader('X-Exported-At', stamp); // the cleanup only removes rows up to this moment
            await book.xlsx.write(res);
            res.end();
            console.log('📥 Admin export', stamp);
        } catch (error) {
            if (!res.headersSent) fail(res, error, 'Admin export');
            else res.end();
        }
    });

    // ---- free space after a download ----------------------------------------
    app.post('/admin/cleanup', requireAdmin, async (req, res) => {
        const exportedAt = new Date(req.body?.exportedAt || '');
        if (Number.isNaN(exportedAt.getTime())) return res.status(400).json({ success: false, error: 'DOWNLOAD_FIRST' });
        if (req.body?.confirm !== 'DELETE') return res.status(400).json({ success: false, error: 'NOT_CONFIRMED' });
        // a download older than a day is not accepted (download again)
        if (Date.now() - exportedAt.getTime() > 24 * 60 * 60 * 1000) return res.status(400).json({ success: false, error: 'DOWNLOAD_TOO_OLD' });

        const nullAll = (cols) => cols.map(c => `${c} = NULL`).join(', ');
        const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `q_id_${a + i}`);
        const beforeCols = [...range(0, Math.max(FORM1_LAST_ID, FORM3_LAST_ID)), 'participant_name', 'participant_phone_number', 'participant_date', 'answers_json'];
        const boggartCols = [...range(FORM2_FIRST_ID, FORM2_LAST_ID), 'prompt', 'answers_json'];
        const personalCols = ['name', 'date', 'age', 'sex', 'religion', 'nationality', 'mother_tongue', 'socio_economic_status',
            'education', 'employment', 'relationship', 'chronicPain', 'painDuration', 'painLocation', 'medication',
            'medicationType', 'psychological', 'medicalFollowUp', 'existing_diagnosis', 'answers_json'].map(c => `[${c}]`);
        const meetCols = ['pain_connection', 'pain_representation', 'pain_description', 'threatening_figure'];

        try {
            const pool = await getDbConnection();
            const r = await pool.request()
                .input('asOf', sql.DateTime2, exportedAt)
                .query(`
                    SET XACT_ABORT ON;
                    BEGIN TRANSACTION;
                    ${CUTOFF_SQL}

                    SELECT * INTO #p FROM (${PARTICIPANTS_SQL}) AS x;

                    -- 1. unfinished, not active today/yesterday, and already in the download: everything
                    SELECT Number_tested, username INTO #gone FROM #p
                    WHERE done = 0 AND lastActivity < @cutoff AND lastActivity <= @asOf;

                    DELETE FROM [form1-Questionnaire] WHERE Number_tested IN (SELECT Number_tested FROM #gone);
                    DELETE FROM [form2-Boggart]       WHERE Number_tested IN (SELECT Number_tested FROM #gone);
                    DELETE FROM [form3-personal-info] WHERE Number_tested IN (SELECT Number_tested FROM #gone);
                    DELETE FROM [meetYourPain]        WHERE Number_tested IN (SELECT Number_tested FROM #gone);
                    DELETE FROM UserCreatureHistory   WHERE username IN (SELECT username FROM #gone);
                    DELETE FROM password_resets       WHERE Number_tested IN (SELECT Number_tested FROM #gone);
                    DELETE FROM users WHERE Number_tested IN (SELECT Number_tested FROM #gone) AND ISNULL(role, 'user') <> 'admin';
                    DECLARE @gone INT = (SELECT COUNT(*) FROM #gone);

                    -- 2. finished: answers only (account, Boggart image and diary stay)
                    SELECT Number_tested INTO #done FROM #p WHERE done = 1;

                    UPDATE [form1-Questionnaire] SET ${nullAll(beforeCols)}
                    WHERE [Before/After] = 'Before' AND Number_tested IN (SELECT Number_tested FROM #done)
                      AND COALESCE(updated_at, CAST(created_at AS DATETIME2)) <= @asOf AND answers_json IS NOT NULL;
                    DECLARE @cleared INT = @@ROWCOUNT;

                    UPDATE [form2-Boggart] SET ${nullAll(boggartCols)}
                    WHERE Number_tested IN (SELECT Number_tested FROM #done)
                      AND COALESCE(updated_at, CAST(created_at AS DATETIME2)) <= @asOf;

                    UPDATE [form3-personal-info] SET ${nullAll(personalCols)}
                    WHERE Number_tested IN (SELECT Number_tested FROM #done)
                      AND COALESCE(updated_at, created_at) <= @asOf;

                    UPDATE [meetYourPain] SET ${nullAll(meetCols)}
                    WHERE Number_tested IN (SELECT Number_tested FROM #done) AND created_at <= @asOf;

                    -- 3. finished 'after' questionnaires that are in the download
                    DELETE FROM [form1-Questionnaire]
                    WHERE [Before/After] = 'After' AND status = 'completed' AND updated_at <= @asOf;
                    DECLARE @afters INT = @@ROWCOUNT;

                    COMMIT;
                    DROP TABLE #p; DROP TABLE #gone; DROP TABLE #done;
                    SELECT @gone AS removedUnfinished, @cleared AS clearedFinished, @afters AS removedAfter;`);
            const result = r.recordset[0];
            console.log('🧹 Admin cleanup', result);
            const usage = await readUsage(pool);
            res.json({ success: true, ...result, ...usage });
        } catch (error) {
            fail(res, error, 'Admin cleanup');
        }
    });

    // ---- e-mail when the database is 85% full ----------------------------------
    let mailer = null;
    const getMailer = () => {
        if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return null;
        if (!mailer) mailer = nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
        return mailer;
    };

    let lastCheck = 0;
    async function checkSpace(force = false) {
        if (!force && Date.now() - lastCheck < CHECK_EVERY_MS) return null;
        lastCheck = Date.now();
        try {
            const pool = await getDbConnection();
            const usage = await readUsage(pool);
            if (usage.percent === null || usage.percent < ALERT_PERCENT) return { sent: false, ...usage };

            const recent = await pool.request().query(`
                SELECT COUNT(*) AS n FROM admin_alerts
                WHERE kind = 'db_space' AND sent_at > DATEADD(DAY, -${ALERT_EVERY_DAYS}, SYSUTCDATETIME())`);
            if (recent.recordset[0].n > 0) return { sent: false, alreadySent: true, ...usage };

            const admins = await pool.request().query(
                "SELECT email FROM users WHERE role = 'admin' AND email IS NOT NULL AND email <> ''");
            const to = admins.recordset.map(a => a.email);
            const transport = getMailer();
            if (!to.length || !transport) {
                console.warn('⚠️ Database is', usage.percent, '% full but no admin e-mail / Gmail settings');
                return { sent: false, ...usage };
            }
            const mb = (b) => (b / (1024 * 1024)).toFixed(0);
            await transport.sendMail({
                from: `Boggart <${process.env.GMAIL_USER}>`,
                to: to.join(', '),
                subject: `בוגארט – בסיס הנתונים מלא ב-${usage.percent}%`,
                text: `שלום,\n\nבסיס הנתונים של בוגארט מלא ב-${usage.percent}% (${mb(usage.usedBytes)} MB מתוך ${mb(usage.maxBytes)} MB).\n\n` +
                    `כדי לפנות מקום: להיכנס לאתר עם חשבון המנהלת, לפתוח את "ניהול", להוריד את קובץ הנתונים ואז ללחוץ על "מחיקה".\n\n` +
                    `ההודעה הזו נשלחת לכל היותר פעם בשבוע.\n\nמערכת בוגארט`,
            });
            await pool.request().input('p', sql.Decimal(5, 1), usage.percent)
                .query("INSERT INTO admin_alerts (kind, used_percent) VALUES ('db_space', @p)");
            console.log('📧 Space alert sent to', to.length, 'admin(s) at', usage.percent, '%');
            return { sent: true, ...usage };
        } catch (e) {
            console.error('❌ Space check failed:', e.message);
            return null;
        }
    }

    // checked every hour while the server runs, and on activity (an App Service
    // that sleeps when nobody uses it wakes up with the first request)
    setInterval(() => checkSpace(), CHECK_EVERY_MS).unref();
    if (process.env.NODE_ENV === 'test') global.__checkSpace = checkSpace; // tests only

    return { checkSpace };
};
