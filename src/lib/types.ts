export type UiLang = 'fr' | 'en';
export type PlanType = 'free' | 'pro';
export type ToolTab = 'invoices' | 'contracts' | 'history';
export type ReportingCurrency = 'ORIGINAL' | 'USD' | 'EUR' | 'XAF' | 'XOF' | 'GBP';

export interface ExtractedInvoice {
  id: string;
  vendorName: string;
  taxId: string;
  invoiceNumber: string;
  issueDate: string; // ISO YYYY-MM-DD
  dueDate: string; // ISO YYYY-MM-DD
  amountHT: number;
  taxAmount: number;
  amountTTC: number;
  currency: string; // ISO 4217
  sourceFile: string;
}

export type ContractTypeId = 'service' | 'nda' | 'freelance' | 'partnership';
export type JurisdictionId =
  | 'cameroon_ohada'
  | 'france'
  | 'usa'
  | 'canada'
  | 'ivory_coast'
  | 'senegal'
  | 'uk'
  | 'nigeria';

export interface ContractFormValues {
  contractType: ContractTypeId;
  jurisdiction: JurisdictionId;
  providerName: string;
  clientName: string;
  amount: string;
  currency: string;
  duration: string;
  mission: string;
  contractLanguage: UiLang;
  isInternational: boolean;
}

export interface DocumentHistoryRecord {
  id: string;
  kind: 'invoice_batch' | 'contract';
  title: string;
  subtitle: string;
  createdAt: string;
  invoices?: ExtractedInvoice[];
  contractText?: string;
  contractMeta?: ContractFormValues;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  plan: PlanType;
  creditsRemaining: number;
  creditsTotal: number;
  provider: 'supabase' | 'local';
}

export interface RegionalPricing {
  region: 'cfa' | 'europe' | 'global';
  priceDisplay: string;
  currencyCode: string;
  highlightedPayment: 'africa' | 'intl';
  timezone: string;
}
