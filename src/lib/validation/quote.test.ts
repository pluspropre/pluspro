import { describe, expect, it } from 'vitest'
import { antiSpamSchema, quoteSchema, step1Schema, step3Schema } from './quote'

const valid = {
  type: 'cabinets-medicaux',
  client: 'pro',
  surface: '250',
  frequency: 'hebdomadaire',
  postalCode: '67000',
  city: 'Strasbourg',
  fullName: 'Jean Dupont',
  email: 'jean@example.fr',
  phone: '06 12 34 56 78',
  consent: true,
}

describe('quote schema', () => {
  it('accepts a complete request', () => {
    expect(quoteSchema.safeParse(valid).success).toBe(true)
  })
  it('requires the surface in m²', () => {
    expect(quoteSchema.safeParse({ ...valid, surface: '' }).success).toBe(false)
    expect(quoteSchema.safeParse({ ...valid, surface: 'grand' }).success).toBe(false)
    expect(quoteSchema.safeParse({ ...valid, surface: '100-300' }).success).toBe(false)
  })
  it('accepts an optional window count', () => {
    expect(quoteSchema.safeParse({ ...valid, fenetres: '' }).success).toBe(true)
    expect(quoteSchema.safeParse({ ...valid, fenetres: '12' }).success).toBe(true)
    expect(quoteSchema.safeParse({ ...valid, fenetres: '-1' }).success).toBe(false)
  })
  it('requires consent', () => {
    const r = quoteSchema.safeParse({ ...valid, consent: false })
    expect(r.success).toBe(false)
  })
  it('rejects unknown services and bad postal codes', () => {
    expect(step1Schema.safeParse({ type: 'piscine', client: 'pro' }).success).toBe(false)
    expect(quoteSchema.safeParse({ ...valid, postalCode: '6700' }).success).toBe(false)
  })
  it('validates French phone numbers', () => {
    const phone = (p: string) => step3Schema.shape.phone.safeParse(p).success
    expect(phone('0612345678')).toBe(true)
    expect(phone('+33 6 12 34 56 78')).toBe(true)
    expect(phone('12345')).toBe(false)
  })
  it('flags the honeypot', () => {
    const attempt = { startedAt: 1, submissionId: '51e408ce-c2c0-4150-9d26-cd2f03e381d4' }
    expect(antiSpamSchema.safeParse({ ...attempt, website: 'http://spam' }).success).toBe(false)
    expect(antiSpamSchema.safeParse({ ...attempt, website: '' }).success).toBe(true)
  })
})
