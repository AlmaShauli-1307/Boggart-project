import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from './LanguageContext';
import LanguageToggle from './LanguageButton';
import logo from '../images/logo.png';
import './NavBar.css';

const NavBar = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const user = JSON.parse(sessionStorage.getItem('user'));
    const isAdmin = user?.role === 'admin';
    // phones: the links open from a menu button (they don't fit in one row)
    const [menuOpen, setMenuOpen] = useState(false);
    const go = (path, state) => { setMenuOpen(false); navigate(path, state ? { state } : undefined); };

    return (
        <>
            <div className="fixed-corner-logo" >
                <img src={logo} alt="Boggart" />
            </div>
            <nav className={`top-navbar-short ${menuOpen ? 'menu-open' : ''}`}>
                <button
                    className="nav-menu-toggle"
                    aria-label={t('menu')}
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen(o => !o)}
                >
                    <span /><span /><span />
                </button>
                <div className="nav-inner-container">
                    <div className="nav-links-left">
                        <button className="nav-btn" onClick={() => go('/home-login')}>{t('home')}</button>
                        <button className="nav-btn" onClick={() => go('/my-creature')}>{t('my_creature')}</button>
                        <button className="nav-btn change-bg-btn" onClick={() => go('/change-background')}>
                            {t('change_background')}
                        </button>
                        <button className="nav-btn" onClick={() => go('/WeeklySummary')}>{t('weekly_summary')}</button>
                        <button className="nav-btn" onClick={() => go('/MonthlySummary')}>{t('monthly_summary')}</button>
                        {isAdmin && (
                            <button className="nav-btn admin-badge" onClick={() => go('/admin')}>
                                {t('adminNav')}
                            </button>
                        )}
                    </div>
                    <div className="nav-user-actions">
                        <span className="user-display-name"><span className="nav-logged-in-as">{t('loggedInAs')} </span><bdi>{user?.username}</bdi></span>
                        <div className="nav-lang-wrapper">
                            <LanguageToggle isInNavbar={true} />
                        </div>
                        <button className="logout-nav-btn" onClick={() => { sessionStorage.clear(); go('/'); }}>
                            {t('logout')}
                        </button>
                    </div>
                </div>
            </nav>
        </>
    );
};

export default NavBar;