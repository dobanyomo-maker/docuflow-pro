import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Allow multi-MB base64 payloads for scanned PDFs and high-res invoice photos
app.use(express.json({ limit: '18mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'XAF', 'XOF', 'GBP', 'CAD', 'NGN'] as const;

const INVOICE_SCHEMA = {
  type: 'object',
  properties: {
    invoices: {
      type: 'array',
      description: 'List of extracted invoices found in the input (usually 1, or more if a batch/multi-page document contains several).',
      items: {
        type: 'object',
        properties: {
          vendorName: {
            type: 'string',
            description: 'Supplier / vendor legal or trading name. Empty string if absent.',
          },
          taxId: {
            type: 'string',
            description: 'Local tax identifier such as SIRET, SIREN, TVA intracommunautaire, EIN, NIU, TIN, VAT number. Empty string if absent.',
          },
          invoiceNumber: {
            type: 'string',
            description: 'Invoice reference/number. Empty string if absent.',
          },
          issueDate: {
            type: 'string',
            description: 'Invoice issue date strictly normalized as ISO YYYY-MM-DD. Empty string if absent.',
          },
          dueDate: {
            type: 'string',
            description: 'Payment due date strictly normalized as ISO YYYY-MM-DD. Empty string if absent.',
          },
          amountHT: {
            type: 'number',
            description: 'Subtotal excluding tax (HT / Subtotal) as a plain number. Use 0 if not specified.',
          },
          taxAmount: {
            type: 'number',
            description: 'Tax / VAT / TVA total amount as a plain number. Use 0 if not specified.',
          },
          amountTTC: {
            type: 'number',
            description: 'Grand total including tax (TTC / Total Due) as a plain number.',
          },
          currency: {
            type: 'string',
            description: 'ISO 4217 3-letter currency code (e.g. EUR, USD, XAF, XOF, GBP, CAD, NGN). Default to USD if ambiguous.',
          },
        },
        required: [
          'vendorName',
          'taxId',
          'invoiceNumber',
          'issueDate',
          'dueDate',
          'amountHT',
          'taxAmount',
          'amountTTC',
          'currency',
        ],
      },
    },
  },
  required: ['invoices'],
} as const;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

async function callWithRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 429 || (typeof status === 'number' && status >= 500)) {
      await new Promise((r) => setTimeout(r, 900));
      return fn();
    }
    throw err;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

/* =====================================================================
 * OUTIL A : Extraction structurée de factures (PDF / Image / Texte)
 * ===================================================================== */
app.post('/api/extract-invoice', async (req, res) => {
  try {
    const {
      text = '',
      fileBase64 = '',
      mimeType = '',
      fileName = '',
    } = (req.body || {}) as {
      text?: unknown;
      fileBase64?: unknown;
      mimeType?: unknown;
      fileName?: unknown;
    };

    const rawText = typeof text === 'string' ? text.trim() : '';
    const base64 = typeof fileBase64 === 'string' ? fileBase64.trim() : '';
    const mime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
    const safeName = typeof fileName === 'string' ? fileName.slice(0, 120) : 'document';

    if (!rawText && !base64) {
      res.status(400).json({
        error: 'Veuillez importer une facture (PDF ou image) ou coller le texte d’une facture.',
      });
      return;
    }

    if (rawText.length > 40000) {
      res.status(400).json({
        error: 'Le texte fourni est trop long (maximum 40 000 caractères).',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "La clé API n'est pas encore configurée sur le serveur. Vérifiez Settings > Secrets.",
      });
      return;
    }

    const systemInstruction = `Tu es un expert-comptable international et moteur d'extraction OCR haute précision.
Extrais fidèlement toutes les factures présentes dans le document ou texte fourni.

Règles strictes :
- Normalise toutes les dates au format ISO strict AAAA-MM-JJ (ex. 2026-11-30).
- Identifie tout identifiant fiscal local (SIRET, SIREN, TVA, EIN, NIU, TIN, VAT, RCCM).
- Utilise un code devise ISO 4217 sur 3 lettres : ${SUPPORTED_CURRENCIES.join(', ')} (convertis "FCFA" Cameroun/CEMAC en XAF et UEMOA en XOF, "€" en EUR, "$" en USD, "£" en GBP).
- Les montants numériques doivent être des nombres décimaux propres (sans symbole monétaire ni espace).
- Si HT manque mais TTC et TVA existent, calcule HT = TTC - TVA. Si TVA manque mais HT et TTC existent, calcule TVA = TTC - HT.
- N'invente jamais de numéro de facture ni d'identifiant fiscal : laisse une chaîne vide si absent.
- Réponds strictement avec le JSON conforme au schéma fourni.`;

    const contentBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [];

    if (base64) {
      if (mime === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: base64,
        });
      } else if (ALLOWED_IMAGE_TYPES.has(mime)) {
        contentBlocks.push({
          type: 'image',
          mime_type: mime === 'image/jpg' ? 'image/jpeg' : mime,
          data: base64,
        });
      } else {
        res.status(400).json({
          error: 'Format de fichier non pris en charge. Importez un PDF, PNG, JPG ou WEBP.',
        });
        return;
      }
      contentBlocks.push({
        type: 'text',
        text: `Analyse la facture ci-jointe (${safeName}) et extrais chaque champ demandé au format JSON.`,
      });
    } else {
      contentBlocks.push({
        type: 'text',
        text: `Extrais les données structurées de la facture suivante :\n\n"""\n${rawText}\n"""`,
      });
    }

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: contentBlocks,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: INVOICE_SCHEMA,
        },
        store: false,
      }),
    );

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({
        error: "Aucune donnée n'a pu être extraite de ce document. Vérifiez sa lisibilité.",
      });
      return;
    }

    let parsed: { invoices?: Array<Record<string, unknown>> };
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      res.status(502).json({
        error: 'Le format retourné n’a pas pu être lu. Merci de réessayer.',
      });
      return;
    }

    const invoices = Array.isArray(parsed.invoices)
      ? parsed.invoices.map((inv) => {
          const amountHT = Number(inv.amountHT) || 0;
          const taxAmount = Number(inv.taxAmount) || 0;
          const rawTTC = Number(inv.amountTTC) || 0;
          const amountTTC = rawTTC > 0 ? rawTTC : Number((amountHT + taxAmount).toFixed(2));
          const currency = String(inv.currency || 'USD').toUpperCase().slice(0, 3);
          return {
            vendorName: String(inv.vendorName || '').trim(),
            taxId: String(inv.taxId || '').trim(),
            invoiceNumber: String(inv.invoiceNumber || '').trim(),
            issueDate: String(inv.issueDate || '').trim(),
            dueDate: String(inv.dueDate || '').trim(),
            amountHT: Number(amountHT.toFixed(2)),
            taxAmount: Number(taxAmount.toFixed(2)),
            amountTTC: Number(amountTTC.toFixed(2)),
            currency,
            sourceFile: safeName,
          };
        })
      : [];

    if (invoices.length === 0) {
      res.status(422).json({
        error: 'Aucune facture exploitable détectée dans ce fichier ou ce texte.',
      });
      return;
    }

    res.json({ invoices });
  } catch (err: unknown) {
    console.error('[/api/extract-invoice] error:', err);
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      res.status(502).json({
        error: 'Clé API invalide ou accès refusé. Vérifiez le panneau Settings > Secrets.',
      });
      return;
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error: 'Limite temporaire atteinte. Patientez quelques secondes avant de réessayer.',
      });
      return;
    }
    res.status(500).json({
      error: "Une erreur est survenue lors de l'analyse de la facture.",
    });
  }
});

