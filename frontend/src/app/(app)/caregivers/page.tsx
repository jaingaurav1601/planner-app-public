'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCaregiverLinks, useSendCaregiverInvite, useRevokeCaregiverLink } from '@/hooks/useCaregivers'
import { useCaregiverStore } from '@/store/caregiverStore'
import { format } from 'date-fns'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function CaregiversPage() {
  const [email, setEmail] = useState('')
  const router = useRouter()
  const setActingAs = useCaregiverStore((s) => s.setActingAs)

  const { data, isLoading, isError } = useCaregiverLinks()
  const sendInvite = useSendCaregiverInvite()
  const revokeLink = useRevokeCaregiverLink()

  function handleSendInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    sendInvite.mutate(email.trim(), {
      onSuccess: () => setEmail(''),
    })
  }

  const managing = (data?.managing ?? []).filter((l) => l.status === 'ACTIVE')
  const managedBy = (data?.managedBy ?? []).filter((l) => l.status === 'ACTIVE')
  const pendingInvites = data?.pendingInvites ?? []

  return (
    <FadeContentAny className="p-4 md:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">
          <ShinyText>Family</ShinyText>
        </h1>
        <p className="text-sm text-muted-foreground">Manage your family or care relationships.</p>
      </div>

      {isError && (
        <p className="text-sm text-destructive mb-4">Failed to load caregiver data. Please try again.</p>
      )}

      {/* Send Invite */}
      <Card className="mb-6 bg-[#0d1420] border-white/10">
        <CardHeader>
          <CardTitle className="text-base">Add someone to manage</CardTitle>
          <CardDescription>Enter the email of the person whose account you&apos;d like to help manage.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSendInvite} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 space-y-1">
              <Label htmlFor="caregiver-email" className="sr-only">
                Email address
              </Label>
              <Input
                id="caregiver-email"
                type="email"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#0a0f1a] border-white/10"
                required
              />
            </div>
            <Button type="submit" disabled={sendInvite.isPending || !email.trim()}>
              {sendInvite.isPending ? 'Sending…' : 'Send Invite'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* People I'm managing */}
      <section className="mb-6">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          People I&apos;m managing
        </h2>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 bg-[#0d1420] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : managing.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">You are not managing anyone yet.</p>
        ) : (
          <div className="space-y-2">
            {managing.map((link) => (
              <Card key={link.id} className="bg-[#0d1420] border-white/10">
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <div>
                    <p className="text-sm font-medium">{link.dependent?.name}</p>
                    <p className="text-xs text-muted-foreground">{link.dependent?.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (link.dependent) {
                          setActingAs({ id: link.dependent.id, name: link.dependent.name })
                          router.push('/dashboard')
                        }
                      }}
                    >
                      Switch to account
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={revokeLink.isPending}
                      onClick={() => revokeLink.mutate(link.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* My caregivers */}
      <section className="mb-6">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          My caregivers
        </h2>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 bg-[#0d1420] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : managedBy.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">No one is managing your account.</p>
        ) : (
          <div className="space-y-2">
            {managedBy.map((link) => (
              <Card key={link.id} className="bg-[#0d1420] border-white/10">
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <div>
                    <p className="text-sm font-medium">{link.caregiver?.name}</p>
                    <p className="text-xs text-muted-foreground">{link.caregiver?.email}</p>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={revokeLink.isPending}
                    onClick={() => revokeLink.mutate(link.id)}
                  >
                    Revoke
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Pending invites */}
      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Pending invites
        </h2>
        {isLoading ? (
          <div className="space-y-2">
            {[1].map((i) => (
              <div key={i} className="h-14 bg-[#0d1420] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : pendingInvites.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">No pending invites.</p>
        ) : (
          <div className="space-y-2">
            {pendingInvites.map((invite) => (
              <Card key={invite.id} className="bg-[#0d1420] border-white/10">
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <div>
                    <p className="text-sm font-medium">{invite.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Expires {format(new Date(invite.expiresAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={sendInvite.isPending}
                    onClick={() => sendInvite.mutate(invite.email)}
                  >
                    Resend
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </FadeContentAny>
  )
}
