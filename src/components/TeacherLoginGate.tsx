import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  LogIn,
  Sparkles,
  User,
} from 'lucide-react';
import { ColorMode, Language, UiStyleId } from '../types/league';
import { PublicTrialConfig, TeacherSession } from '../types/auth';
import { APP_LOGO_URL, getStrings, PPT_LOGO_URL } from '../utils/i18n';
import { ThemePicker } from './ThemePicker';

interface TeacherLoginGateProps {
  lang: Language;
  onToggleLang: () => void;
  uiStyle: UiStyleId;
  onChangeUiStyle: (uiStyle: UiStyleId) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  onLoginSuccess: (session: TeacherSession) => void;
  initialExpiredNotice?: boolean;
}

export const TeacherLoginGate: React.FC<TeacherLoginGateProps> = ({
  lang,
  onToggleLang,
  uiStyle,
  onChangeUiStyle,
  colorMode,
  onChangeColorMode,
  onLoginSuccess,
  initialExpiredNotice = false,
}) => {
  const s = getStrings(lang);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [publicTrialConfig, setPublicTrialConfig] = useState<PublicTrialConfig | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>(
    initialExpiredNotice ? s.auth.errAccountExpired : ''
  );

  useEffect(() => {
    let active = true;
    fetch('/api/teacher/trial-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.config) return;
        setPublicTrialConfig(data.config as PublicTrialConfig);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStartPublicTrial = async () => {
    if (trialLoading || loading) return;
    setTrialLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/teacher/trial-session', { method: 'POST' });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.token || !data?.teacher) {
        setErrorMsg(data?.error || s.trial.errTrialUnavailable);
        setTrialLoading(false);
        return;
      }
      onLoginSuccess({ token: data.token, teacher: data.teacher });
    } catch {
      setErrorMsg(s.auth.errNetwork);
      setTrialLoading(false);
    }
  };

  const formatTrialDuration = (hours: number): string => {
    if (hours >= 24 && hours % 24 === 0) {
      const days = hours / 24;
      if (lang === 'en') return days === 1 ? '1 day' : `${days} days`;
      return days === 1 ? 'يوم واحد' : `${days} أيام`;
    }
    if (lang === 'en') return hours === 1 ? '1 hour' : `${hours} hours`;
    return hours === 1 ? 'ساعة واحدة' : `${hours} ساعات`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMsg(s.auth.errRequired);
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const resp = await fetch('/api/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (data?.errorCode === 'ACCOUNT_EXPIRED') {
          setErrorMsg(s.auth.errAccountExpired);
        } else if (data?.errorCode === 'ACCOUNT_SUSPENDED') {
          setErrorMsg(s.auth.errAccountSuspended);
        } else if (data?.errorCode === 'INVALID_CREDENTIALS') {
          setErrorMsg(s.auth.errInvalidCredentials);
        } else {
          setErrorMsg(data?.error || s.auth.errInvalidCredentials);
        }
        setLoading(false);
        return;
      }

      if (!data?.token || !data?.teacher) {
        setErrorMsg(s.auth.errNetwork);
        setLoading(false);
        return;
      }

      onLoginSuccess({ token: data.token, teacher: data.teacher });
    } catch {
      setErrorMsg(s.auth.errNetwork);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(0,255,135,0.12)_0%,transparent_65%),radial-gradient(ellipse_60%_45%_at_50%_100%,rgba(255,40,130,0.1)_0%,transparent_70%)]" />

      <header className="relative z-20 w-full px-4 sm:px-8 h-16 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <img
            src={APP_LOGO_URL}
            alt={s.appTitle}
            referrerPolicy="no-referrer"
            className="h-9 sm:h-10 w-auto max-w-[165px] object-contain logo-adaptive shrink-0"
          />
          <span className="font-display font-black text-lg sm:text-xl hidden sm:inline">
            {s.appTitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--epl-emerald)]" />
            <span>{s.toolbar.switchLangButton}</span>
          </button>
          <ThemePicker
            uiStyle={uiStyle}
            onChangeUiStyle={onChangeUiStyle}
            colorMode={colorMode}
            onChangeColorMode={onChangeColorMode}
            lang={lang}
          />
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <section className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_28px_80px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="h-1.5 w-full login-accent-stripe" />

          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center">
              <div className="py-1 mb-4 flex items-center justify-center">
                <img
                  src={APP_LOGO_URL}
                  alt={s.appTitle}
                  referrerPolicy="no-referrer"
                  className="h-14 sm:h-16 w-auto max-w-[260px] object-contain logo-adaptive"
                />
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
                {s.auth.loginTitle}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
                {s.auth.loginSubtitle}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="teacher-username"
                  className="block text-xs sm:text-sm font-bold text-[var(--text-primary)] mb-1.5"
                >
                  {s.auth.usernameLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    id="teacher-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={s.auth.usernamePlaceholder}
                    className="w-full h-12 ps-10 pe-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] focus:border-[var(--epl-emerald)] outline-none text-sm font-bold text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="teacher-password"
                  className="block text-xs sm:text-sm font-bold text-[var(--text-primary)] mb-1.5"
                >
                  {s.auth.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    id="teacher-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={s.auth.passwordPlaceholder}
                    className="w-full h-12 ps-10 pe-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] focus:border-[var(--epl-emerald)] outline-none text-sm font-bold text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? s.auth.hidePasswordAria : s.auth.showPasswordAria}
                    className="w-9 h-9 rounded-lg absolute top-1/2 -translate-y-1/2 end-1.5 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--epl-crimson)]/12 border border-[var(--epl-crimson)]/45 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm font-bold text-[var(--epl-crimson)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || trialLoading}
                className="w-full h-12 rounded-xl bg-[var(--accent-solid)] text-[var(--accent-ink)] font-display font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform disabled:opacity-55 shadow-lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{s.auth.signingIn}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{s.auth.signInButton}</span>
                  </>
                )}
              </button>
            </form>

            {publicTrialConfig?.enabled && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/8 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-400 font-display font-black text-sm">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{s.trial.freeTrialCardTitle}</span>
                </div>
                <p className="text-xs font-semibold text-[var(--text-secondary)] leading-relaxed">
                  {s.trial.freeTrialCardDesc(
                    formatTrialDuration(publicTrialConfig.durationHours),
                    publicTrialConfig.maxClasses,
                    publicTrialConfig.maxStudents
                  )}
                </p>
                <button
                  type="button"
                  onClick={handleStartPublicTrial}
                  disabled={trialLoading || loading}
                  className="w-full h-10 rounded-xl border border-amber-400/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 font-display font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 transition-colors"
                >
                  {trialLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{s.trial.startingFreeTrial}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{s.trial.startFreeTrialBtn}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="pt-4 border-t border-[var(--border-hairline)] text-center space-y-2.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                {s.auth.supportHint}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href="https://www.facebook.com/pptco/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-md bg-[#1877f2] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <span>{s.footer.facebookLabel}</span>
                </a>
                <a
                  href="https://wa.me/201021322693"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-md bg-[#25D366] text-[#072613] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <span>{s.footer.whatsappLabel}:</span>
                  <span dir="ltr" className="font-mono-nums font-black">
                    01021322693
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 w-full border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-4 sm:px-8 py-3">
        <div className="flex items-center justify-center gap-2.5 text-xs font-display font-bold text-[var(--text-secondary)]">
          <img
            src={PPT_LOGO_URL}
            alt={s.footer.producedBy}
            referrerPolicy="no-referrer"
            className="h-6 w-auto max-w-[70px] object-contain logo-adaptive shrink-0"
          />
          <span>{s.footer.producedBy}</span>
        </div>
      </footer>
    </div>
  );
};
