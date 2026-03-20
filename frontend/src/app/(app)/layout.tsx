import { Sidebar } from '@/components/layout/Sidebar'
import { TopNav } from '@/components/layout/TopNav'
import { BottomNav } from '@/components/layout/BottomNav'
import { AuthGuard } from '@/components/auth/AuthGuard'
import { PageTransition } from '@/components/layout/PageTransition'
import { ActingAsBanner } from '@/components/caregiver/ActingAsBanner'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-[#0a0f1e]">
        <Sidebar />
        <div className="flex-1 flex flex-col">
          <TopNav />
          <ActingAsBanner />
          <main className="flex-1 p-6 pb-20 md:pb-6 overflow-auto bg-[#0a0f1e]">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
      </div>
      <BottomNav />
    </AuthGuard>
  )
}
