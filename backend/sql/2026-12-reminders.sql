-- =====================================================================
-- Daily e-mail reminders + the 'after' questionnaire after 14 diary days
-- Run once in the Azure Query editor (boggart-db), BEFORE deploying the backend.
-- =====================================================================

-- RUN 1 -----------------------------------------------------------------
-- users.after_done_at  : when the participant last finished the 'after' questionnaire
--                        (the diary counts 14 days again from then)
-- users.reminders_off  : 1 = she pressed "stop reminders" in an e-mail
IF COL_LENGTH('users', 'after_done_at') IS NULL
    ALTER TABLE users ADD after_done_at DATETIME2 NULL;
IF COL_LENGTH('users', 'reminders_off') IS NULL
    ALTER TABLE users ADD reminders_off BIT NOT NULL CONSTRAINT DF_users_reminders_off DEFAULT 0;

-- one row per reminder sent (so the same reminder is never sent twice)
IF OBJECT_ID('reminder_log') IS NULL
CREATE TABLE reminder_log (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested INT           NOT NULL,   -- participant number (same in every table)
    kind          NVARCHAR(10)  NOT NULL,   -- 'daily' or 'after'
    sent_date     DATE          NOT NULL,   -- Israel date
    created_at    DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_reminder_log UNIQUE (Number_tested, kind, sent_date)
);
GO

-- RUN 2 (check) ------------------------------------------------------------
-- should show: after_done_at, reminders_off, and the reminder_log columns
SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE (TABLE_NAME = 'users' AND COLUMN_NAME IN ('after_done_at', 'reminders_off'))
   OR TABLE_NAME = 'reminder_log'
ORDER BY TABLE_NAME, ORDINAL_POSITION;
