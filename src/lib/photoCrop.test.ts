import { describe, expect, it } from 'vitest'
import { cropOverflow, cropStyle, DEFAULT_CROP, dragCrop, readCrop } from './photoCrop'
import { photoCropSchema } from './validation/photoCrop'

describe('non-destructive crops', () => {
  it('keeps existing photos unchanged until a crop is saved', () => {
    expect(cropStyle(null)).toBeUndefined()
    expect(cropStyle(undefined)).toBeUndefined()
  })
  it('applies the same position and zoom in every frame', () => {
    expect(cropStyle({ x: 25, y: 80, zoom: 2 })).toEqual({
      objectFit: 'cover', objectPosition: '25% 80%', transformOrigin: '25% 80%', transform: 'scale(2)', transition: 'none',
    })
  })
  it('calculates overflow for portrait and landscape images', () => {
    expect(cropOverflow(200, 250, 300, 600, 1)).toEqual({ x: 0, y: 150 })
    expect(cropOverflow(200, 250, 600, 300, 1)).toEqual({ x: 300, y: 0 })
    expect(cropOverflow(200, 250, 200, 250, 2)).toEqual({ x: 200, y: 250 })
  })
  it('moves the photo naturally and clamps without exposing empty space', () => {
    expect(dragCrop(DEFAULT_CROP, 20, -25, { x: 100, y: 100 })).toEqual({ x: 30, y: 75, zoom: 1 })
    expect(dragCrop(DEFAULT_CROP, 999, -999, { x: 100, y: 100 })).toEqual({ x: 0, y: 100, zoom: 1 })
    expect(dragCrop(DEFAULT_CROP, 15, 25, { x: 0, y: 0 })).toEqual(DEFAULT_CROP)
  })
  it('validates persisted metadata and rejects invalid values', () => {
    const crop = { x: 12, y: 50, zoom: 1.5 }
    expect(photoCropSchema.parse(crop)).toEqual(crop)
    expect(readCrop(crop)).toEqual(crop)
    for (const invalid of [{ x: -1, y: 50, zoom: 1 }, { x: 50, y: 50, zoom: 4 }, { x: '50', y: 50, zoom: 1 }, { x: 10, y: NaN, zoom: 1 }]) {
      expect(photoCropSchema.safeParse(invalid).success).toBe(false)
      expect(readCrop(invalid)).toBeNull()
    }
  })
})
