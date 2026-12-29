import React, { useEffect, useState } from 'react';
import { useLanguage } from '../LanguageContext';
import './SubmitStatus.css';

// After this long without an answer, explain the wait (the database may be
// waking up after a quiet period; the request is retried automatically).
const SLOW_AFTER_MS = 6000;

// Texts per kind of action
const TEXTS = {
    answers: { wait: 'submitWait', title: 'submitFailedTitle', text: 'submitFailedText' },
    account: { wait: 'accountWait', title: 'accountFailedTitle', text: 'accountFailedText' },
    reset: { wait: 'submitWaitShort', title: 'resetFailedTitle', text: 'resetFailedText' },
};

// Shown under the Submit button:
// - while sending: animated dots + a short "sending..."; only if it takes a
//   while, also "this can take a few more seconds, please don't close the page"
// - after a failed send: what happened and what to do. The technical error
//   code is written to the browser console only (for us), not shown on screen.
const SubmitStatus = ({ submitting, error, kind = 'answers' }) => {
    const { t } = useLanguage();
    const texts = TEXTS[kind] || TEXTS.answers;
    const [slow, setSlow] = useState(false);

    useEffect(() => {
        if (!submitting) { setSlow(false); return undefined; }
        const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
        return () => clearTimeout(timer);
    }, [submitting]);

    useEffect(() => {
        if (error) console.error('❌ Send failed. Error code:', error.code || 'unknown', error);
    }, [error]);

    if (submitting) {
        return (
            <div className="submit-status sending" role="status" aria-live="polite">
                <span className="sending-dots" aria-hidden="true"><i /><i /><i /></span>
                <span>{t(texts.wait)}{slow ? ` ${t('submitSlow')}` : ''}</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="submit-status failed" role="alert">
                <p className="submit-status-title">{t(texts.title)}</p>
                <p>{t(texts.text)}</p>
            </div>
        );
    }

    return null;
};

// Three pulsing dots, for inside a button ("Sending •••")
export const SendingLabel = ({ text }) => (
    <span className="sending-label">
        {text}
        <span className="sending-dots small" aria-hidden="true"><i /><i /><i /></span>
    </span>
);

export default SubmitStatus;

// While the page checks with the server where the participant is (a new
// participant, or one coming back to continue). Usually a fraction of a
// second, so it only appears if it takes longer than that.
export const LoadingSaved = () => {
    const { t } = useLanguage();
    const [show, setShow] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setShow(true), 400);
        return () => clearTimeout(timer);
    }, []);
    if (!show) return null;
    return (
        <div className="submit-status sending" role="status" aria-live="polite">
            <span className="sending-dots" aria-hidden="true"><i /><i /><i /></span>
            <span>{t('loadingAnswers')}</span>
        </div>
    );
};
