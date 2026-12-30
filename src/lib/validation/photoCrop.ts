import { z } from 'zod'
import { MAX_CROP_ZOOM } from '@/lib/photoCrop'

export const photoCropSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  zoom: z.number().min(1).max(MAX_CROP_ZOOM),
}).nullable().optional()
