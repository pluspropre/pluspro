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

export type CropGeometry = {
  frameWidth: number
  frameHeight: number
  imageWidth: number
  imageHeight: number
}

function overflowFor(geometry: CropGeometry, zoom: number) {
  return cropOverflow(geometry.frameWidth, geometry.frameHeight, geometry.imageWidth, geometry.imageHeight, zoom)
}

/**
 * At minimum cover zoom, one axis can have no excess image to pan.
 * Add only the zoom needed for an intentional drag in that direction.
 * Keep the attained zoom during the gesture so reversing direction is stable.
 */
export function dragCropInFrame(start: PhotoCrop, dx: number, dy: number, geometry: CropGeometry, previousZoom = start.zoom): PhotoCrop {
  if (Math.min(geometry.frameWidth, geometry.frameHeight, geometry.imageWidth, geometry.imageHeight) <= 0) return start
  const initialOverflow = overflowFor(geometry, start.zoom)
  const blockedX = initialOverflow.x <= 0.1
  const blockedY = initialOverflow.y <= 0.1
  const autoActive = previousZoom > start.zoom
  const wantsX = blockedX && Math.abs(dx) >= 5 && (autoActive || Math.abs(dx) >= Math.abs(dy) * 0.75)
  const wantsY = blockedY && Math.abs(dy) >= 5 && (autoActive || Math.abs(dy) >= Math.abs(dx) * 0.75)

  if (!autoActive && !wantsX && !wantsY) return dragCrop(start, dx, dy, initialOverflow)

  const needed = Math.max(
    previousZoom,
    start.zoom * 1.15,
    wantsX ? start.zoom * (1 + (2.2 * Math.abs(dx)) / geometry.frameWidth) : start.zoom,
    wantsY ? start.zoom * (1 + (2.2 * Math.abs(dy)) / geometry.frameHeight) : start.zoom,
  )
  const zoom = Math.min(MAX_CROP_ZOOM, Math.round(Math.ceil(needed * 20 - 1e-8) * 5) / 100)
  const anchor = { ...start, x: blockedX ? 50 : start.x, y: blockedY ? 50 : start.y, zoom }
  return dragCrop(anchor, dx, dy, overflowFor(geometry, zoom))
}

/** Give the keyboard-accessible position control room to move on a fitted axis too. */
export function positionCropInFrame(start: PhotoCrop, axis: 'x' | 'y', position: number, geometry: CropGeometry): PhotoCrop {
  const overflow = overflowFor(geometry, start.zoom)
  const zoom = overflow[axis] <= 0.1 && position !== start[axis]
    ? Math.min(MAX_CROP_ZOOM, Math.round(Math.ceil(start.zoom * 1.2 * 20 - 1e-8) * 5) / 100)
    : start.zoom
  return { ...start, [axis]: limit(position), zoom }
}
