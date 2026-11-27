import { Suspense } from 'react'
import { PlatformClient } from '@/components/platform-client'

export default function PlatformPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-[#f2f4ef] text-emerald-900">
          Жүктелуде...
        </div>
      }
    >
      <div className="platform-font">
        <PlatformClient />
      </div>
    </Suspense>
  )
}
