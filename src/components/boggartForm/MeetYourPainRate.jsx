import React, { useState, useEffect } from 'react';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import { useNavigate, useLocation } from 'react-router-dom';
import '../boggartForm/MeetYourPainRate.css';
import demoBoggart from '../../images/demoBoggart.png';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import SubmitStatus, { SendingLabel } from '../generalComponents/SubmitStatus';
import { apiPost, getUser } from '../generalComponents/session';


const MeetYourPainRate = () => {
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const [responses, setResponses] = useState({});
    const [allQuestionsAnswered, setAllQuestionsAnswered] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const location = useLocation();
    const isDemo = location.state?.isDemo || false;
    const form1Id = location.state?.form1Id || getUser()?.form1Id || null;
    const [submitError, setSubmitError] = useState(null);
    const selectedImage = location.state?.selectedImage || demoBoggart;
    const pageData = { instructions: t('introMeetYourPainRate') };
    const questions = React.useMemo(() => [
        {
            question_ID: 155,
            Question: t('question155'),
            scale_min: 1,
            scale_max: 10,
            type: "scale"
        },
        {
            question_ID: 156,
            Question: t('question156'),
            scale_min: 1,
            scale_max: 10,
            type: "scale"
        },
        {
            question_ID: 157,
            Question: t('question157'),
            type: "text"
        }, {
            question_ID: 158,
            Question: t('question158'),
            scale_min: 1,
            scale_max: 10,
            type: "scale"
        }
    ], [t]);
    useEffect(() => {

        if (questions.length === 0) {
            setAllQuestionsAnswered(true);
            return;
        }

        const allAnswered = questions.every(q =>
            responses[q.question_ID] !== undefined && responses[q.question_ID] !== null && responses[q.question_ID] !== ''
        );

        setAllQuestionsAnswered(allAnswered);
    }, [responses, questions]);

    const handleOptionSelect = (questionId, value) => {
        setResponses({
            ...responses,
            [questionId]: value
        });
    };

    const handleTextChange = (questionId, value) => {
        setResponses({
            ...responses,
            [questionId]: value
        });
    };

    // Function to submit answers
    const handleSubmit = async () => {
        if (isDemo) {
            navigate('/home-login');
            return;
        }

        if (!form1Id) {
            console.error('❌ Form-meet - No form1Id available for submission');
            alert('Error: Missing connection to previous forms. Please restart the process.');
            navigate('/questionnaire-before');
            return;
        }

        setIsSubmitting(true);
        setSubmitError(null);
        // retries automatically; on failure the participant stays here with the answers
        try {
            const { ok, data } = await apiPost('/submit-meet-your-pain', { answers: responses, form1Id: parseInt(form1Id) });
            if (ok) {
                navigate('/completion', { state: { form1Id: form1Id } });
                return;
            }
            console.error('❌ Meet your pain — server did not save:', data);
            setSubmitError({ code: data.errorCode || data.error || 'NOT_SAVED' });
        } catch (error) {
            console.error('❌ Error submitting answers:', error);
            setSubmitError({ code: error.code });
        }
        setIsSubmitting(false);
    };

    return (
        <div className="form-page">
            <LanguageToggle />
            <header className="form-header">
                <img src={logo} alt="Boggart" className="logo-image" />
            </header>
            <div className="form-container">
                <main className="form-content">
                    {/* Show instructions if available */}
                    {pageData.instructions && (
                        <div className="instructions">
                            <p className="instructions-text">
                                {pageData.instructions}
                            </p>
                        </div>
                    )}
                    <div className="questionnaire">
                        <div className="emotion-scale-page">
                            <div className="boggart-image-container">
                                <img
                                    src={selectedImage}
                                    alt="Selected pain visualization"
                                    className="boggart-image"
                                />
                            </div>

                            <div className="emotion-scale-questions">
                                {questions.map(question => (
                                    <div key={question.question_ID} className="emotion-question-item">
                                        <p className="emotion-question-text">{question.Question}</p>
                                        {question.type === "scale" ? (
                                            <div className="scale-with-labels">
                                                <span className="scale-label-start">{language === 'he' ? 'מאוד' : 'Not at all'}</span>
                                                <div className="rating-table-container wide-scale">
                                                    <table className="rating-table wide-scale">
                                                        <tbody>
                                                            <tr>
                                                                {Array.from({ length: question.scale_max - question.scale_min + 1 },
                                                                    (_, i) => i + question.scale_min).map(value => (
                                                                        <td
                                                                            key={`${question.question_ID}-${value}`}
                                                                            className={`rating-cell ${responses[question.question_ID] === value ? 'selected' : ''}`}
                                                                            onClick={() => handleOptionSelect(question.question_ID, value)}
                                                                        >
                                                                            {value}
                                                                        </td>
                                                                    ))}
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                                <span className="scale-label-end">{language === 'he' ? 'בכלל לא' : 'Very much'}</span>
                                            </div>
                                        ) : (
                                            <div className="text-input-container">
                                                <textarea
                                                    className="text-input-field"
                                                    value={responses[question.question_ID] || ''}
                                                    onChange={(e) => handleTextChange(question.question_ID, e.target.value)}
                                                    placeholder={t('write')}
                                                    maxLength={2000}
                                                    rows="5"
                                                    style={{ width: "400px" }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="navigation">
                        <PrimaryButton
                            text={isSubmitting ? <SendingLabel text={t('submitting')} /> : t('next')}
                            onClick={handleSubmit}
                            disabled={!allQuestionsAnswered || isSubmitting}
                        />
                    </div>
                    <SubmitStatus submitting={isSubmitting} error={submitError} />
                </main>
            </div >
        </div >
    );
};

export default MeetYourPainRate;