/* =====================================================================
   Boggart — new questionnaire tables (December 2026)

   Question numbers now match the CSV files:
     First_Questionnaire.csv  (before)  0..77
     Third_Questionnaire.csv  (after)   0..78   (78 = threatening figure)
     Second_Questionnaire.csv (boggart) 79..97

   !!! RUN 1 DELETES ALL EXISTING PARTICIPANT DATA !!!
   Run it right before deploying the matching website + server
   (branch new-questionnaires: accounts + saving every page). The old site does not work with these
   tables and the new site does not work with the old ones.
   ===================================================================== */


/* ---------------------------------------------------------------------
   RUN 0 — read-only check: foreign keys between the tables.
   If this returns rows, send them before running RUN 1.
   --------------------------------------------------------------------- */
SELECT fk.name AS foreign_key,
       OBJECT_NAME(fk.parent_object_id)     AS child_table,
       OBJECT_NAME(fk.referenced_object_id) AS parent_table
FROM sys.foreign_keys fk;


/* ---------------------------------------------------------------------
   RUN 1 — delete old data, rebuild the questionnaire tables
   (all or nothing: if any line fails, nothing changes)
   --------------------------------------------------------------------- */
-- any error undoes everything (nothing is deleted if something fails)
SET XACT_ABORT ON;
BEGIN TRANSACTION;

-- old data (test participants): every table is rebuilt below, so that in
-- each one the participant number (Number_tested) is the 2nd column, right
-- after id, and rows of the same participant are easy to match up.
DROP TABLE IF EXISTS UserCreatureHistory;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS password_resets;
-- old questionnaire tables (rebuilt below with the new question numbers
-- and the columns for saving every page)
DROP TABLE IF EXISTS [form2-Boggart];
DROP TABLE IF EXISTS [form1-Questionnaire];
DROP TABLE IF EXISTS [form3-personal-info];
DROP TABLE IF EXISTS [meetYourPain];

-- before + after questionnaires (one row each; [Before/After] says which)
CREATE TABLE [form1-Questionnaire] (
    id                       INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested            INT            NULL,  -- participant number (same in every table)
    participant_name         NVARCHAR(255)  NULL,
    participant_phone_number NVARCHAR(30)   NULL,
    participant_date         NVARCHAR(50)   NULL,
    q_id_0   INT            NULL,
    q_id_1   INT            NULL,
    q_id_2   INT            NULL,
    q_id_3   INT            NULL,
    q_id_4   INT            NULL,
    q_id_5   INT            NULL,
    q_id_6   INT            NULL,
    q_id_7   INT            NULL,
    q_id_8   INT            NULL,
    q_id_9   INT            NULL,
    q_id_10  INT            NULL,
    q_id_11  INT            NULL,
    q_id_12  INT            NULL,
    q_id_13  INT            NULL,
    q_id_14  INT            NULL,
    q_id_15  INT            NULL,
    q_id_16  INT            NULL,
    q_id_17  INT            NULL,
    q_id_18  INT            NULL,
    q_id_19  INT            NULL,
    q_id_20  INT            NULL,
    q_id_21  INT            NULL,
    q_id_22  INT            NULL,
    q_id_23  INT            NULL,
    q_id_24  INT            NULL,
    q_id_25  INT            NULL,
    q_id_26  INT            NULL,
    q_id_27  INT            NULL,
    q_id_28  INT            NULL,
    q_id_29  INT            NULL,
    q_id_30  INT            NULL,
    q_id_31  INT            NULL,
    q_id_32  INT            NULL,
    q_id_33  INT            NULL,
    q_id_34  INT            NULL,
    q_id_35  INT            NULL,
    q_id_36  INT            NULL,
    q_id_37  INT            NULL,
    q_id_38  INT            NULL,
    q_id_39  INT            NULL,
    q_id_40  INT            NULL,
    q_id_41  INT            NULL,
    q_id_42  INT            NULL,
    q_id_43  INT            NULL,
    q_id_44  INT            NULL,
    q_id_45  INT            NULL,
    q_id_46  INT            NULL,
    q_id_47  INT            NULL,
    q_id_48  INT            NULL,
    q_id_49  INT            NULL,
    q_id_50  INT            NULL,
    q_id_51  INT            NULL,
    q_id_52  INT            NULL,
    q_id_53  INT            NULL,
    q_id_54  INT            NULL,
    q_id_55  INT            NULL,
    q_id_56  INT            NULL,
    q_id_57  INT            NULL,
    q_id_58  INT            NULL,
    q_id_59  INT            NULL,
    q_id_60  INT            NULL,
    q_id_61  INT            NULL,
    q_id_62  INT            NULL,
    q_id_63  NVARCHAR(10)   NULL,  -- yes/no: 'Yes' / 'No'
    q_id_64  NVARCHAR(MAX)  NULL,  -- body diagram (JSON: areas + most painful)
    q_id_65  INT            NULL,
    q_id_66  INT            NULL,
    q_id_67  INT            NULL,
    q_id_68  INT            NULL,
    q_id_69  NVARCHAR(MAX)  NULL,  -- treatments / medications (free text)
    q_id_70  NVARCHAR(10)   NULL,  -- relief 0..100, or 'NA' = not relevant
    q_id_71  INT            NULL,
    q_id_72  INT            NULL,
    q_id_73  INT            NULL,
    q_id_74  INT            NULL,
    q_id_75  INT            NULL,
    q_id_76  INT            NULL,
    q_id_77  INT            NULL,
    q_id_78  INT            NULL,  -- after questionnaire only: how threatening is the figure now
    [Before/After]           NVARCHAR(10)   NULL,  -- 'Before' / 'After'
    status                   NVARCHAR(20)   NULL,  -- in_progress / completed
    current_page             INT            NULL,  -- the page the participant reached
    answers_json             NVARCHAR(MAX)  NULL,  -- all answers as typed (to continue / go back)
    created_at               DATETIME2      NULL DEFAULT SYSUTCDATETIME(),
    updated_at               DATETIME2      NULL
);

