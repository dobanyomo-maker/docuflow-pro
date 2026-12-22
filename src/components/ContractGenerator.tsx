import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, Loader2, Scale } from 'lucide-react';
import { CONTRACT_TYPES, JURISDICTIONS } from '../lib/config';
import { downloadContractFile } from '../lib/export';
import { TRANSLATIONS } from '../lib/i18n';
import type { ContractFormValues, JurisdictionId, UiLang } from '../lib/types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface ContractGeneratorProps {
  lang: UiLang;
  form: ContractFormValues;
  onFormChange: (next: ContractFormValues) => void;
  contractText: string;
  onContractGenerated: (text: string, meta: ContractFormValues) => void;
  outOfCredits: boolean;
  onRequireUpgrade: () => void;
  onCopyText: (text: string, toastMsg: string) => void;
  onNotify: (msg: string) => void;
}

const CURRENCY_CHOICES = ['EUR', 'USD', 'XAF', 'XOF', 'GBP', 'CAD', 'NGN'];

export function ContractGenerator({
  lang,
  form,
  onFormChange,
  contractText,
  onContractGenerated,
  outOfCredits,
  onRequireUpgrade,
  onCopyText,
  onNotify,
}: ContractGeneratorProps) {
  const t = TRANSLATIONS[lang].contracts;
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleJurisdictionChange = (jurisdictionId: JurisdictionId) => {
    const match = JURISDICTIONS.find((j) => j.id === jurisdictionId);
    onFormChange({
      ...form,
      jurisdiction: jurisdictionId,
      currency: match?.defaultCurrency || form.currency,
    });
  };

  const handleGenerate = async () => {
    if (outOfCredits) {
      onRequireUpgrade();
      return;
    }

    if (!form.providerName.trim() || !form.clientName.trim() || !form.mission.trim()) {
      setError(
        lang === 'fr'
          ? 'Veuillez renseigner le prestataire, le client et la description de la mission.'
          : 'Please enter provider name, client name, and scope of work.',
      );
      return;
    }

    setError(null);
    setGenerating(true);

    try {
      const typeObj = CONTRACT_TYPES.find((c) => c.id === form.contractType);
      const jurObj = JURISDICTIONS.find((j) => j.id === form.jurisdiction);

      const resp = await fetch('/api/generate-contract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractType: form.contractLanguage === 'fr' ? typeObj?.fr : typeObj?.en,
          jurisdiction: form.contractLanguage === 'fr' ? jurObj?.fr : jurObj?.en,
          providerName: form.providerName.trim(),
          clientName: form.clientName.trim(),
          amount: form.amount.trim(),
          currency: form.currency,
          duration: form.duration.trim(),
          mission: form.mission.trim(),
          contractLanguage: form.contractLanguage,
          isInternational: form.isInternational,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Contract generation failed');
      }

      onContractGenerated(data.contract as string, form);
      onNotify(t.toastGenerated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!contractText) return;
    onCopyText(contractText, t.toastCopied);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = (format: 'doc' | 'txt') => {
    if (!contractText) return;
    const typeLabel = CONTRACT_TYPES.find((c) => c.id === form.contractType)?.[lang] || 'Contrat';
    downloadContractFile(contractText, `${typeLabel}_${form.clientName || 'Client'}`, format);
    onNotify(format === 'doc' ? t.toastDownloadedDoc : t.toastDownloadedTxt);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      className="grid lg:grid-cols-12 gap-7 items-start"
    >
      {/* LEFT: Contract Builder Form */}
      <section className="lg:col-span-5 space-y-5">
        <div className="surface-card rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#0F172A]">
              {t.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{t.subtitle}</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="contract-type" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.typeLabel}
              </label>
              <select
                id="contract-type"
                value={form.contractType}
                onChange={(e) =>
                  onFormChange({
                    ...form,
                    contractType: e.target.value as ContractFormValues['contractType'],
                  })
                }
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:bg-white focus:border-[#4F46E5]"
              >
                {CONTRACT_TYPES.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="contract-jurisdiction" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.jurisdictionLabel}
              </label>
              <select
                id="contract-jurisdiction"
                value={form.jurisdiction}
                onChange={(e) => handleJurisdictionChange(e.target.value as JurisdictionId)}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:bg-white focus:border-[#4F46E5]"
              >
                {JURISDICTIONS.map((jur) => (
                  <option key={jur.id} value={jur.id}>
                    {jur[lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="contract-provider" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.providerLabel}
              </label>
              <input
                id="contract-provider"
                type="text"
                value={form.providerName}
                onChange={(e) => onFormChange({ ...form, providerName: e.target.value })}
                placeholder={t.providerPlaceholder}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label htmlFor="contract-client" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.clientLabel}
              </label>
              <input
                id="contract-client"
                type="text"
                value={form.clientName}
                onChange={(e) => onFormChange({ ...form, clientName: e.target.value })}
                placeholder={t.clientPlaceholder}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="contract-amount" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.amountLabel}
              </label>
              <input
                id="contract-amount"
                type="text"
                value={form.amount}
                onChange={(e) => onFormChange({ ...form, amount: e.target.value })}
                placeholder={t.amountPlaceholder}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] tabular-nums placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label htmlFor="contract-currency" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.currencyLabel}
              </label>
              <select
                id="contract-currency"
                value={form.currency}
                onChange={(e) => onFormChange({ ...form, currency: e.target.value })}
                className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:bg-white focus:border-[#4F46E5]"
              >
                {CURRENCY_CHOICES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="contract-duration" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.durationLabel}
              </label>
              <input
                id="contract-duration"
                type="text"
                value={form.duration}
                onChange={(e) => onFormChange({ ...form, duration: e.target.value })}
                placeholder={t.durationPlaceholder}
                className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5]"
              />
            </div>
          </div>

          {/* Contract language selector */}
          <div>
            <p className="text-xs font-medium text-[#334155] mb-1.5">{t.languageLabel}</p>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F1F5F9]">
              {(['fr', 'en'] as const).map((code) => {
                const active = form.contractLanguage === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onFormChange({ ...form, contractLanguage: code })}
                    className={`relative z-10 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="contract-lang-pill"
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute inset-0 bg-white rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.06)] -z-10"
                      />
                    )}
                    {code === 'fr' ? 'Français' : 'English'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mission */}
          <div>
            <label htmlFor="contract-mission" className="block text-xs font-medium text-[#334155] mb-1.5">
              {t.missionLabel}
            </label>
            <textarea
              id="contract-mission"
              rows={4}
              value={form.mission}
              onChange={(e) => onFormChange({ ...form, mission: e.target.value })}
              placeholder={t.missionPlaceholder}
              className="w-full p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] leading-relaxed resize-y placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5]"
            />
          </div>

          {/* International / Cross-border checkbox */}
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] cursor-pointer transition-colors">
            <input
              type="checkbox"
              checked={form.isInternational}
              onChange={(e) => onFormChange({ ...form, isInternational: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>
              <span className="block text-xs font-semibold text-[#0F172A]">
                {t.internationalLabel}
              </span>
              <span className="block text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                {t.internationalHint}
              </span>
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium transition-colors disabled:opacity-50 shadow-[0_8px_20px_-10px_rgba(79,70,229,0.55)]"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.generating}</span>
              </>
            ) : outOfCredits ? (
              <span>{TRANSLATIONS[lang].dashboard.outOfCredits}</span>
            ) : (
              <>
                <Scale className="w-4 h-4" />
                <span>{t.generateBtn}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* RIGHT: Contract Preview & Download */}
      <section className="lg:col-span-7">
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EEF2F6] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#64748B]">
              {CONTRACT_TYPES.find((c) => c.id === form.contractType)?.[lang]} ·{' '}
              {JURISDICTIONS.find((j) => j.id === form.jurisdiction)?.[lang]}
            </div>

            {contractText && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t.copyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('doc')}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.downloadDoc}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('txt')}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition-colors whitespace-nowrap"
                >
                  <span>{t.downloadTxt}</span>
                </button>
              </div>
            )}
          </div>

          {generating ? (
            <div className="p-8 space-y-4 animate-pulse">
              <div className="h-5 w-1/2 rounded bg-[#E2E8F0]" />
              <div className="h-3 w-full rounded bg-[#F1F5F9]" />
              <div className="h-3 w-11/12 rounded bg-[#F1F5F9]" />
              <div className="h-3 w-4/5 rounded bg-[#F1F5F9]" />
              <div className="pt-4 h-4 w-1/3 rounded bg-[#E2E8F0]" />
              <div className="h-3 w-full rounded bg-[#F1F5F9]" />
              <div className="h-3 w-5/6 rounded bg-[#F1F5F9]" />
            </div>
          ) : !contractText ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center mx-auto mb-4">
                <Scale className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">{t.emptyTitle}</h3>
              <p className="text-sm text-[#64748B] mt-2 max-w-md mx-auto leading-relaxed">
                {t.emptySub}
              </p>
            </div>
          ) : (
            <>
              <div className="p-7 sm:p-9 max-h-[680px] overflow-y-auto bg-white">
                <pre className="whitespace-pre-wrap font-sans text-[13.5px] leading-[1.75] text-[#1E293B]">
                  {contractText}
                </pre>
              </div>
              <div className="px-6 py-3 border-t border-[#EEF2F6] bg-[#F8FAFC] text-[11px] text-[#64748B] leading-relaxed">
                {t.disclaimer}
              </div>
            </>
          )}
        </div>
      </section>
    </motion.div>
  );
}
