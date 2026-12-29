import e from 'cors';
import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

const translations = {
  he: {
    next: 'הבא',
    previous: 'הקודם',
    visualize: 'יוצר את הכאב',
    download: 'הורדה',

    // Landing Page
    welcomeTitle: 'ברוכים הבאים לפרויקט בוגארט!',
    welcomeDescription: 'הפרויקט מהווה חלק ממחקר אקדמי, ובמהלכו תתבקשו תחילה למלא סדרת שאלונים שיסייעו לנו להעמיק את ההבנה בנושא כאב כרוני. בהמשך, תשתתפו בחוויה אינטראקטיבית ייחודית, שנועדה לחקור את חוויית הכאב הכרוני שלכם ולבחון דרכים חדשניות להתמודדות עמו.',
    letsStart: 'בואו נתחיל',
    login: 'כניסה',
    startStudy: 'בואו נתחיל במחקר',
    painDiaryLogin: 'כניסה ליומן כאב',

    // Login Page
    loginTitle: 'כניסה',
    loginUsername: 'שם משתמש',
    loginPassword: 'סיסמה',
    loginButton: 'כניסה',
    backToLanding: 'חזרה לעמוד הבית',

    // NavBar
    welcome_message: 'ברוך הבא',
    my_creature: 'היצור שלי',
    weekly_summary: 'סיכום שבועי',
    monthly_summary: 'סיכום חודשי',
    form2_button: 'סימולציה',
    home: 'עמוד הבית',
    logout: 'התנתק',

    // Home Login Page
    save_update: 'שמור עדכון',
    welcomeHome: 'ברוך הבא ',
    samValenceQuestion: 'נא דרג/י כיצד את/ה מרגיש/ה כרגע, כאשר 1 מייצג מצב שלילי מאוד ו־9 מייצג מצב חיובי מאוד.',
    samArousalQuestion: 'נא דרג/י את רמת העוררות שלך, כאשר 1 מייצג רוגע ושלווה ו־9 מייצג עוררות רגשית גבוהה.',
    updateWeatherBtn: 'עדכן',
    processingAI: 'מעדכן...',
    creatingAtmosphere: ' המלאכותית יוצרת את האווירה החדשה שלך.הבינה..',
    myCreature: 'היצור שלי',
    notFound: 'לא נמצא יצור במערכת.',

    // Change Background
    change_background: 'שאלון יומי',
    dailyCheckIn: 'איך הכאב שלך מרגיש היום?',
    painLevelQuestion: "בסולם מ־0 עד 10 (כאשר 0 מייצג חוסר כאב ו־10 מייצג את הכאב החמור ביותר שניתן להעלות על הדעת) – כיצד היית מדרג/ת את עוצמת הכאב שלך ברגע זה?",
    energyLevelQuestion: 'עד כמה הצלחת לתפקד בשגרה היום למרות הכאב? (1=בכלל לא, 10=לגמרי)',
    feeling_after_figure: "איך הרגשת כשראית את הדמות שלך היום? (1=לא נעים לי, 10=שמחתי לראות אותה)",
    avatar_do: "מה היית רוצה לעשות עם הדמות היום?",
    whatAvatarNeed: "מה הדמות צריכה ממך היום?",
    avatar_tells: "מה הדמות מנסה להגיד לך היום?",
    happy1: 'שמח',
    sad: 'עצוב',
    anxious: 'חרד',
    tired: 'עייף',
    calm: 'רגוע',
    yourCreature: "הנה הבוגרט שלך. בואו נגלה מה עובר עליו היום",
    notAtAll: 'בכלל לא',
    fully: 'לגמרי',
    uncomfortable: 'לא נעים לי',
    happy: 'שמחתי לראות אותה',

    // Summary Pages
    downloadPDF: 'הורד PDF',
    monthly_summary: 'סיכום חודשי',
    weekly_summary: 'סיכום שבועי',
    from: 'מ',
    to: 'עד',
    updatingTable: 'מעדכן טבלה...',
    updateTable: 'עדכן טבלה',
    rangeError: 'הטווח חייב להיות בין 1 ל-31 יום',

    // Table Summary
    day: 'יום',
    date: 'תאריך',
    status: 'סטטוס',
    pain: 'עוצמת כאב',
    emotion: 'מצב רגשי',
    arousal: 'עוררות',
    energy: 'תפקוד',
    ability: 'מסוגלות',
    dialogue: 'דיאלוג',
    missingEntry: 'אין תיעוד',

    // Parts of the first visit (band at the top + screens between parts)
    partOf: 'חלק {n} מתוך {total}',
    part1Title: 'שאלונים',
    part1Subtitle: 'שאלות על הכאב ועל ההרגשה שלך',
    part2Title: 'יצירת הבוגארט',
    part2Subtitle: 'איך הכאב שלך נראה ומרגיש',
    part3Title: 'פרטים אישיים',
    part3Subtitle: 'כמעט סיימנו!',
    partDone1Title: 'סיימת את השאלונים!',
    partDone1Text: 'כל הכבוד, החלק הארוך מאחוריך.',
    partDone2Title: 'סיימת לתאר את הכאב!',
    partDone2Text: 'נשאר עוד חלק קצר אחד.',
    nextPartLabel: 'החלק הבא · {n} מתוך {total}',
    part2Intro: 'עכשיו ניצור יחד דמות שמייצגת את הכאב שלך — איך הוא נראה, איזה צבע וצורה יש לו.',
    part3Intro: 'כמה פרטים אישיים. בינתיים הבוגארט שלך כבר נוצר.',
    continueToNextPart: 'בואו נמשיך',

    // Before you start (before the consent form)
    beforeStartTitle: 'לפני שמתחילים',
    beforeStartLead: 'תודה שבחרת להשתתף במחקר! כדאי לדעת מה מחכה לך:',
    beforeStartPart1Title: 'שאלונים',
    beforeStartPart1Text: 'כ-15 דקות של שאלות קצרות על הכאב ועל ההרגשה שלך.',
    beforeStartPart2Title: 'יצירת הבוגארט',
    beforeStartPart2Text: 'שאלות על איך הכאב שלך נראה ומרגיש, ואחריהן תיווצר דמות שמייצגת אותו.',
    beforeStartPart3Title: 'פרטים אישיים',
    beforeStartPart3Text: 'כמה פרטים אישיים, ואז פוגשים את הבוגארט.',
    beforeStartTime: 'התהליך כולו נמשך בערך {minutes} דקות.',
    beforeStartTipsTitle: 'כדאי לדעת',
    beforeStartTip1: 'מומלץ למלא במקום שקט, בפעם אחת.',
    beforeStartTip2: 'אחרי טופס ההסכמה בוחרים שם משתמש וסיסמה. התשובות נשמרות אחרי כל עמוד.',
    beforeStartTip3: 'אפשר לעצור בכל שלב, ולהמשיך מאותו מקום בכניסה עם שם המשתמש והסיסמה.',
    beforeStartContinue: 'הבנתי, אפשר להתחיל',
    beforeStartBack: 'חזרה לדף הבית',

    // Introduction page
    introTitle: 'טופס הסכמה מדעת',
    researchTopic: 'נושא המחקר:',
    researchText: ' ייצוג חזותי של כאב באמצעות בינה מלאכותית.',
    headOfLaboratoryTopic: 'ראש המעבדה:',
    headOfLaboratoryText: ' פרופ’ אמיר עמדי, אוניברסיטת רייכמן, הרצליה.',
    researcherTopic: 'חוקרת:',
    researcherText: ' אביטל רדושר, אוניברסיטת רייכמן, הרצליה.',
    declareTopic: 'אני החתום/ה מטה מצהיר/ה כי:',
    declareText1: 'אני מבין/ה שמטרת המחקר היא לבחון כיצד ייצוגים חזותיים של כאב עשויים לתרום להבנה  ולטיפול בכאב.',
    declareText2: 'השתתפותי במחקר היא מרצוני החופשי, ואני רשאי/ת להפסיק את השתתפותי בכל עת, ללא כל השלכות.',
    declareText3: 'המחקר אינו כרוך בסיכונים בריאותיים',
    declareText4: 'פרטיי האישיים יישמרו בסודיות מוחלטת, יאוחסנו באופן מאובטח למשך 15 שנים ולאחר מכן יימחקו. הנתונים יקודדו (למשל באמצעות מספרים או ראשי תיבות) ולא יפורסמו בשום שלב בצירוף שמי.',
    declareText5: 'הייצוג החזותי של הכאב שלי עשוי לשמש לצורכי הצגה ופרסום, ופרסומים מחקריים, ללא ציון שמי.',
    declareText6: 'ניתן ליצור קשר עם אביטל רדושר (avital.radosher@post.runi.ac.il) בכל שאלה, או לצורך בקשת גישה, עדכון או מחיקה של הנתונים שלי.',
    declareText7: 'למיטב ידיעתי, איני סובל/ת ממחלה או פגיעה נוירולוגית, ראייתי תקינה, ואני מסוגל/ת לבצע את המשימות הנדרשות במחקר.',
    declareText8: 'אנא מלאו את פרטיכם להלן על מנת להתחיל:',
    introName: 'שם מלא *',
    introPhoneNumber: 'טלפון *',
    introNamePlaceholder: 'הקלד/י שם מלא',
    introPhonePlaceholder: 'לדוגמה 050-1234567',
    introDate: 'תאריך *',
    introAgree: 'אני נותן/ת את הסכמתי להשתתפות במחקר ומאשר/ת כי הבנתי את המידע שנמסר לי.',
    introBegin: 'להתחיל מחקר',

    // Landing page boggart
    boggartWelcomeTitle: 'התבוננות עצמית',
    boggartWelcomeDescription1: 'כעת תונחה/י דרך שאלון התבוננות עצמית, שיאפשר לך מבט פנימי על הכאב המתמשך שלך.',
    boggartWelcomeDescription2: 'אנא קחו כמה דקות לשבת במקום שקט ולהתמקד בכאב שלך לפני שנתחיל.',
    boggartWelcomeDescription3: 'נסה/י לקבוע כיצד את/ה חווה את הכאב שלך, ותאר/י אותו כדי להבין אותו בצורה עמוקה יותר',

    // PersonalQuestionnaire
    personalInfoTitle: 'מידע אישי',
    personalInfoInstructions: 'אנו מזמינים אותך לענות על מספר שאלות לגבי הפרטים האישיים שלך:',
    accountNote: 'בחר/י שם משתמש וסיסמה. איתם תיכנס/י לאתר בשבועיים הקרובים כדי למלא את יומן הכאב — כדאי לרשום אותם במקום שקל למצוא.',
    birthDate: 'תאריך לידה',
    name: 'שם',
    date: 'תאריך',
    age: 'גיל',
    sex: 'מין',
    religion: 'מה הדת שלך?',
    nationality: 'מה הלאום שלך?',
    motherTongue: 'שפת האם שלך',
    socioEconomic: 'המצב הסוציו-אקונומי שלך',
    education: 'מה רמת ההשכלה שלך?',
    employment: 'מה סטטוס התעסוקה שלך?',
    relationship: 'מה הסטטוס הזוגי שלך?',
    chronicPain: 'האם את/ה סובל/ת מכאב כרוני (3 חודשים ומעלה)?',
    painDuration: 'משך הכאב שלך ',
    painLocation: 'מה המיקום העיקרי של הכאב שלך?',
    medication: 'האם את/ה נוטל/ת תרופות באופן קבוע?',
    medicationType: 'אם כן, איזה סוג של תרופות אתה נוטל/ת?',
    psychological: 'האם את/ה מקבל/ת טיפול פסיכולוגי כרגע?',
    medicalFollowUp: 'האם את/ה במעקב רפואי עבור הכאב?',
    painDiagnosis: 'האם קיבלת אבחנה רפואית עבור הכאב שלך?',

    // Sex options
    male: 'זכר',
    female: 'נקבה',
    intersex: 'אינטרסקס',
    other: 'אחר',
    preferNotToSay: 'מעדיף/ה לא לומר',

    // Socio-economic options
    lowerIncome: 'הכנסה נמוכה',
    lowerMiddleIncome: 'הכנסה נמוכה-בינונית',
    middleIncome: 'הכנסה בינונית',
    upperMiddleIncome: 'הכנסה בינונית-גבוהה',
    upperIncome: 'הכנסה גבוהה',

    // Education options
    noFormalSchooling: 'ללא השכלה פורמלית',
    primaryEducation: 'חינוך יסודי',
    highSchool: 'תעודת בגרות או שווה ערך',
    someCollege: 'לימודים על-תיכוניים / הכשרה מקצועית',
    bachelors: 'תואר ראשון',
    masters: 'תואר שני',
    doctorate: 'תואר שלישי (דוקטורט)',

    // Buttons
    submit: 'שלח',
    submitting: 'שולח',
    notRelevant: 'לא רלוונטי',

    // Accounts / forgot password
    loadingAnswers: 'רגע, מכינים את השאלון...',
    loadingData: 'טוען...',
    goToPersonalArea: 'לאזור האישי',
    accountTitle: 'יצירת חשבון',
    accountText: 'בחר/י שם משתמש וסיסמה, והוסף/י כתובת מייל. התשובות שלך יישמרו אחרי כל עמוד, כך שאפשר לעצור ולהמשיך מאותו מקום בכניסה הבאה. בעזרת שם המשתמש והסיסמה תיכנס/י גם ליומן הכאב.',
    accountEmail: 'כתובת מייל',
    accountPasswordAgain: 'סיסמה שוב',
    accountHint: 'הסיסמה צריכה להכיל לפחות {n} תווים. כדאי לרשום את שם המשתמש והסיסמה במקום שקל למצוא. המייל משמש רק לאיפוס סיסמה אם תשכח/י אותה.',
    accountCreate: 'יצירת חשבון והמשך',
    accountMissing: 'נא למלא שם משתמש, מייל וסיסמה.',
    accountBadEmail: 'כתובת המייל לא נראית תקינה.',
    accountPasswordShort: 'הסיסמה צריכה להכיל לפחות {n} תווים.',
    accountPasswordMismatch: 'שתי הסיסמאות שהוקלדו אינן זהות.',
    accountUsernameTaken: 'שם המשתמש כבר תפוס, נא לבחור שם אחר.',
    accountEmailTaken: 'כתובת המייל הזו כבר רשומה. אפשר להיכנס עם שם המשתמש שלה, או לאפס סיסמה.',
    accountTooLong: 'שם המשתמש ארוך מדי (עד {n} תווים).',
    forgotPassword: 'שכחתי סיסמה או שם משתמש',
    resetTitle: 'איפוס סיסמה',
    resetText1: 'הקלד/י את כתובת המייל שאיתה נרשמת. נשלח אליה את שם המשתמש שלך וקוד לאיפוס הסיסמה.',
    resetText2: 'הקלד/י את הקוד שקיבלת במייל ובחר/י סיסמה חדשה. הקוד בתוקף 15 דקות.',
    resetCodeSent: 'אם המייל רשום אצלנו, שלחנו אליו קוד. כדאי לבדוק גם בתיקיית הספאם.',
    resetCode: 'הקוד מהמייל (6 ספרות)',
    resetNewPassword: 'סיסמה חדשה',
    resetSend: 'שליחת קוד',
    resetSave: 'שמירת הסיסמה החדשה',
    resetBadCode: 'הקוד שגוי או שפג תוקפו.',
    resetTooMany: 'יותר מדי ניסיונות. נא לבקש קוד חדש.',
    resetAgain: 'שליחת קוד חדש',
    resetBackToLogin: 'חזרה לכניסה',
    resetDone: 'הסיסמה עודכנה. אפשר להיכנס עם הסיסמה החדשה.',

    // Admin page
    adminNav: 'ניהול',
    menu: 'תפריט',
    loggedInAs: 'מחובר/ת בתור:',
    adminTitle: 'ניהול המחקר',
    adminLoadError: 'לא הצלחנו לטעון את הנתונים. נא לרענן את הדף.',
    adminSpaceTitle: 'מקום בבסיס הנתונים',
    adminImagesTitle: 'אחסון תמונות',
    adminImagesText: '{size} MB ב-{n} תמונות',
    adminImagesBoggarts: 'תמונות בוגארט',
    adminImagesDiary: 'תמונות יומן הכאב',
    adminImagesNote: 'התמונות נשמרות באחסון נפרד של Azure, לא בבסיס הנתונים. אין שם מגבלת מקום, והעלות היא לפי הנפח. המספרים מתעדכנים כל 10 דקות.',
    adminImagesError: 'לא הצלחנו לקרוא כרגע את נפח התמונות.',
    adminSpaceText: '{p}% בשימוש ({used} MB מתוך {max} MB)',
    adminAlertNote: 'כשהשימוש מגיע ל-{p}%, יישלח מייל לכל חשבונות המנהלת (לכל היותר פעם בשבוע).',
    adminParticipantsTitle: 'משתתפים',
    adminTotal: 'סה"כ',
    adminDone: 'סיימו את הביקור הראשון',
    adminInProgress: 'באמצע',
    adminAfterDone: 'שאלוני after שהושלמו',
    adminDownloadTitle: 'הורדת הנתונים',
    adminDownloadText: 'קובץ Excel אחד, עם לשונית לכל טבלה. בכל לשונית העמודה Number_tested היא מספר המשתתף, ולפיה מחברים בין הלשוניות.',
    adminDownloadButton: 'הורדת קובץ Excel',
    adminDownloading: 'מכין את הקובץ...',
    adminDownloaded: 'הקובץ הורד. אפשר עכשיו למחוק.',
    adminDownloadError: 'ההורדה נכשלה. נא לנסות שוב.',
    adminDownloadAgain: 'צריך להוריד את הקובץ שוב לפני מחיקה.',
    adminDeleteTitle: 'מחיקה כדי לפנות מקום',
    adminDeleteUnfinished: 'משתתפים שלא סיימו את השאלונים של ההתחלה ולא היו פעילים היום או אתמול: כל הנתונים נמחקים, כולל החשבון ({n} כרגע).',
    adminDeleteFinished: 'משתתפים שסיימו: נמחקות רק התשובות לשאלונים. החשבון, הבוגארט ויומן הכאב נשארים.',
    adminDeleteAfter: 'שאלוני after שהושלמו: נמחקים.',
    adminDeleteSafe: 'נמחק רק מה שכבר נמצא בקובץ שהורד. חשבונות מנהלת לא נמחקים.',
    adminDeleteNeedsDownload: 'כדי למחוק, קודם צריך להוריד את קובץ הנתונים.',
    adminDeleteConfirm: 'לאישור, יש להקליד: מחק',
    adminDeleteButton: 'מחיקה',
    adminDeleting: 'מוחק...',
    adminDeleteDone: 'בוצע. נמחקו {a} משתתפים שלא סיימו, נוקו התשובות של {b} משתתפים שסיימו, ונמחקו {c} שאלוני after.',
    adminDeleteError: 'המחיקה נכשלה, ושום דבר לא נמחק. נא לנסות שוב.',
    adminSimulationText: 'מעבר על שאלון הבוגארט ויצירת דמות לדוגמה, בלי לשמור נתונים.',
    adminMyTitle: 'השאלונים שלי',
    adminMyText: 'מילוי כל השאלונים עם החשבון שלך, כמו משתתפת. התשובות נשמרות, ואחרי הסיום נפתחים לך השאלון היומי, היצור שלך והסיכומים.',
    adminMyStart: 'למילוי השאלונים',
    adminMyContinue: 'להמשך מילוי השאלונים',
    adminMyDone: 'סיימת את השאלונים. השאלון היומי, היצור והסיכומים פתוחים לך בתפריט למעלה.',
    adminMyDiary: 'לשאלון היומי',
    adminMyFailed: 'לא הצלחנו לפתוח את השאלונים. נסי שוב בעוד רגע.',
    submitWait: 'שולחים את התשובות...',
    submitWaitShort: 'שולחים...',
    submitSlow: 'זה לוקח קצת יותר זמן מהרגיל, נא לא לסגור את הדף.',
    accountWait: 'יוצרים את החשבון...',
    accountFailedTitle: 'לא הצלחנו ליצור את החשבון',
    accountFailedText: 'נא לבדוק את החיבור לאינטרנט ולנסות שוב בעוד רגע.',
    resetFailedTitle: 'לא הצלחנו לשלוח',
    resetFailedText: 'נא לבדוק את החיבור לאינטרנט ולנסות שוב בעוד רגע.',
    showPassword: 'הצגת הסיסמה',
    hidePassword: 'הסתרת הסיסמה',
    submitFailedTitle: 'לא הצלחנו לשמור את התשובות',
    submitFailedText: 'התשובות שלך לא נמחקו. בדוק/י את החיבור לאינטרנט ולחץ/י שוב על הכפתור כדי לשלוח.',
    submitFailedCode: 'קוד שגיאה (לצוות המחקר)',

    // Questionnaire navigation
    pageOf: 'עמוד {current} מתוך {total}',
    fieldRequired: 'נא להשלים שדה זה',
    scrollHint: 'יש עוד שאלות למטה',
    textFieldHint: "אפשר לכתוב 'ללא' אם אין",

    // Error messages
    errorMissingConnection: 'שגיאה: חסר חיבור לטפסים קודמים. אנא התחל מחדש את התהליך.',
    errorCreateAvatar: 'שגיאה ביצירת הדמות. אנא נסה/י שוב.',

    // Loading Page
    wait: 'בעוד רגעים ספורים תפגש/י את הכאב',

    // Meet Your Pain
    meetYourPainTitle: 'פגש/י את הכאב שלך',
    meetYourPainDescription: 'בחר/י אחת מארבע אפשרויות למטה:',
    thatMyPain: "זה הכאב שלי!",
    regenerate: 'יצירה מחדש',
    loading: 'טוען את הדמיית הכאב שלך...',
    continueAnyway: 'תמשיך בכל מקרה',

    // Meet Your Pain Rate
    introMeetYourPainRate: 'התבונן/י לעומק בתמונה שנוצרה של הכאב שלך',
    question155: "בסולם של 1-10, עד כמה אתה מרגיש מחובר לדמות החזותית המתארת ​​את חוויית הכאב שלך?",
    question156: "בסולם של 1-10, האם הדמות החזותית מייצגת היטב את הכאב שלך?",
    question157: "בחרת את ההדמיה הזו של הכאב שלך. אנא תאר את מה שאתה רואה וכיצד היא מייצגת את חוויית הכאב שלך:",
    question158: 'כמה הדמות מרגישה לך מאיימת עכשיו?',

    // Completion Page
    completionTitle: 'תודה על השתתפותך!',
    completionMessage: 'כאב כרוני נובע מאינטראקציות מורכבות של הגוף, הנפש והרגשות, שלעתים קרובות מונעות על ידי אותות כאב מוגברים של המוח ותפיסת איום מוגברת. אנו מזמינים אותך לחקור דרכים חדשות להבין ולנהל כאב. אל תהסס לפנות אלינו בכל שאלה.',
    completionName: 'אביטל רדושר',
    completionMessageEnd: 'את/ה מוזמן/ת גם לבקר באתר האינטרנט שלנו למידע נוסף.',
    return: 'דף הבית',

    // Detailed Questionnaire
    write: 'כתב/י כאן...'

  },
  en: {
    backToLanding: 'Back to home page',
    next: 'NEXT',
    previous: 'PREVIOUS',
    visualize: "VISUALIZE PAIN",
    download: 'Download',

    // Landing Page
    welcomeTitle: 'Welcome to the Boggart project!',
    welcomeDescription: 'As part of a research study, you will first complete a series of questionnaires that will contribute to our understanding of chronic pain. Following this, you will experience an interactive session designed to explore and address your chronic pain in a unique and innovative way',
    letsStart: "Let's Start",
    login: 'Login',
    startStudy: "Let's start the study",
    painDiaryLogin: 'Log in to the pain diary',

    // Login Page
    loginTitle: 'Login',
    loginUsername: 'Username',
    loginPassword: 'Password',
    loginButton: 'Login',
    home: 'Home Page',
    logout: 'Logout',

    // NavBar
    welcome_message: 'Welcome',
    my_creature: 'My creature',
    weekly_summary: 'Weekly summary',
    monthly_summary: 'Monthly summary',
    back_to_start: 'Back to start',
    form2_button: 'Simulation',

    // Home Login Page
    save_update: 'Save Update',
    welcomeHome: 'Welcome ',
    samValenceQuestion: 'Please rate how you are feeling right now, with 1 being very negative and 9 being very positive.',
    samArousalQuestion: 'Please describe your arousal levels with 1 being calm and peaceful and 9 being emotional and aroused.',
    updateWeatherBtn: 'Update',
    processingAI: 'Updating...',
    creatingAtmosphere: 'AI is creating your new atmosphere...',
    myCreature: 'My Creature',
    notFound: 'No creature found in the system.',

    // Change Background
    change_background: 'Daily questionnaire',
    dailyCheckIn: 'How is your pain feeling today?',
    painLevelQuestion: "On a scale of 0-10 (where 0 represents no pain and 10 represents the worst pain imaginable) – how would you rate your current pain intensity?",
    energyLevelQuestion: "To what extent did you maintain your daily routine today despite the pain? (0=not at all, 10=fully)",
    feeling_after_figure: "How did you feel when you saw your figure today? (1=uncomfortable, 10=happy to see it)",
    avatar_do: "What would you like to do with the figure today?",
    whatAvatarNeed: "What does the figure need from you today?",
    avatar_tells: "What is the figure trying to tell you today?",
    happy1: 'Happy',
    sad: 'Sad',
    anxious: 'Anxious',
    tired: 'Tired',
    calm: 'Calm',
    yourCreature: "Here's your Boggart. Let's find out what's going on with it today",
    notAtAll: 'Not at all',
    fully: 'Fully',
    uncomfortable: 'uncomfortable',
    happy: 'happy to see it',

    // Summary Pages
    downloadPDF: 'Download PDF',
    monthly_summary: 'Monthly Summary',
    weekly_summary: 'Weekly Summary',
    from: 'From',
    to: 'To',
    updatingTable: 'Updating table...',
    updateTable: 'Update Table',
    rangeError: 'The range must be between 1 and 31 days',

    // Table Summary
    day: 'Day',
    date: 'Date',
    status: 'Status',
    pain: 'Pain Intensity',
    emotion: 'Emotional state',
    arousal: 'Arousal',
    energy: 'Function',
    ability: 'Ability',
    dialogue: 'Dialogue',
    missingEntry: 'No entry',

    // Parts of the first visit (band at the top + screens between parts)
    partOf: 'Part {n} of {total}',
    part1Title: 'Questionnaires',
    part1Subtitle: 'Questions about your pain and how you feel',
    part2Title: 'Creating your Boggart',
    part2Subtitle: 'How your pain looks and feels',
    part3Title: 'Personal details',
    part3Subtitle: 'Almost done!',
    partDone1Title: 'You finished the questionnaires!',
    partDone1Text: 'Well done, the longest part is behind you.',
    partDone2Title: "You've described your pain!",
    partDone2Text: 'Just one more short part.',
    nextPartLabel: 'Next part · {n} of {total}',
    part2Intro: "Now we'll create a character together that represents your pain — how it looks, its colour and shape.",
    part3Intro: 'A few personal details. Meanwhile, your Boggart is being created.',
    continueToNextPart: "Let's continue",

    // Before you start (before the consent form)
    beforeStartTitle: 'Before you start',
    beforeStartLead: "Thank you for taking part in the study! Here's what to expect:",
    beforeStartPart1Title: 'Questionnaires',
    beforeStartPart1Text: 'About 15 minutes of short questions about your pain and how you feel.',
    beforeStartPart2Title: 'Creating your Boggart',
    beforeStartPart2Text: 'Questions about how your pain looks and feels, followed by a character created to represent it.',
    beforeStartPart3Title: 'Personal details',
    beforeStartPart3Text: 'A few personal details, and then you meet your Boggart.',
    beforeStartTime: 'The whole process takes about {minutes} minutes.',
    beforeStartTipsTitle: 'Good to know',
    beforeStartTip1: 'Find a quiet place and try to complete it in one go.',
    beforeStartTip2: 'After the consent form you choose a username and password. Your answers are saved after every page.',
    beforeStartTip3: 'You can stop at any point and continue from the same place by logging in with your username and password.',
    beforeStartContinue: "Got it, let's start",
    beforeStartBack: 'Back to home page',

    // Introduction page
    introTitle: 'Informed Consent Form',
    researchTopic: 'Research Topic:',
    researchText: ' Visual Representation of Pain Using AI.',
    headOfLaboratoryTopic: 'Head of Laboratory:',
    headOfLaboratoryText: ' Prof. Amir Amedi, Reichman University, Herzliya.',
    researcherTopic: 'Researcher:',
    researcherText: ' Avital Radosher Reichman University, Herzliya.',
    declareTopic: 'I, the undersigned, declare that:',
    declareText1: 'I understand the purpose of this study is to explore how visual representations of pain may contribute to pain treatment and understanding.',
    declareText2: 'Participation is voluntary, and I may withdraw at any time without consequences.',
    declareText3: 'The study involves no health risks.',
    declareText4: 'My personal information will remain confidential, stored securely for 15 years, and then deleted. Data will be coded (e.g., numbers or initials) and never published with my name.',
    declareText5: 'My pain representation may be used for research presentations and publications without my name.',
    declareText6: 'I may contact Avital Radosher (avital.radosher@post.runi.ac.il) for questions or to request access, updates, or deletion of my data.',
    declareText7: 'To the best of my knowledge, I do not suffer from neurological disease or injury, my vision is normal, and I can perform the study tasks.',
    declareText8: 'Please provide your details below to begin:',
    introName: 'Full Name *',
    introPhoneNumber: 'Phone Number *',
    introNamePlaceholder: 'Enter your full name',
    introPhonePlaceholder: 'e.g. 050-1234567',
    introDate: 'Date *',
    introAgree: 'I consent to participate and confirm I understand the information provided.',
    introBegin: 'BEGIN STUDY',

    // Landing page boggart
    boggartWelcomeTitle: 'Self Reflection',
    boggartWelcomeDescription1: 'You will now be guided through a self-reflective questionnaire, allowing an introspective view of your ongoing pain.',
    boggartWelcomeDescription2: 'Please take a couple of minutes to sit in a quiet place and focus on your pain before we begin. Allow yourself the time to reflect deeply on each question and explore your pain to better understand it.',
    boggartWelcomeDescription2: 'Try and determine how you experience your pain, and describe it in order to understand it in a deeper sense.',
    boggartWelcomeDescription3: 'Try and determine how you experience your pain, and describe it in order to understand it in a deeper sense.',

    // PersonalQuestionnaire
    personalInfoTitle: 'Personal info',
    personalInfoInstructions: 'We invite you to answer a few questions about your personal details:',
    accountNote: "Choose a username and password. You'll use them to log in over the next two weeks to fill in your pain diary, so write them down somewhere easy to find.",
    birthDate: 'Date of birth',

    // Questions
    name: 'Name',
    date: 'Date',
    age: 'Age',
    sex: 'Sex',
    religion: 'What is your religion?',
    nationality: 'What is your nationality?',
    motherTongue: 'Your mother tongue',
    socioEconomic: 'Your socio-economic status',
    education: 'What is your education?',
    employment: 'What is your employment status?',
    relationship: 'What is your relationship status?',
    chronicPain: 'Do you suffer from chronic pain (3 months or more)?',
    painDuration: 'How long has your pain been lasting?',
    painLocation: 'What is the main location of your pain?',
    medication: 'Are you currently taking any medications regularly?',
    medicationType: 'If so, what type of medications are you taking?',
    psychological: 'Are you currently receiving psychological treatment?',
    medicalFollowUp: 'Are you under medical follow-up for your pain?',
    painDiagnosis: 'Is there an existing diagnosis for your pain?',

    // Sex options
    male: 'Male',
    female: 'Female',
    intersex: 'Intersex',
    other: 'Other',
    preferNotToSay: 'Prefer not to say',

    // Socio-economic options
    lowerIncome: 'Lower income',
    lowerMiddleIncome: 'Lower-middle income',
    middleIncome: 'Middle income',
    upperMiddleIncome: 'Upper-middle income',
    upperIncome: 'Upper income',

    // Education options
    noFormalSchooling: 'No formal schooling',
    primaryEducation: 'Primary education',
    highSchool: 'High school diploma or equivalent',
    someCollege: 'Some college / vocational training',
    bachelors: "Bachelor's degree",
    masters: "Master's degree",
    doctorate: 'Doctoral degree (PhD)',

    // Buttons
    submit: 'SUBMIT',
    submitting: 'SENDING',
    notRelevant: 'Not relevant',

    // Accounts / forgot password
    loadingAnswers: 'One moment, preparing the questionnaire...',
    loadingData: 'Loading...',
    goToPersonalArea: 'To my personal area',
    accountTitle: 'Create an account',
    accountText: 'Choose a username and password, and add your e-mail. Your answers are saved after every page, so you can stop and continue from the same place next time you log in. You will also use this username and password to enter the pain diary.',
    accountEmail: 'E-mail',
    accountPasswordAgain: 'Password again',
    accountHint: 'The password needs at least {n} characters. Write your username and password down somewhere easy to find. The e-mail is used only to reset your password if you forget it.',
    accountCreate: 'Create account and continue',
    accountMissing: 'Please fill in a username, e-mail and password.',
    accountBadEmail: 'This e-mail address doesn\'t look right.',
    accountPasswordShort: 'The password needs at least {n} characters.',
    accountPasswordMismatch: 'The two passwords don\'t match.',
    accountUsernameTaken: 'This username is taken. Please choose another one.',
    accountEmailTaken: 'This e-mail is already registered. Log in with its username, or reset the password.',
    accountTooLong: 'The username is too long (up to {n} characters).',
    forgotPassword: 'Forgot password or username',
    resetTitle: 'Reset password',
    resetText1: 'Type the e-mail you registered with. We will send it your username and a code to reset the password.',
    resetText2: 'Type the code from the e-mail and choose a new password. The code is valid for 15 minutes.',
    resetCodeSent: 'If this e-mail is registered, we sent it a code. Check the spam folder too.',
    resetCode: 'Code from the e-mail (6 digits)',
    resetNewPassword: 'New password',
    resetSend: 'Send code',
    resetSave: 'Save new password',
    resetBadCode: 'The code is wrong or has expired.',
    resetTooMany: 'Too many attempts. Please ask for a new code.',
    resetAgain: 'Send a new code',
    resetBackToLogin: 'Back to login',
    resetDone: 'Your password was updated. You can log in with the new password.',

    // Admin page
    adminNav: 'Admin',
    menu: 'Menu',
    loggedInAs: 'Logged in as:',
    adminTitle: 'Study admin',
    adminLoadError: 'We couldn\'t load the data. Please refresh the page.',
    adminSpaceTitle: 'Database space',
    adminImagesTitle: 'Image storage',
    adminImagesText: '{size} MB in {n} images',
    adminImagesBoggarts: 'Boggart images',
    adminImagesDiary: 'Pain diary images',
    adminImagesNote: 'Images are kept in a separate Azure storage, not in the database. It has no size limit; it costs by volume. The numbers update every 10 minutes.',
    adminImagesError: 'We couldn\'t read the image storage size right now.',
    adminSpaceText: '{p}% used ({used} MB of {max} MB)',
    adminAlertNote: 'At {p}% an e-mail is sent to every admin account (at most once a week).',
    adminParticipantsTitle: 'Participants',
    adminTotal: 'Total',
    adminDone: 'Finished the first visit',
    adminInProgress: 'In progress',
    adminAfterDone: 'Completed "after" questionnaires',
    adminDownloadTitle: 'Download the data',
    adminDownloadText: 'One Excel file with a sheet per table. In every sheet, Number_tested is the participant number; use it to match rows across sheets.',
    adminDownloadButton: 'Download Excel file',
    adminDownloading: 'Preparing the file...',
    adminDownloaded: 'The file was downloaded. You can delete now.',
    adminDownloadError: 'The download failed. Please try again.',
    adminDownloadAgain: 'Please download the file again before deleting.',
    adminDeleteTitle: 'Delete to free space',
    adminDeleteUnfinished: 'Participants who didn\'t finish the first-visit questionnaires and weren\'t active today or yesterday: all their data is deleted, including the account ({n} right now).',
    adminDeleteFinished: 'Participants who finished: only their questionnaire answers are deleted. The account, the Boggart and the pain diary stay.',
    adminDeleteAfter: 'Completed "after" questionnaires: deleted.',
    adminDeleteSafe: 'Only what is already in the downloaded file is deleted. Admin accounts are never deleted.',
    adminDeleteNeedsDownload: 'To delete, first download the data file.',
    adminDeleteConfirm: 'To confirm, type: delete',
    adminDeleteButton: 'Delete',
    adminDeleting: 'Deleting...',
    adminDeleteDone: 'Done. Removed {a} unfinished participants, cleared the answers of {b} finished participants, and removed {c} "after" questionnaires.',
    adminDeleteError: 'The deletion failed and nothing was deleted. Please try again.',
    adminSimulationText: 'Go through the Boggart questionnaire and create a sample figure, without saving any data.',
    adminMyTitle: 'My questionnaires',
    adminMyText: 'Fill in all the questionnaires with your own account, like a participant. Your answers are saved, and once you finish the daily questionnaire, your creature and the summaries open for you.',
    adminMyStart: 'Fill in the questionnaires',
    adminMyContinue: 'Continue the questionnaires',
    adminMyDone: 'You finished the questionnaires. The daily questionnaire, creature and summaries are in the menu at the top.',
    adminMyDiary: 'To the daily questionnaire',
    adminMyFailed: 'Could not open the questionnaires. Please try again in a moment.',
    submitWait: 'Sending your answers...',
    submitWaitShort: 'Sending...',
    submitSlow: "This is taking a little longer than usual, please don't close the page.",
    accountWait: 'Creating your account...',
    accountFailedTitle: "We couldn't create the account",
    accountFailedText: 'Please check your internet connection and try again in a moment.',
    resetFailedTitle: "We couldn't send",
    resetFailedText: 'Please check your internet connection and try again in a moment.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    submitFailedTitle: "We couldn't save your answers",
    submitFailedText: 'Your answers were not deleted. Check your internet connection and press the button again to send.',
    submitFailedCode: 'Error code (for the research team)',

    // Questionnaire navigation
    pageOf: 'Page {current} of {total}',
    fieldRequired: 'Please complete this field',
    scrollHint: 'More questions below',
    textFieldHint: "You can write 'none' if not applicable",

    // Error messages
    errorMissingConnection: 'Error: Missing connection to previous forms. Please restart the process.',
    errorCreateAvatar: 'Error creating avatar. Please try again.',

    // Loading Page
    wait: 'In a few moments you will meet your pain',

    // Meet Your Pain
    meetYourPainTitle: 'Meet Your Pain',
    meetYourPainDescription: 'Choose one from four options below:',
    thatMyPain: "That's my pain!",
    regenerate: 'Regenerate',
    loading: 'Loading your pain visualization...',
    continueAnyway: "Continue Anyway",

    // Meet Your Pain Rate
    introMeetYourPainRate: 'Take a deep look at the generated image of your pain',
    question155: "On a scale of 1-10, how connected do you feel to the visual character describing your experience of pain?",
    question156: "On a scale of 1-10, is the visual character a well representation of your pain?",
    question157: "You selected this visualization of your pain. Please describe what you see and how it represents your pain experience:",
    question158: 'How threatening does the figure feel to you now?',

    // Completion Page
    completionTitle: 'Thank you for participating!',
    completionMessage: 'Chronic pain results from complex interactions of the body, mind, and emotions, often fueled by the brain’s amplified pain signals and heightened threat perception. We invite you to explore new ways of understanding and managing pain. Feel free to contact us with any questions.',
    completionName: 'Avital Radosher',
    completionMessageEnd: 'You are also welcome to visit our website for further information.',
    return: 'RETURN HOME',

    // Detailed Questionnaire
    write: 'Write in here...'
  }
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    document.dir = language === 'he' ? 'rtl' : 'ltr';
    // so [lang="he"] styles (Hebrew title font) apply on every page
    document.documentElement.setAttribute('lang', language);
  }, [language]);

  const buttonLanguage = () => {
    setLanguage(prev => prev === 'he' ? 'en' : 'he');
  };

  const t = (key) => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, buttonLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