-- boggart questionnaire + generated image
CREATE TABLE [form2-Boggart] (
    id                       INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested            INT            NULL,  -- participant number (same in every table)
    q_id_79  NVARCHAR(MAX)  NULL,  -- where do you feel the pain (areas)
    q_id_80  INT            NULL,
    q_id_81  INT            NULL,
    q_id_82  INT            NULL,  -- months the pain has been present
    q_id_83  NVARCHAR(MAX)  NULL,  -- detailed description
    q_id_84  NVARCHAR(MAX)  NULL,  -- closest organ
    q_id_85  NVARCHAR(MAX)  NULL,  -- where it begins and ends
    q_id_86  INT            NULL,
    q_id_87  INT            NULL,
    q_id_88  NVARCHAR(MAX)  NULL,  -- colour (JSON)
    q_id_89  INT            NULL,
    q_id_90  INT            NULL,
    q_id_91  INT            NULL,
    q_id_92  INT            NULL,
    q_id_93  INT            NULL,
    q_id_94  NVARCHAR(MAX)  NULL,  -- how the pain alters over time
    q_id_95  NVARCHAR(MAX)  NULL,  -- what worsens it
    q_id_96  NVARCHAR(MAX)  NULL,  -- what helps
    q_id_97  NVARCHAR(MAX)  NULL,  -- characters / symbols / images
    prompt                   NVARCHAR(MAX)  NULL,
    image_url                NVARCHAR(MAX)  NULL,
    original_ttapi_url       NVARCHAR(MAX)  NULL,
    selected_image_index     INT            NULL,
    status                   NVARCHAR(20)   NULL,  -- in_progress / completed
    current_page             INT            NULL,
    answers_json             NVARCHAR(MAX)  NULL,
    created_at               DATETIME       NULL DEFAULT GETDATE(),
    updated_at               DATETIME2      NULL
);

-- personal details (part 3)
CREATE TABLE [form3-personal-info] (
    id                    INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested         INT            NULL,  -- participant number (same in every table)
    name                  NVARCHAR(255)  NULL,
    date                  NVARCHAR(50)   NULL,  -- birth date
    age                   INT            NULL,
    sex                   NVARCHAR(50)   NULL,
    religion              NVARCHAR(255)  NULL,
    nationality           NVARCHAR(255)  NULL,
    mother_tongue         NVARCHAR(100)  NULL,
    socio_economic_status NVARCHAR(100)  NULL,
    education             NVARCHAR(100)  NULL,
    employment            NVARCHAR(100)  NULL,
    relationship          NVARCHAR(100)  NULL,
    chronicPain           NVARCHAR(10)   NULL,
    painDuration          NVARCHAR(50)   NULL,
    painLocation          NVARCHAR(100)  NULL,
    medication            NVARCHAR(10)   NULL,
    medicationType        NVARCHAR(100)  NULL,
    psychological         NVARCHAR(10)   NULL,
    medicalFollowUp       NVARCHAR(10)   NULL,
    existing_diagnosis    NVARCHAR(MAX)  NULL,
    status                NVARCHAR(20)   NULL,
    current_page          INT            NULL,
    answers_json          NVARCHAR(MAX)  NULL,
    created_at            DATETIME2      NULL DEFAULT SYSUTCDATETIME(),
    updated_at            DATETIME2      NULL
);

