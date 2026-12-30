import { describe, expect, it } from 'vitest'
import { cropOverflow, cropStyle, DEFAULT_CROP, dragCrop, dragCropInFrame, positionCropInFrame, readCrop } from './photoCrop'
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
  it('allows horizontal dragging of a portrait at its initial zoom without empty borders', () => {
    const geometry = { frameWidth: 200, frameHeight: 250, imageWidth: 300, imageHeight: 600 }
    const right = dragCropInFrame(DEFAULT_CROP, 30, 0, geometry)
    const left = dragCropInFrame(DEFAULT_CROP, -30, 0, geometry)
    expect(right.zoom).toBeGreaterThan(1)
    expect(right.x).toBeLessThan(50)
    expect(left.zoom).toBe(right.zoom)
    expect(left.x).toBeGreaterThan(50)
    expect(right.y).toBe(50)
    expect(left.y).toBe(50)
    const reverse = dragCropInFrame(DEFAULT_CROP, -10, 0, geometry, right.zoom)
    expect(reverse.zoom).toBe(right.zoom)
    expect(reverse.x).toBeGreaterThan(50)
  })
  it('keeps ordinary vertical panning at 100% and handles landscapes in the other direction', () => {
    const portrait = { frameWidth: 200, frameHeight: 250, imageWidth: 300, imageHeight: 600 }
    expect(dragCropInFrame(DEFAULT_CROP, 2, 30, portrait).zoom).toBe(1)
    expect(dragCropInFrame(DEFAULT_CROP, 0, 30, portrait).y).toBeLessThan(50)
    const landscape = { ...portrait, imageWidth: 600, imageHeight: 300 }
    const down = dragCropInFrame(DEFAULT_CROP, 0, 30, landscape)
    expect(down.zoom).toBeGreaterThan(1)
    expect(down.y).toBeLessThan(50)
    expect(dragCropInFrame(DEFAULT_CROP, 5000, 0, portrait).zoom).toBe(3)
  })
  it('preserves previously adjusted zoom and supports precise horizontal controls', () => {
    const geometry = { frameWidth: 200, frameHeight: 250, imageWidth: 300, imageHeight: 600 }
    const start = { ...DEFAULT_CROP, zoom: 2 }
    expect(dragCropInFrame(start, 15, 0, geometry).zoom).toBe(2)
    expect(positionCropInFrame(DEFAULT_CROP, 'x', 30, geometry)).toEqual({ x: 30, y: 50, zoom: 1.2 })
    expect(positionCropInFrame(DEFAULT_CROP, 'y', 30, geometry)).toEqual({ x: 50, y: 30, zoom: 1 })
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
