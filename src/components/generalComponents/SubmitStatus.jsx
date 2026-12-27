import React from 'react';
import { useLanguage } from '../LanguageContext';
import './SubmitStatus.css';

// Shown under the Submit button:
// - while sending: animated dots + "this can take up to a minute, don't close the page"
// - after a failed send: "your answers were NOT deleted — press Submit again"
const SubmitStatus = ({ submitting, error }) => {
    const { t } = useLanguage();

    if (submitting) {
        return (
            <div className="submit-status sending" role="status" aria-live="polite">
                <span className="sending-dots" aria-hidden="true"><i /><i /><i /></span>
                <span>{t('submitWait')}</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="submit-status failed" role="alert">
                <p className="submit-status-title">{t('submitFailedTitle')}</p>
                <p>{t('submitFailedText')}</p>
                {error.code && <p className="submit-status-code">{t('submitFailedCode')}: {error.code}</p>}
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

// While the saved answers are loaded from the server (continuing / going back)
export const LoadingSaved = () => {
    const { t } = useLanguage();
    return (
        <div className="submit-status sending" role="status" aria-live="polite">
            <span className="sending-dots" aria-hidden="true"><i /><i /><i /></span>
            <span>{t('loadingAnswers')}</span>
        </div>
    );
};