-- "meet your pain" (after choosing the figure)
CREATE TABLE [meetYourPain] (
    id                  INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested       INT            NULL,  -- participant number (same in every table)
    pain_connection     INT            NULL,
    pain_representation INT            NULL,
    pain_description    NVARCHAR(MAX)  NULL,
    threatening_figure  INT            NULL,
    created_at          DATETIME2      NULL DEFAULT SYSUTCDATETIME()
);

-- accounts (created right after the consent form)
CREATE TABLE users (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested INT            NULL,  -- participant number (same in every table); was form1Id
    username      NVARCHAR(50)   NOT NULL,
    password      NVARCHAR(255)  NOT NULL,  -- encrypted (bcrypt)
    role          NVARCHAR(10)   NULL DEFAULT 'user',
    email         NVARCHAR(255)  NULL,      -- for "forgot password"
    created_at    DATETIME       NULL DEFAULT GETDATE()
);

-- pain diary (one row per day)
CREATE TABLE UserCreatureHistory (
    id                   INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested        INT            NULL,  -- participant number (same in every table)
    username             NVARCHAR(255)  NULL,
    image_url            NVARCHAR(MAX)  NULL,
    pain_level           INT            NULL,
    sam_level            INT            NULL,
    arousal_level        INT            NULL,
    energy_level         INT            NULL,
    feeling_level        INT            NULL,
    avatar_do            NVARCHAR(MAX)  NULL,
    avatar_need          NVARCHAR(MAX)  NULL,
    avatar_tells         NVARCHAR(MAX)  NULL,
    daily_answer         NVARCHAR(MAX)  NULL,
    created_at           DATETIME       NULL DEFAULT GETDATE(),
    daily_question_index INT            NULL DEFAULT 0,
    is_complete          BIT            NULL DEFAULT 0
);

-- one-time codes for "forgot password"
CREATE TABLE password_resets (
    id         INT IDENTITY(1,1) PRIMARY KEY,
    Number_tested INT          NULL,      -- participant number (same in every table)
    user_id    INT           NOT NULL,
    code_hash  NVARCHAR(100) NOT NULL,
    expires_at DATETIME2     NOT NULL,
    attempts   INT           NOT NULL DEFAULT 0
);

COMMIT;


/* ---------------------------------------------------------------------
   RUN 2 — only after RUN 1 succeeded
   --------------------------------------------------------------------- */
-- each username and each e-mail can be registered once
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_users_username')
    CREATE UNIQUE INDEX UX_users_username ON users(username);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_users_email')
    CREATE UNIQUE INDEX UX_users_email ON users(email) WHERE email IS NOT NULL;

-- one row per participant in each part (protects against double rows)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_form2_participant')
    CREATE UNIQUE INDEX UX_form2_participant    ON [form2-Boggart](Number_tested)       WHERE Number_tested IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_personal_participant')
    CREATE UNIQUE INDEX UX_personal_participant ON [form3-personal-info](Number_tested) WHERE Number_tested IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_meet_participant')
    CREATE UNIQUE INDEX UX_meet_participant     ON [meetYourPain](Number_tested)        WHERE Number_tested IS NOT NULL;

-- (all tables were rebuilt, so their numbering starts from 1)


/* ---------------------------------------------------------------------
   RUN 3 — read-only check after RUN 1 + RUN 2
   Expected columns: form1-Questionnaire 90, form2-Boggart 30,
             form3-personal-info 26, meetYourPain 7, password_resets 6,
             users 7, UserCreatureHistory 16
   Expected second column (after id) everywhere: Number_tested
   Expected rows: 0
   --------------------------------------------------------------------- */
SELECT TABLE_NAME,
       COUNT(*) AS columns,
       MAX(CASE WHEN ORDINAL_POSITION = 2 THEN COLUMN_NAME END) AS second_column
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME IN ('form1-Questionnaire', 'form2-Boggart', 'form3-personal-info', 'meetYourPain',
                     'password_resets', 'users', 'UserCreatureHistory')
GROUP BY TABLE_NAME;

SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM [form1-Questionnaire]) AS rows;
