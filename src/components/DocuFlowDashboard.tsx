import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  FileSpreadsheet,
  LogOut,
  Scale,
  Trash2,
} from 'lucide-react';
import { TRANSLATIONS } from '../lib/i18n';
import { InvoiceExtractor } from './InvoiceExtractor';
import { ContractGenerator } from './ContractGenerator';
import type {
  ContractFormValues,
  DocumentHistoryRecord,
  ExtractedInvoice,
  ToolTab,
  UiLang,
  UserProfile,
} from '../lib/types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface DocuFlowDashboardProps {
  lang: UiLang;
  user: UserProfile;
  activeTab: ToolTab;
  onTabChange: (tab: ToolTab) => void;
  invoices: ExtractedInvoice[];
  onInvoicesChange: (next: ExtractedInvoice[]) => void;
  onInvoiceBatchComplete: (extracted: ExtractedInvoice[], label: string) => void;
  contractForm: ContractFormValues;
  onContractFormChange: (next: ContractFormValues) => void;
  contractText: string;
  onContractGenerated: (text: string, meta: ContractFormValues) => void;
  history: DocumentHistoryRecord[];
  onRestoreHistory: (record: DocumentHistoryRecord) => void;
  onDeleteHistory: (id: string) => void;
  onCopyText: (text: string, toastMsg: string) => void;
  onOpenUpgrade: () => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
}

export function DocuFlowDashboard({
  lang,
  user,
  activeTab,
  onTabChange,
  invoices,
  onInvoicesChange,
  onInvoiceBatchComplete,
  contractForm,
  onContractFormChange,
  contractText,
  onContractGenerated,
  history,
  onRestoreHistory,
  onDeleteHistory,
  onCopyText,
  onOpenUpgrade,
  onSignOut,
  onNotify,
}: DocuFlowDashboardProps) {
  const t = TRANSLATIONS[lang].dashboard;
  const th = TRANSLATIONS[lang].history;

  const outOfCredits = user.plan === 'free' && user.creditsRemaining <= 0;
  const creditsPct =
    user.plan === 'pro'
      ? 100
      : Math.min(100, Math.round((user.creditsRemaining / Math.max(1, user.creditsTotal)) * 100));

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-US', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));

  return (
    <main className="soft-ambient-bg min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 lg:py-10 space-y-7">
        {/* Workspace header bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-[#E2E8F0]">
          {/* Tab switcher */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#EEF2F6] self-start">
            {([
              { id: 'invoices', label: t.tabInvoices, icon: FileSpreadsheet },
              { id: 'contracts', label: t.tabContracts, icon: Scale },
              { id: 'history', label: `${t.tabHistory}${history.length > 0 ? ` · ${history.length}` : ''}`, icon: Clock },
            ] as const).map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`relative z-10 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="docuflow-main-tab"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="absolute inset-0 bg-white rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.06)] -z-10"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Credits + Upgrade + Sign out */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 min-w-[160px]">
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#475569]">{t.creditsLabel}</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {user.plan === 'pro'
                      ? t.unlimited
                      : `${user.creditsRemaining} / ${user.creditsTotal}`}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      outOfCredits ? 'bg-[#DC2626]' : 'bg-[#4F46E5]'
                    }`}
                    style={{ width: `${creditsPct}%` }}
                  />
                </div>
              </div>
            </div>

            {user.plan !== 'pro' && (
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <span>{t.upgradeBtn}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>

        {/* Active tool view */}
        <AnimatePresence mode="wait">
          {activeTab === 'invoices' && (
            <InvoiceExtractor
              key="tool-invoices"
              lang={lang}
              invoices={invoices}
              onInvoicesChange={onInvoicesChange}
              onBatchComplete={onInvoiceBatchComplete}
              outOfCredits={outOfCredits}
              onRequireUpgrade={onOpenUpgrade}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'contracts' && (
            <ContractGenerator
              key="tool-contracts"
              lang={lang}
              form={contractForm}
              onFormChange={onContractFormChange}
              contractText={contractText}
              onContractGenerated={onContractGenerated}
              outOfCredits={outOfCredits}
              onRequireUpgrade={onOpenUpgrade}
              onCopyText={onCopyText}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'history' && (
            <motion.section
              key="tool-history"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                  {th.title}
                </h2>
                <p className="text-sm text-[#64748B] mt-1">{th.subtitle}</p>
              </div>

              {history.length === 0 ? (
                <div className="surface-card rounded-2xl py-16 px-6 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center mx-auto mb-4">
                    <Clock className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                    {th.emptyTitle}
                  </h3>
                  <p className="text-sm text-[#64748B] mt-2 max-w-md mx-auto leading-relaxed">
                    {th.emptySub}
                  </p>
                </div>
              ) : (
                <div className="surface-card rounded-2xl divide-y divide-[#EEF2F6]">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                          {item.kind === 'invoice_batch' ? (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-[#4F46E5]" />
                          ) : (
                            <Scale className="w-3.5 h-3.5 text-[#4F46E5]" />
                          )}
                          <span>
                            {item.kind === 'invoice_batch' ? th.kindInvoice : th.kindContract}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatDate(item.createdAt)}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-[#64748B] mt-0.5 truncate">{item.subtitle}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRestoreHistory(item)}
                          className="h-8 px-3.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] transition-colors whitespace-nowrap"
                        >
                          {th.openBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistory(item.id)}
                          aria-label={th.deleteBtn}
                          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
