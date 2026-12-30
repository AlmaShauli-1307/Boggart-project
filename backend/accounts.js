// Accounts and saving progress page by page.
//
// Flow of the first visit:
//   consent → create account (username, password, e-mail) → POST /register
//   → every "Next" saves the answers so far (POST /progress/<form>)
//   → logging in again continues exactly where the participant stopped
//     (GET /progress says which part and which page).
//
// Each participant has ONE row per questionnaire, created once and then
// updated, so pressing Back / saving twice never creates a duplicate row.
//
// Who is asking is known from a signed token (JWT) that /register and /login
// return. The token holds the user id and the participant number
// (form1Id = Number_tested); it is signed with JWT_SECRET, so it cannot be
// forged or changed to someone else's number.
//
// Passwords are stored hashed (bcrypt). Old plain-text passwords still work
// and are replaced by a hash the first time that user logs in.

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const TOKEN_LIFETIME = '60d';
const PASSWORD_MIN = 6;
const RESET_CODE_MINUTES = 15;
const RESET_MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Personal-details questions (ids used by PersonalQuestionnaire.jsx) → columns
const PERSONAL_COLUMNS = {
    136: 'name', 137: 'date', 138: 'age', 139: 'sex', 140: 'religion',
    141: 'nationality', 142: 'mother_tongue', 143: 'socio_economic_status',
    144: 'education', 145: 'employment', 146: 'relationship',
    147: 'chronicPain', 148: 'painDuration', 149: 'painLocation',
    150: 'medication', 151: 'medicationType', 152: 'psychological',
    153: 'medicalFollowUp', 154: 'existing_diagnosis',
};
const PERSONAL_AGE_ID = 138;

// Where in the site each part is answered
const STAGE_ROUTES = {
    form1: '/questionnaire-before',
    form2: '/form2',
    personal: '/questionnaire-personal',
    meet: '/meet-your-pain',
    done: '/home-login',
};

