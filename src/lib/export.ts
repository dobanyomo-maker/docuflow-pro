import * as XLSX from 'xlsx';
import { convertAmount } from './config';
import type { ExtractedInvoice, ReportingCurrency } from './types';

function buildInvoiceRows(invoices: ExtractedInvoice[], reporting: ReportingCurrency) {
  return invoices.map((inv) => {
    const baseRow: Record<string, string | number> = {
      Fournisseur: inv.vendorName || '',
      'ID Fiscal': inv.taxId || '',
      'N° Facture': inv.invoiceNumber || '',
      "Date d'émission": inv.issueDate || '',
      "Date d'échéance": inv.dueDate || '',
      'Montant HT': inv.amountHT,
      'Taxes / TVA': inv.taxAmount,
      'Montant TTC': inv.amountTTC,
      "Devise d'origine": inv.currency,
      'Fichier source': inv.sourceFile || '',
    };

    if (reporting !== 'ORIGINAL') {
      baseRow[`HT (${reporting})`] = convertAmount(inv.amountHT, inv.currency, reporting);
      baseRow[`TVA (${reporting})`] = convertAmount(inv.taxAmount, inv.currency, reporting);
      baseRow[`TTC (${reporting})`] = convertAmount(inv.amountTTC, inv.currency, reporting);
    }

    return baseRow;
  });
}

export function exportInvoicesToXlsx(
  invoices: ExtractedInvoice[],
  reporting: ReportingCurrency,
): void {
  const rows = buildInvoiceRows(invoices, reporting);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Factures');

  // Auto-size columns gently for readable Excel import
  const headers = Object.keys(rows[0] || {});
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(15, h.length + 4) }));

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `DocuFlow_Factures_${dateStamp}.xlsx`);
}

export function exportInvoicesToCsv(
  invoices: ExtractedInvoice[],
  reporting: ReportingCurrency,
): void {
  const rows = buildInvoiceRows(invoices, reporting);
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ';' });
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `DocuFlow_Factures_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadContractFile(
  contractText: string,
  title: string,
  format: 'doc' | 'txt',
): void {
  const safeBase = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 48);
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === 'txt') {
    const blob = new Blob([contractText], { type: 'text/plain;charset=utf-8;' });
    triggerDownload(blob, `${safeBase || 'Contrat'}_${dateStamp}.txt`);
    return;
  }

  // Word-compatible HTML document (.doc) with clean legal typography
  const escaped = contractText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const htmlParagraphs = escaped
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 10pt 0;line-height:1.5;font-size:10.5pt;">${block.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  const docHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${safeBase}</title></head>
<body style="font-family:Georgia,serif;color:#0F172A;max-width:700px;margin:32pt auto;">
${htmlParagraphs}
</body>
</html>`;

  const blob = new Blob(['\uFEFF' + docHtml], {
    type: 'application/msword;charset=utf-8;',
  });
  triggerDownload(blob, `${safeBase || 'Contrat'}_${dateStamp}.doc`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
