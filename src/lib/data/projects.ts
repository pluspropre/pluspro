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
>

function withApprovedAlt(p: Project): Project {
  if (p.id !== 'cb4ca9a7-35c3-46ba-851e-4ff575be982d') return p
  return { ...p,
    before_alt: 'Graisses et salissures accumulées derrière une gazinière avant nettoyage à Strasbourg.',
    after_alt: 'Sol et mur dégraissés derrière une gazinière après intervention de +Propre à Strasbourg.',
  }
}

async function fetchProjects(): Promise<Project[]> {
  'use cache'
  cacheTag('projects')
  cacheLife('hours')
  const supabase = getPublicClient()
  if (!supabase && process.env.VERCEL_ENV === 'preview') return ([{"id":"9e0b6a10-0000-4000-8000-000000000001","title":"Four encrassé remis à neuf","description":"Graisse cuite et vitre opaque : dégraissage complet avant un état des lieux de sortie.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":null,"before_path":"/images/realisations/four-avant.webp","after_path":"/images/realisations/four-apres.webp","before_alt":"Intérieur de four encrassé avant nettoyage","after_alt":"Intérieur de four propre après nettoyage","width":1280,"height":591,"is_featured":true},{"id":"9e0b6a10-0000-4000-8000-000000000002","title":"Baignoire détartrée","description":"Traces de calcaire et dépôts retirés pour un logement prêt à accueillir les prochains locataires.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":"2026-11-29","before_path":"/images/realisations/baignoire-avant.webp","after_path":"/images/realisations/baignoire-apres.webp","before_alt":"Baignoire entartrée avant nettoyage","after_alt":"Baignoire blanche et propre après nettoyage","width":591,"height":1280,"is_featured":true},{"id":"9e0b6a10-0000-4000-8000-000000000011","title":"Vasque de sanitaires détartrée","description":"Dépôts de calcaire et de rouille incrustés au fond de la vasque : détartrage complet, robinetterie lustrée.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":"2026-12-02","before_path":"/images/realisations/vasque-sanitaires-avant.webp","after_path":"/images/realisations/vasque-sanitaires-apres.webp","before_alt":"Vasque entartrée avec des dépôts bruns avant nettoyage","after_alt":"Vasque blanche et robinet brillant après nettoyage","width":1536,"height":1536,"is_featured":true},{"id":"9e0b6a10-0000-4000-8000-000000000012","title":"Sanitaires remis en état","description":"WC et lavabo encrassés, étagère encombrée : sanitaires désinfectés, détartrés et rangés.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":"2026-11-29","before_path":"/images/realisations/wc-lavabo-avant.webp","after_path":"/images/realisations/wc-lavabo-apres.webp","before_alt":"WC et lavabo encrassés avant nettoyage","after_alt":"WC et lavabo propres après nettoyage","width":924,"height":1232,"is_featured":false},{"id":"e1289422-cb67-40b7-9f91-18eed1408b94","title":"Nettoyage en profondeur d’une douche","description":"Avant/après d’un nettoyage en profondeur d’une douche avec élimination des salissures incrustées et des résidus de savon. Une prestation également réalisée lors de nos nettoyages de fin de bail à Strasbourg et ses alentours.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":"2026-07-02","before_path":"https://fxfwrkeyzswytdvwxbzy.supabase.co/storage/v1/object/public/media/projects/44bd82cd-b8b7-405f-8518-d07279a4b821.webp","after_path":"https://fxfwrkeyzswytdvwxbzy.supabase.co/storage/v1/object/public/media/projects/cd7e7784-000b-4ca8-8945-8e306b719152.webp","before_alt":"Receveur de douche encrassé avant nettoyage en profondeur à Strasbourg.","after_alt":"Receveur de douche propre après nettoyage en profondeur par +Propre à Strasbourg.","width":1314,"height":1753,"is_featured":true},{"id":"cb4ca9a7-35c3-46ba-851e-4ff575be982d","title":"Nettoyage et dégraissage derrière la gazinière","description":"Nettoyage en profondeur derrière la gazinière, avec élimination des graisses incrustées et des salissures accumulées dans cette zone difficile d’accès.","city":"Strasbourg","service_slug":"fin-de-bail","performed_on":"2026-12-14","before_path":"https://fxfwrkeyzswytdvwxbzy.supabase.co/storage/v1/object/public/media/projects/a147fd78-39d3-485b-85ce-de8305275cd1.webp","after_path":"https://fxfwrkeyzswytdvwxbzy.supabase.co/storage/v1/object/public/media/projects/e582ea50-2bff-467b-b6d4-d7b89aa230d4.webp","before_alt":"Avant nettoyage —Avant le dégraissage derrière une gazinière par +Propre Nettoyage.","after_alt":"Après nettoyage —après le nettoyage et le dégraissage derrière une gazinière par +Propre Nettoyage.","width":1800,"height":2400,"is_featured":false}] as Project[]).map(withApprovedAlt)
  if (!supabase) return fallbackProjects

  const { data, error } = await supabase
    .from('projects')
    .select(
      'id, title, description, service_slug, city, before_path, before_alt, after_path, after_alt, width, height, performed_on, is_featured',
    )
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('performed_on', { ascending: false, nullsFirst: false })
  if (error) {
    console.error('[data] projects', error.message)
    return []
  }
  return data.map(withApprovedAlt)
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
