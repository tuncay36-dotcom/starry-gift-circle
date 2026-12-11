import { supabase } from './client';
export const db = supabase;
export function createServerSupabaseClient() { return supabase; }
export default supabase;
