import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import './IntroductionPage.css';
import './CreateAccountPage.css';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import SubmitStatus, { SendingLabel } from '../generalComponents/SubmitStatus';
import PasswordInput from '../generalComponents/PasswordInput';
import { apiPost } from '../generalComponents/session';

const PASSWORD_MIN = 6;

// Forgot password / username:
// 1. the participant types the e-mail they registered with
// 2. the server e-mails their username and a 6-digit code (valid 15 minutes)
// 3. code + new password → the password is changed
// The page never says whether an e-mail is registered.
const ForgotPasswordPage = () => {
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [password2, setPassword2] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [submitError, setSubmitError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [doneUser, setDoneUser] = useState(null);

    const sendCode = async () => {
        if (!email.trim()) { setError(t('accountBadEmail')); return; }
        setBusy(true); setError(''); setSubmitError(null);
        try {
            await apiPost('/forgot-password', { email: email.trim(), language });
            setMessage(t('resetCodeSent'));
            setStep(2);
        } catch (e) {
            setSubmitError({ code: e.code });
        }
        setBusy(false);
    };

    const resetPassword = async () => {
        if (code.replace(/\D/g, '').length !== 6) { setError(t('resetBadCode')); return; }
        if (password.length < PASSWORD_MIN) { setError(t('accountPasswordShort').replace('{n}', PASSWORD_MIN)); return; }
        if (password !== password2) { setError(t('accountPasswordMismatch')); return; }
        setBusy(true); setError(''); setSubmitError(null);
        try {
            const { ok, status, data } = await apiPost('/reset-password', { email: email.trim(), code, newPassword: password }, { attempts: 1 });
            if (ok) {
                setDoneUser(data.username || '');
                setStep(3);
            } else if (data.error === 'TOO_MANY_ATTEMPTS') {
                setError(t('resetTooMany'));
            } else if (data.error === 'INVALID_CODE') {
                setError(t('resetBadCode'));
            } else if (data.error === 'PASSWORD_SHORT') {
                setError(t('accountPasswordShort').replace('{n}', data.passwordMin || PASSWORD_MIN));
            } else {
                setSubmitError({ code: data.errorCode || data.error || `HTTP_${status}` });
            }
        } catch (e) {
            setSubmitError({ code: e.code });
        }
        setBusy(false);
    };

    const input = (id, type, label, value, onChange, extra = {}) => {
        const Input = type === 'password' ? PasswordInput : 'input';
        return (
            <div className="form-group">
                <label htmlFor={id} className="form-label">{label}</label>
                <Input id={id} {...(type === 'password' ? {} : { type })} className="form-input" value={value} dir="ltr"
                    onChange={(e) => { setError(''); onChange(e.target.value); }} {...extra} />
            </div>
        );
    };

    return (
        <div className="intro-page create-account-page" lang={language}>
            <LanguageToggle />
            <header className="intro-header">
                <img src={logo} alt="Boggart" className="logo-image" />
            </header>
            <div className="intro-container">
                <main className="intro-content">
                    <div className="intro-text-section">
                        <h1 className="intro-title">{t('resetTitle')}</h1>
                        <p className="create-account-text">
                            {step === 1 && t('resetText1')}
                            {step === 2 && t('resetText2')}
                            {step === 3 && t('resetDone')}
                        </p>
                    </div>

                    <div className="intro-form-section">
                        {step === 1 && input('email', 'email', t('accountEmail'), email, setEmail,
                            { autoComplete: 'email', inputMode: 'email', placeholder: 'name@example.com', maxLength: 255,
                              onKeyDown: (e) => e.key === 'Enter' && sendCode() })}

                        {step === 2 && (
                            <>
                                {message && <p className="create-account-success" role="status">{message}</p>}
                                {input('code', 'text', t('resetCode'), code, (v) => setCode(v.replace(/\D/g, '').slice(0, 6)),
                                    { inputMode: 'numeric', autoComplete: 'one-time-code', placeholder: '123456' })}
                                {input('password', 'password', t('resetNewPassword'), password, setPassword, { autoComplete: 'new-password', maxLength: 100 })}
                                {input('password2', 'password', t('accountPasswordAgain'), password2, setPassword2,
                                    { autoComplete: 'new-password', maxLength: 100, onKeyDown: (e) => e.key === 'Enter' && resetPassword() })}
                            </>
                        )}

                        {step === 3 && doneUser && (
                            <p className="create-account-success">{t('loginUsername')}: <span dir="ltr">{doneUser}</span></p>
                        )}

                        {error && <p className="create-account-error" role="alert">{error}</p>}

                        <div className="form-actions">
                            {step === 1 && <PrimaryButton text={busy ? <SendingLabel text={t('submitting')} /> : t('resetSend')} onClick={sendCode} disabled={busy} />}
                            {step === 2 && <PrimaryButton text={busy ? <SendingLabel text={t('submitting')} /> : t('resetSave')} onClick={resetPassword} disabled={busy} />}
                            {step === 3 && <PrimaryButton text={t('loginButton')} onClick={() => navigate('/login', { replace: true })} />}
                        </div>
                        {step === 2 && (
                            <button className="create-account-link" onClick={() => { setStep(1); setMessage(''); setCode(''); }}>
                                {t('resetAgain')}
                            </button>
                        )}
                        {step !== 3 && (
                            <button className="create-account-link" onClick={() => navigate('/login')}>{t('resetBackToLogin')}</button>
                        )}
                        <SubmitStatus submitting={false} error={submitError} kind="reset" />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default ForgotPasswordPage;
