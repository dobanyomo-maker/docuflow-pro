import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Smartphone,
  X,
} from 'lucide-react';
import { APP_CONFIG, isPlaceholderUrl } from '../lib/config';
import { TRANSLATIONS } from '../lib/i18n';
import { signInWithEmail, signUpWithEmail } from '../lib/supabase';
import type { RegionalPricing, UiLang, UserProfile } from '../lib/types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/* ============================ TOAST ============================ */
export function Toast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-medium shadow-[0_12px_32px_-8px_rgba(15,23,42,0.35)]"
        >
          <span className="flex items-center justify-center w-4 h-4 rounded-full bg-[#4F46E5] text-white">
            <Check className="w-3 h-3" strokeWidth={2.5} />
          </span>
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ============================ AUTH MODAL ============================ */
interface AuthModalProps {
  lang: UiLang;
  open: boolean;
  initialMode: 'signin' | 'signup';
  onClose: () => void;
  onSuccess: (profile: UserProfile, isNew: boolean) => void;
}

export function AuthModal({ lang, open, initialMode, onClose, onSuccess }: AuthModalProps) {
  const t = TRANSLATIONS[lang].auth;
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.invalidEmail);
      return;
    }
    if (password.length < 6) {
      setError(t.shortPassword);
      return;
    }

    setSubmitting(true);
    try {
      const profile =
        mode === 'signup'
          ? await signUpWithEmail(trimmedEmail, password, fullName)
          : await signInWithEmail(trimmedEmail, password);
      onSuccess(profile, mode === 'signup');
      setPassword('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="relative w-full max-w-[420px] rounded-2xl bg-white border border-[#E2E8F0] p-7 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.18)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-5 right-5 flex items-center justify-center w-8 h-8 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-6">
              <p className="text-xs font-medium text-[#4F46E5] mb-1.5">{t.eyebrow}</p>
              <h2
                id="auth-modal-title"
                className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]"
              >
                {mode === 'signup' ? t.signupTitle : t.signinTitle}
              </h2>
              <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
                {mode === 'signup' ? t.signupSub : t.signinSub}
              </p>
            </div>

            <div className="relative grid grid-cols-2 p-1 rounded-xl bg-[#F1F5F9] mb-6">
              {(['signup', 'signin'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setError(null);
                    }}
                    className={`relative z-10 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="df-auth-tab"
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute inset-0 bg-white rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.06)] -z-10"
                      />
                    )}
                    {tab === 'signup' ? t.signupTab : t.signinTab}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t.nameLabel}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5] transition-colors"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 flex items-center justify-center gap-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{mode === 'signup' ? t.submitSignup : t.submitSignin}</span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ============================ UPGRADE MODAL ============================ */
interface UpgradeModalProps {
  lang: UiLang;
  open: boolean;
  pricing: RegionalPricing;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function UpgradeModal({ lang, open, pricing, onClose, onNotify }: UpgradeModalProps) {
  const t = TRANSLATIONS[lang].upgrade;
  const intlIsPlaceholder = isPlaceholderUrl(APP_CONFIG.paymentUrlIntl);
  const africaIsPlaceholder = isPlaceholderUrl(APP_CONFIG.paymentUrlAfrica);
  const intlHighlighted = pricing.highlightedPayment === 'intl';

  const intlPrice = pricing.region === 'europe' ? '18 €' : '19 $';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="relative w-full max-w-[540px] rounded-2xl bg-white border border-[#E2E8F0] p-7 sm:p-8 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.18)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-5 right-5 flex items-center justify-center w-8 h-8 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <p className="text-xs font-medium text-[#4F46E5] mb-1.5">{t.eyebrow}</p>
            <h2
              id="upgrade-modal-title"
              className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]"
            >
              {t.title}
            </h2>
            <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">{t.subtitle}</p>

            <div className="grid sm:grid-cols-2 gap-4 mt-6">
              {/* International card */}
              <div
                className={`rounded-xl border p-5 flex flex-col justify-between ${
                  intlHighlighted
                    ? 'border-[#4F46E5]/50 bg-[#EEF2FF]/35'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#334155] mb-3">
                    <CreditCard className="w-4 h-4 text-[#4F46E5]" />
                    <span>{t.intlTitle}</span>
                  </div>
                  <div className="font-display text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {intlPrice}
                    <span className="text-sm font-normal text-[#64748B]"> / mo</span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">{t.intlDesc}</p>
                </div>

                {intlIsPlaceholder ? (
                  <button
                    type="button"
                    onClick={() => onNotify(`${t.placeholderNotice} (Lemon Squeezy / Stripe)`)}
                    className={`mt-5 w-full h-10 flex items-center justify-center gap-1.5 rounded-lg text-white text-xs font-medium transition-colors whitespace-nowrap ${
                      intlHighlighted
                        ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                        : 'bg-[#1E293B] hover:bg-[#0F172A]'
                    }`}
                  >
                    <span>{t.intlCta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <a
                    href={APP_CONFIG.paymentUrlIntl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-5 w-full h-10 flex items-center justify-center gap-1.5 rounded-lg text-white text-xs font-medium transition-colors whitespace-nowrap ${
                      intlHighlighted
                        ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                        : 'bg-[#1E293B] hover:bg-[#0F172A]'
                    }`}
                  >
                    <span>{t.intlCta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Africa Mobile Money card */}
              <div
                className={`rounded-xl border p-5 flex flex-col justify-between ${
                  !intlHighlighted
                    ? 'border-[#4F46E5]/50 bg-[#EEF2FF]/35'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#334155] mb-3">
                    <Smartphone className="w-4 h-4 text-[#4F46E5]" />
                    <span>{t.africaTitle}</span>
                  </div>
                  <div className="font-display text-2xl font-semibold text-[#0F172A] tabular-nums">
                    12 000 FCFA
                    <span className="text-sm font-normal text-[#64748B]"> / mo</span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">{t.africaDesc}</p>
                </div>

                {africaIsPlaceholder ? (
                  <button
                    type="button"
                    onClick={() => onNotify(`${t.placeholderNotice} (Fapshi / Flutterwave)`)}
                    className={`mt-5 w-full h-10 flex items-center justify-center gap-1.5 rounded-lg text-white text-xs font-medium transition-colors whitespace-nowrap ${
                      !intlHighlighted
                        ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                        : 'bg-[#1E293B] hover:bg-[#0F172A]'
                    }`}
                  >
                    <span>{t.africaCta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <a
                    href={APP_CONFIG.paymentUrlAfrica}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-5 w-full h-10 flex items-center justify-center gap-1.5 rounded-lg text-white text-xs font-medium transition-colors whitespace-nowrap ${
                      !intlHighlighted
                        ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                        : 'bg-[#1E293B] hover:bg-[#0F172A]'
                    }`}
                  >
                    <span>{t.africaCta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <p className="mt-6 pt-5 border-t border-[#EEF2F6] text-xs text-[#64748B] text-center">
              {t.footerLine}
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
