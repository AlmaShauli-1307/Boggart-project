import React, { useState, useMemo, useEffect } from 'react';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import { getNames } from 'country-list';
import languages from 'iso-639-1';
import { useNavigate, useLocation } from 'react-router-dom';
import './PersonalQuestionnaire.css';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import Question from '../generalComponents/Question';
import QuestionShell from '../generalComponents/QuestionShell';
import useQuestionnaireNav, { isAnswered } from '../generalComponents/useQuestionnaireNav';
import ScrollHint from '../generalComponents/ScrollHint';
import CustomStyledSelect from "../generalComponents/CustomStyledSelect";
import PartBand, { partClassName } from '../generalComponents/PartBand';
import SubmitStatus, { SendingLabel, LoadingSaved } from '../generalComponents/SubmitStatus';
import { fetchProgress, getUser, isLoggedIn, useProgressSaver } from '../generalComponents/session';

const PersonalQuestionnaire = () => {
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const [responses, setResponses] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    const [errorMessage, setErrorMessage] = useState("");
    const [currentStep, setCurrentStep] = useState(1);
    const totalSteps = 2;
    const location = useLocation();
    const form1Id = location.state?.form1Id || getUser()?.form1Id || null;
    const [promptText, setPromptText] = useState(location.state?.prompt || "");
    // saved on the server after each step; continues from there
    const saveProgress = useProgressSaver('personal');
    const [restored, setRestored] = useState(false);

    useEffect(() => {
        if (!isLoggedIn()) { navigate('/login', { replace: true }); return; }
        let cancelled = false;
        fetchProgress().then(progress => {
            if (cancelled) return;
            if (!progress) { navigate('/login', { replace: true }); return; }
            if (!promptText && progress.form2?.prompt) setPromptText(progress.form2.prompt);
            const saved = progress.personal;
            if (saved && Object.keys(saved.answers).length > 0) {
                setResponses(saved.answers);
                setCurrentStep(saved.status === 'completed' ? totalSteps : Math.min(Math.max(saved.page, 1), totalSteps));
            }
            setRestored(true);
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Mother-tongue list: shown in the site's language (Hebrew names on the
    // Hebrew site), sorted alphabetically. The saved value stays the English
    // name, as before. Search also matches the English and the native name,
    // so typing "fre" finds צרפתית.
    const languageOptions = useMemo(() => {
        let displayNames = null;
        try { displayNames = new Intl.DisplayNames([language], { type: 'language' }); } catch (e) { /* old browser */ }
        const collator = new Intl.Collator(language);
        return languages.getAllCodes()
            .map(code => {
                const english = languages.getName(code);
                let label = english;
                if (language !== 'en' && displayNames) {
                    const localName = displayNames.of(code);
                    if (localName && localName !== code) label = localName;
                }
                return { value: english, label, searchText: `${english} ${languages.getNativeName(code)}` };
            })
            .sort((a, b) => collator.compare(a.label, b.label));
    }, [language]);

    const translateOption = useMemo(() => (optionKey) => {
        const translations = {
            'Male': t('male'), 'Female': t('female'), 'Intersex': t('intersex'),
            'Other': t('other'), 'Prefer not to say': t('preferNotToSay'),
            'Judaism': t('judaism'), 'Islam': t('islam'), 'Christianity': t('christianity'),
            'Hinduism': t('hinduism'), 'Buddhism': t('buddhism'), 'Non-religious / Atheist': t('nonReligious'),
            'Lower income': t('lowerIncome'), 'Lower-middle income': t('lowerMiddleIncome'),
            'Middle income': t('middleIncome'), 'Upper-middle income': t('upperMiddleIncome'),
            'Upper income': t('upperIncome'), 'No formal schooling': t('noFormalSchooling'),
            'Primary education': t('primaryEducation'), 'High school diploma or equivalent': t('highSchool'),
            'Some college / vocational training': t('someCollege'), "Bachelor's degree": t('bachelors'),
            "Master's degree": t('masters'), 'Doctoral degree (PhD)': t('doctorate'),
            'Full-time': language === 'he' ? 'משרה מלאה' : 'Full-time',
            'Part-time': language === 'he' ? 'משרה חלקית' : 'Part-time',
            'Student': language === 'he' ? 'סטודנט/ית' : 'Student',
            'Unemployed': language === 'he' ? 'מובטל/ת' : 'Unemployed',
            'Retired': language === 'he' ? 'גמלאי' : 'Retired',
            'Single': language === 'he' ? 'רווק/ה' : 'Single',
            'Partnered': language === 'he' ? 'בזוגיות' : 'Partnered',
            'Married': language === 'he' ? 'נשוי/אה' : 'Married',
            'Separated or divorced': language === 'he' ? 'פרוד/ה או גרוש/ה' : 'Separated or divorced',
            'Widowed': language === 'he' ? 'אלמן/ה' : 'Widowed',
            '0–3 months (no chronic pain)': language === 'he' ? '0–3 חודשים (לא סובל/ת מכאב כרוני)' : '0–3 months (no chronic pain)',
            '3–6 months': language === 'he' ? '3–6 חודשים' : '3–6 months',
            '6–12 months': language === 'he' ? '6–12 חודשים' : '6–12 months',
            '1–3 years': language === 'he' ? '1–3 שנים' : '1–3 years',
            '3–10 years': language === 'he' ? '3–10 שנים' : '3–10 years',
            '>10 years': language === 'he' ? 'יותר מ-10 שנים' : '>10 years',
            'Lower back': language === 'he' ? 'גב תחתון' : 'Lower back',
            'Neck': language === 'he' ? 'צוואר' : 'Neck',
            'Head or migraine': language === 'he' ? 'ראש או מיגרנה' : 'Head or migraine',
            'Limbs': language === 'he' ? 'גפיים' : 'Limbs',
            'Widespread': language === 'he' ? 'כאב נרחב' : 'Widespread',
            'Abdomen or pelvis': language === 'he' ? 'בטן או אגן' : 'Abdomen or pelvis',
            'Analgesics': language === 'he' ? 'משככי כאבים' : 'Analgesics',
            'Antidepressants': language === 'he' ? 'נוגדי דיכאון' : 'Antidepressants',
            'Anxiolytics': language === 'he' ? 'נוגדי חרדה' : 'Anxiolytics',
            'Sleep aids': language === 'he' ? 'תרופות שינה' : 'Sleep aids',
            'Opioids': language === 'he' ? 'אופיואידים' : 'Opioids',
            'Yes': language === 'he' ? 'כן' : 'Yes',
            'No': language === 'he' ? 'לא' : 'No',
        };
        return translations[optionKey] || optionKey;
    }, [language, t]);

    const step1Questions = useMemo(() => [
        // username / password / e-mail are chosen right after the consent form
        { id: 136, text: t('name'), options: [], questionType: "shortText" },
        { id: 137, text: t('birthDate'), options: [], questionType: "date" },
        { id: 138, text: t('age'), options: [], questionType: "number" },
        {
            id: 139,
            text: t('sex'),
            options: ["Male", "Female", "Intersex", "Prefer not to say"]
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 140,
            text: t('religion'),
            options: [],
            questionType: "shortText",
        },
        {
            id: 141,
            text: t('nationality'),
            options: [],
            questionType: "shortText",
        },
        {
            id: 142,
            text: t('motherTongue'),
            options: languageOptions,
            questionType: "dropdown",
        },
        {
            id: 143,
            text: t('socioEconomic'),
            options: ["Lower income", "Lower-middle income", "Middle income", "Upper-middle income", "Upper income", "Prefer not to say"]
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 144,
            text: t('education'),
            options: ["No formal schooling", "Primary education", "High school diploma or equivalent", "Some college / vocational training", "Bachelor's degree", "Master's degree", "Doctoral degree (PhD)", "Prefer not to say"]
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
    ], [language, t, translateOption, languageOptions]);

    const step2Questions = useMemo(() => [
        {
            id: 145,
            text: t('employment'),
            options: ['Full-time', 'Part-time', 'Student', 'Unemployed', 'Retired', 'Prefer not to say']
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 146,
            text: t('relationship'),
            options: ['Single', 'Partnered', 'Married', 'Separated or divorced', 'Widowed', 'Prefer not to say']
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 147,
            text: t('chronicPain'),
            options: ['Yes', 'No'].map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "yesno",
        },
        {
            id: 148,
            text: t('painDuration'),
            options: ['0–3 months (no chronic pain)', '3–6 months', '6–12 months', '1–3 years', '3–10 years', '>10 years']
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 149,
            text: t('painLocation'),
            options: ['Lower back', 'Neck', 'Head or migraine', 'Limbs', 'Widespread', 'Abdomen or pelvis', 'Other']
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 150,
            text: t('medication'),
            options: ['Yes', 'No'].map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "yesno",
        },
        {
            id: 151,
            text: t('medicationType'),
            options: ['Analgesics', 'Antidepressants', 'Anxiolytics', 'Sleep aids', 'Opioids', 'Other']
                .map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "dropdown",
        },
        {
            id: 152,
            text: t('psychological'),
            options: ['Yes', 'No'].map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "yesno",
        },
        {
            id: 153,
            text: t('medicalFollowUp'),
            options: ['Yes', 'No'].map(opt => ({ value: opt, label: translateOption(opt) })),
            questionType: "yesno",
        },
        {
            id: 154,
            text: t('painDiagnosis'),
            options: [],
            questionType: "shortText",
        },
    ], [language, t, translateOption]);

    const questions = currentStep === 1 ? step1Questions : step2Questions;

    const optionalQuestionIds = [155];

    const step1RequiredIds = step1Questions.map(q => q.id);
    const step2RequiredIds = step2Questions
        .filter(q => !optionalQuestionIds.includes(q.id))
        .map(q => q.id);

    const isStep1Complete = step1RequiredIds.every(id =>
        responses[id] !== undefined && responses[id] !== null && responses[id] !== ""
    );

    // UX 1.3 / 1.4: "Next" stays clickable and points to missing fields;
    // every step change jumps to the top of the page
    const { showErrors, tryAdvance } = useQuestionnaireNav(currentStep);
    const missingIds = (currentStep === 1 ? step1RequiredIds : step2RequiredIds)
        .filter(id => !isAnswered(responses[id]));

    const handleOptionSelect = (questionId, value) => {
        setErrorMessage("");
        setResponses(prev => ({ ...prev, [questionId]: value }));
    };

    const handleNext = () => {
        if (isStep1Complete) {
            saveProgress({ answers: responses, page: 2 });
            setCurrentStep(2);
        }
    };

    const handleBack = () => {
        saveProgress({ answers: responses, page: 1 });
        setCurrentStep(1);
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        setErrorMessage("");
        setSubmitError(null);

        try {
            // retries on connection/server errors; on failure the answers stay here
            const { ok, status, data } = await saveProgress({ answers: responses, page: currentStep, done: true });

            if (ok) {
                console.log('✅ Form personal - Saved successfully:', data);
                navigate('/meet-your-pain', {
                    state: {
                        form1Id: form1Id,
                        selectedImage: location.state?.selectedImage,
                        selectedImageIndex: location.state?.selectedImageIndex,
                        prompt: promptText,
                        answers: responses,
                        detailedAnswers: location.state?.detailedAnswers,
                        allAnswers: { ...location.state?.detailedAnswers, ...responses }
                    }
                });
            } else if (data.error === 'NOT_LOGGED_IN' || data.error === 'SESSION_EXPIRED') {
                navigate('/login');
            } else if (status < 500) {
                setErrorMessage(data.message || data.error || "Error submitting data");
            } else {
                setSubmitError({ code: data.errorCode || `HTTP_${status}` });
            }
        } catch (error) {
            console.error('❌ Error submitting personal info:', error);
            setSubmitError({ code: error.code });
        }
        setIsSubmitting(false);
    };

    const renderQuestion = (question) => {
        if (question.questionType === "shortText" || question.questionType === "password") {
            return (
                <div key={question.id} className="field-wrapper">
                    <label className="field-label">{question.text}</label>
                    <input
                        id={question.id}
                        type={question.questionType === "password" ? "password" : "text"}
                        maxLength={question.id === 136 ? 100 : 200}
                        className="input-personal-question-field"
                        value={responses[question.id] || ''}
                        onChange={(e) => handleOptionSelect(question.id, e.target.value)}
                        style={{ textAlign: language === 'he' ? 'right' : 'left' }}
                    />
                </div>
            );
        }
        else if (question.questionType === "number") {
            return (
                <div key={question.id} className="field-wrapper">
                    <label className="field-label">{question.text}</label>
                    {/* whole numbers only (e.g. age): digits keypad, no '.', '-' or 'e', at most 3 digits */}
                    <input
                        id={question.id}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={3}
                        className="input-personal-question-field"
                        value={responses[question.id] || ''}
                        onChange={(e) => handleOptionSelect(question.id, e.target.value.replace(/\D/g, '').slice(0, 3))}
                        style={{ textAlign: language === 'he' ? 'right' : 'left' }}
                    />
                </div>
            );
        }
        else if (question.questionType === "date") {
            return (
                <div key={question.id} className="field-wrapper">
                    <label className="field-label">{question.text}</label>
                    {/* date picker (calendar on desktop, date wheel on phones); saved as YYYY-MM-DD */}
                    <input
                        id={question.id}
                        type="date"
                        min="1900-01-01"
                        max={new Date().toISOString().slice(0, 10)}
                        className="input-personal-question-field date-field"
                        value={responses[question.id] || ''}
                        onChange={(e) => handleOptionSelect(question.id, e.target.value)}
                    />
                </div>
            );
        }
        else if (question.questionType === "dropdown") {
            return (
                <div key={question.id} className="field-wrapper">
                    <label className="field-label">{question.text}</label>
                    <CustomStyledSelect
                        question={{ ...question, text: '' }}
                        value={responses[question.id]}
                        onChange={handleOptionSelect}
                    />
                </div>
            );
        }
        else if (question.questionType === "yesno") {
            return (
                <div key={question.id} className="field-wrapper">
                    <label className="field-label">{question.text}</label>
                    <Question
                        id={question.id}
                        selectedValue={responses[question.id]}
                        onSelect={handleOptionSelect}
                        options={question.options}
                    />
                </div>
            );
        }
        return null;
    };

    if (!restored) {
        return (
            <div className={`form-page ${partClassName(3)}`} lang={language}>
                <LanguageToggle />
                <header className="form-header"><img src={logo} alt="Boggart" className="logo-image" /></header>
                <div className="form-container"><main className="form-content"><PartBand part={3} /><LoadingSaved /></main></div>
            </div>
        );
    }

    return (
        <div className={`form-page ${partClassName(3)}`} dir={language === 'he' ? 'rtl' : 'ltr'} lang={language}>
            <LanguageToggle />
            <header className="form-header">
                <img src={logo} alt="Boggart" className="logo-image" />
            </header>
            <div className="form-container">
                <main className="form-content">
                    <PartBand part={3} />
                    <div className="instructions">
                        <p className="instructions-text">
                            {t('personalInfoInstructions')}
                        </p>
                    </div>

                    <div className="questionnaire">
                        <div className="question-grid">
                            {questions.map((question) => {
                                const element = renderQuestion(question);
                                return element && (
                                    <QuestionShell
                                        key={question.id}
                                        id={question.id}
                                        missing={showErrors && missingIds.includes(question.id)}
                                    >
                                        {element}
                                    </QuestionShell>
                                );
                            })}
                        </div>
                    </div>

                    {errorMessage && (
                        <div style={{ color: 'red', textAlign: 'center', marginTop: '15px', fontWeight: 'bold' }}>
                            {errorMessage}
                        </div>
                    )}

                    <ScrollHint watch={currentStep} />
                    <div className="navigation step-navigation">
                        {currentStep === 2 && (
                            <PrimaryButton
                                text={t('previous')}
                                onClick={handleBack}
                                className="previous-button secondary-button"
                            />
                        )}

                        {currentStep === 1 ? (
                            <PrimaryButton
                                text={t('next')}
                                onClick={() => tryAdvance(missingIds, handleNext)}
                            />
                        ) : (
                            <PrimaryButton
                                text={isSubmitting ? <SendingLabel text={t('submitting')} /> : t('submit')}
                                onClick={() => tryAdvance(missingIds, handleSubmit)}
                                disabled={isSubmitting}
                            />
                        )}
                    </div>

                    <SubmitStatus submitting={isSubmitting} error={submitError} />
                </main>
            </div>
        </div>
    );
};

export default PersonalQuestionnaire;