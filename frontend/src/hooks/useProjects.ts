import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { projectsService } from '@/services/projects.service'
import { toast } from 'sonner'
import type { CreateProjectInput, UpdateProjectInput, InviteMemberInput } from '@/types/project.types'

// ── Query keys ──────────────────────────────────────────────────────────────

export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
  detail: (id: string) => [...projectKeys.all, 'detail', id] as const,
}

// ── Queries ─────────────────────────────────────────────────────────────────

export function useProjects() {
  return useQuery({
    queryKey: projectKeys.list(),
    queryFn: projectsService.listProjects,
    staleTime: 30000,
  })
}

export function useProject(id: string) {
  return useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: () => projectsService.getProject(id),
    enabled: !!id,
    staleTime: 30000,
  })
}

// ── Mutations ───────────────────────────────────────────────────────────────

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateProjectInput) => projectsService.createProject(input),
    onSuccess: () => {
      toast.success('Project created')
      queryClient.invalidateQueries({ queryKey: projectKeys.list() })
    },
    onError: () => toast.error('Failed to create project'),
  })
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateProjectInput) => projectsService.updateProject(projectId, input),
    onSuccess: () => {
      toast.success('Project updated')
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) })
      queryClient.invalidateQueries({ queryKey: projectKeys.list() })
    },
    onError: () => toast.error('Failed to update project'),
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (projectId: string) => projectsService.deleteProject(projectId),
    onSuccess: () => {
      toast.success('Project deleted')
      queryClient.invalidateQueries({ queryKey: projectKeys.list() })
    },
    onError: () => toast.error('Failed to delete project'),
  })
}

export function useInviteMember(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: InviteMemberInput) => projectsService.inviteMember(projectId, input),
    onSuccess: () => {
      toast.success('Invite sent')
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) })
    },
    onError: () => toast.error('Failed to send invite'),
  })
}

export function useRemoveMember(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => projectsService.removeMember(projectId, memberId),
    onSuccess: () => {
      toast.success('Member removed')
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) })
    },
    onError: () => toast.error('Failed to remove member'),
  })
}

export function useUpdateMemberRole(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: 'MEMBER' | 'VIEWER' }) =>
      projectsService.updateMemberRole(projectId, memberId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) })
    },
    onError: () => toast.error('Failed to update role'),
  })
}

export function useAcceptProjectInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => projectsService.acceptInvite(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.list() })
    },
  })
}
