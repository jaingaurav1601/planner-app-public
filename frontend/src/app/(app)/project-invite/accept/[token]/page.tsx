'use client'
import { useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAcceptProjectInvite } from '@/hooks/useProjects'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function AcceptProjectInvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const accept = useAcceptProjectInvite()
  const called = useRef(false)

  useEffect(() => {
    if (called.current) return
    called.current = true
    accept.mutate(token)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  if (accept.isPending) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 size={40} className="animate-spin text-indigo-500" />
        <p className="text-muted-foreground">Accepting invite…</p>
      </div>
    )
  }

  if (accept.isSuccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
        <CheckCircle2 size={48} className="text-green-500" />
        <h2 className="text-xl font-semibold">You&apos;re in!</h2>
        <p className="text-muted-foreground text-sm">The invite was accepted successfully.</p>
        <Button onClick={() => router.push('/projects')}>Go to Projects</Button>
      </div>
    )
  }

  if (accept.isError) {
    const message =
      (accept.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'This invite link is invalid or has expired.'
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
        <XCircle size={48} className="text-destructive" />
        <h2 className="text-xl font-semibold">Invite failed</h2>
        <p className="text-muted-foreground text-sm">{message}</p>
        <Button variant="outline" onClick={() => router.push('/projects')}>Go to Projects</Button>
      </div>
    )
  }

  return null
}
