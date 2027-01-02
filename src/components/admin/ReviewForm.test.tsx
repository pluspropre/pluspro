// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { services } from '@/content/services'
import type { Tables } from '@/lib/supabase/database.types'
import { ReviewForm } from './ReviewForm'

const mocks = vi.hoisted(() => ({ saveReview: vi.fn(), push: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }))
vi.mock('@/app/admin/(protected)/avis/actions', () => ({ saveReview: mocks.saveReview }))

const initial: Tables<'reviews'> = {
  id: '4a478542-c952-4c72-82e4-0ddc098f59ee',
  author_name: 'Client test',
  author_context: 'Appartement',
  rating: 5,
  content: 'Très bien.',
  source: 'google',
  source_url: null,
  review_date: null,
  service_slugs: ['fin-de-bail', 'locations-courte-duree'],
  is_published: true,
  is_featured: false,
  sort_order: 1,
  created_at: '2026-12-01',
  updated_at: '2026-12-01',
}

const contextSelect = () => screen.getByRole<HTMLSelectElement>('combobox', { name: /contexte/i })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

describe('ReviewForm – contexte', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.saveReview.mockResolvedValue({ ok: true, data: { id: initial.id } })
  })
  afterEach(cleanup)

  it('proposes exactement les services du catalogue sans doublon et garde le contexte facultatif', async () => {
    render(<ReviewForm />)
    const select = contextSelect()
    const options = Array.from(select.options, (option) => option.value)
    expect(options).toEqual(['', ...services.map((service) => service.name)])
    expect(new Set(options).size).toBe(options.length)
    expect(options).toContain('Nettoyage en profondeur')
    expect(options).not.toContain('Appartement')
    expect(options).not.toContain('État des lieux')
    expect(select.required).toBe(false)
    expect(select.value).toBe('')
    submit()
    await waitFor(() => expect(mocks.saveReview).toHaveBeenCalledWith(expect.objectContaining({ author_context: '' })))
  })

  it('conserve un ancien contexte ambigu et les associations lors de la modification', async () => {
    render(<ReviewForm initial={initial} />)
    const select = contextSelect()
    expect(select.value).toBe('Appartement')
    expect(select.selectedOptions[0].textContent).toBe('Appartement (ancien contexte)')
    submit()
    await waitFor(() => expect(mocks.saveReview).toHaveBeenCalledWith(expect.objectContaining({
      author_context: 'Appartement',
      service_slugs: initial.service_slugs,
    })))
  })

  it('harmonise État des lieux avec Fin de bail sans changer les associations', async () => {
    render(<ReviewForm initial={{ ...initial, author_context: 'État des lieux' }} />)
    const select = contextSelect()
    expect(select.value).toBe('Fin de bail')
    expect(Array.from(select.options, (option) => option.value)).not.toContain('État des lieux')
    submit()
    await waitFor(() => expect(mocks.saveReview).toHaveBeenCalledWith(expect.objectContaining({
      author_context: 'Fin de bail',
      service_slugs: initial.service_slugs,
    })))
  })

  it('permet de choisir Nettoyage en profondeur ou de retirer le contexte sans toucher aux associations', async () => {
    render(<ReviewForm initial={initial} />)
    fireEvent.change(contextSelect(), { target: { value: 'Nettoyage en profondeur' } })
    submit()
    await waitFor(() => expect(mocks.saveReview).toHaveBeenLastCalledWith(expect.objectContaining({
      author_context: 'Nettoyage en profondeur',
      service_slugs: initial.service_slugs,
    })))
    fireEvent.change(contextSelect(), { target: { value: '' } })
    submit()
    await waitFor(() => expect(mocks.saveReview).toHaveBeenLastCalledWith(expect.objectContaining({
      author_context: '',
      service_slugs: initial.service_slugs,
    })))
  })
})
