import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
export const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export const syncOnly = import.meta.env.VITE_LIFE_TWIN_SYNC_ONLY === '1'
export const db = url && supabaseKey ? createClient(url, supabaseKey, syncOnly
  ? { auth: { storageKey: 'life-twin-auth', detectSessionInUrl: false } }
  : undefined) : null
