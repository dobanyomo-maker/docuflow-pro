import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { APP_CONFIG, ASSET_IMAGES, isPlaceholderUrl } from '../lib/config';
import { TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';
import type { RegionalPricing, ToolTab, UiLang, UserProfile } from '../lib/types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface LandingPageProps {
  lang: UiLang;
  user: UserProfile | null;
  pricing: RegionalPricing;
  onStartFree: () => void;
  onSignIn: () => void;
  onOpenWorkspace: (tab?: ToolTab) => void;
  onOpenUpgrade: () => void;
}

export function LandingPage({
  lang,
  user,
  pricing,
  onStartFree,
  onSignIn,
  onOpenWorkspace,
  onOpenUpgrade,
}: LandingPageProps) {
  const t = TRANSLATIONS[lang];
  const intlHighlighted = pricing.highlightedPayment === 'intl';

  return (
    <main className="soft-ambient-bg">
      {/* ======================= HERO ======================= */}
      <section className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs font-medium text-[#4F46E5] mb-4 tracking-wide">
              {t.hero.eyebrow}
            </p>

            <h1
              className="font-display font-semibold text-[#0F172A] tracking-[-0.03em] leading-[1.08]"
              style={{
                fontSize: 'clamp(2.2rem, 3.8vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              {t.hero.title}
            </h1>

            <p className="mt-6 text-[16px] sm:text-[17px] text-[#475569] leading-[1.68] max-w-[54ch]">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => (user ? onOpenWorkspace('invoices') : onStartFree())}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium transition-all shadow-[0_10px_24px_-10px_rgba(79,70,229,0.55)] whitespace-nowrap"
              >
                <span>{user ? t.hero.ctaOpen : t.hero.ctaPrimary}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center justify-center h-12 px-3 text-sm font-medium text-[#334155] hover:text-[#0F172A] transition-colors whitespace-nowrap"
                >
                  {t.hero.ctaExisting}
                </button>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
              <span>{t.hero.trust1}</span>
              <span aria-hidden="true">·</span>
              <span>{t.hero.trust2}</span>
              <span aria-hidden="true">·</span>
              <span>{t.hero.trust3}</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT, delay: 0.06 }}
            className="lg:col-span-6 flex"
          >
            <div className="relative w-full overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#E2E8F0]/50 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.16)] min-h-[290px] sm:min-h-[380px] lg:min-h-[440px]">
              <SafeImage
                src={ASSET_IMAGES.heroDesk}
                alt="Minimalist executive workspace with laptop and crisp legal documents"
                className="w-full h-full object-cover"
                fallbackLabel="DocuFlow Pro"
              />
            </div>
          </motion.div>
        </div>

        {/* Clean 3-column summary row */}
        <div className="mt-14 pt-8 border-t border-[#E2E8F0] grid sm:grid-cols-3 gap-8">
          <div>
            <p className="font-display text-2xl font-semibold text-[#0F172A]">{t.hero.stat1Value}</p>
            <p className="text-sm text-[#475569] mt-1 leading-relaxed">{t.hero.stat1Label}</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#0F172A]">{t.hero.stat2Value}</p>
            <p className="text-sm text-[#475569] mt-1 leading-relaxed">{t.hero.stat2Label}</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#0F172A]">{t.hero.stat3Value}</p>
            <p className="text-sm text-[#475569] mt-1 leading-relaxed">{t.hero.stat3Label}</p>
          </div>
        </div>
      </section>

      {/* ======================= TWO CORE TOOLS ======================= */}
      <section
        id="outils"
        className="max-w-[1240px] mx-auto px-5 sm:px-8 py-20 lg:py-28 border-t border-[#EEF2F6]"
      >
        <div className="max-w-2xl mb-16">
          <p className="text-xs font-medium text-[#4F46E5] mb-3">{t.toolsSection.eyebrow}</p>
          <h2
            className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]"
            style={{ textWrap: 'balance' }}
          >
            {t.toolsSection.title}
          </h2>
        </div>

        <div className="space-y-20">
          {/* Tool A */}
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="lg:col-span-6 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#EEF2F6] min-h-[280px]"
            >
              <SafeImage
                src={ASSET_IMAGES.invoiceFlow}
                alt="Clean structured paper documents on minimalist stone surface"
                className="w-full h-full object-cover"
                fallbackLabel="Invoices to Excel"
              />
            </motion.div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#4F46E5] mb-2">{t.toolsSection.toolALabel}</p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                {t.toolsSection.toolATitle}
              </h3>
              <p className="text-[15px] text-[#475569] leading-[1.7] mt-4">
                {t.toolsSection.toolADesc}
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#334155]">
                {t.toolsSection.toolABullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={2.2} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => (user ? onOpenWorkspace('invoices') : onStartFree())}
                className="mt-7 inline-flex items-center gap-2 self-start text-sm font-medium text-[#4F46E5] hover:text-[#4338CA] transition-colors"
              >
                <span>{t.dashboard.tabInvoices}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tool B */}
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center order-2 lg:order-1">
              <p className="text-xs font-medium text-[#4F46E5] mb-2">{t.toolsSection.toolBLabel}</p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                {t.toolsSection.toolBTitle}
              </h3>
              <p className="text-[15px] text-[#475569] leading-[1.7] mt-4">
                {t.toolsSection.toolBDesc}
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#334155]">
                {t.toolsSection.toolBBullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={2.2} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => (user ? onOpenWorkspace('contracts') : onStartFree())}
                className="mt-7 inline-flex items-center gap-2 self-start text-sm font-medium text-[#4F46E5] hover:text-[#4338CA] transition-colors"
              >
                <span>{t.dashboard.tabContracts}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="lg:col-span-6 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#EEF2F6] min-h-[280px] order-1 lg:order-2"
            >
              <SafeImage
                src={ASSET_IMAGES.legalGlobal}
                alt="International professionals reviewing a commercial contract together"
                className="w-full h-full object-cover"
                fallbackLabel="Legal Contracts"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ======================= TESTIMONIALS ======================= */}
      <section className="max-w-[1240px] mx-auto px-5 sm:px-8 py-20 lg:py-24 border-t border-[#EEF2F6]">
        <div className="max-w-xl mb-12">
          <p className="text-xs font-medium text-[#4F46E5] mb-3">{t.proofSection.eyebrow}</p>
          <h2
            className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]"
            style={{ textWrap: 'balance' }}
          >
            {t.proofSection.title}
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <blockquote className="surface-card rounded-2xl p-7">
            <p className="text-[15px] text-[#334155] leading-[1.7]">{t.proofSection.q1}</p>
            <footer className="flex items-center gap-3 mt-6 pt-5 border-t border-[#EEF2F6]">
              <SafeImage
                src={ASSET_IMAGES.avatarAmina}
                alt={t.proofSection.q1Name}
                className="w-10 h-10 rounded-full object-cover shrink-0"
              />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{t.proofSection.q1Name}</p>
                <p className="text-xs text-[#64748B]">{t.proofSection.q1Role}</p>
              </div>
            </footer>
          </blockquote>

          <blockquote className="surface-card rounded-2xl p-7">
            <p className="text-[15px] text-[#334155] leading-[1.7]">{t.proofSection.q2}</p>
            <footer className="flex items-center gap-3 mt-6 pt-5 border-t border-[#EEF2F6]">
              <SafeImage
                src={ASSET_IMAGES.avatarLucas}
                alt={t.proofSection.q2Name}
                className="w-10 h-10 rounded-full object-cover shrink-0"
              />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{t.proofSection.q2Name}</p>
                <p className="text-xs text-[#64748B]">{t.proofSection.q2Role}</p>
              </div>
            </footer>
          </blockquote>
        </div>
      </section>

      {/* ======================= ADAPTIVE REGIONAL PRICING ======================= */}
      <section
        id="tarifs"
        className="max-w-[1240px] mx-auto px-5 sm:px-8 py-20 lg:py-28 border-t border-[#EEF2F6]"
      >
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#4F46E5] mb-3">{t.pricing.eyebrow}</p>
          <h2
            className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-[#0F172A]"
            style={{ textWrap: 'balance' }}
          >
            {t.pricing.title}
          </h2>
          <p className="text-xs text-[#64748B] mt-3 tabular-nums">
            {t.pricing.detectedNote} <span className="font-medium text-[#334155]">{pricing.timezone}</span>
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 items-stretch max-w-[940px]">
          {/* Free */}
          <div className="surface-card rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#64748B]">{t.pricing.freeLabel}</p>
              <h3 className="font-display text-xl font-semibold text-[#0F172A] mt-1">
                {t.pricing.freeTitle}
              </h3>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold text-[#0F172A] tabular-nums">
                  {t.pricing.freePrice} {pricing.currencyCode === 'XAF' ? 'FCFA' : pricing.currencyCode === 'EUR' ? '€' : '$'}
                </span>
                <span className="text-sm text-[#64748B]">{t.pricing.freePeriod}</span>
              </div>

              <ul className="mt-7 space-y-3 text-sm text-[#475569]">
                {t.pricing.freeFeatures.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={2.2} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => (user ? onOpenWorkspace('invoices') : onStartFree())}
              className="mt-8 w-full h-11 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-medium transition-colors"
            >
              {user ? t.nav.openApp : t.pricing.freeCta}
            </button>
          </div>

          {/* Pro */}
          <div className="rounded-2xl border border-[#4F46E5]/35 bg-white p-8 flex flex-col justify-between shadow-[0_20px_50px_-24px_rgba(79,70,229,0.22)]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#4F46E5]">{t.pricing.proLabel}</p>
                <span className="text-xs text-[#64748B]">{t.pricing.proTag}</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-[#0F172A] mt-1">
                {t.pricing.proTitle}
              </h3>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold text-[#0F172A] tabular-nums">
                  {pricing.priceDisplay}
                </span>
                <span className="text-sm text-[#64748B]">{t.pricing.proPerMonth}</span>
              </div>
              <p className="text-xs text-[#4F46E5] font-medium mt-1.5">{t.pricing.recommended}</p>

              <ul className="mt-6 space-y-3 text-sm text-[#475569]">
                {t.pricing.proFeatures.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={2.2} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 space-y-2.5">
              {/* Highlighted payment first based on detected region */}
              {intlHighlighted ? (
                <>
                  <PaymentActionButton
                    href={APP_CONFIG.paymentUrlIntl}
                    label={t.pricing.payIntl}
                    sub={t.pricing.payIntlSub}
                    primary
                    onFallback={onOpenUpgrade}
                  />
                  <PaymentActionButton
                    href={APP_CONFIG.paymentUrlAfrica}
                    label={t.pricing.payAfrica}
                    sub={t.pricing.payAfricaSub}
                    onFallback={onOpenUpgrade}
                  />
                </>
              ) : (
                <>
                  <PaymentActionButton
                    href={APP_CONFIG.paymentUrlAfrica}
                    label={t.pricing.payAfrica}
                    sub={t.pricing.payAfricaSub}
                    primary
                    onFallback={onOpenUpgrade}
                  />
                  <PaymentActionButton
                    href={APP_CONFIG.paymentUrlIntl}
                    label={t.pricing.payIntl}
                    sub={t.pricing.payIntlSub}
                    onFallback={onOpenUpgrade}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ======================= FOOTER ======================= */}
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <p className="font-display text-lg font-semibold tracking-tight text-[#0F172A]">
              {t.brand}
            </p>
            <p className="text-sm text-[#64748B] mt-1">{t.footer.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-[#475569]">
            <a href="#outils" className="hover:text-[#0F172A] transition-colors">
              {t.nav.tools}
            </a>
            <a href="#tarifs" className="hover:text-[#0F172A] transition-colors">
              {t.nav.pricing}
            </a>
            <button
              type="button"
              onClick={() => (user ? onOpenWorkspace('invoices') : onStartFree())}
              className="text-[#4F46E5] font-medium hover:text-[#4338CA]"
            >
              {t.nav.dashboard}
            </button>
          </div>
        </div>
        <div className="border-t border-[#EEF2F6]">
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
            <span>© {new Date().getFullYear()} DocuFlow Pro. {t.footer.rights}</span>
            <span>{t.footer.payments}</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function PaymentActionButton({
  href,
  label,
  sub,
  primary = false,
  onFallback,
}: {
  href: string;
  label: string;
  sub: string;
  primary?: boolean;
  onFallback: () => void;
}) {
  const cls = `w-full px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
    primary
      ? 'bg-[#4F46E5] hover:bg-[#4338CA] text-white'
      : 'bg-[#F8FAFC] hover:bg-[#EEF2F6] text-[#0F172A] border border-[#E2E8F0]'
  }`;

  const inner = (
    <>
      <span className="min-w-0">
        <span className="block text-xs font-semibold">{label}</span>
        <span className={`block text-[11px] mt-0.5 ${primary ? 'text-white/80' : 'text-[#64748B]'}`}>
          {sub}
        </span>
      </span>
      <ArrowUpRight className="w-4 h-4 shrink-0" />
    </>
  );

  if (isPlaceholderUrl(href)) {
    return (
      <button type="button" onClick={onFallback} className={cls}>
        {inner}
      </button>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  );
}
