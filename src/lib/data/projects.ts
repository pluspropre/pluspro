import { branded } from '@/lib/brand'
import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { getPublicClient } from '@/lib/supabase/public'
import { fallbackProjects } from '@/content/fallback'
import type { Tables } from '@/lib/supabase/database.types'

export type Project = Pick<
  Tables<'projects'>,
  | 'id'
  | 'title'
  | 'description'
  | 'service_slug'
  | 'city'
  | 'before_path'
  | 'before_alt'
  | 'after_path'
  | 'after_alt'
  | 'width'
  | 'height'
  | 'performed_on'
  | 'is_featured'
> & Partial<Pick<Tables<'projects'>, 'before_crop' | 'after_crop'>>

function withApprovedAlt(p: Project): Project {
  if (p.id !== 'cb4ca9a7-35c3-46ba-851e-4ff575be982d') return p
  return { ...p,
    before_alt: 'Graisses et salissures accumulées derrière une gazinière avant nettoyage à Strasbourg.',
    after_alt: 'Sol et mur dégraissés derrière une gazinière après intervention de +Propre Nettoyage à Strasbourg.',
  }
}

async function fetchProjects(): Promise<Project[]> {
  'use cache'
  cacheTag('projects')
  cacheLife('hours')
  const supabase = getPublicClient()
  if (!supabase) return fallbackProjects

  const columns = 'id, title, description, service_slug, city, before_path, before_alt, after_path, after_alt, width, height, performed_on, is_featured' as const
  const query = <T extends string>(select: T) => supabase.from('projects').select(select)
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('performed_on', { ascending: false, nullsFirst: false })
  const result = await query(`${columns}, before_crop, after_crop` as const)
  // Preview/rolling deployment can run against the previous schema.
  const { data, error } = result.error?.code === '42703' ? await query(columns) : result
  if (error) {
    console.error('[data] projects', error.message)
    return []
  }
  return (data as Project[]).map(withApprovedAlt).map(p => ({
    ...p, title: branded(p.title), description: branded(p.description),
    before_alt: branded(p.before_alt), after_alt: branded(p.after_alt),
  }))
}

export async function getProjects(opts: { service?: string; featured?: boolean; limit?: number } = {}) {
  let list = await fetchProjects()
  if (opts.service) list = list.filter((p) => p.service_slug === opts.service)
  if (opts.featured) {
    const featured = list.filter((p) => p.is_featured && p.before_path)
    list = featured.length > 0 ? featured : list.filter((p) => p.before_path)
  }
  return opts.limit ? list.slice(0, opts.limit) : list
}
