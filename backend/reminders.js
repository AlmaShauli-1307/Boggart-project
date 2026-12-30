// Daily e-mail reminders, sent at 8:00 Israel time.
//
//   • daily  – to participants who finished the first-visit questionnaires and
//              are in the middle of their 14 diary days. A participant who has
//              not filled the diary for 7 days stops getting them; when she fills
//              it again they start again by themselves.
//   • after  – once, on the morning after the 14th diary day, if the 'after'
//              questionnaire is not filled yet.
//
// Every e-mail has a link to stop the reminders (users.reminders_off).
// Each sent reminder is written to reminder_log (one per participant, kind and
// day), so a restart or a second server instance never sends the same one twice.
//
// The server checks every 5 minutes; the first check at or after 8:00 sends.
// On Azure, "Always On" must be enabled for Boggart-backend, otherwise a
// sleeping server sends only when someone next opens the site.

const crypto = require('crypto');
const nodemailer = require('nodemailer');

const SEND_HOUR = 8;               // Israel time
const STOP_AFTER_IDLE_DAYS = 7;    // no diary for 7 days → no more daily reminders
const CHECK_EVERY_MS = 5 * 60 * 1000;

module.exports = function registerReminders(app, d) {
    const { sql, getDbConnection, IL_DATE, israelToday, DIARY_DAYS, DIARY_DAYS_SQL, siteUrl } = d;

    // ---- stop link: signed, so nobody can switch off someone else's reminders
    const sign = (uid) => crypto.createHmac('sha256', process.env.JWT_SECRET || '').update(`reminders-off:${uid}`).digest('hex').slice(0, 32);
    // the server's own public address, for the stop link (Azure sets WEBSITE_HOSTNAME)
    const backendUrl = process.env.BACKEND_URL
        || (process.env.WEBSITE_HOSTNAME ? `https://${process.env.WEBSITE_HOSTNAME}` : '');

    const page = (he, en) => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boggart</title></head><body style="font-family:Arial,sans-serif;background:#eef0ed;margin:0;padding:40px 16px;text-align:center">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:14px;padding:32px 24px">
<p dir="rtl" style="font-size:20px;margin:0 0 16px">${he}</p><p dir="ltr" style="font-size:17px;color:#444;margin:0">${en}</p>
</div></body></html>`;

    app.get('/reminders/stop', async (req, res) => {
        const uid = parseInt(req.query.u, 10);
        const t = String(req.query.t || '');
        const valid = uid > 0 && process.env.JWT_SECRET && t.length === 32
            && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(sign(uid)));
        if (!valid) return res.status(400).send(page('הקישור אינו תקין.', 'This link is not valid.'));
        try {
            const pool = await getDbConnection();
            await pool.request().input('uid', sql.Int, uid).query('UPDATE users SET reminders_off = 1 WHERE id = @uid');
            res.send(page('לא יישלחו אלייך יותר תזכורות במייל.', 'You will not receive any more e-mail reminders.'));
        } catch (error) {
            console.error('❌ Stop reminders:', error.message);
            res.status(500).send(page('משהו השתבש, נסי שוב מאוחר יותר.', 'Something went wrong, please try again later.'));
        }
    });

    // ---- the e-mails -----------------------------------------------------------
    let mailer = null;
    const getMailer = () => {
        if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return null;
        if (!mailer) mailer = nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
        return mailer;
    };

    const message = (kind, p) => {
        const loginUrl = `${siteUrl}/login`;
        const stopUrl = backendUrl ? `${backendUrl}/reminders/stop?u=${p.id}&t=${sign(p.id)}` : '';
        const stopHe = stopUrl ? `\n\nלהפסקת התזכורות במייל: ${stopUrl}` : '';
        const stopEn = stopUrl ? `\n\nTo stop e-mail reminders: ${stopUrl}` : '';
        if (kind === 'after') {
            return {
                subject: 'בוגארט – נשאר שאלון אחד אחרון | Boggart – one last questionnaire',
                text: `שלום ${p.username},\n\nסיימת 14 ימים של השאלון היומי, כל הכבוד!\nנשאר שאלון אחד אחרון לסיום השלב. אפשר למלא אותו כאן:\n${loginUrl}\n\nתודה,\nצוות מחקר בוגארט${stopHe}`
                    + `\n\n----------\n\nHello ${p.username},\n\nYou have completed 14 days of the daily questionnaire, well done!\nOne last questionnaire is left to finish this stage. You can fill it in here:\n${loginUrl}\n\nThank you,\nThe Boggart research team${stopEn}`,
            };
        }
        const day = Math.min(p.days + 1, DIARY_DAYS);
        return {
            subject: `בוגארט – השאלון היומי (יום ${day} מתוך ${DIARY_DAYS}) | Boggart – daily questionnaire`,
            text: `בוקר טוב ${p.username},\n\nזו תזכורת למלא היום את השאלון היומי (יום ${day} מתוך ${DIARY_DAYS}).\nאפשר להיכנס כאן:\n${loginUrl}\n\nתודה,\nצוות מחקר בוגארט${stopHe}`
                + `\n\n----------\n\nGood morning ${p.username},\n\nThis is a reminder to fill in today's daily questionnaire (day ${day} of ${DIARY_DAYS}).\nYou can log in here:\n${loginUrl}\n\nThank you,\nThe Boggart research team${stopEn}`,
        };
    };

    // ---- who gets what today ------------------------------------------------------
    // Finished the first visit = has a "meet your pain" row (the last step).
    const CANDIDATES_SQL = `
        WITH p AS (
            SELECT u.id, u.Number_tested, u.username, u.email,
                ${DIARY_DAYS_SQL} AS days,
                (SELECT MAX(h.created_at) FROM UserCreatureHistory h WHERE h.username = u.username AND h.is_complete = 1) AS lastFill,
                (SELECT COUNT(*) FROM UserCreatureHistory h WHERE h.username = u.username AND h.is_complete = 1
                    AND ${IL_DATE('h.created_at')} = @today) AS doneToday,
                (SELECT MAX(r.sent_date) FROM reminder_log r WHERE r.Number_tested = u.Number_tested AND r.kind = 'after') AS lastAfterReminder,
                (SELECT MAX(v) FROM (VALUES (CAST(m.created_at AS DATETIME2)), (u.after_done_at),
                    ((SELECT MAX(CAST(h.created_at AS DATETIME2)) FROM UserCreatureHistory h WHERE h.username = u.username AND h.is_complete = 1))
                ) AS x(v)) AS lastActivity
            FROM users u
            JOIN meetYourPain m ON m.Number_tested = u.Number_tested
            WHERE u.Number_tested IS NOT NULL AND u.email IS NOT NULL AND u.email <> ''
              AND ISNULL(u.reminders_off, 0) = 0
        )
        SELECT id, Number_tested, username, email, days,
            CASE
                WHEN days >= ${DIARY_DAYS}
                     AND ${IL_DATE('lastFill')} < @today
                     AND (lastAfterReminder IS NULL OR lastAfterReminder < ${IL_DATE('lastFill')}) THEN 'after'
                WHEN days < ${DIARY_DAYS} AND doneToday = 0
                     AND DATEDIFF(DAY, ${IL_DATE('lastActivity')}, @today) <= ${STOP_AFTER_IDLE_DAYS} THEN 'daily'
            END AS kind
        FROM p`;

    const israelHour = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hourCycle: 'h23' }).format(new Date());

    let lastRunDay = '';
    let running = false;

    const sendReminders = async ({ force = false } = {}) => {
        const today = israelToday();
        if (running) return null;
        if (!force && (lastRunDay === today || israelHour() < SEND_HOUR)) return null;
        const transport = getMailer();
        if (!transport) { console.error('❌ Reminders: GMAIL_USER / GMAIL_APP_PASSWORD are not set'); return null; }
        running = true;
        const result = { daily: 0, after: 0, failed: 0 };
        try {
            const pool = await getDbConnection();
            const r = await pool.request().input('today', sql.Date, today).query(CANDIDATES_SQL);
            for (const p of r.recordset.filter(x => x.kind)) {
                // claim it first: the unique key stops a second server from sending it too
                try {
                    await pool.request().input('n', sql.Int, p.Number_tested).input('kind', sql.NVarChar, p.kind).input('today', sql.Date, today)
                        .query('INSERT INTO reminder_log (Number_tested, kind, sent_date) VALUES (@n, @kind, @today)');
                } catch (e) {
                    continue; // already sent today
                }
                try {
                    const msg = message(p.kind, p);
                    await transport.sendMail({ from: `Boggart <${process.env.GMAIL_USER}>`, to: p.email, subject: msg.subject, text: msg.text });
                    result[p.kind] += 1;
                } catch (e) {
                    result.failed += 1;
                    console.error('❌ Reminder to participant', p.Number_tested, 'failed:', e.message);
                    // not retried today (a wrong address would fail every 5 minutes); tomorrow it is tried again
                }
            }
            lastRunDay = today;
            console.log('📧 Reminders', today, result);
            return result;
        } catch (error) {
            console.error('❌ Reminders:', error.message);
            return null;
        } finally {
            running = false;
        }
    };

    if (process.env.NODE_ENV !== 'test') {
        setInterval(() => { sendReminders(); }, CHECK_EVERY_MS).unref();
        setTimeout(() => { sendReminders(); }, 30 * 1000).unref();
    }

    return { sendReminders };
};
