import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import type { Database } from './database.types'

/** Secret-key client (bypasses RLS). Server-only: used exclusively to insert quote requests. */
export function createSupabaseAdminClient() {
  const vercelEnv = process.env.VERCEL_ENV
  const isolated = Boolean(vercelEnv && vercelEnv !== 'production')
  const url = isolated ? process.env.QUOTE_PREVIEW_SUPABASE_URL : publicEnv.NEXT_PUBLIC_SUPABASE_URL
  const key = isolated ? process.env.QUOTE_PREVIEW_SUPABASE_SECRET_KEY : serverEnv.SUPABASE_SECRET_KEY
  if (isolated && (url === publicEnv.NEXT_PUBLIC_SUPABASE_URL || key === serverEnv.SUPABASE_SECRET_KEY)) return null
  if (!url || !key) return null
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
