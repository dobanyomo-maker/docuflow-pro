import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { motion } from 'framer-motion';
import {
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  REPORTING_CURRENCIES,
  SAMPLE_INVOICE_TEXTS,
  convertAmount,
  formatMoney,
} from '../lib/config';
import { exportInvoicesToCsv, exportInvoicesToXlsx } from '../lib/export';
import { TRANSLATIONS } from '../lib/i18n';
import type { ExtractedInvoice, ReportingCurrency, UiLang } from '../lib/types';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

interface InvoiceExtractorProps {
  lang: UiLang;
  invoices: ExtractedInvoice[];
  onInvoicesChange: (next: ExtractedInvoice[]) => void;
  onBatchComplete: (extracted: ExtractedInvoice[], label: string) => void;
  outOfCredits: boolean;
  onRequireUpgrade: () => void;
  onNotify: (msg: string) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export function InvoiceExtractor({
  lang,
  invoices,
  onInvoicesChange,
  onBatchComplete,
  outOfCredits,
  onRequireUpgrade,
  onNotify,
}: InvoiceExtractorProps) {
  const t = TRANSLATIONS[lang].invoices;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [rawText, setRawText] = useState('');
  const [dragging, setDragging] = useState(false);
  const [reportingCurrency, setReportingCurrency] = useState<ReportingCurrency>('ORIGINAL');
  const [extracting, setExtracting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const accepted: File[] = [];
    for (const file of Array.from(incoming)) {
      if (file.size > MAX_FILE_BYTES) {
        setError(`${t.fileTooLarge} ${file.name}`);
        continue;
      }
      if (
        file.type === 'application/pdf' ||
        file.type.startsWith('image/')
      ) {
        accepted.push(file);
      }
    }
    if (accepted.length > 0) {
      setError(null);
      setFiles((prev) => [...prev, ...accepted].slice(0, 10));
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const handleExtract = async () => {
    if (outOfCredits) {
      onRequireUpgrade();
      return;
    }

    const trimmedText = rawText.trim();
    if (files.length === 0 && !trimmedText) return;

    setError(null);
    setExtracting(true);
    const collected: ExtractedInvoice[] = [];

    try {
      if (files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setProgressText(`${i + 1} / ${files.length} — ${file.name}`);
          const fileBase64 = await fileToBase64(file);
          const resp = await fetch('/api/extract-invoice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileBase64,
              mimeType: file.type,
              fileName: file.name,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            throw new Error(data?.error || 'Extraction error');
          }
          const rows = (data.invoices || []) as Array<Omit<ExtractedInvoice, 'id'>>;
          for (const row of rows) {
            collected.push({
              ...row,
              id: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            });
          }
        }
      }

      if (trimmedText) {
        setProgressText(lang === 'fr' ? 'Analyse du texte…' : 'Analyzing text…');
        const resp = await fetch('/api/extract-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmedText,
            fileName: lang === 'fr' ? 'Texte collé' : 'Pasted text',
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'Extraction error');
        const rows = (data.invoices || []) as Array<Omit<ExtractedInvoice, 'id'>>;
        for (const row of rows) {
          collected.push({
            ...row,
            id: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          });
        }
      }

      if (collected.length > 0) {
        const merged = [...collected, ...invoices];
        onInvoicesChange(merged);
        onBatchComplete(
          collected,
          files.length > 0 ? files.map((f) => f.name).join(', ') : collected[0].vendorName || 'Facture',
        );
        setFiles([]);
        setRawText('');
        onNotify(`${collected.length} ${t.toastExtracted}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Extraction error');
    } finally {
      setExtracting(false);
      setProgressText('');
    }
  };

  const totals = useMemo(() => {
    if (reportingCurrency === 'ORIGINAL') {
      const currencies = new Set(invoices.map((i) => i.currency));
      const sameCurrency = currencies.size === 1 ? invoices[0].currency : null;
      return {
        currency: sameCurrency,
        ht: sameCurrency ? invoices.reduce((s, i) => s + i.amountHT, 0) : 0,
        tax: sameCurrency ? invoices.reduce((s, i) => s + i.taxAmount, 0) : 0,
        ttc: sameCurrency ? invoices.reduce((s, i) => s + i.amountTTC, 0) : 0,
      };
    }
    return {
      currency: reportingCurrency,
      ht: invoices.reduce((s, i) => s + convertAmount(i.amountHT, i.currency, reportingCurrency), 0),
      tax: invoices.reduce((s, i) => s + convertAmount(i.taxAmount, i.currency, reportingCurrency), 0),
      ttc: invoices.reduce((s, i) => s + convertAmount(i.amountTTC, i.currency, reportingCurrency), 0),
    };
  }, [invoices, reportingCurrency]);

  const handleExportXlsx = () => {
    if (invoices.length === 0) return;
    exportInvoicesToXlsx(invoices, reportingCurrency);
    onNotify(t.toastXlsx);
  };

  const handleExportCsv = () => {
    if (invoices.length === 0) return;
    exportInvoicesToCsv(invoices, reportingCurrency);
    onNotify(t.toastCsv);
  };

  const canRun = files.length > 0 || rawText.trim().length > 10;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      className="grid lg:grid-cols-12 gap-7 items-start"
    >
      {/* LEFT: Upload & Raw text */}
      <section className="lg:col-span-4 space-y-5">
        <div className="surface-card rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#0F172A]">
              {t.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{t.subtitle}</p>
          </div>

          {/* Drag & drop area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`rounded-xl border border-dashed p-5 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-[#4F46E5] bg-[#EEF2FF]/70'
                : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-[#F1F5F9]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center mx-auto mb-3 text-[#4F46E5]">
              <Upload className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-[#0F172A]">{t.dropTitle}</p>
            <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">{t.dropSub}</p>
          </div>

          {/* Selected files list */}
          {files.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span className="tabular-nums">
                  {files.length} {t.selectedFiles}
                </span>
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="hover:text-[#B91C1C] transition-colors"
                >
                  {t.clearFiles}
                </button>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#EEF2F6] text-xs text-[#334155]"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 truncate">
                      <FileText className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                      <span className="truncate">{file.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={t.clearFiles}
                      className="text-[#94A3B8] hover:text-[#B91C1C]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Raw text paste */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="invoice-raw-text" className="text-xs font-medium text-[#334155]">
                {t.orPaste}
              </label>
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_INVOICE_TEXTS[lang])}
                className="text-[11px] font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                {t.loadSample}
              </button>
            </div>
            <textarea
              id="invoice-raw-text"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={t.pastePlaceholder}
              className="w-full p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] leading-relaxed font-mono resize-y placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4F46E5] transition-colors"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 leading-relaxed"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={extracting || (!outOfCredits && !canRun)}
            onClick={handleExtract}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_20px_-10px_rgba(79,70,229,0.55)]"
          >
            {extracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="truncate">{progressText || t.extracting}</span>
              </>
            ) : outOfCredits ? (
              <span>{TRANSLATIONS[lang].dashboard.outOfCredits}</span>
            ) : (
              <>
                <FileSpreadsheet className="w-4 h-4" />
                <span>{t.extractBtn}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* RIGHT: Structured Table & Excel Export */}
      <section className="lg:col-span-8 space-y-4">
        <div className="surface-card rounded-2xl overflow-hidden">
          {/* Toolbar */}
          <div className="p-5 border-b border-[#EEF2F6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="reporting-currency" className="text-xs font-medium text-[#475569]">
                {t.reportingLabel}
              </label>
              <select
                id="reporting-currency"
                value={reportingCurrency}
                onChange={(e) => setReportingCurrency(e.target.value as ReportingCurrency)}
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:bg-white focus:border-[#4F46E5]"
              >
                {REPORTING_CURRENCIES.map((cur) => (
                  <option key={cur.id} value={cur.id}>
                    {lang === 'fr' ? cur.labelFr : cur.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {invoices.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportXlsx}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t.exportXlsx}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#334155] text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <span>{t.exportCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onInvoicesChange([])}
                  aria-label={t.clearTable}
                  title={t.clearTable}
                  className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FEF2F2] text-[#64748B] hover:text-[#B91C1C] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {invoices.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center mx-auto mb-4">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">{t.emptyTitle}</h3>
              <p className="text-sm text-[#64748B] mt-2 max-w-md mx-auto leading-relaxed">
                {t.emptySub}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-medium text-[#64748B]">
                      <th className="py-3 px-4">{t.cols.vendor}</th>
                      <th className="py-3 px-3">{t.cols.taxId}</th>
                      <th className="py-3 px-3">{t.cols.number}</th>
                      <th className="py-3 px-3">{t.cols.issueDate}</th>
                      <th className="py-3 px-3">{t.cols.dueDate}</th>
                      <th className="py-3 px-3 text-right">{t.cols.ht}</th>
                      <th className="py-3 px-3 text-right">{t.cols.tax}</th>
                      <th className="py-3 px-3 text-right">{t.cols.ttc}</th>
                      {reportingCurrency !== 'ORIGINAL' && (
                        <th className="py-3 px-3 text-right text-[#4F46E5]">
                          {t.cols.converted} ({reportingCurrency})
                        </th>
                      )}
                      <th className="py-3 px-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F6] text-[12.5px]">
                    {invoices.map((inv) => {
                      const converted = convertAmount(inv.amountTTC, inv.currency, reportingCurrency);
                      return (
                        <tr key={inv.id} className="hover:bg-[#F8FAFC]/70 transition-colors">
                          <td className="py-3 px-4 font-medium text-[#0F172A]">
                            <div>{inv.vendorName || '—'}</div>
                            {inv.sourceFile && (
                              <div className="text-[11px] font-normal text-[#94A3B8] truncate max-w-[160px]">
                                {inv.sourceFile}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11.5px] text-[#475569]">
                            {inv.taxId || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11.5px] text-[#334155]">
                            {inv.invoiceNumber || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11.5px] text-[#475569] tabular-nums whitespace-nowrap">
                            {inv.issueDate || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11.5px] text-[#64748B] tabular-nums whitespace-nowrap">
                            {inv.dueDate || '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                            {formatMoney(inv.amountHT, inv.currency, lang)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                            {formatMoney(inv.taxAmount, inv.currency, lang)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#0F172A] whitespace-nowrap">
                            {formatMoney(inv.amountTTC, inv.currency, lang)}
                          </td>
                          {reportingCurrency !== 'ORIGINAL' && (
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#4F46E5] whitespace-nowrap">
                              {formatMoney(converted, reportingCurrency, lang)}
                            </td>
                          )}
                          <td className="py-3 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => onInvoicesChange(invoices.filter((r) => r.id !== inv.id))}
                              aria-label={t.removeRow}
                              className="p-1 rounded text-[#94A3B8] hover:text-[#B91C1C] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {totals.currency && (
                    <tfoot>
                      <tr className="bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs font-semibold text-[#0F172A]">
                        <td colSpan={5} className="py-3 px-4">
                          {t.totals} ({invoices.length})
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatMoney(totals.ht, totals.currency, lang)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatMoney(totals.tax, totals.currency, lang)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatMoney(totals.ttc, totals.currency, lang)}
                        </td>
                        {reportingCurrency !== 'ORIGINAL' && (
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4F46E5] whitespace-nowrap">
                            {formatMoney(totals.ttc, reportingCurrency, lang)}
                          </td>
                        )}
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {reportingCurrency !== 'ORIGINAL' && (
                <div className="px-5 py-2.5 border-t border-[#EEF2F6] bg-[#F8FAFC]/50 text-[11px] text-[#64748B]">
                  {t.fxNote}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </motion.div>
  );
}
