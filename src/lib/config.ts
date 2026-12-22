import type {
  ContractTypeId,
  JurisdictionId,
  RegionalPricing,
  ReportingCurrency,
  UiLang,
} from './types';

/**
 * =====================================================================
 * CONFIGURATION DOCUFLOW PRO
 * ---------------------------------------------------------------------
 * Renseignez ces variables dans votre fichier `.env` (voir `.env.example`) :
 * - VITE_SUPABASE_URL       : URL de votre projet Supabase
 * - VITE_SUPABASE_ANON_KEY  : Clé publique (anon) de votre projet Supabase
 * - VITE_PAYMENT_URL_INTL   : Lien Lemon Squeezy / Stripe (19 $/mois ou 18 €/mois)
 * - VITE_PAYMENT_URL_AFRICA : Lien Fapshi / Flutterwave (12 000 FCFA/mois)
 * =====================================================================
 */
export const APP_CONFIG = {
  brandName: 'DocuFlow Pro',
  freeCreditsOnSignup: 3,
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
  paymentUrlIntl:
    (import.meta.env.VITE_PAYMENT_URL_INTL as string | undefined)?.trim() ||
    'https://votre-boutique.lemonsqueezy.com/checkout',
  paymentUrlAfrica:
    (import.meta.env.VITE_PAYMENT_URL_AFRICA as string | undefined)?.trim() ||
    'https://checkout.fapshi.com/votre-lien',
} as const;

export const isPlaceholderUrl = (url: string): boolean => {
  return (
    !url ||
    url.includes('votre-boutique') ||
    url.includes('votre-lien') ||
    url.includes('VOTRE-PROJET')
  );
};

export const ASSET_IMAGES = {
  heroDesk: '/src/assets/images/docuflow_hero_desk_1797974547511.jpg',
  invoiceFlow: '/src/assets/images/feature_editorial_flow_1797973749258.jpg',
  legalGlobal: '/src/assets/images/docuflow_legal_global_1797974548600.jpg',
  avatarAmina: '/src/assets/images/avatar_amina_1797973750125.jpg',
  avatarLucas: '/src/assets/images/avatar_lucas_1797973750415.jpg',
} as const;

/* ========================= REGIONAL PRICING ========================= */
const CFA_TIMEZONES = new Set([
  'Africa/Douala',
  'Africa/Abidjan',
  'Africa/Dakar',
  'Africa/Libreville',
  'Africa/Brazzaville',
  'Africa/Bangui',
  'Africa/Ndjamena',
  'Africa/Malabo',
  'Africa/Bamako',
  'Africa/Ouagadougou',
  'Africa/Niamey',
  'Africa/Lome',
  'Africa/Porto-Novo',
  'Africa/Bissau',
]);

export function detectRegionalPricing(): RegionalPricing {
  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    timezone = 'UTC';
  }

  if (CFA_TIMEZONES.has(timezone)) {
    return {
      region: 'cfa',
      priceDisplay: '12 000 FCFA',
      currencyCode: 'XAF',
      highlightedPayment: 'africa',
      timezone,
    };
  }

  if (timezone.startsWith('Europe/')) {
    return {
      region: 'europe',
      priceDisplay: '18 €',
      currencyCode: 'EUR',
      highlightedPayment: 'intl',
      timezone,
    };
  }

  return {
    region: 'global',
    priceDisplay: '19 $',
    currencyCode: 'USD',
    highlightedPayment: 'intl',
    timezone,
  };
}

/* ========================= FX CONVERSION (REPORTING) ========================= */
// Reference spot rates expressed in units per 1 USD (indicative reporting conversion)
export const FX_RATES_PER_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  CAD: 1.38,
  XAF: 603.5,
  XOF: 603.5,
  NGN: 1580,
};

export function convertAmount(
  amount: number,
  fromCurrency: string,
  target: ReportingCurrency,
): number {
  if (target === 'ORIGINAL') return amount;
  const from = fromCurrency.toUpperCase();
  if (from === target) return amount;
  const fromRate = FX_RATES_PER_USD[from] ?? 1;
  const targetRate = FX_RATES_PER_USD[target] ?? 1;
  const inUsd = amount / fromRate;
  return Number((inUsd * targetRate).toFixed(target === 'XAF' || target === 'XOF' ? 0 : 2));
}

