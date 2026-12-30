'use client'
import Image from 'next/image'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { cropStyle, DEFAULT_CROP, dragCropInFrame, MAX_CROP_ZOOM, positionCropInFrame, type CropGeometry, type PhotoCrop } from '@/lib/photoCrop'
import { cn } from '@/lib/utils'

type Props = {
  src: string
  label: string
  crop: PhotoCrop | null
  onChange: (crop: PhotoCrop | null) => void
  aspect?: string
  disabled?: boolean
}

export function PhotoCropEditor({ src, label, crop, onChange, aspect = 'aspect-[4/5]', disabled }: Props) {
  const id = useId()
  const image = useRef<HTMLImageElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; start: PhotoCrop; geometry: CropGeometry; zoom: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const current = crop ?? DEFAULT_CROP

  function getGeometry(): CropGeometry | null {
    const img = image.current
    const box = frame.current
    if (!img?.naturalWidth || !img.naturalHeight || !box?.clientWidth || !box.clientHeight) return null
    return { frameWidth: box.clientWidth, frameHeight: box.clientHeight, imageWidth: img.naturalWidth, imageHeight: img.naturalHeight }
  }

  function adjustPosition(axis: 'x' | 'y', position: number) {
    const geometry = getGeometry()
    onChange(geometry ? positionCropInFrame(current, axis, position, geometry) : { ...current, [axis]: position })
  }

  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (disabled || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    const geometry = getGeometry()
    if (!geometry) return
    drag.current = {
      pointer: e.pointerId, x: e.clientX, y: e.clientY, start: current, geometry, zoom: current.zoom,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }

  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.pointer !== e.pointerId) return
    const next = dragCropInFrame(active.start, e.clientX - active.x, e.clientY - active.y, active.geometry, active.zoom)
    active.zoom = next.zoom
    onChange(next)
  }

  function stopDrag(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== e.pointerId) return
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    setDragging(false)
  }

  return (
    <div className="min-w-0" role="group" aria-label={`Recadrage : ${label}`}>
      <div
        ref={frame}
        data-testid="crop-frame"
        className={cn('relative touch-none select-none overflow-hidden rounded-[20px] bg-surface-2', aspect, disabled ? 'cursor-default' : dragging ? 'cursor-grabbing' : 'cursor-grab')}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
      >
        <Image ref={image} src={src} alt={label} fill unoptimized draggable={false} sizes="(max-width: 768px) 100vw, 600px" className="pointer-events-none object-cover" style={cropStyle(current)} />
      </div>
      <p className="mt-2 text-[13px] text-label">Glissez la photo dans toutes les directions. Le zoom s’ajuste si nécessaire pour éviter les bords vides.</p>
      <div className="mt-3 grid gap-2">
        <label htmlFor={`${id}-zoom`} className="flex items-center justify-between gap-2 text-[14px] font-semibold text-ink">
          Zoom <span>{Math.round(current.zoom * 100)} %</span>
        </label>
        <input id={`${id}-zoom`} aria-label={`Zoom : ${label}`} className="h-10 w-full accent-[#0F766E]" type="range" min={1} max={MAX_CROP_ZOOM} step={0.05} value={current.zoom} disabled={disabled} onChange={(e) => onChange({ ...current, zoom: Number(e.target.value) })} />
        <details className="text-[13px] text-label">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-ink">Ajuster la position précisément</summary>
          <label htmlFor={`${id}-x`} className="block">Horizontal</label>
          <input id={`${id}-x`} aria-label={`Position horizontale : ${label}`} className="h-10 w-full accent-[#0F766E]" type="range" min={0} max={100} step={1} value={current.x} disabled={disabled} onChange={(e) => adjustPosition('x', Number(e.target.value))} />
          <label htmlFor={`${id}-y`} className="block">Vertical</label>
          <input id={`${id}-y`} aria-label={`Position verticale : ${label}`} className="h-10 w-full accent-[#0F766E]" type="range" min={0} max={100} step={1} value={current.y} disabled={disabled} onChange={(e) => adjustPosition('y', Number(e.target.value))} />
        </details>
        <button type="button" disabled={disabled || !crop} onClick={() => onChange(null)} className="min-h-11 rounded-full border border-line bg-white px-3 text-[14px] font-semibold text-ink disabled:opacity-50">
          Réinitialiser le cadrage
        </button>
      </div>
    </div>
  )
}