/* =====================================================================
 * OUTIL B : Générateur de contrats juridiques conformes par pays
 * ===================================================================== */
app.post('/api/generate-contract', async (req, res) => {
  try {
    const body = (req.body || {}) as {
      contractType?: unknown;
      jurisdiction?: unknown;
      providerName?: unknown;
      clientName?: unknown;
      amount?: unknown;
      currency?: unknown;
      duration?: unknown;
      mission?: unknown;
      contractLanguage?: unknown;
      isInternational?: unknown;
    };

    const contractType = String(body.contractType || '').trim();
    const jurisdiction = String(body.jurisdiction || '').trim();
    const providerName = String(body.providerName || '').trim();
    const clientName = String(body.clientName || '').trim();
    const amount = String(body.amount || '').trim();
    const currency = String(body.currency || 'EUR').trim().toUpperCase();
    const duration = String(body.duration || '').trim();
    const mission = String(body.mission || '').trim();
    const contractLanguage = body.contractLanguage === 'en' ? 'en' : 'fr';
    const isInternational = Boolean(body.isInternational);

    if (!providerName || !clientName || !mission) {
      res.status(400).json({
        error:
          contractLanguage === 'en'
            ? 'Please fill in the provider name, client name, and scope of work.'
            : 'Veuillez renseigner le nom du prestataire, le nom du client et la mission.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "La clé API n'est pas encore configurée sur le serveur. Vérifiez Settings > Secrets.",
      });
      return;
    }

    const langInstruction =
      contractLanguage === 'fr'
        ? 'Rédige intégralement le contrat en FRANÇAIS juridique clair, rigoureux et professionnel.'
        : 'Draft the entire agreement in crisp, authoritative LEGAL ENGLISH.';

    const crossBorderClause = isInternational
      ? contractLanguage === 'fr'
        ? `OBLIGATOIRE — CONTRAT INTERNATIONAL / TRANSFRONTALIER :
Intègre explicitement trois articles dédiés et complets :
1. Protection des données personnelles & Conformité RGPD (Règlement UE 2016/679 et lois locales applicables, clauses contractuelles types le cas échéant, sous-traitance, notification de violation sous 72h).
2. Cession internationale de propriété intellectuelle (portée mondiale, tous supports et formats, sous réserve du paiement intégral, droits moraux).
3. Règlement des litiges & Arbitrage international (médiation préalable puis arbitrage CCI / OHADA / LCIA ou tribunal arbitral compétent selon la juridiction choisie, langue de la procédure).`
        : `MANDATORY — INTERNATIONAL / CROSS-BORDER AGREEMENT:
Include three explicit, comprehensive articles:
1. Data Protection & GDPR Compliance (EU Regulation 2016/679 and applicable local privacy statutes, Standard Contractual Clauses where required, 72-hour breach notice).
2. Worldwide Intellectual Property Assignment (global scope, all media and derivatives, effective upon full payment).
3. International Dispute Resolution & Arbitration (good-faith escalation, binding arbitration via ICC / OHADA / LCIA as appropriate to the selected governing law, seat and language of arbitration).`
      : '';

    const systemInstruction = `Tu es un juriste d'affaires senior spécialisé en droit commercial international (Zone OHADA / Cameroun / Côte d'Ivoire / Sénégal, France, États-Unis, Canada, Royaume-Uni, Nigeria).

Ta mission : rédiger un contrat commercial complet, structuré, immédiatement exploitable et adapté à la juridiction demandée.
${langInstruction}

Exigences de forme :
- Utilise une numérotation nette (Article 1, Article 2, … ou Section 1, Section 2, …).
- N'utilise AUCUN astérisque Markdown (**gras**), AUCUN dièse (# titre), ni syntaxe technique. Uniquement du texte pur impeccablement structuré avec titres en majuscules, paragraphes aérés et blocs de signature complets à la fin.
- Adapte la terminologie et le droit applicable à la juridiction choisie (ex. Actes Uniformes OHADA pour Cameroun / Côte d'Ivoire / Sénégal ; Code civil français pour la France ; Governing Law & Severability pour US/UK/Canada/Nigeria).
- Inclus systématiquement : Préambule & Parties, Objet & Livrables, Durée & Calendrier, Conditions Financières & Facturation, Obligations des Parties, Confidentialité, Propriété Intellectuelle, Responsabilité & Force Majeure, Résiliation, Droit Applicable & Juridiction, Signatures.
- Termine par une courte mention de précaution recommandant une relecture finale par un conseil juridique local avant signature.
${crossBorderClause}`;

    const userPrompt = `Paramètres du contrat à rédiger :
- Type de contrat : ${contractType}
- Juridiction / Pays applicable : ${jurisdiction}
- Partie A (Prestataire / Partie divulgatrice) : ${providerName}
- Partie B (Client / Partenaire) : ${clientName}
- Rémunération / Montant : ${amount ? `${amount} ${currency}` : 'À définir selon devis annexé'}
- Durée : ${duration || 'À définir'}
- Description de la mission / Objet : ${mission}
- Portée internationale / transfrontalière : ${isInternational ? 'OUI (inclure RGPD, PI internationale et arbitrage)' : 'Non (contrat national)'}
- Date de rédaction : ${new Date().toISOString().slice(0, 10)}`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'medium' },
        store: false,
      }),
    );

    const contractText = interaction.output_text?.trim();
    if (!contractText) {
      res.status(502).json({
        error: 'Le contrat retourné est vide. Merci de relancer la génération.',
      });
      return;
    }

    res.json({
      contract: contractText,
      generatedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('[/api/generate-contract] error:', err);
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      res.status(502).json({
        error: 'Clé API invalide ou accès refusé. Vérifiez le panneau Settings > Secrets.',
      });
      return;
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error: 'Limite temporaire atteinte. Patientez quelques secondes avant de réessayer.',
      });
      return;
    }
    res.status(500).json({
      error: 'Une erreur est survenue lors de la rédaction du contrat.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DocuFlow Pro server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
