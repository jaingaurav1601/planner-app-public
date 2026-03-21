'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthStore } from '@/store/authStore'
import { register as registerService } from '@/services/auth.service'
import { caregiversService } from '@/services/caregivers.service'
import { projectsService } from '@/services/projects.service'
import { isAxiosError } from 'axios'
import Link from 'next/link'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
})

type RegisterFormData = z.infer<typeof registerSchema>

export default function RegisterForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const inviteToken = searchParams.get('invite')
  const projectInviteToken = searchParams.get('projectInvite')
  const redirectParam = searchParams.get('redirect')
  const loginStore = useAuthStore(s => s.login)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterFormData) => {
    setLoading(true)
    setError(null)
    try {
      const result = await registerService(data.name, data.email, data.password)
      loginStore(result.user, result.accessToken, result.refreshToken)
      if (inviteToken) {
        try {
          await caregiversService.acceptInvite(inviteToken)
        } catch {
          // non-critical
        }
        router.push('/caregivers')
      } else if (projectInviteToken) {
        try {
          await projectsService.acceptInvite(projectInviteToken)
        } catch {
          // non-critical
        }
        router.push('/projects')
      } else if (redirectParam && redirectParam.startsWith('/')) {
        router.push(redirectParam)
      } else {
        router.push('/dashboard')
      }
    } catch (err) {
      const message = isAxiosError(err)
        ? err.response?.data?.message ?? 'Something went wrong. Please try again.'
        : 'An unexpected error occurred.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md bg-[#111827] border border-[#1e2d40] rounded-2xl shadow-2xl">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>Sign up for Planner App</CardDescription>
      </CardHeader>
      <CardContent>
        {inviteToken && (
          <div className="mb-4 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-300">
            You were invited to join Planner. Create your account to accept the invitation.
          </div>
        )}
        {projectInviteToken && (
          <div className="mb-4 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-300">
            You were invited to join a project. Create your account to accept the invitation.
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="John Doe"
              className="bg-[#0d1117] border-[#1e2d40] text-white placeholder:text-slate-600 focus:border-indigo-500"
              {...register('name')}
            />
            {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              className="bg-[#0d1117] border-[#1e2d40] text-white placeholder:text-slate-600 focus:border-indigo-500"
              {...register('email')}
            />
            {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="bg-[#0d1117] border-[#1e2d40] text-white placeholder:text-slate-600 focus:border-indigo-500"
              {...register('password')}
            />
            {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="••••••••"
              className="bg-[#0d1117] border-[#1e2d40] text-white placeholder:text-slate-600 focus:border-indigo-500"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && <p className="text-sm text-red-500">{errors.confirmPassword.message}</p>}
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
          <p className="text-sm text-center text-muted-foreground">
            Already have an account?{' '}
            <Link href="/login" className="text-primary hover:underline">Sign in</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
