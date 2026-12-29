import React, { useState } from 'react';
import { useLanguage } from '../LanguageContext';
import './PasswordInput.css';

// A password field with a show / hide button (eye icon).
// All other props (id, className, value, onChange, placeholder, ...) go to the <input>.
const PasswordInput = ({ className = '', ...props }) => {
    const { t } = useLanguage();
    const [visible, setVisible] = useState(false);
    return (
        <div className="password-input-wrapper">
            <input {...props} type={visible ? 'text' : 'password'} className={`${className} password-input`} />
            <button
                type="button"
                className="password-toggle"
                onClick={() => setVisible(v => !v)}
                aria-label={visible ? t('hidePassword') : t('showPassword')}
                title={visible ? t('hidePassword') : t('showPassword')}
            >
                {visible ? (
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.6 3.7M6.3 6.3C4.2 7.7 2.7 9.8 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.6 4.8-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
                ) : (
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" /><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
                )}
            </button>
        </div>
    );
};

export default PasswordInput;
