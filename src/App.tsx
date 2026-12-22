import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { DocuFlowDashboard } from './components/DocuFlowDashboard';
import { AuthModal, Toast, UpgradeModal } from './components/Modals';
import { detectRegionalPricing, CONTRACT_TYPES, JURISDICTIONS } from './lib/config';
import { TRANSLATIONS } from './lib/i18n';
import {
  decrementUserCredit,
  deleteDocumentHistory,
  loadDocumentsHistory,
  restoreSession,
  saveDocumentHistory,
  signOutUser,
} from './lib/supabase';
import type {
  ContractFormValues,
  DocumentHistoryRecord,
  ExtractedInvoice,
  ToolTab,
  UiLang,
  UserProfile,
} from './lib/types';

export default function App() {
  const [lang, setLang] = useState<UiLang>('fr');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [view, setView] = useState<'landing' | 'workspace'>('landing');
  const [activeTab, setActiveTab] = useState<ToolTab>('invoices');

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const [invoices, setInvoices] = useState<ExtractedInvoice[]>([]);
  const [contractText, setContractText] = useState('');
  const [contractForm, setContractForm] = useState<ContractFormValues>({
    contractType: 'service',
    jurisdiction: 'france',
    providerName: '',
    clientName: '',
    amount: '',
    currency: 'EUR',
    duration: '6 mois',
    mission: '',
    contractLanguage: 'fr',
    isInternational: true,
  });

  const [history, setHistory] = useState<DocumentHistoryRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const pricing = useMemo(() => detectRegionalPricing(), []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2500);
  }, []);

  useEffect(() => {
    let active = true;
    restoreSession().then(async (profile) => {
      if (!active || !profile) return;
      setUser(profile);
      const records = await loadDocumentsHistory(profile);
      if (active) setHistory(records);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAuth = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleAuthSuccess = async (profile: UserProfile, isNew: boolean) => {
    setUser(profile);
    const records = await loadDocumentsHistory(profile);
    setHistory(records);
    setView('workspace');
    setActiveTab('invoices');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(isNew ? TRANSLATIONS[lang].auth.welcomeNew : TRANSLATIONS[lang].auth.welcomeBack);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
    setView('landing');
    setInvoices([]);
    setContractText('');
    setHistory([]);
    showToast(TRANSLATIONS[lang].auth.signedOut);
  };

  const handleCopyText = useCallback(
    async (text: string, toastMsg: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(toastMsg);
      } catch {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        showToast(toastMsg);
      }
    },
    [showToast],
  );

  const handleInvoiceBatchComplete = async (extracted: ExtractedInvoice[], label: string) => {
    if (!user) return;
    const updatedUser = await decrementUserCredit(user);
    setUser(updatedUser);

    const record: DocumentHistoryRecord = {
      id: `hist_${Date.now().toString(36)}`,
      kind: 'invoice_batch',
      title: `${extracted.length} ${lang === 'fr' ? 'facture(s)' : 'invoice(s)'} — ${label.slice(0, 48)}`,
      subtitle: extracted
        .slice(0, 3)
        .map((i) => `${i.vendorName || '—'} (${i.amountTTC} ${i.currency})`)
        .join(' · '),
      createdAt: new Date().toISOString(),
      invoices: extracted,
    };
    const next = await saveDocumentHistory(user, record, history);
    setHistory(next);
  };

  const handleContractGenerated = async (text: string, meta: ContractFormValues) => {
    setContractText(text);
    if (!user) return;
    const updatedUser = await decrementUserCredit(user);
    setUser(updatedUser);

    const typeLabel = CONTRACT_TYPES.find((c) => c.id === meta.contractType)?.[lang] || 'Contrat';
    const jurLabel = JURISDICTIONS.find((j) => j.id === meta.jurisdiction)?.[lang] || '';
    const record: DocumentHistoryRecord = {
      id: `hist_${Date.now().toString(36)}`,
      kind: 'contract',
      title: `${typeLabel} — ${meta.clientName}`,
      subtitle: `${meta.providerName} · ${jurLabel}${meta.isInternational ? ' · International' : ''}`,
      createdAt: new Date().toISOString(),
      contractText: text,
      contractMeta: meta,
    };
    const next = await saveDocumentHistory(user, record, history);
    setHistory(next);
  };

  const handleRestoreHistory = (record: DocumentHistoryRecord) => {
    if (record.kind === 'invoice_batch' && record.invoices) {
      setInvoices(record.invoices);
      setActiveTab('invoices');
    } else if (record.kind === 'contract' && record.contractText) {
      setContractText(record.contractText);
      if (record.contractMeta) setContractForm(record.contractMeta);
      setActiveTab('contracts');
    }
    showToast(TRANSLATIONS[lang].history.toastLoaded);
  };

  const handleDeleteHistory = async (id: string) => {
    if (!user) return;
    const next = await deleteDocumentHistory(user, id, history);
    setHistory(next);
    showToast(TRANSLATIONS[lang].history.toastDeleted);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
        <Navbar
          lang={lang}
          onLangChange={setLang}
          user={user}
          view={view}
          onGoHome={() => {
            setView('landing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenWorkspace={(tab = 'invoices') => {
            setView('workspace');
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenAuth={handleOpenAuth}
        />

        {view === 'workspace' && user ? (
          <DocuFlowDashboard
            lang={lang}
            user={user}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            invoices={invoices}
            onInvoicesChange={setInvoices}
            onInvoiceBatchComplete={handleInvoiceBatchComplete}
            contractForm={contractForm}
            onContractFormChange={setContractForm}
            contractText={contractText}
            onContractGenerated={handleContractGenerated}
            history={history}
            onRestoreHistory={handleRestoreHistory}
            onDeleteHistory={handleDeleteHistory}
            onCopyText={handleCopyText}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onSignOut={handleSignOut}
            onNotify={showToast}
          />
        ) : (
          <LandingPage
            lang={lang}
            user={user}
            pricing={pricing}
            onStartFree={() => handleOpenAuth('signup')}
            onSignIn={() => handleOpenAuth('signin')}
            onOpenWorkspace={(tab = 'invoices') => {
              setView('workspace');
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
          />
        )}

        <AuthModal
          lang={lang}
          open={authOpen}
          initialMode={authMode}
          onClose={() => setAuthOpen(false)}
          onSuccess={handleAuthSuccess}
        />

        <UpgradeModal
          lang={lang}
          open={upgradeOpen}
          pricing={pricing}
          onClose={() => setUpgradeOpen(false)}
          onNotify={showToast}
        />

        <Toast message={toast} />
      </div>
    </MotionConfig>
  );
}
