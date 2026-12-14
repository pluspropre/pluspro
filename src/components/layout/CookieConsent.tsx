'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createContext, use, useCallback, useEffect, Suspense, useMemo, useState, type ReactNode } from 'react'
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  CONSENT_VERSION,
  noConsent,
  parseConsent,
  serializeConsent,
  type ConsentChoices,
  type ConsentState,
} from '@/lib/consent'
import { setGoogleMeasurementConsent, trackPageView, type MeasurementConfig } from '@/lib/googleAds'
import { updateAcquisition } from '@/lib/acquisition'

type Ctx = { consent: ConsentState | null; setExternal: (v: boolean) => void; openPreferences: () => void }
const ConsentContext = createContext<Ctx | null>(null)

function readCookie(): ConsentState | null {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`))
  return parseConsent(match?.split('=').slice(1).join('='))
}

function writeCookie(consent: ConsentState) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${CONSENT_COOKIE}=${serializeConsent(consent)}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`
}

function RouteMeasurement({ consent }: { consent: ConsentState | null }) {
  const pathname = usePathname()
  useEffect(() => {
    // The provider reads the saved cookie after hydration. Do not clear the
    // stored attribution while that choice is still unknown after a reload.
    if (!consent) return
    updateAcquisition(consent.attribution)
    if (consent.analytics) trackPageView()
  }, [pathname, consent])
  return null
}

export function ConsentProvider({ children, measurement }: { children: ReactNode; measurement: MeasurementConfig }) {
  const [consent, setConsent] = useState<ConsentState | null>(null)
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [choices, setChoices] = useState<ConsentChoices>(noConsent)
  const { production, previewAnalyticsId } = measurement

  const apply = useCallback(
    (current: ConsentState | null) => {
      const saved = current ?? noConsent
      updateAcquisition(saved.attribution)
      setGoogleMeasurementConsent(saved, { production, previewAnalyticsId })
      setConsent(current)
    },
    [production, previewAnalyticsId],
  )

  useEffect(() => {
    const sync = () => apply(readCookie())
    sync()
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only available after hydration */
    if (!readCookie()) setOpen(true)
    const reopen = () => {
      setChoices(readCookie() ?? noConsent)
      setCustom(true)
      setOpen(true)
    }
    window.addEventListener('pp:consent', reopen)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener('pp:consent', reopen)
      window.removeEventListener('focus', sync)
    }
  }, [apply])

  const save = useCallback(
    (choices: ConsentChoices) => {
      const previous = readCookie()
      const current = { ...choices, v: CONSENT_VERSION, ts: Date.now() }
      writeCookie(current)
      apply(current)
      setOpen(false)
      setCustom(false)
      if ((previous?.marketing && !current.marketing) || (previous?.analytics && !current.analytics)) {
        window.location.reload()
      }
    },
    [apply],
  )

  const value = useMemo<Ctx>(
    () => ({
      consent,
      setExternal: (external) => save({ ...(consent ?? noConsent), external }),
      openPreferences: () => {
        setChoices(consent ?? noConsent)
        setCustom(true)
        setOpen(true)
      },
    }),
    [consent, save],
  )

  return (
    <ConsentContext value={value}>
      <Suspense fallback={null}>
        <RouteMeasurement consent={consent} />
      </Suspense>
      {children}
      {open ? (
        <section
          className="cookie max-h-[calc(100dvh-3rem)] overflow-y-auto"
          role="dialog"
          aria-labelledby="cookie-title"
          aria-modal="false"
        >
          <div className="flex items-start justify-between gap-4">
            <h2 id="cookie-title" className="h3" style={{ fontSize: 20 }}>
              Vos choix de confidentialité
            </h2>
            <button
              type="button"
              className="hover:bg-mint -mt-1 -mr-1 grid size-10 shrink-0 place-items-center rounded-full"
              aria-label="Fermer et refuser"
              onClick={() => save(noConsent)}
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed">
            Vous pouvez autoriser séparément Google Analytics pour la mesure d’audience, Google Ads pour la mesure
            publicitaire, la mémorisation de l’origine de votre demande et les contenus externes. Le formulaire de devis
            fonctionne avec tous les choix.{' '}
            <Link className="link" href="/politique-de-confidentialite#cookies-et-traceurs">
              En savoir plus
            </Link>
          </p>
          {custom ? (
            <fieldset className="mt-4 grid gap-3">
              <legend className="sr-only">Catégories de cookies</legend>
              <label className="flex items-start gap-3 text-[15px]">
                <input type="checkbox" checked disabled className="mt-1 size-5 accent-[#0F766E]" />
                <span>
                  <strong className="text-ink">Strictement nécessaires</strong> — mémorisation de vos choix, sécurité du
                  formulaire. Toujours actifs.
                </span>
              </label>
              <label className="flex items-start gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={choices.external}
                  onChange={(e) => setChoices({ ...choices, external: e.target.checked })}
                  className="mt-1 size-5 accent-[#0F766E]"
                />
                <span>
                  <strong className="text-ink">Contenus externes</strong> — carte Google Maps sur la page À propos.
                </span>
              </label>
              <label className="flex items-start gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={choices.marketing}
                  onChange={(e) => setChoices({ ...choices, marketing: e.target.checked })}
                  className="mt-1 size-5 accent-[#0F766E]"
                />
                <span>
                  <strong className="text-ink">Mesure publicitaire</strong> – Google Ads, mesure des demandes de devis
                  et des appels liés à nos annonces.
                </span>
              </label>
              <label className="flex items-start gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={choices.analytics}
                  onChange={(e) => setChoices({ ...choices, analytics: e.target.checked })}
                  className="mt-1 size-5 accent-[#0F766E]"
                />
                <span>
                  <strong className="text-ink">Mesure d’audience Google Analytics</strong> — statistiques de
                  consultation.
                </span>
              </label>
              <label className="flex items-start gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={choices.attribution}
                  onChange={(e) => setChoices({ ...choices, attribution: e.target.checked })}
                  className="mt-1 size-5 accent-[#0F766E]"
                />
                <span>
                  <strong className="text-ink">Origine de votre demande</strong> — mémoriser le canal et la campagne
                  pendant la visite et les joindre à votre demande de devis.
                </span>
              </label>
            </fieldset>
          ) : null}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn btn--ghost btn--plain min-h-12 text-[15px]"
              onClick={() => save(noConsent)}
            >
              Tout refuser
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--plain min-h-12 text-[15px]"
              onClick={() => save({ external: true, marketing: true, analytics: true, attribution: true })}
            >
              Tout accepter
            </button>
            {custom ? (
              <button
                type="button"
                className="btn btn--green btn--plain col-span-2 min-h-12 text-[15px]"
                onClick={() => save(choices)}
              >
                Enregistrer mes choix
              </button>
            ) : (
              <button
                type="button"
                className="text-ink col-span-2 py-2 text-[14px] font-semibold underline underline-offset-4"
                onClick={() => setCustom(true)}
              >
                Personnaliser
              </button>
            )}
          </div>
        </section>
      ) : null}
    </ConsentContext>
  )
}

export function useConsent() {
  const ctx = use(ConsentContext)
  if (!ctx) throw new Error('useConsent must be used inside ConsentProvider')
  return ctx
}

/** Footer link that reopens the preferences. */
export function CookiePreferencesButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event('pp:consent'))}>
      Gestion des cookies
    </button>
  )
}
