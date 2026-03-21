import api from '@/lib/api'
import type {
  Project,
  ProjectsResponse,
  ProjectMember,
  ProjectInvite,
  CreateProjectInput,
  UpdateProjectInput,
  InviteMemberInput,
} from '@/types/project.types'

export const projectsService = {
  // Projects CRUD
  createProject: async (input: CreateProjectInput): Promise<{ project: Project; role: string }> => {
    const { data } = await api.post<{ data: { project: Project; role: string } }>('/api/projects', input)
    return data.data
  },

  listProjects: async (): Promise<ProjectsResponse> => {
    const { data } = await api.get<{ data: ProjectsResponse }>('/api/projects')
    return data.data
  },

  getProject: async (id: string): Promise<{ project: Project }> => {
    const { data } = await api.get<{ data: { project: Project } }>(`/api/projects/${id}`)
    return data.data
  },

  updateProject: async (id: string, input: UpdateProjectInput): Promise<{ project: Project }> => {
    const { data } = await api.patch<{ data: { project: Project } }>(`/api/projects/${id}`, input)
    return data.data
  },

  deleteProject: async (id: string): Promise<void> => {
    await api.delete(`/api/projects/${id}`)
  },

  // Members
  listMembers: async (projectId: string): Promise<{ members: ProjectMember[] }> => {
    const { data } = await api.get<{ data: { members: ProjectMember[] } }>(`/api/projects/${projectId}/members`)
    return data.data
  },

  updateMemberRole: async (
    projectId: string,
    memberId: string,
    role: 'MEMBER' | 'VIEWER'
  ): Promise<{ member: ProjectMember }> => {
    const { data } = await api.patch<{ data: { member: ProjectMember } }>(
      `/api/projects/${projectId}/members/${memberId}`,
      { role }
    )
    return data.data
  },

  removeMember: async (projectId: string, memberId: string): Promise<void> => {
    await api.delete(`/api/projects/${projectId}/members/${memberId}`)
  },

  // Invites
  inviteMember: async (projectId: string, input: InviteMemberInput): Promise<{ invite: ProjectInvite }> => {
    const { data } = await api.post<{ data: { invite: ProjectInvite } }>(
      `/api/projects/${projectId}/invite`,
      input
    )
    return data.data
  },

  acceptInvite: async (token: string): Promise<void> => {
    await api.post(`/api/project-invites/accept/${token}`)
  },
}
