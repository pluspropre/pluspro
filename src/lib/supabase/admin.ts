import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import type { Database } from './database.types'

/** Secret-key client (bypasses RLS). Server-only: used exclusively to insert quote requests. */
export function createSupabaseAdminClient(production: boolean) {
  const url = production ? publicEnv.NEXT_PUBLIC_SUPABASE_URL : process.env.QUOTE_PREVIEW_SUPABASE_URL
  const key = production ? serverEnv.SUPABASE_SECRET_KEY : process.env.QUOTE_PREVIEW_SUPABASE_SECRET_KEY
  if (!url || !key) return null
  if (!production) {
    const previewHost = URL.parse(url)?.hostname
    const productionHost = URL.parse(publicEnv.NEXT_PUBLIC_SUPABASE_URL ?? '')?.hostname
    if (!previewHost || previewHost === productionHost || key === serverEnv.SUPABASE_SECRET_KEY) return null
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