export function formatMoney(amount: number, currency: string, lang: UiLang): string {
  const code = currency.toUpperCase();
  const isZeroDecimal = code === 'XAF' || code === 'XOF' || code === 'NGN';
  const formatted = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', {
    minimumFractionDigits: isZeroDecimal ? 0 : 2,
    maximumFractionDigits: isZeroDecimal ? 0 : 2,
  }).format(amount);
  return `${formatted} ${code}`;
}

export const REPORTING_CURRENCIES: ReadonlyArray<{ id: ReportingCurrency; labelFr: string; labelEn: string }> = [
  { id: 'ORIGINAL', labelFr: 'Devise d’origine', labelEn: 'Original currency' },
  { id: 'USD', labelFr: 'USD ($)', labelEn: 'USD ($)' },
  { id: 'EUR', labelFr: 'EUR (€)', labelEn: 'EUR (€)' },
  { id: 'XAF', labelFr: 'XAF (FCFA CEMAC)', labelEn: 'XAF (FCFA CEMAC)' },
  { id: 'XOF', labelFr: 'XOF (FCFA UEMOA)', labelEn: 'XOF (FCFA UEMOA)' },
  { id: 'GBP', labelFr: 'GBP (£)', labelEn: 'GBP (£)' },
];

/* ========================= CONTRACT METADATA ========================= */
export const CONTRACT_TYPES: ReadonlyArray<{
  id: ContractTypeId;
  fr: string;
  en: string;
}> = [
  { id: 'service', fr: 'Prestation de services', en: 'Master Services Agreement' },
  { id: 'nda', fr: 'NDA / Accord de confidentialité', en: 'Non-Disclosure Agreement (NDA)' },
  { id: 'freelance', fr: 'Contrat Freelance', en: 'Independent Contractor Agreement' },
  { id: 'partnership', fr: 'Partenariat commercial', en: 'Commercial Partnership Agreement' },
];

export const JURISDICTIONS: ReadonlyArray<{
  id: JurisdictionId;
  fr: string;
  en: string;
  defaultCurrency: string;
}> = [
  { id: 'cameroon_ohada', fr: 'Cameroun / Zone OHADA', en: 'Cameroon / OHADA Zone', defaultCurrency: 'XAF' },
  { id: 'france', fr: 'France', en: 'France', defaultCurrency: 'EUR' },
  { id: 'usa', fr: 'États-Unis', en: 'United States', defaultCurrency: 'USD' },
  { id: 'canada', fr: 'Canada', en: 'Canada', defaultCurrency: 'CAD' },
  { id: 'ivory_coast', fr: 'Côte d’Ivoire', en: 'Côte d’Ivoire', defaultCurrency: 'XOF' },
  { id: 'senegal', fr: 'Sénégal', en: 'Senegal', defaultCurrency: 'XOF' },
  { id: 'uk', fr: 'Royaume-Uni', en: 'United Kingdom', defaultCurrency: 'GBP' },
  { id: 'nigeria', fr: 'Nigeria', en: 'Nigeria', defaultCurrency: 'NGN' },
];

/* ========================= SAMPLE INVOICE TEXTS ========================= */
export const SAMPLE_INVOICE_TEXTS: Record<UiLang, string> = {
  fr: `FACTURE N° FAC-2026-0148
Fournisseur : Studio Kora Digital SARL
NIU : M082114569821P — RCCM : RC/DLA/2023/B/412
Adresse : Akwa, Douala, Cameroun

Date d'émission : 14 novembre 2026
Date d'échéance : 14 décembre 2026

Désignation :
- Audit UX & Refonte site e-commerce : 1 850 000 FCFA
- Accompagnement mise en ligne : 350 000 FCFA

Total HT : 2 200 000 XAF
TVA (19,25%) : 423 500 XAF
Net à payer TTC : 2 623 500 XAF`,
  en: `INVOICE # INV-2026-8842
From: Northstar Cloud Analytics LLC
EIN: 84-3920144
Austin, Texas, USA

Issue Date: November 18, 2026
Due Date: December 18, 2026

Line items:
- Annual Enterprise Data Sync License: $4,200.00
- Dedicated Onboarding Package: $800.00

Subtotal: $5,000.00
Sales Tax (8.25%): $412.50
Total Due: $5,412.50 USD`,
};
