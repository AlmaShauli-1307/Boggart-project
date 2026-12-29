import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import Papa from 'papaparse';
import './QuestionnairePage.css';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import ProgressIndicator from '../generalComponents/ProgressIndicator';
import PartBand, { partClassName } from '../generalComponents/PartBand';
import SubmitStatus, { SendingLabel, LoadingSaved } from '../generalComponents/SubmitStatus';
import { fetchProgress, isLoggedIn, useProgressSaver } from '../generalComponents/session';
import QuestionShell from '../generalComponents/QuestionShell';
import useQuestionnaireNav, { isAnswered } from '../generalComponents/useQuestionnaireNav';
import ScrollHint from '../generalComponents/ScrollHint';
import useQuestionScreens, { regroupOnPhone } from '../generalComponents/useQuestionScreens';
import Question from '../generalComponents/Question';
import PainScaleQuestion from './PainScaleQuestion';
import EmotionScalePage from './EmotionScalePage';
import BodyMapQuestionnaire from '../boggartForm/BodyMapQuestionnaire';
import InputQuestion from '../generalComponents/InputQuestion';

// Question numbers in First_Questionnaire.csv (BPI-SF part)
const YES_NO_QUESTION_ID = 63;
const BODY_MAP_QUESTION_ID = 64;

const QuestionnairePageBefore = () => {
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const [questions, setQuestions] = useState([]);
    const [responses, setResponses] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageData, setPageData] = useState({ title: '', instructions: '' });
    const [totalPages, setTotalPages] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    const [currentScale, setCurrentScale] = useState({});
    const [showScale, setShowScale] = useState(false);

    // מצב לשאלת BodyMap
    const [selectedBodyParts, setSelectedBodyParts] = useState([]);
    const [mostPainfulPart, setMostPainfulPart] = useState(null);

    // answers are saved on the server after every page; coming back (login,
    // refresh, or the browser's Back button) continues from the saved page
    const saveProgress = useProgressSaver('form1');
    const [restored, setRestored] = useState(false);

    // Phones: at most 3 questions per screen (UX 3.3)
    const screens = useQuestionScreens({
        questions, currentPage, totalPages,
        keepTogether: (qs) => qs.some(q => q['Page Title'] === 'SAM'),
        // from question 103 on, only 2 questions per phone screen
        // from the BPI pain ratings (question 65) on: 2 questions per screen
        // BPI (question 65 on, 0–10 scales): 2 per screen on phones, 3 on desktop
        perScreen: (qs, isMobile) => (isMobile && qs.some(q => Number(q.question_ID) >= 65) ? 2 : 3),
    });
    const { showErrors, tryAdvance } = useQuestionnaireNav(`${currentPage}-${screens.subPage}`);

    useEffect(() => {
        if (!isLoggedIn()) navigate('/introduction', { replace: true });
    }, [navigate]);

    // continue from what was saved (once the questions are loaded)
    useEffect(() => {
        if (restored || questions.length === 0) return;
        let cancelled = false;
        fetchProgress().then(progress => {
            // (from the questions themselves: lastPage may not be updated yet)
            const lastPage = Math.max(...questions.map(q => Number(q.Page)).filter(Number.isFinite));
            if (cancelled) return;
            if (!progress) { navigate('/introduction', { replace: true }); return; }
            const saved = progress.form1;
            if (saved && Object.keys(saved.answers).length > 0) {
                setResponses(saved.answers);
                const map = saved.answers[BODY_MAP_QUESTION_ID];
                if (map && typeof map === 'object') {
                    setSelectedBodyParts(map.painAreas || []);
                    setMostPainfulPart(map.mostPainful ?? null);
                }
                // finished already (came back with Back): show the last screen
                // the screen that starts with the saved question (phones and computers
                // split pages differently); otherwise the saved page/screen
                const found = saved.status !== 'completed' && saved.qid != null ? screens.locate(saved.qid) : null;
                const page = found ? found.page : saved.status === 'completed' ? lastPage : Math.min(saved.page, lastPage);
                const sub = found ? found.sub : saved.status === 'completed' ? screens.screensInPage(lastPage) - 1 : saved.sub;
                setCurrentPage(page);
                updatePageData(questions, page);
                screens.goToScreen(sub);
            }
            setRestored(true);
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [questions, restored]);

    useEffect(() => {
        fetch(`/First_Questionnaire.csv`)
            .then(response => response.text())
            .then(text => {
                Papa.parse(text, {
                    header: true,
                    dynamicTyping: true,
                    skipEmptyLines: true,
                    complete: (results) => {
                        // phones: the 0–10 questions (BPI) as a continuous run of 2 per screen
                        const validQuestions = regroupOnPhone(results.data.filter(q => q.question_ID !== null && q.question_ID !== undefined));
                        setQuestions(validQuestions);
                        const maxPage = Math.max(...validQuestions.map(q => Number(q.Page)));
                        setTotalPages(maxPage);
                        updatePageData(validQuestions, 1);
                    }
                });
            })
            .catch(error => console.error('❌ Error loading CSV:', error));
    }, []);

    useEffect(() => {
        if (questions.length > 0 && currentPage > 0) {
            const currentPageQuestions = questions.filter(q => Number(q.Page) === currentPage);
            if (currentPageQuestions.length > 0) {
                const pageInfo = currentPageQuestions[0];
                const pageTitle = pageInfo['Page Title'];

                setPageData(prev => ({
                    ...prev,
                    instructions: language === 'he'
                        ? (pageInfo['Instructions_Hebrew'] || pageInfo.Instructions)
                        : pageInfo.Instructions
                }));

                if (pageTitle !== 'VAS' && pageTitle !== 'SAM' && pageInfo.scale_labels) {
                    const scaleObj = {};
                    let min = pageInfo.scale_min || 1;
                    const labelsColumn = language === 'he'
                        ? (pageInfo.scale_labels_Hebrew || pageInfo.scale_labels)
                        : pageInfo.scale_labels;
                    const labels = labelsColumn.split(',');
                    for (let i = 0; i < labels.length; i++) {
                        scaleObj[min + i] = labels[i].trim();
                    }
                    setCurrentScale(scaleObj);
                }
            }
        }
    }, [language]);

    const updatePageData = (data, page) => {
        const pageQuestions = data.filter(q => Number(q.Page) === page);

        if (pageQuestions.length > 0) {
            const pageInfo = pageQuestions[0];
            setPageData({
                title: pageInfo['Page Title'] || '',
                instructions: language === 'he'
                    ? (pageInfo['Instructions_Hebrew'] || pageInfo.Instructions)
                    : pageInfo.Instructions
            });

            const hasScaleLabels = !!pageInfo.scale_labels;
            setShowScale(hasScaleLabels);

            if (hasScaleLabels) {
                const scaleObj = {};
                let min = pageInfo.scale_min !== undefined ? pageInfo.scale_min : 1;
                let max = pageInfo.scale_max !== undefined ? pageInfo.scale_max : 5;

                if (pageInfo.scale_labels) {
                    const labelsColumn = language === 'he'
                        ? (pageInfo.scale_labels_Hebrew || pageInfo.scale_labels)
                        : pageInfo.scale_labels;
                    const labels = labelsColumn.split(',');
                    for (let i = 0; i < labels.length; i++) {
                        scaleObj[min + i] = labels[i].trim();
                    }
                } else {
                    for (let i = min; i <= max; i++) {
                        if (i === min) scaleObj[i] = pageInfo.left_label || 'Strongly Disagree';
                        else if (i === max) scaleObj[i] = pageInfo.right_label || 'Strongly Agree';
                        else if (i === Math.floor((min + max) / 2)) scaleObj[i] = 'Neither agree nor disagree';
                        else if (i < Math.floor((min + max) / 2)) scaleObj[i] = 'Disagree';
                        else scaleObj[i] = 'Agree';
                    }
                }
                setCurrentScale(scaleObj);
            } else {
                setCurrentScale({});
            }
        } else {
            setPageData({ title: '', instructions: '' });
            setCurrentScale({});
            setShowScale(false);
        }
    };


    // סנכרון BodyMap לתוך responses
    useEffect(() => {
        if (selectedBodyParts.length > 0 || mostPainfulPart) {
            setResponses(prev => ({
                ...prev,
                [BODY_MAP_QUESTION_ID]: {
                    painAreas: selectedBodyParts,
                    mostPainful: mostPainfulPart
                }
            }));
        }
    }, [selectedBodyParts, mostPainfulPart]);


    const getCurrentPageQuestions = () => screens.currentQuestions;

    const handleOptionSelect = (questionId, value) => {
        setResponses(prev => ({ ...prev, [questionId]: value }));
    };

    const handlePrevious = () => {
        const target = screens.subPage > 0
            ? { page: currentPage, sub: screens.subPage - 1 }
            : { page: Math.max(1, currentPage - 1), sub: currentPage > 1 ? screens.screensInPage(currentPage - 1) - 1 : 0 };
        saveProgress({ answers: responses, ...target, qid: screens.firstIdOf(target.page, target.sub) });
        if (screens.subPage > 0) {
            screens.prevSubPage();
            return;
        }
        if (currentPage > 1) {
            setCurrentPage(prev => {
                const prevPage = prev - 1;
                updatePageData(questions, prevPage);
                screens.enterPage(prevPage, true);
                return prevPage;
            });
        }
    };

    const handleNext = () => {
        const target = screens.isLastScreenOfPage ? { page: currentPage + 1, sub: 0 } : { page: currentPage, sub: screens.subPage + 1 };
        saveProgress({ answers: responses, ...target, qid: screens.firstIdOf(target.page, target.sub) });
        if (!screens.isLastScreenOfPage) {
            screens.nextSubPage();
            return;
        }
        if (currentPage < totalPages) {
            setCurrentPage(prev => {
                const nextPage = prev + 1;
                updatePageData(questions, nextPage);
                screens.enterPage(nextPage);
                return nextPage;
            });
        }
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        setSubmitError(null);

        // On failure the participant STAYS on this page with all answers kept.
        try {
            const { ok, data } = await saveProgress({ answers: responses, page: currentPage, sub: screens.subPage, done: true });
            if (ok) {
                // short 'part 1 done → part 2' screen, then the boggart questionnaire
                navigate('/next-part', { state: { part: 2, next: '/form2' } });
                return;
            }
            console.error('❌ Form 1 — server did not save:', data);
            if (data.error === 'NOT_LOGGED_IN' || data.error === 'SESSION_EXPIRED') { navigate('/login'); return; }
            setSubmitError({ code: data.errorCode || data.error || 'NOT_SAVED' });
        } catch (error) {
            console.error('❌ Error submitting Form 1:', error);
            setSubmitError({ code: error.code });
        }
        setIsSubmitting(false);
    };

    const isVAS = pageData.title === 'VAS';
    const isSAM = pageData.title === 'SAM';

    const currentPageQuestions = getCurrentPageQuestions();
    const hasBodyMap = currentPageQuestions.some(q => q.question_ID === BODY_MAP_QUESTION_ID);
    const hasYesNo = currentPageQuestions.some(q => q.question_ID === YES_NO_QUESTION_ID);

    const formattedQuestions = currentPageQuestions
        .filter(q => q.question_ID !== BODY_MAP_QUESTION_ID)
        .map(q => {
            let options = [];
            if (q.question_ID === YES_NO_QUESTION_ID) {
                // saved value is always 'Yes' / 'No' whatever the display language
                options = [
                    { value: 'Yes', label: language === 'he' ? 'כן' : 'Yes' },
                    { value: 'No', label: language === 'he' ? 'לא' : 'No' },
                ];
            } else if (q.scale_min !== undefined && q.scale_max !== undefined) {
                const minStr = String(q.scale_min);
                const maxStr = String(q.scale_max);
                const isPercent = minStr.includes('%') || maxStr.includes('%');
                if (isPercent) {
                    const min = parseInt(minStr);
                    const max = parseInt(maxStr);
                    // BPI relief (Q70): saved as a number (0–100); the '%' is only in the label.
                    // Plus "not relevant" (no treatment / medication), saved as 'NA'.
                    for (let i = min; i <= max; i += 10) options.push({ value: i, label: `${i}%` });
                    options.push({ value: 'NA', label: t('notRelevant') });
                } else {
                    for (let i = q.scale_min; i <= q.scale_max; i++) options.push(i);
                }
            } else if (q.options) {
                options = q.options.split(',').map(opt => opt.trim());
            } else {
                options = [1, 2, 3, 4, 5];
            }

            return {
                id: q.question_ID,
                text: language === 'he' ? q.Question_Hebrew : q.Question,
                options,
                questionType: q.question_ID === YES_NO_QUESTION_ID ? 'yes_no' : q.question_type,
                scaleMin: q.scale_min,
                scaleMax: q.scale_max,
                leftLabel: language === 'he' ? (q.left_label_Hebrew || q.left_label) : q.left_label,
                rightLabel: language === 'he' ? (q.right_label_Hebrew || q.right_label) : q.right_label,
            };
        });


    // End labels of the page legend, shown above each question instead of a legend table (UX 1.1)
    const legendKeys = Object.keys(currentScale).map(Number).sort((a, b) => a - b);
    const hasLegend = showScale && !isVAS && !isSAM && legendKeys.length > 0;
    const legendLeft = hasLegend ? currentScale[legendKeys[0]] : undefined;
    const legendRight = hasLegend ? currentScale[legendKeys[legendKeys.length - 1]] : undefined;

    // Questions on this page that still need an answer (UX 1.3: "Next" stays
    // clickable and points the user to these instead of being greyed out)
    const missingIds = getCurrentPageQuestions()
        .filter(q => q.question_ID === BODY_MAP_QUESTION_ID
            ? !(selectedBodyParts.length > 0 && mostPainfulPart !== null)
            : !isAnswered(responses[q.question_ID]))
        .map(q => q.question_ID);

    const shell = (id, element) => element && (
        <QuestionShell key={id} id={id} missing={showErrors && missingIds.includes(id)}>
            {element}
        </QuestionShell>
    );

    if (!restored) {
        return (
            <div className={`form-page ${partClassName(1)}`} lang={language}>
                <LanguageToggle />
                <header className="form-header"><img src={logo} alt="Boggart" className="logo-image" /></header>
                <div className="form-container"><main className="form-content"><PartBand part={1} /><LoadingSaved /></main></div>
            </div>
        );
    }

    return (
        <div className={`form-page ${partClassName(1)}`} lang={language}>
            <LanguageToggle />
            <header className="form-header">
                <img src={logo} alt="Boggart" className="logo-image" />
            </header>
            <div className="form-container">
                <main className="form-content">
                    <PartBand part={1} />
                    {!isSAM && pageData.instructions && (
                        <div className="instructions">
                            <p className="instructions-text">{pageData.instructions}</p>
                        </div>
                    )}

                    <div className="questionnaire">
                        {isVAS && formattedQuestions.map(question => shell(question.id, (
                            <PainScaleQuestion
                                key={question.id}
                                id={question.id}
                                text={question.text}
                                selectedValue={responses[question.id]}
                                onSelect={handleOptionSelect}
                                min={0}
                                max={10}
                            />
                        )))}

                        {isSAM && (
                            <EmotionScalePage
                                questions={formattedQuestions}
                                responses={responses}
                                onSelect={handleOptionSelect}
                                showErrors={showErrors}
                                missingIds={missingIds}
                            />
                        )}

                        {!isVAS && !isSAM && formattedQuestions.map(question => shell(question.id, (() => {
                            if (question.questionType === 'yes_no') {
                                return (
                                    <div className="yes-no-question">
<Question
                                        key={question.id}
                                        id={question.id}
                                        text={question.text}
                                        selectedValue={responses[question.id]}
                                        onSelect={handleOptionSelect}
                                        options={question.options}
                                    />
</div>
                                );
                            }
                            if (question.questionType === 'shortText') {
                                return (
                                    <InputQuestion
                                        key={question.id}
                                        id={question.id}
                                        text={question.text}
                                        selectedValue={responses[question.id]}
                                        onChange={handleOptionSelect}
                                        inputType="shortText"
                                        hint={t('textFieldHint')}
                                    />
                                );
                            }
                            return (
                                <Question
                                    key={question.id}
                                    id={question.id}
                                    text={question.text}
                                    selectedValue={responses[question.id]}
                                    onSelect={handleOptionSelect}
                                    options={question.options}
                                    leftLabel={question.leftLabel || legendLeft}
                                    rightLabel={question.rightLabel || legendRight}
                                />
                            );
                        })()))}

                        {hasBodyMap && shell(BODY_MAP_QUESTION_ID, (
                            <BodyMapQuestionnaire
                                selectedBodyParts={selectedBodyParts}
                                setSelectedBodyParts={setSelectedBodyParts}
                                mostPainfulPart={mostPainfulPart}
                                setMostPainfulPart={setMostPainfulPart}
                                showMostPainful={true}
                            />
                        ))}
                    </div>

                    <div className="navigation">
                        {!screens.isFirstScreen && (
                            <PrimaryButton
                                text={t('previous')}
                                onClick={handlePrevious}
                                className="previous-button secondary-button"
                            />
                        )}
                        {!screens.isLastScreen ? (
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

                    <ProgressIndicator current={screens.screenNumber} total={screens.screenTotal} />

                    <ScrollHint watch={`${currentPage}-${screens.subPage}`} />
                </main>
            </div>
        </div>
    );
};

export default QuestionnairePageBefore;