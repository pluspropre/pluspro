'use client'
import Image from 'next/image'
import { useState } from 'react'
import { PhotoCropEditor } from '@/components/admin/PhotoCropEditor'
import { BeforeAfterSlider } from '@/components/sections/BeforeAfter'
import { cropStyle, readCrop, type PhotoCrop } from '@/lib/photoCrop'
import type { Project } from '@/lib/data/projects'

const beforePath = '/images/realisations/cuisine-avant.webp'
const afterPath = '/images/realisations/cuisine-apres.webp'
const storageKey = 'pluspropre-crop-preview-v1'

export function CropDemo() {
  const [before, setBefore] = useState<PhotoCrop | null>(null)
  const [after, setAfter] = useState<PhotoCrop | null>(null)
  const [message, setMessage] = useState('')
  const project: Project = {
    id: 'preview', title: 'Cuisine : avant / après', description: null,
    service_slug: 'nettoyage-en-profondeur', city: 'Strasbourg',
    before_path: beforePath, before_alt: 'Cuisine avant nettoyage', before_crop: before,
    after_path: afterPath, after_alt: 'Cuisine après nettoyage', after_crop: after,
    width: 590, height: 1280, performed_on: null, is_featured: false,
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ before, after }))
      setMessage('Cadrage enregistré pour cet essai.')
    } catch { setMessage('Impossible d’enregistrer dans ce navigateur.') }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
      setBefore(readCrop(saved.before))
      setAfter(readCrop(saved.after))
      setMessage('Cadrage enregistré rechargé.')
    } catch { setMessage('Impossible de recharger le cadrage.') }
  }

  return (
    <main className="min-h-dvh bg-surface-2 px-4 py-8 text-ink md:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">Test du recadrage des photos</h1>
        <p className="mt-2 text-label">Prévisualisation uniquement. Les photos et les contenus du site en ligne ne peuvent pas être modifiés ici. Utilisez la souris ou votre doigt, puis ajustez le zoom.</p>
        <section className="mt-6 grid gap-6 rounded-[24px] bg-white p-4 md:grid-cols-2 md:p-6">
          <div className="min-w-0">
            <h2 className="mb-3 text-lg font-bold">Photo AVANT</h2>
            <PhotoCropEditor src={beforePath} label="Photo AVANT" crop={before} onChange={(v) => { setBefore(v); setMessage('') }} />
          </div>
          <div className="min-w-0">
            <h2 className="mb-3 text-lg font-bold">Photo APRÈS</h2>
            <PhotoCropEditor src={afterPath} label="Photo APRÈS" crop={after} onChange={(v) => { setAfter(v); setMessage('') }} />
          </div>
        </section>
        <section className="mt-6 rounded-[24px] bg-white p-4 md:p-6">
          <h2 className="mb-4 text-xl font-bold">Aperçu du site</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 font-semibold">Carte Réalisations</p>
              <div className="media relative aspect-[4/5]" data-testid="gallery-preview">
                <Image src={afterPath} alt="Cuisine après nettoyage" fill sizes="500px" className="object-cover" style={cropStyle(after)} />
                <span className="absolute top-4 left-4 z-[2] h-24 w-20 overflow-hidden rounded-2xl border-[3px] border-white shadow-lg">
                  <Image src={beforePath} alt="" fill sizes="80px" className="object-cover" style={cropStyle(before)} />
                  <span className="absolute inset-x-0 bottom-0 bg-ink/70 py-0.5 text-center text-[10px] font-bold text-white uppercase">Avant</span>
                </span>
              </div>
            </div>
            <div>
              <p className="mb-2 font-semibold">Curseur avant / après</p>
              <BeforeAfterSlider project={project} />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="min-h-12 rounded-full bg-ink px-5 font-semibold text-white" onClick={save}>Enregistrer le cadrage (essai)</button>
            <button type="button" className="min-h-12 rounded-full border border-line px-5 font-semibold" onClick={restore}>Recharger le cadrage enregistré</button>
          </div>
          <p className="mt-2 text-sm text-label" role="status">{message}</p>
        </section>
      </div>
    </main>
  )
}
