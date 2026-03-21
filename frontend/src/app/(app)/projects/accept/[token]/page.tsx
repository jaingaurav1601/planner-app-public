'use client'

import { useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAcceptProjectInvite } from '@/hooks/useProjects'

export default function AcceptProjectInvitePage() {
  const params = useParams()
  const token = params.token as string
  const router = useRouter()
  const { mutate, isPending, isSuccess, isError } = useAcceptProjectInvite()
  const fired = useRef(false)

  useEffect(() => {
    if (token && !fired.current) {
      fired.current = true
      mutate(token)
    }
  }, [token, mutate])

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#0d1420] border-white/10">
        <CardHeader>
          <CardTitle className="text-center">Project Invite</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6 py-4">
          {isPending && (
            <>
              <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto" />
              <p className="text-sm text-muted-foreground">Accepting invite…</p>
            </>
          )}

          {isSuccess && (
            <>
              <span className="text-4xl" role="img" aria-label="Success">✅</span>
              <p className="text-center text-sm text-foreground">
                Invite accepted! You now have access to this project.
              </p>
              <Button onClick={() => router.push('/projects')}>
                Go to Projects
              </Button>
            </>
          )}

          {isError && (
            <>
              <span className="text-4xl" role="img" aria-label="Error">❌</span>
              <p className="text-center text-sm text-destructive">
                This invite link is invalid or has expired.
              </p>
              <Button variant="outline" onClick={() => router.push('/projects')}>
                Go to Projects
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
