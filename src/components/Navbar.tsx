import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { TRANSLATIONS } from '../lib/i18n';
import type { ToolTab, UiLang, UserProfile } from '../lib/types';

interface NavbarProps {
  lang: UiLang;
  onLangChange: (lang: UiLang) => void;
  user: UserProfile | null;
  view: 'landing' | 'workspace';
  onGoHome: () => void;
  onOpenWorkspace: (tab?: ToolTab) => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export function Navbar({
  lang,
  onLangChange,
  user,
  view,
  onGoHome,
  onOpenWorkspace,
  onOpenAuth,
}: NavbarProps) {
  const t = TRANSLATIONS[lang];
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const jumpTo = (id: string) => {
    setMobileOpen(false);
    if (view !== 'landing') {
      onGoHome();
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 100);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-[#F8FAFC]/90 backdrop-blur-md border-b border-[#E2E8F0]'
          : 'bg-[#F8FAFC]/65 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="font-display text-[17px] font-semibold tracking-[-0.025em] text-[#0F172A] whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
        >
          {t.brand}
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm text-[#475569]" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => jumpTo('outils')}
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.tools}
          </button>
          <button
            type="button"
            onClick={() => jumpTo('tarifs')}
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.pricing}
          </button>
          <button
            type="button"
            onClick={() => (user ? onOpenWorkspace('invoices') : onOpenAuth('signup'))}
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.dashboard}
          </button>
        </nav>

        {/* Zone 3: Language toggle + 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="inline-flex p-0.5 rounded-lg bg-[#EEF2F6] border border-[#E2E8F0]"
            role="group"
            aria-label="Interface language"
          >
            {(['fr', 'en'] as const).map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onLangChange(code)}
                  className={`px-2 py-1 text-[11px] font-semibold uppercase rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => (user ? onOpenWorkspace('invoices') : onOpenAuth('signup'))}
            className="hidden sm:inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {user ? t.nav.openApp : t.nav.tryFree}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-lg text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="md:hidden border-b border-[#E2E8F0] bg-white px-5 py-4 space-y-2"
          >
            <button
              type="button"
              onClick={() => jumpTo('outils')}
              className="block w-full text-left py-2 text-sm text-[#334155]"
            >
              {t.nav.tools}
            </button>
            <button
              type="button"
              onClick={() => jumpTo('tarifs')}
              className="block w-full text-left py-2 text-sm text-[#334155]"
            >
              {t.nav.pricing}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                user ? onOpenWorkspace('invoices') : onOpenAuth('signup');
              }}
              className="block w-full text-left py-2 text-sm text-[#334155]"
            >
              {t.nav.dashboard}
            </button>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  user ? onOpenWorkspace('invoices') : onOpenAuth('signup');
                }}
                className="w-full h-10 rounded-xl bg-[#1E293B] text-white text-sm font-medium"
              >
                {user ? t.nav.openApp : t.nav.tryFree}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
