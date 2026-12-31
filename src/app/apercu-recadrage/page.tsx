import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CropDemo } from './CropDemo'

export const metadata: Metadata = {
  title: 'Test du recadrage des photos',
  robots: { index: false, follow: false },
}

export default function CropPreviewPage() {
  if (process.env.VERCEL_ENV === 'production' || (process.env.VERCEL_ENV !== 'preview' && process.env.CROP_DEMO !== '1' && process.env.NODE_ENV !== 'development')) notFound()
  return <CropDemo />
}
