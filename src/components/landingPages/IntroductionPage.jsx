import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../LanguageButton';
import './IntroductionPage.css';
import logo from '../../images/logo.png';
import PrimaryButton from '../generalComponents/PrimaryButton';
import { fetchProgress, isLoggedIn } from '../generalComponents/session';

const IntroductionPage = () => {
    const navigate = useNavigate();
    const { t } = useLanguage();

    const [formData, setFormData] = useState({
        fullName: '',
        phoneNumber: '',
        date: '',
        consent: false
    });
    const [isValid, setIsValid] = useState(false);

    // already registered in this tab (e.g. pressed Back from part 1): continue
    useEffect(() => {
        if (isLoggedIn()) fetchProgress().then(p => p && navigate(p.next, { replace: true }));
    }, [navigate]);

    const handleInputChange = (field, value) => {
        const updatedData = {
            ...formData,
            [field]: value
        };
        setFormData(updatedData);

        setIsValid(
            updatedData.fullName.trim() !== '' &&
            updatedData.phoneNumber.trim() !== '' &&
            updatedData.date !== '' &&
            updatedData.consent === true
        );
    };

    const handleContinue = () => {
        if (isValid) {
            // next: choose username, password and e-mail (the account is created there)
            navigate('/create-account', {
                state: {
                    introData: formData
                }
            });
        }
    };

    return (
        <div className="intro-page">
            <LanguageToggle /> { }
            <header className="intro-header">
                <img src={logo} alt="Boggart" className="logo-image" />
            </header>

            <div className="intro-container">
                <main className="intro-content">
                    <div className="intro-text-section">
                        <h1 className="intro-title">{t('introTitle')}</h1>

                        <div className="consent-header">
                            <p><strong>{t('researchTopic')}</strong>{t('researchText')}</p>
                            <p><strong>{t('headOfLaboratoryTopic')}</strong>{t('headOfLaboratoryText')}</p>
                            <p><strong>{t('researcherTopic')}</strong>{t('researcherText')}</p>
                        </div>

                        <div className="consent-content">
                            <p id="declare"><strong>{t('declareTopic')}</strong></p>

                            <ul className="consent-list">
                                <li>{t('declareText1')}</li>
                                <li>{t('declareText2')}</li>
                                <li>{t('declareText3')}</li>
                                <li>{t('declareText4')}</li>
                                <li>{t('declareText5')}</li>
                                <li>{t('declareText6')}</li>
                                <li>{t('declareText7')}</li>
                            </ul>

                            {/* "please fill in your details" once (was also the last bullet),
                                and the consent sentence only next to its checkbox below */}
                            <p className="consent-declaration">
                                <strong>{t('declareText8')}</strong>
                            </p>
                        </div>
                    </div>

                    <div className="intro-form-section">
                        <div className="form-group">
                            <label htmlFor="fullName" className="form-label">
                                {t('introName')}
                            </label>
                            <input
                                id="fullName"
                                type="text"
                                className="form-input"
                                value={formData.fullName}
                                onChange={(e) => handleInputChange('fullName', e.target.value)}
                                placeholder={t('introNamePlaceholder')}
                                maxLength={100}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="phoneNumber" className="form-label">
                                {t('introPhoneNumber')}
                            </label>
                            {/* phone keypad on mobiles; only digits, spaces, '-' and '+' are kept */}
                            <input
                                id="phoneNumber"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                dir="ltr"
                                className="form-input"
                                value={formData.phoneNumber}
                                onChange={(e) => handleInputChange('phoneNumber', e.target.value.replace(/[^\d\s+-]/g, ''))}
                                placeholder={t('introPhonePlaceholder')}
                                maxLength={20}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="date" className="form-label">
                                {t('introDate')}
                            </label>
                            <input
                                id="date"
                                type="text"
                                className="form-input"
                                value={formData.date}
                                onChange={(e) => handleInputChange('date', e.target.value)}
                                placeholder="DD/MM/YYYY"
                                maxLength={20}
                                required
                            />
                        </div>

                        <div className="form-group checkbox-group">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={formData.consent}
                                    onChange={(e) => handleInputChange('consent', e.target.checked)}
                                    required
                                />
                                <span className="checkmark"></span>
                                {t('introAgree')}
                            </label>
                        </div>

                        <div className="form-actions">
                            <PrimaryButton
                                text={t('introBegin')}
                                onClick={handleContinue}
                                disabled={!isValid}
                            />
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default IntroductionPage;