import type { CSSProperties } from 'react'

/** Normalised position across the available overflow, and zoom relative to cover. */
export type PhotoCrop = { x: number; y: number; zoom: number }
export const DEFAULT_CROP: PhotoCrop = { x: 50, y: 50, zoom: 1 }
export const MAX_CROP_ZOOM = 3

export function readCrop(value: unknown): PhotoCrop | null {
  if (!value || typeof value !== 'object') return null
  const { x, y, zoom } = value as Partial<PhotoCrop>
  if (typeof x !== 'number' || typeof y !== 'number' || typeof zoom !== 'number') return null
  if (![x, y, zoom].every(Number.isFinite) || x < 0 || x > 100 || y < 0 || y > 100 || zoom < 1 || zoom > MAX_CROP_ZOOM) return null
  return { x, y, zoom }
}

export function cropStyle(value: unknown): CSSProperties | undefined {
  const crop = readCrop(value)
  if (!crop) return undefined
  const position = `${crop.x}% ${crop.y}%`
  return {
    objectFit: 'cover',
    objectPosition: position,
    transformOrigin: position,
    transform: `scale(${crop.zoom})`,
    transition: 'none',
  }
}

export function cropOverflow(frameWidth: number, frameHeight: number, imageWidth: number, imageHeight: number, zoom: number) {
  if (Math.min(frameWidth, frameHeight, imageWidth, imageHeight) <= 0) return { x: 0, y: 0 }
  const cover = Math.max(frameWidth / imageWidth, frameHeight / imageHeight) * zoom
  return {
    x: Math.max(0, imageWidth * cover - frameWidth),
    y: Math.max(0, imageHeight * cover - frameHeight),
  }
}

const limit = (n: number) => Math.round(Math.max(0, Math.min(100, n)) * 100) / 100

/** Dragging right/down moves the picture right/down, never exposing blank borders. */
export function dragCrop(start: PhotoCrop, dx: number, dy: number, overflow: { x: number; y: number }): PhotoCrop {
  return {
    ...start,
    x: overflow.x > 0.1 ? limit(start.x - (dx / overflow.x) * 100) : start.x,
    y: overflow.y > 0.1 ? limit(start.y - (dy / overflow.y) * 100) : start.y,
  }
}