module.exports = function registerAccountRoutes(app, d) {
    const {
        sql, getDbConnection, fit, columnLimit, digitsOnly, normalizePhone, asText, range,
        dbErrorCode, generatePainDescription,
        FORM1_LAST_ID, FORM3_LAST_ID, FORM2_FIRST_ID, FORM2_LAST_ID, FORM2_PAIN_DURATION_ID,
    } = d;

    const secret = () => process.env.JWT_SECRET;
    const fail = (res, error, where) => {
        console.error(`❌ ${where}:`, error.message, '| number:', error.number, '| code:', error.code);
        res.status(500).json({ success: false, errorCode: dbErrorCode(error), message: error.message });
    };
    const cleanEmail = (e) => String(e || '').trim().toLowerCase();
    const isHash = (p) => typeof p === 'string' && /^\$2[aby]\$/.test(p);

    const makeToken = (user) => jwt.sign(
        { uid: user.id, f1: user.form1Id || null, u: user.username, role: user.role || 'user' },
        secret(), { expiresIn: TOKEN_LIFETIME });

    // ---- who is asking ----------------------------------------------------
    function requireAuth(req, res, next) {
        if (!secret()) {
            console.error('❌ JWT_SECRET is not set in the server environment');
            return res.status(500).json({ success: false, errorCode: 'AUTH_NOT_CONFIGURED' });
        }
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : null;
        if (!token) return res.status(401).json({ success: false, error: 'NOT_LOGGED_IN' });
        try {
            req.auth = jwt.verify(token, secret());
            return next();
        } catch (e) {
            return res.status(401).json({ success: false, error: 'SESSION_EXPIRED' });
        }
    }
    // the token if there is one (old pages that still send form1Id in the body)
    function optionalAuth(req) {
        const header = req.headers.authorization || '';
        if (!header.startsWith('Bearer ') || !secret()) return null;
        try { return jwt.verify(header.slice(7), secret()); } catch (e) { return null; }
    }

    // ---- reading saved answers --------------------------------------------
    const readJson = (text) => {
        if (!text) return null;
        try { return JSON.parse(text); } catch (e) { return null; }
    };
    // what the page needs to continue: the answers, page and screen
    const savedState = (row) => {
        if (!row) return null;
        const saved = readJson(row.answers_json) || {};
        return {
            status: row.status || 'in_progress',
            answers: saved.answers || {},
            page: saved.page || row.current_page || 1,
            sub: saved.sub || 0,
            qid: saved.qid ?? null, // first question of the saved screen
        };
    };

    async function loadProgress(pool, form1Id) {
        const r = await pool.request().input('f1', sql.Int, form1Id).query(`
            SELECT status, current_page, answers_json FROM [form1-Questionnaire] WHERE id = @f1;
            SELECT TOP 1 status, current_page, answers_json, prompt, image_url
                FROM [form2-Boggart] WHERE Number_tested = @f1 ORDER BY id;
            SELECT TOP 1 status, current_page, answers_json
                FROM [form3-personal-info] WHERE Number_tested = @f1 ORDER BY id;
            SELECT COUNT(*) AS n FROM [meetYourPain] WHERE Number_tested = @f1;
            SELECT TOP 1 status, current_page, answers_json
                FROM [form1-Questionnaire]
                WHERE Number_tested = @f1 AND [Before/After] = 'After' AND status = 'in_progress'
                ORDER BY id DESC;
        `);
        const [f1, f2, personal, meet, after] = r.recordsets;
        const form1 = savedState(f1[0]);
        const form2 = savedState(f2[0]);
        if (form2) { form2.prompt = f2[0].prompt || ''; form2.hasImage = !!f2[0].image_url; }
        const pers = savedState(personal[0]);
        const meetDone = (meet[0]?.n || 0) > 0;

        let stage = 'done';
        if (!form1 || form1.status !== 'completed') stage = 'form1';
        else if (!form2 || form2.status !== 'completed') stage = 'form2';
        else if (!pers || pers.status !== 'completed') stage = 'personal';
        else if (!meetDone) stage = 'meet';

        return { stage, next: STAGE_ROUTES[stage], form1, form2, personal: pers, meetDone, after: savedState(after[0]) };
    }

    // ---- create account (right after the consent form) ----------------------
    app.post('/register', async (req, res) => {
        if (!secret()) return res.status(500).json({ success: false, errorCode: 'AUTH_NOT_CONFIGURED' });
        try {
            const { password, introData } = req.body || {};
            const username = String(req.body?.username || '').trim();
            const email = cleanEmail(req.body?.email);

            if (!username || !password || !email) return res.status(400).json({ success: false, error: 'MISSING_FIELDS' });
            if (!EMAIL_RE.test(email)) return res.status(400).json({ success: false, error: 'BAD_EMAIL' });
            if (String(password).length < PASSWORD_MIN) return res.status(400).json({ success: false, error: 'PASSWORD_SHORT', passwordMin: PASSWORD_MIN });

            const pool = await getDbConnection();
            // never cut a username / e-mail (they could not log in with it)
            const userMax = columnLimit('users', 'username');
            const emailMax = columnLimit('users', 'email') || 255;
            if ((userMax && username.length > userMax) || email.length > emailMax || String(password).length > 200) {
                return res.status(400).json({ success: false, error: 'TOO_LONG', usernameMax: userMax });
            }

            const taken = await pool.request()
                .input('username', sql.NVarChar, username)
                .input('email', sql.NVarChar, email)
                .query(`SELECT
                    (SELECT COUNT(*) FROM users WHERE username = @username) AS userTaken,
                    (SELECT COUNT(*) FROM users WHERE email = @email) AS emailTaken`);
            if (taken.recordset[0].userTaken > 0) return res.status(400).json({ success: false, error: 'USERNAME_TAKEN' });
            if (taken.recordset[0].emailTaken > 0) return res.status(400).json({ success: false, error: 'EMAIL_TAKEN' });

            const hash = await bcrypt.hash(String(password), 10);

            // participant row + user, together (both or neither)
            const tx = new sql.Transaction(pool);
            await tx.begin();
            let form1Id, userId;
            try {
                const f1 = await new sql.Request(tx)
                    .input('name', fit('form1-Questionnaire', 'participant_name', introData?.fullName || null))
                    .input('phone', normalizePhone(introData?.phoneNumber))
                    .input('date', fit('form1-Questionnaire', 'participant_date', introData?.date || null))
                    .query(`
                        INSERT INTO [form1-Questionnaire]
                            (participant_name, participant_phone_number, participant_date, [Before/After], status, current_page, updated_at)
                        VALUES (@name, @phone, @date, 'Before', 'in_progress', 1, SYSUTCDATETIME());
                        DECLARE @id INT = SCOPE_IDENTITY();
                        UPDATE [form1-Questionnaire] SET Number_tested = @id WHERE id = @id;
                        SELECT @id AS id;`);
                form1Id = f1.recordset[0].id;

                const u = await new sql.Request(tx)
                    .input('username', sql.NVarChar, username)
                    .input('password', sql.NVarChar, hash)
                    .input('email', sql.NVarChar, email)
                    .input('form1Id', sql.Int, form1Id)
                    .query(`INSERT INTO users (Number_tested, username, password, role, email)
                            OUTPUT INSERTED.id VALUES (@form1Id, @username, @password, 'user', @email)`);
                userId = u.recordset[0].id;
                await tx.commit();
            } catch (e) {
                try { await tx.rollback(); } catch (_) { /* already rolled back */ }
                if (e.number === 2601 || e.number === 2627) {
                    return res.status(400).json({ success: false, error: 'USERNAME_TAKEN' });
                }
                throw e;
            }

            const user = { id: userId, username, role: 'user', form1Id };
            console.log('✅ Registered participant', form1Id);
            res.json({ success: true, token: makeToken(user), user });
        } catch (error) {
            fail(res, error, 'Register');
        }
    });

    // ---- log in -------------------------------------------------------------
    app.post('/login', async (req, res) => {
        if (!secret()) return res.status(500).json({ success: false, errorCode: 'AUTH_NOT_CONFIGURED' });
        try {
            const username = String(req.body?.username || '').trim();
            const password = String(req.body?.password || '');
            if (!username || !password) return res.status(400).json({ success: false, message: 'Username and password are required' });

            const pool = await getDbConnection();
            const r = await pool.request().input('username', sql.NVarChar, username)
                .query('SELECT id, username, password, role, Number_tested AS form1Id FROM users WHERE username = @username');
            const row = r.recordset[0];

            let ok = false;
            if (row && isHash(row.password)) {
                ok = await bcrypt.compare(password, row.password);
            } else if (row && typeof row.password === 'string') {
                // old account with a plain-text password: compare, then store a hash
                const a = Buffer.from(row.password); const b = Buffer.from(password);
                ok = a.length === b.length && crypto.timingSafeEqual(a, b);
                if (ok) {
                    const hash = await bcrypt.hash(password, 10);
                    await pool.request().input('id', sql.Int, row.id).input('hash', sql.NVarChar, hash)
                        .query('UPDATE users SET password = @hash WHERE id = @id');
                }
            }
            if (!ok) return res.status(401).json({ success: false, message: 'שם משתמש או סיסמה שגויים' });

            const user = { id: row.id, username: row.username, role: row.role, form1Id: row.form1Id };
            let next = STAGE_ROUTES.done;
            if (row.role === 'admin') {
                next = '/admin';                                  // researcher → admin page
                // has she finished the questionnaires herself? (opens the diary for her)
                user.participantDone = row.form1Id ? (await loadProgress(pool, row.form1Id)).stage === 'done' : false;
            } else if (row.form1Id) next = (await loadProgress(pool, row.form1Id)).next;
            res.json({ success: true, token: makeToken(user), user, next });
        } catch (error) {
            console.error('❌ Login error:', error.message);
            res.status(500).json({ success: false, message: 'שגיאה בהתחברות' });
        }
    });

    // ---- where the participant is ------------------------------------------
    app.get('/progress', requireAuth, async (req, res) => {
        try {
            if (!req.auth.f1) return res.json({ success: true, stage: 'done', next: STAGE_ROUTES.done });
            const pool = await getDbConnection();
            res.json({ success: true, form1Id: req.auth.f1, ...(await loadProgress(pool, req.auth.f1)) });
        } catch (error) {
            fail(res, error, 'Progress');
        }
    });

    // ---- the researcher fills the questionnaires herself ---------------------
    // Admins have no participant number. The first time she presses
    // "fill the questionnaires", she gets one (a new Before row, like at
    // register); afterwards the same number is reused, so she continues where
    // she stopped. The new token carries the number, so every save and the
    // diary work for her exactly as for a participant.
    app.post('/admin/become-participant', requireAuth, async (req, res) => {
        if (req.auth.role !== 'admin') return res.status(403).json({ success: false, error: 'NOT_ADMIN' });
        try {
            const pool = await getDbConnection();
            const tx = new sql.Transaction(pool);
            await tx.begin();
            let row;
            try {
                const r = await new sql.Request(tx).input('uid', sql.Int, req.auth.uid).query(`
                    DECLARE @f1 INT = (SELECT Number_tested FROM users WITH (UPDLOCK) WHERE id = @uid AND role = 'admin');
                    IF @f1 IS NULL OR NOT EXISTS (SELECT 1 FROM [form1-Questionnaire] WHERE id = @f1)
                    BEGIN
                        INSERT INTO [form1-Questionnaire] (participant_name, [Before/After], status, current_page, updated_at)
                        VALUES ((SELECT username FROM users WHERE id = @uid), 'Before', 'in_progress', 1, SYSUTCDATETIME());
                        SET @f1 = SCOPE_IDENTITY();
                        UPDATE [form1-Questionnaire] SET Number_tested = @f1 WHERE id = @f1;
                        UPDATE users SET Number_tested = @f1 WHERE id = @uid;
                    END
                    SELECT id, username, role, Number_tested AS form1Id FROM users WHERE id = @uid;`);
                row = r.recordset[0];
                await tx.commit();
            } catch (e) {
                try { await tx.rollback(); } catch (_) { /* already rolled back */ }
                throw e;
            }
            if (!row) return res.status(404).json({ success: false, error: 'NOT_FOUND' });
            const user = { id: row.id, username: row.username, role: row.role, form1Id: row.form1Id };
            const progress = await loadProgress(pool, row.form1Id);
            res.json({ success: true, token: makeToken(user), user, stage: progress.stage, next: progress.next });
        } catch (error) {
            fail(res, error, 'Admin as participant');
        }
    });

    // ---- save a page ----------------------------------------------------------
    // body: { answers: {...all answers so far}, page, sub, done }
    // A part that was completed stays completed (going Back and Next again
    // only updates the answers).
    const statusSql = `CASE WHEN status = 'completed' THEN 'completed' ELSE @status END`;
    const progressInputs = (request, body) => {
        const page = Number.isFinite(Number(body.page)) ? Math.max(1, Math.round(Number(body.page))) : 1;
        const sub = Number.isFinite(Number(body.sub)) ? Math.max(0, Math.round(Number(body.sub))) : 0;
        request.input('status', sql.NVarChar, body.done ? 'completed' : 'in_progress');
        request.input('page', sql.Int, page);
        const qid = Number.isFinite(Number(body.qid)) && body.qid !== null ? Math.round(Number(body.qid)) : null;
        request.input('json', sql.NVarChar(sql.MAX), JSON.stringify({ answers: body.answers || {}, page, sub, qid }));
    };
    const answerOf = (answers, id) => asText(answers[id] ?? answers[String(id)] ?? null);

    // q_id_<from..to> = @q<id>
    const questionSets = (request, table, ids, answers, special = {}) => {
        ids.forEach(i => {
            const value = special[i] ? special[i](answers[i] ?? answers[String(i)]) : answerOf(answers, i);
            request.input(`q${i}`, fit(table, `q_id_${i}`, value));
        });
        return ids.map(i => `q_id_${i} = @q${i}`).join(', ');
    };

    app.post('/progress/:form', requireAuth, async (req, res) => {
        const form = req.params.form;
        const f1 = req.auth.f1;
        const body = req.body || {};
        const answers = (body.answers && typeof body.answers === 'object') ? body.answers : {};
        if (!f1) return res.status(400).json({ success: false, error: 'NO_PARTICIPANT' });

        try {
            const pool = await getDbConnection();

            if (form === 'form1') {
                const request = pool.request().input('f1', sql.Int, f1);
                progressInputs(request, body);
                const sets = questionSets(request, 'form1-Questionnaire', range(0, FORM1_LAST_ID), answers);
                await request.query(`
                    UPDATE [form1-Questionnaire] SET ${sets},
                        answers_json = @json, current_page = @page, status = ${statusSql}, updated_at = SYSUTCDATETIME()
                    WHERE id = @f1`);
                return res.json({ success: true });
            }

            if (form === 'form2') {
                const request = pool.request().input('f1', sql.Int, f1);
                progressInputs(request, body);
                const sets = questionSets(request, 'form2-Boggart', range(FORM2_FIRST_ID, FORM2_LAST_ID), answers,
                    { [FORM2_PAIN_DURATION_ID]: (v) => digitsOnly(v, 9) });

                // the image prompt is made once the questionnaire is finished;
                // the boggart's mood comes from the pain rating (question 0) of part 1
                let prompt = null;
                if (body.done) {
                    const vas = await pool.request().input('f1', sql.Int, f1)
                        .query('SELECT q_id_0 FROM [form1-Questionnaire] WHERE id = @f1');
                    prompt = generatePainDescription(answers, vas.recordset[0]?.q_id_0 ?? 5);
                }
                request.input('prompt', fit('form2-Boggart', 'prompt', prompt));

                await request.query(`
                    IF NOT EXISTS (SELECT 1 FROM [form2-Boggart] WHERE Number_tested = @f1)
                        INSERT INTO [form2-Boggart] (Number_tested, status) VALUES (@f1, 'in_progress');
                    UPDATE [form2-Boggart] SET ${sets},
                        prompt = COALESCE(@prompt, prompt),
                        answers_json = @json, current_page = @page, status = ${statusSql}, updated_at = SYSUTCDATETIME()
                    WHERE Number_tested = @f1;`);

                return res.json({ success: true, prompt });
            }

            if (form === 'personal') {
                const request = pool.request().input('f1', sql.Int, f1);
                progressInputs(request, body);
                const ids = Object.keys(PERSONAL_COLUMNS).map(Number);
                ids.forEach(id => {
                    const column = PERSONAL_COLUMNS[id];
                    const value = id === PERSONAL_AGE_ID ? digitsOnly(answers[id], 3) : answerOf(answers, id);
                    request.input(`p${id}`, fit('form3-personal-info', column, value));
                });
                const sets = ids.map(id => `[${PERSONAL_COLUMNS[id]}] = @p${id}`).join(', ');
                await request.query(`
                    IF NOT EXISTS (SELECT 1 FROM [form3-personal-info] WHERE Number_tested = @f1)
                        INSERT INTO [form3-personal-info] (Number_tested, status) VALUES (@f1, 'in_progress');
                    UPDATE [form3-personal-info] SET ${sets},
                        answers_json = @json, current_page = @page, status = ${statusSql}, updated_at = SYSUTCDATETIME()
                    WHERE Number_tested = @f1;`);
                return res.json({ success: true });
            }

            if (form === 'after') {
                // one 'After' row per filling; the open one is updated
                const request = pool.request().input('f1', sql.Int, f1);
                progressInputs(request, body);
                const sets = questionSets(request, 'form1-Questionnaire', range(0, FORM3_LAST_ID), answers);
                await request.query(`
                    DECLARE @rowId INT = (SELECT TOP 1 id FROM [form1-Questionnaire]
                        WHERE Number_tested = @f1 AND [Before/After] = 'After' AND status = 'in_progress' ORDER BY id DESC);
                    IF @rowId IS NULL
                    BEGIN
                        INSERT INTO [form1-Questionnaire] (Number_tested, [Before/After], status) VALUES (@f1, 'After', 'in_progress');
                        SET @rowId = SCOPE_IDENTITY();
                    END
                    UPDATE [form1-Questionnaire] SET ${sets},
                        answers_json = @json, current_page = @page, status = @status, updated_at = SYSUTCDATETIME()
                    WHERE id = @rowId;`);

                if (body.done) {
                    // the diary counts days again from now: a new round of 14
                    // (kept on the account, since the cleanup deletes finished 'after' rows)
                    await pool.request().input('f1', sql.Int, f1).input('username', sql.NVarChar, req.auth.u).query(`
                        UPDATE users SET after_done_at = SYSUTCDATETIME() WHERE Number_tested = @f1;
                        UPDATE UserCreatureHistory SET daily_question_index = 0
                        WHERE username = @username
                          AND CAST((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Israel Standard Time' AS DATE)
                            = CAST((SYSUTCDATETIME() AT TIME ZONE 'UTC') AT TIME ZONE 'Israel Standard Time' AS DATE)`);
                }
                return res.json({ success: true });
            }

            return res.status(404).json({ success: false, error: 'UNKNOWN_FORM' });
        } catch (error) {
            fail(res, error, `Progress save (${form})`);
        }
    });

    // ---- "meet your pain" answers (once per participant; saving again updates) ----
    app.post('/submit-meet-your-pain', async (req, res) => {
        try {
            const auth = optionalAuth(req);
            const { answers = {} } = req.body || {};
            const form1Id = auth?.f1 || parseInt(req.body?.form1Id, 10);
            if (!form1Id) return res.status(400).json({ success: false, message: 'form1Id is required' });

            const pool = await getDbConnection();
            await pool.request()
                .input('connect', fit('meetYourPain', 'pain_connection', answers[155] ?? null))
                .input('rep', fit('meetYourPain', 'pain_representation', answers[156] ?? null))
                .input('desc', fit('meetYourPain', 'pain_description', answers[157] ?? null))
                .input('threatening', fit('meetYourPain', 'threatening_figure', answers[158] ?? null))
                .input('f1', sql.Int, form1Id)
                .query(`
                    IF EXISTS (SELECT 1 FROM [meetYourPain] WHERE Number_tested = @f1)
                        UPDATE [meetYourPain] SET pain_connection = @connect, pain_representation = @rep,
                            pain_description = @desc, threatening_figure = @threatening
                        WHERE Number_tested = @f1;
                    ELSE
                        INSERT INTO [meetYourPain] (pain_connection, pain_representation, pain_description, threatening_figure, Number_tested)
                        VALUES (@connect, @rep, @desc, @threatening, @f1);`);
            res.json({ success: true, form1Id });
        } catch (error) {
            fail(res, error, 'Meet Your Pain');
        }
    });

    // ---- forgot password: a 6-digit code by e-mail ----------------------------
    let mailer = null;
    const getMailer = () => {
        if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return null;
        if (!mailer) {
            mailer = nodemailer.createTransport({
                service: 'gmail',
                auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
            });
        }
        return mailer;
    };
    const codeHash = (userId, code) =>
        crypto.createHmac('sha256', secret() || 'boggart').update(`${userId}:${code}`).digest('hex');

    // Always answers the same, so nobody can find out which e-mails are registered.
    app.post('/forgot-password', async (req, res) => {
        const email = cleanEmail(req.body?.email);
        const lang = req.body?.language === 'en' ? 'en' : 'he';
        const sameAnswer = () => res.json({ success: true });
        if (!EMAIL_RE.test(email)) return sameAnswer();
        try {
            const pool = await getDbConnection();
            const r = await pool.request().input('email', sql.NVarChar, email)
                .query('SELECT id, username FROM users WHERE email = @email');
            const user = r.recordset[0];
            if (!user) return sameAnswer();

            // at most one e-mail a minute for the same account
            const recent = await pool.request().input('uid', sql.Int, user.id).query(`
                SELECT COUNT(*) AS n FROM password_resets
                WHERE user_id = @uid AND expires_at > DATEADD(MINUTE, ${RESET_CODE_MINUTES - 1}, SYSUTCDATETIME())`);
            if (recent.recordset[0].n > 0) return sameAnswer();

            const transport = getMailer();
            if (!transport) {
                console.error('❌ GMAIL_USER / GMAIL_APP_PASSWORD are not set — cannot send reset e-mails');
                return sameAnswer();
            }

            const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
            await pool.request().input('uid', sql.Int, user.id).input('hash', sql.NVarChar, codeHash(user.id, code)).query(`
                DELETE FROM password_resets WHERE user_id = @uid;
                INSERT INTO password_resets (Number_tested, user_id, code_hash, expires_at, attempts)
                VALUES ((SELECT Number_tested FROM users WHERE id = @uid), @uid, @hash, DATEADD(MINUTE, ${RESET_CODE_MINUTES}, SYSUTCDATETIME()), 0);`);

            const he = {
                subject: 'בוגארט – קוד לאיפוס סיסמה',
                text: `שלום,\n\nשם המשתמש שלך: ${user.username}\nהקוד לאיפוס הסיסמה: ${code}\n\nהקוד בתוקף ${RESET_CODE_MINUTES} דקות.\nאם לא ביקשת לאפס סיסמה, אפשר להתעלם מהמייל הזה.\n\nצוות מחקר בוגארט`,
            };
            const en = {
                subject: 'Boggart – password reset code',
                text: `Hello,\n\nYour username: ${user.username}\nYour password reset code: ${code}\n\nThe code is valid for ${RESET_CODE_MINUTES} minutes.\nIf you did not ask to reset your password, you can ignore this e-mail.\n\nThe Boggart research team`,
            };
            const msg = lang === 'en' ? en : he;
            await transport.sendMail({ from: `Boggart <${process.env.GMAIL_USER}>`, to: email, subject: msg.subject, text: msg.text });
            console.log('📧 Reset code sent to user', user.id);
            sameAnswer();
        } catch (error) {
            console.error('❌ Forgot password:', error.message);
            sameAnswer();
        }
    });

    app.post('/reset-password', async (req, res) => {
        try {
            const email = cleanEmail(req.body?.email);
            const code = String(req.body?.code || '').replace(/\D/g, '');
            const newPassword = String(req.body?.newPassword || '');
            if (newPassword.length < PASSWORD_MIN) return res.status(400).json({ success: false, error: 'PASSWORD_SHORT', passwordMin: PASSWORD_MIN });
            if (newPassword.length > 200) return res.status(400).json({ success: false, error: 'TOO_LONG' });

            const pool = await getDbConnection();
            const r = await pool.request().input('email', sql.NVarChar, email).query(`
                SELECT TOP 1 u.id AS uid, u.username, p.id AS rid, p.code_hash, p.attempts
                FROM users u JOIN password_resets p ON p.user_id = u.id
                WHERE u.email = @email AND p.expires_at > SYSUTCDATETIME()
                ORDER BY p.id DESC`);
            const row = r.recordset[0];
            if (!row) return res.status(400).json({ success: false, error: 'INVALID_CODE' });
            if (row.attempts >= RESET_MAX_ATTEMPTS) {
                await pool.request().input('rid', sql.Int, row.rid).query('DELETE FROM password_resets WHERE id = @rid');
                return res.status(400).json({ success: false, error: 'TOO_MANY_ATTEMPTS' });
            }

            const expected = Buffer.from(row.code_hash);
            const given = Buffer.from(codeHash(row.uid, code));
            if (code.length !== 6 || expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
                await pool.request().input('rid', sql.Int, row.rid).query('UPDATE password_resets SET attempts = attempts + 1 WHERE id = @rid');
                return res.status(400).json({ success: false, error: 'INVALID_CODE' });
            }

            const hash = await bcrypt.hash(newPassword, 10);
            await pool.request().input('uid', sql.Int, row.uid).input('hash', sql.NVarChar, hash).query(`
                UPDATE users SET password = @hash WHERE id = @uid;
                DELETE FROM password_resets WHERE user_id = @uid;`);
            res.json({ success: true, username: row.username });
        } catch (error) {
            fail(res, error, 'Reset password');
        }
    });

    return { requireAuth, optionalAuth };
};
