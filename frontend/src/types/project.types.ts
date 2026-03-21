export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER'
export type ProjectStatus = 'ACTIVE' | 'ARCHIVED'

export interface Project {
  id: string
  name: string
  description?: string | null
  status: ProjectStatus
  createdById: string | null
  createdAt: string
  updatedAt: string
  members?: ProjectMember[]
}

export interface ProjectMember {
  id: string
  role: ProjectRole
  userId: string
  joinedAt?: string
  user: {
    id: string
    name: string
    email: string
  }
}

export interface ProjectInvite {
  id: string
  email: string
  role: ProjectRole
  token: string
  expiresAt: string
  accepted: boolean
  createdAt: string
}

export interface ProjectsResponse {
  projects: Project[]
}

export interface CreateProjectInput {
  name: string
  description?: string | null
}

export interface UpdateProjectInput {
  name?: string
  description?: string | null
  status?: ProjectStatus
}

export interface InviteMemberInput {
  email: string
  role: 'MEMBER' | 'VIEWER'
}
