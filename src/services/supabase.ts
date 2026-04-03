/**
 * Supabase 클라이언트 — PostgreSQL + Auth + Storage + Realtime
 * SQLite 대신 Supabase를 메인 DB로 사용 (프로덕션)
 */
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { logger } from '../utils/logger.js';

let supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (supabase) return supabase;
  
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  
  if (!url || !key) {
    logger.warn('Supabase not configured — falling back to SQLite');
    throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY required');
  }
  
  supabase = createClient(url, key, {
    auth: { persistSession: false },
    db: { schema: 'public' },
  });
  
  logger.info(`🗄️ Supabase connected: ${url}`);
  return supabase;
}

/** Supabase 사용 가능 여부 */
export function isSupabaseAvailable(): boolean {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
}

// ─── Records CRUD (Supabase) ────
export async function getRecords(query?: string, limit = 20) {
  const sb = getSupabase();
  let q = sb.from('records').select('*').limit(limit);
  if (query) q = q.ilike('title', `%${query}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function getRecordById(id: string) {
  const { data, error } = await getSupabase().from('records').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function createRecord(record: any) {
  const { data, error } = await getSupabase().from('records').insert(record).select().single();
  if (error) throw error;
  return data;
}

export async function updateRecord(id: string, updates: any) {
  const { data, error } = await getSupabase().from('records').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteRecord(id: string) {
  const { error } = await getSupabase().from('records').delete().eq('id', id);
  if (error) throw error;
  return { success: true };
}

// ─── Ontology Facts (Supabase) ────
export async function saveFact(fact: any) {
  const { data, error } = await getSupabase().from('ontology_facts').upsert(fact).select().single();
  if (error) throw error;
  return data;
}

export async function queryFacts(query: string, limit = 10) {
  const { data, error } = await getSupabase()
    .from('ontology_facts')
    .select('*')
    .or(`subject.ilike.%${query}%,object.ilike.%${query}%`)
    .limit(limit);
  if (error) throw error;
  return data;
}

// ─── Learning Routes (Supabase) ────
export async function saveRoute(route: any) {
  const { error } = await getSupabase().from('learning_routes').upsert(route);
  if (error) throw error;
}

// ─── Activity Logs (Supabase) ────
export async function logActivity(activity: any) {
  const { error } = await getSupabase().from('activity_logs').insert(activity);
  if (error) throw error;
}

// ─── Evolution History (Supabase) ────
export async function saveEvolutionCycle(cycle: any) {
  const { error } = await getSupabase().from('evolution_history').insert(cycle);
  if (error) throw error;
}

export async function getEvolutionHistory(limit = 10) {
  const { data, error } = await getSupabase()
    .from('evolution_history')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}
