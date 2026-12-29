/* =====================================================================
   Researcher (admin) account + table for the "database is 85% full" e-mail
   Run once, after 2026-12-new-questionnaire-tables.sql.
   ===================================================================== */


/* ---------------------------------------------------------------------
   RUN A — table that remembers when the space e-mail was sent
   (so it is sent at most once a week)
   --------------------------------------------------------------------- */
IF OBJECT_ID('admin_alerts') IS NULL
CREATE TABLE admin_alerts (
    id      INT IDENTITY(1,1) PRIMARY KEY,
    kind    NVARCHAR(30)  NOT NULL,           -- 'db_space'
    used_percent DECIMAL(5,1) NULL,           -- how full the database was ('percent' is a reserved SQL word)
    sent_at DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
);


/* ---------------------------------------------------------------------
   RUN B — the researcher's account (one INSERT per admin)
   Replace the three values in <...> before running.
   • the password is typed here as plain text ONLY for the first login:
     the server replaces it with an encrypted one the moment she logs in.
     Afterwards she can choose a new one with "forgot password".
   • the e-mail receives the 85% alert and the password-reset codes.
   • admins have no participant number (Number_tested stays empty).
   --------------------------------------------------------------------- */
INSERT INTO users (Number_tested, username, password, role, email)
VALUES (NULL, N'<username>', N'<temporary password>', 'admin', N'<email>');


/* ---------------------------------------------------------------------
   RUN C — read-only check
   --------------------------------------------------------------------- */
SELECT id, username, role, email FROM users WHERE role = 'admin';

SELECT
    CAST(DATABASEPROPERTYEX(DB_NAME(), 'MaxSizeInBytes') AS BIGINT) / 1048576 AS max_MB,
    (SELECT SUM(CAST(FILEPROPERTY(name, 'SpaceUsed') AS BIGINT)) * 8 / 1024
       FROM sys.database_files WHERE type_desc = 'ROWS') AS used_MB;
