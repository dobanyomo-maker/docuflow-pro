import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { APP_CONFIG, isPlaceholderUrl } from './config';
import type { DocumentHistoryRecord, UserProfile } from './types';

const LOCAL_USERS_KEY = 'docuflow_users_v1';
const LOCAL_SESSION_KEY = 'docuflow_session_v1';
const LOCAL_HISTORY_PREFIX = 'docuflow_history_v1_';

interface StoredLocalUser {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  plan: 'free' | 'pro';
  creditsRemaining: number;
  creditsTotal: number;
}

const hasRealSupabase =
  !isPlaceholderUrl(APP_CONFIG.supabaseUrl) &&
  Boolean(APP_CONFIG.supabaseAnonKey) &&
  !APP_CONFIG.supabaseAnonKey.includes('VOTRE_CLE');

let supabaseClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!hasRealSupabase) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return supabaseClient;
}

function hashSimple(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `df_${(h >>> 0).toString(16)}`;
}

function readLocalUsers(): Record<string, StoredLocalUser> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredLocalUser>) : {};
  } catch {
    return {};
  }
}

function writeLocalUsers(users: Record<string, StoredLocalUser>): void {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

function toLocalProfile(u: StoredLocalUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    plan: u.plan,
    creditsRemaining: u.creditsRemaining,
    creditsTotal: u.creditsTotal,
    provider: 'local',
  };
}

async function fetchOrCreateSupabaseCredits(userId: string, email: string): Promise<UserProfile> {
  const sb = getSupabase()!;
  const { data, error } = await sb
    .from('user_credits')
    .select('credits, is_pro')
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') throw error;

  if (!data) {
    const { data: inserted, error: insertError } = await sb
      .from('user_credits')
      .insert({
        user_id: userId,
        credits: APP_CONFIG.freeCreditsOnSignup,
        is_pro: false,
      })
      .select('credits, is_pro')
      .single();

    if (insertError) throw insertError;

    return {
      id: userId,
      email,
      plan: inserted.is_pro ? 'pro' : 'free',
      creditsRemaining: inserted.credits,
      creditsTotal: APP_CONFIG.freeCreditsOnSignup,
      provider: 'supabase',
    };
  }

  return {
    id: userId,
    email,
    plan: data.is_pro ? 'pro' : 'free',
    creditsRemaining: data.credits,
    creditsTotal: APP_CONFIG.freeCreditsOnSignup,
    provider: 'supabase',
  };
}

export async function restoreSession(): Promise<UserProfile | null> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data } = await sb.auth.getSession();
      if (data.session?.user?.email) {
        return await fetchOrCreateSupabaseCredits(data.session.user.id, data.session.user.email);
      }
      return null;
    } catch {
      return null;
    }
  }

  try {
    const email = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!email) return null;
    const users = readLocalUsers();
    const user = users[email.toLowerCase()];
    return user ? toLocalProfile(user) : null;
  } catch {
    return null;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
): Promise<UserProfile> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim() || normalizedEmail.split('@')[0];

  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { full_name: cleanName } },
    });
    if (error) throw new Error(error.message || 'Impossible de créer le compte.');
    if (!data.user) {
      throw new Error('Vérifiez votre boîte email pour confirmer votre inscription.');
    }
    const profile = await fetchOrCreateSupabaseCredits(data.user.id, normalizedEmail);
    return { ...profile, fullName: cleanName };
  }

  const users = readLocalUsers();
  if (users[normalizedEmail]) {
    throw new Error('Un compte existe déjà avec cette adresse email.');
  }

  const newUser: StoredLocalUser = {
    id: `local_${Date.now().toString(36)}`,
    email: normalizedEmail,
    fullName: cleanName,
    passwordHash: hashSimple(`${normalizedEmail}:${password}`),
    plan: 'free',
    creditsRemaining: APP_CONFIG.freeCreditsOnSignup,
    creditsTotal: APP_CONFIG.freeCreditsOnSignup,
  };

  users[normalizedEmail] = newUser;
  writeLocalUsers(users);
  localStorage.setItem(LOCAL_SESSION_KEY, normalizedEmail);
  return toLocalProfile(newUser);
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  const normalizedEmail = email.trim().toLowerCase();

  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) throw new Error('Adresse email ou mot de passe incorrect.');
    if (!data.user?.email) throw new Error('Connexion impossible.');
    const profile = await fetchOrCreateSupabaseCredits(data.user.id, data.user.email);
    const metaName = (data.user.user_metadata as { full_name?: string } | undefined)?.full_name;
    return { ...profile, fullName: metaName };
  }

  const users = readLocalUsers();
  const existing = users[normalizedEmail];
  if (!existing) throw new Error('Aucun compte trouvé avec cette adresse email.');
  if (existing.passwordHash !== hashSimple(`${normalizedEmail}:${password}`)) {
    throw new Error('Mot de passe incorrect.');
  }

  localStorage.setItem(LOCAL_SESSION_KEY, normalizedEmail);
  return toLocalProfile(existing);
}

