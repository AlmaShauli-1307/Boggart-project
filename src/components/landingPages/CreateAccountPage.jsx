import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import './IntroductionPage.css';
import './CreateAccountPage.css';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import SubmitStatus, { SendingLabel } from '../generalComponents/SubmitStatus';
import PasswordInput from '../generalComponents/PasswordInput';
import { apiPost, fetchProgress, isLoggedIn, setUser } from '../generalComponents/session';

const PASSWORD_MIN = 6;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Right after the consent form: choose a username, password and e-mail.
// The account is created now, so every page from here on is saved and the
// participant can stop and continue later by logging in.
const CreateAccountPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t, language } = useLanguage();
    const introData = location.state?.introData || null;

    const [form, setForm] = useState({ username: '', email: '', password: '', password2: '' });
    const [fieldError, setFieldError] = useState('');
    const [submitError, setSubmitError] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        // already has an account in this tab (e.g. pressed Back): continue
        if (isLoggedIn()) {
            fetchProgress().then(p => navigate(p?.next || '/questionnaire-before', { replace: true }));
            return;
        }
        if (!introData) navigate('/introduction', { replace: true });
    }, [introData, navigate]);

    const change = (field, value) => {
        setFieldError('');
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const validate = () => {
        if (!form.username.trim() || !form.email.trim() || !form.password) return t('accountMissing');
        if (!EMAIL_RE.test(form.email.trim())) return t('accountBadEmail');
        if (form.password.length < PASSWORD_MIN) return t('accountPasswordShort').replace('{n}', PASSWORD_MIN);
        if (form.password !== form.password2) return t('accountPasswordMismatch');
        return '';
    };

    const handleCreate = async () => {
        const problem = validate();
        if (problem) { setFieldError(problem); return; }

        setIsSubmitting(true);
        setSubmitError(null);
        try {
            const { ok, status, data } = await apiPost('/register', {
                username: form.username.trim(),
                email: form.email.trim(),
                password: form.password,
                introData,
            });
            if (ok && data.token) {
                setUser(data.user, data.token);
                // replace: the browser's Back from part 1 does not open this form again
                navigate('/questionnaire-before', { replace: true });
                return;
            }
            const messages = {
                USERNAME_TAKEN: t('accountUsernameTaken'),
                EMAIL_TAKEN: t('accountEmailTaken'),
                BAD_EMAIL: t('accountBadEmail'),
                PASSWORD_SHORT: t('accountPasswordShort').replace('{n}', data.passwordMin || PASSWORD_MIN),
                TOO_LONG: t('accountTooLong').replace('{n}', data.usernameMax || 50),
                MISSING_FIELDS: t('accountMissing'),
            };
            if (status < 500 && messages[data.error]) setFieldError(messages[data.error]);
            else setSubmitError({ code: data.errorCode || data.error || `HTTP_${status}` });
        } catch (error) {
            setSubmitError({ code: error.code });
        }
        setIsSubmitting(false);
    };

    const field = (id, type, label, extra = {}) => {
        const Input = type === 'password' ? PasswordInput : 'input';
        return (
            <div className="form-group">
                <label htmlFor={id} className="form-label">{label}</label>
                <Input
                    id={id}
                    {...(type === 'password' ? {} : { type })}
                    className="form-input"
                    value={form[id]}
                    onChange={(e) => change(id, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                    {...extra}
                />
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
                        <h1 className="intro-title">{t('accountTitle')}</h1>
                        <p className="create-account-text">{t('accountText')}</p>
                    </div>

                    <div className="intro-form-section">
                        {field('username', 'text', t('loginUsername'), { maxLength: 50, autoComplete: 'username', dir: 'ltr' })}
                        {field('email', 'email', t('accountEmail'), { maxLength: 255, autoComplete: 'email', inputMode: 'email', dir: 'ltr', placeholder: 'name@example.com' })}
                        {field('password', 'password', t('loginPassword'), { maxLength: 100, autoComplete: 'new-password', dir: 'ltr' })}
                        {field('password2', 'password', t('accountPasswordAgain'), { maxLength: 100, autoComplete: 'new-password', dir: 'ltr' })}
                        <p className="create-account-hint">{t('accountHint').replace('{n}', PASSWORD_MIN)}</p>

                        {fieldError && <p className="create-account-error" role="alert">{fieldError}</p>}

                        <div className="form-actions">
                            <PrimaryButton
                                text={isSubmitting ? <SendingLabel text={t('submitting')} /> : t('accountCreate')}
                                onClick={handleCreate}
                                disabled={isSubmitting}
                            />
                        </div>
                        <SubmitStatus submitting={isSubmitting} error={submitError} kind="account" />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default CreateAccountPage;
