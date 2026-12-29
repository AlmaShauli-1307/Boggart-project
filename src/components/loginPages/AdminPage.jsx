import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NavBar from '../NavBar';
import { useLanguage } from '../LanguageContext';
import PrimaryButton from '../generalComponents/PrimaryButton';
import { SendingLabel } from '../generalComponents/SubmitStatus';
import { apiPost, authHeaders, getUser, setUser, fetchProgress } from '../generalComponents/session';
import './AdminPage.css';

const API_BASE_URL = process.env.REACT_APP_API_URL;
const CONFIRM_WORDS = ['מחק', 'delete', 'DELETE'];

const mb = (bytes) => (bytes / (1024 * 1024)).toFixed(bytes < 100 * 1024 * 1024 ? 1 : 0);

// Researcher page: how full the database is, download everything as Excel,
// and free space after the download.
const AdminPage = () => {
    const navigate = useNavigate();
    const { t, language } = useLanguage();
    const user = getUser();
    const [usage, setUsage] = useState(null);
    const [error, setError] = useState('');
    const [downloading, setDownloading] = useState(false);
    const [exportedAt, setExportedAt] = useState(null);
    const [confirmText, setConfirmText] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [result, setResult] = useState(null);
    // her own participation: null = not started, 'form1'...'meet' = in the middle, 'done'
    const [myStage, setMyStage] = useState(user?.form1Id ? (user.participantDone ? 'done' : 'form1') : null);
    const [opening, setOpening] = useState(false);
    const [myError, setMyError] = useState('');

    const openMyQuestionnaires = async () => {
        setOpening(true); setMyError('');
        try {
            const r = await apiPost('/admin/become-participant', {}, { attempts: 2, timeoutMs: 30000 });
            const data = r.data || r;
            if (!data.success) throw new Error(data.error || 'failed');
            setUser({ ...data.user, participantDone: data.stage === 'done' }, data.token);
            // first part: start with the "before you start" explanation, like everyone
            navigate(data.stage === 'form1' ? '/before-you-start' : data.next);
        } catch (e) {
            console.error('❌ Could not open my questionnaires:', e);
            setMyError(t('adminMyFailed'));
            setOpening(false);
        }
    };

    const loadUsage = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/admin/usage`, { headers: authHeaders() });
            if (response.status === 401 || response.status === 403) { navigate('/login'); return; }
            const data = await response.json();
            if (data.success) setUsage(data); else setError(t('adminLoadError'));
        } catch (e) {
            setError(t('adminLoadError'));
        }
    }, [navigate, t]);

    useEffect(() => {
        if (user?.role !== 'admin' || !user?.token) { navigate('/login', { replace: true }); return; }
        loadUsage();
        // her own questionnaires: has she started / finished them?
        if (user.form1Id) {
            fetchProgress().then(p => {
                if (!p) return;
                const done = p.stage === 'done';
                setMyStage(p.stage);
                setUser({ ...getUser(), participantDone: done });
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const download = async () => {
        setDownloading(true); setError(''); setResult(null);
        try {
            const response = await fetch(`${API_BASE_URL}/admin/export`, { headers: authHeaders() });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const blob = await response.blob();
            const stamp = response.headers.get('X-Exported-At');
            const name = (response.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'boggart-data.xlsx';
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            setExportedAt(stamp);
        } catch (e) {
            console.error('❌ Export failed:', e);
            setError(t('adminDownloadError'));
        }
        setDownloading(false);
    };

    const cleanup = async () => {
        setDeleting(true); setError('');
        try {
            const { ok, data } = await apiPost('/admin/cleanup', { exportedAt, confirm: 'DELETE' }, { attempts: 1, timeoutMs: 120000 });
            if (ok) {
                setResult(data);
                setExportedAt(null);
                setConfirmText('');
                await loadUsage();
            } else if (data.error === 'DOWNLOAD_TOO_OLD' || data.error === 'DOWNLOAD_FIRST') {
                setExportedAt(null);
                setError(t('adminDownloadAgain'));
            } else {
                setError(t('adminDeleteError'));
            }
        } catch (e) {
            setError(t('adminDeleteError'));
        }
        setDeleting(false);
    };

    const percent = usage?.percent;
    const level = percent == null ? '' : percent >= (usage.alertPercent || 85) ? 'danger' : percent >= 60 ? 'warn' : 'ok';
    const p = usage?.participants || {};
    const canDelete = !!exportedAt && CONFIRM_WORDS.includes(confirmText.trim()) && !deleting;

    return (
        <div className="admin-page" lang={language}>
            <NavBar />
            <main className="admin-content">
                <h1 className="admin-title">{t('adminTitle')}</h1>

                {error && <p className="admin-error" role="alert">{error}</p>}

                {/* database space */}
                <section className="admin-card">
                    <h2>{t('adminSpaceTitle')}</h2>
                    {!usage ? <SendingLabel text={t('loadingData')} /> : (
                        <>
                            <div className="admin-meter" aria-label={t('adminSpaceTitle')}>
                                <div className={`admin-meter-fill ${level}`} style={{ width: `${Math.min(percent || 0, 100)}%` }} />
                            </div>
                            <p className="admin-meter-text">
                                {percent == null ? `${mb(usage.usedBytes)} MB` : t('adminSpaceText')
                                    .replace('{p}', percent).replace('{used}', mb(usage.usedBytes)).replace('{max}', mb(usage.maxBytes))}
                            </p>
                            <p className="admin-note">{t('adminAlertNote').replace('{p}', usage.alertPercent || 85)}</p>
                        </>
                    )}
                </section>

                {/* images (Azure Storage: no size limit, costs by volume) */}
                {usage && (
                    <section className="admin-card">
                        <h2>{t('adminImagesTitle')}</h2>
                        {usage.storage ? (
                            <>
                                <p className="admin-meter-text">
                                    {t('adminImagesText').replace('{size}', mb(usage.storage.bytes)).replace('{n}', usage.storage.count)}
                                </p>
                                <div className="admin-stats admin-stats-2">
                                    <div><strong>{usage.storage.boggarts}</strong><span>{t('adminImagesBoggarts')}</span></div>
                                    <div><strong>{usage.storage.diary}</strong><span>{t('adminImagesDiary')}</span></div>
                                </div>
                                <p className="admin-note">{t('adminImagesNote')}</p>
                            </>
                        ) : <p className="admin-note">{t('adminImagesError')}</p>}
                    </section>
                )}

                {/* participants */}
                {usage && (
                    <section className="admin-card">
                        <h2>{t('adminParticipantsTitle')}</h2>
                        <div className="admin-stats">
                            <div><strong>{p.total}</strong><span>{t('adminTotal')}</span></div>
                            <div><strong>{p.done}</strong><span>{t('adminDone')}</span></div>
                            <div><strong>{p.inProgress}</strong><span>{t('adminInProgress')}</span></div>
                            <div><strong>{p.afterDone}</strong><span>{t('adminAfterDone')}</span></div>
                        </div>
                    </section>
                )}

                {/* download */}
                <section className="admin-card">
                    <h2>{t('adminDownloadTitle')}</h2>
                    <p>{t('adminDownloadText')}</p>
                    <PrimaryButton
                        text={downloading ? <SendingLabel text={t('adminDownloading')} /> : t('adminDownloadButton')}
                        onClick={download}
                        disabled={downloading}
                    />
                    {exportedAt && <p className="admin-success">{t('adminDownloaded')}</p>}
                </section>

                {/* delete */}
                <section className="admin-card admin-danger-card">
                    <h2>{t('adminDeleteTitle')}</h2>
                    <ul className="admin-list">
                        <li>{t('adminDeleteUnfinished').replace('{n}', p.staleUnfinished ?? '…')}</li>
                        <li>{t('adminDeleteFinished')}</li>
                        <li>{t('adminDeleteAfter')}</li>
                        <li>{t('adminDeleteSafe')}</li>
                    </ul>
                    {!exportedAt ? (
                        <p className="admin-note">{t('adminDeleteNeedsDownload')}</p>
                    ) : (
                        <div className="form-group">
                            <label htmlFor="confirm" className="admin-label">{t('adminDeleteConfirm')}</label>
                            <input id="confirm" className="admin-input" value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
                        </div>
                    )}
                    <button className="admin-delete-button" onClick={cleanup} disabled={!canDelete}>
                        {deleting ? <SendingLabel text={t('adminDeleting')} /> : t('adminDeleteButton')}
                    </button>
                    {result && (
                        <p className="admin-success" role="status">
                            {t('adminDeleteDone')
                                .replace('{a}', result.removedUnfinished).replace('{b}', result.clearedFinished).replace('{c}', result.removedAfter)}
                        </p>
                    )}
                </section>

                {/* her own questionnaires, with her account */}
                <section className="admin-card">
                    <h2>{t('adminMyTitle')}</h2>
                    {myStage === 'done' ? (
                        <>
                            <p>{t('adminMyDone')}</p>
                            <PrimaryButton text={t('adminMyDiary')} onClick={() => navigate('/home-login')} />
                        </>
                    ) : (
                        <>
                            <p>{t('adminMyText')}</p>
                            <button className="primary-button" onClick={openMyQuestionnaires} disabled={opening}>
                                {opening ? <SendingLabel text={t('loadingData')} /> : t(myStage ? 'adminMyContinue' : 'adminMyStart')}
                            </button>
                            {myError && <p className="admin-error" role="alert">{myError}</p>}
                        </>
                    )}
                </section>

                {/* simulation (as before) */}
                <section className="admin-card">
                    <h2>{t('form2_button')}</h2>
                    <p>{t('adminSimulationText')}</p>
                    <PrimaryButton text={t('form2_button')} onClick={() => navigate('/form2', { state: { isDemo: true } })} />
                </section>
            </main>
        </div>
    );
};

export default AdminPage;