export async function signOutUser(): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    await sb.auth.signOut();
    return;
  }
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function decrementUserCredit(profile: UserProfile): Promise<UserProfile> {
  if (profile.plan === 'pro') return profile;
  const nextCredits = Math.max(0, profile.creditsRemaining - 1);

  const sb = getSupabase();
  if (sb && profile.provider === 'supabase') {
    await sb
      .from('user_credits')
      .update({ credits: nextCredits, updated_at: new Date().toISOString() })
      .eq('user_id', profile.id);
    return { ...profile, creditsRemaining: nextCredits };
  }

  const users = readLocalUsers();
  const key = profile.email.toLowerCase();
  if (users[key]) {
    users[key].creditsRemaining = nextCredits;
    writeLocalUsers(users);
  }
  return { ...profile, creditsRemaining: nextCredits };
}

/* ========================= DOCUMENTS HISTORY ========================= */
export async function loadDocumentsHistory(user: UserProfile): Promise<DocumentHistoryRecord[]> {
  const sb = getSupabase();
  if (sb && user.provider === 'supabase') {
    try {
      const { data, error } = await sb
        .from('documents_history')
        .select('id, doc_type, title, subtitle, payload, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(25);
      if (!error && data) {
        return data.map((row) => ({
          id: row.id as string,
          kind: row.doc_type as DocumentHistoryRecord['kind'],
          title: row.title as string,
          subtitle: (row.subtitle as string) || '',
          createdAt: row.created_at as string,
          ...(row.payload as Partial<DocumentHistoryRecord>),
        }));
      }
    } catch {
      // Fallback to local cache
    }
  }

  try {
    const raw = localStorage.getItem(`${LOCAL_HISTORY_PREFIX}${user.id}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DocumentHistoryRecord[];
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch {
    return [];
  }
}

export async function saveDocumentHistory(
  user: UserProfile,
  record: DocumentHistoryRecord,
  currentList: DocumentHistoryRecord[],
): Promise<DocumentHistoryRecord[]> {
  const sb = getSupabase();
  if (sb && user.provider === 'supabase') {
    try {
      const { data } = await sb
        .from('documents_history')
        .insert({
          user_id: user.id,
          doc_type: record.kind,
          title: record.title,
          subtitle: record.subtitle,
          payload: {
            invoices: record.invoices,
            contractText: record.contractText,
            contractMeta: record.contractMeta,
          },
        })
        .select('id')
        .single();
      if (data?.id) {
        record = { ...record, id: data.id as string };
      }
    } catch {
      // keep local copy
    }
  }

  const next = [record, ...currentList].slice(0, 25);
  try {
    localStorage.setItem(`${LOCAL_HISTORY_PREFIX}${user.id}`, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export async function deleteDocumentHistory(
  user: UserProfile,
  recordId: string,
  currentList: DocumentHistoryRecord[],
): Promise<DocumentHistoryRecord[]> {
  const sb = getSupabase();
  if (sb && user.provider === 'supabase') {
    try {
      await sb.from('documents_history').delete().eq('id', recordId).eq('user_id', user.id);
    } catch {
      // ignore
    }
  }

  const next = currentList.filter((item) => item.id !== recordId);
  try {
    localStorage.setItem(`${LOCAL_HISTORY_PREFIX}${user.id}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
