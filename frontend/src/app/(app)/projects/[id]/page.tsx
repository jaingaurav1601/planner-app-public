'use client'

import React, { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { TaskList } from '@/components/tasks/TaskList'
import { TaskForm } from '@/components/tasks/TaskForm'
import { useProject, useInviteMember, useRemoveMember, useUpdateMemberRole } from '@/hooks/useProjects'
import { useTasks, useCreateTask } from '@/hooks/useTasks'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft, Plus, Users, ListTodo } from 'lucide-react'
import type { Task } from '@/types/task.types'
import type { ProjectRole } from '@/types/project.types'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

type Tab = 'tasks' | 'members'

function RoleBadge({ role }: { role: ProjectRole }) {
  if (role === 'OWNER') {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-900/30 text-amber-300 border border-amber-700/50">
        Owner
      </span>
    )
  }
  if (role === 'MEMBER') {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-900/30 text-indigo-300 border border-indigo-700/50">
        Member
      </span>
    )
  }
  return (
    <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
      Viewer
    </span>
  )
}

export default function ProjectDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const user = useAuthStore((s) => s.user)

  const [activeTab, setActiveTab] = useState<Tab>('tasks')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [showTaskForm, setShowTaskForm] = useState(false)

  // Inline add-task form state
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskPriority, setNewTaskPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM')
  const [showInlineForm, setShowInlineForm] = useState(false)

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'MEMBER' | 'VIEWER'>('MEMBER')

  const { data: projectData, isLoading: projectLoading, isError: projectError } = useProject(id)
  const { data: tasksData, isLoading: tasksLoading } = useTasks({ projectId: id })

  const createTask = useCreateTask()
  const inviteMember = useInviteMember(id)
  const removeMember = useRemoveMember(id)
  const updateMemberRole = useUpdateMemberRole(id)

  const project = projectData?.project
  const tasks = tasksData?.tasks ?? []
  const members = project?.members ?? []

  const currentMember = members.find((m) => (m.userId ?? m.user?.id) === user?.id)
  const isOwner = currentMember?.role === 'OWNER'

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    createTask.mutate(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { title: newTaskTitle.trim(), priority: newTaskPriority, projectId: id } as any,
      {
        onSuccess: () => {
          setNewTaskTitle('')
          setNewTaskPriority('MEDIUM')
          setShowInlineForm(false)
        },
      }
    )
  }

  function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    inviteMember.mutate(
      { email: inviteEmail.trim(), role: inviteRole },
      {
        onSuccess: () => {
          setInviteEmail('')
          setInviteRole('MEMBER')
        },
      }
    )
  }

  if (projectLoading) {
    return (
      <FadeContentAny className="p-4 md:p-6">
        <div className="flex items-center gap-2 mb-6">
          <div className="h-8 w-8 bg-[#0d1420] animate-pulse rounded border border-white/10" />
          <div className="h-7 w-48 bg-[#0d1420] animate-pulse rounded border border-white/10" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-[#0d1420] animate-pulse rounded-xl border border-white/10" />
          ))}
        </div>
      </FadeContentAny>
    )
  }

  if (projectError || !project) {
    return (
      <FadeContentAny className="p-4 md:p-6">
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-white mb-6">
          <ArrowLeft size={14} />
          Back to Projects
        </Link>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-destructive text-sm font-medium">
            {projectError ? 'Failed to load project. You may not have access.' : 'Project not found.'}
          </p>
          <Button variant="ghost" size="sm" className="mt-4" onClick={() => router.push('/projects')}>
            Go to Projects
          </Button>
        </div>
      </FadeContentAny>
    )
  }

  return (
    <FadeContentAny className="p-4 md:p-6">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white mb-3 transition-colors"
        >
          <ArrowLeft size={12} />
          Projects
        </Link>
        <h1 className="text-2xl font-bold">
          <ShinyText>{project.name}</ShinyText>
        </h1>
        {project.description && (
          <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-[#0d1420] border border-white/10 rounded-lg mb-6 w-fit">
        <button
          onClick={() => setActiveTab('tasks')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'tasks'
              ? 'bg-[#1e2d40] text-white'
              : 'text-muted-foreground hover:text-white'
          }`}
        >
          <ListTodo size={14} />
          Tasks
        </button>
        <button
          onClick={() => setActiveTab('members')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'members'
              ? 'bg-[#1e2d40] text-white'
              : 'text-muted-foreground hover:text-white'
          }`}
        >
          <Users size={14} />
          Members
          <span className="text-xs text-muted-foreground">({members.length})</span>
        </button>
      </div>

      {/* Tasks Tab */}
      {activeTab === 'tasks' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              {tasks.length} task{tasks.length !== 1 ? 's' : ''}
            </p>
            <Button size="sm" onClick={() => setShowInlineForm((v) => !v)}>
              <Plus size={14} className="mr-1.5" />
              Add Task
            </Button>
          </div>

          {showInlineForm && (
            <Card className="mb-4 bg-[#111827] border-white/10">
              <CardContent className="pt-4">
                <form onSubmit={handleAddTask} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="new-task-title">Task title</Label>
                    <Input
                      id="new-task-title"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="What needs to be done?"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="new-task-priority">Priority</Label>
                    <select
                      id="new-task-priority"
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value as typeof newTaskPriority)}
                      className="w-full border border-white/10 rounded px-3 py-2 text-sm bg-[#0d1420] text-white"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={createTask.isPending}>
                      {createTask.isPending ? 'Adding…' : 'Add Task'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowInlineForm(false)
                        setNewTaskTitle('')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <TaskList
            tasks={tasks}
            isLoading={tasksLoading}
            onEdit={(task) => {
              setEditingTask(task)
              setShowTaskForm(true)
            }}
          />

          <TaskForm
            open={showTaskForm}
            onOpenChange={(open) => {
              setShowTaskForm(open)
              if (!open) setEditingTask(null)
            }}
            initialTask={editingTask ?? undefined}
          />
        </div>
      )}

      {/* Members Tab */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="space-y-2">
            {members.map((member) => (
              <Card key={member.id} className="bg-[#111827] border-[#1e2d40]">
                <CardContent className="py-3 px-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex-shrink-0 w-9 h-9 rounded-full bg-[#1e2d40] border border-white/10 flex items-center justify-center text-sm font-semibold text-white/70">
                      {member.user.name?.charAt(0)?.toUpperCase() ?? '?'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{member.user.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{member.user.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isOwner && member.role !== 'OWNER' ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            updateMemberRole.mutate({
                              memberId: member.id,
                              role: e.target.value as 'MEMBER' | 'VIEWER',
                            })
                          }
                          className="text-xs border border-white/10 rounded px-2 py-1 bg-[#0d1420] text-white"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs text-destructive hover:text-destructive px-2 h-7"
                          onClick={() => removeMember.mutate(member.id)}
                          disabled={removeMember.isPending}
                        >
                          Remove
                        </Button>
                      </>
                    ) : (
                      <RoleBadge role={member.role} />
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}

            {members.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">No members yet.</div>
            )}
          </div>

          {isOwner && (
            <Card className="bg-[#111827] border-[#1e2d40]">
              <CardContent className="pt-4">
                <p className="text-sm font-medium mb-3">Invite a member</p>
                <form onSubmit={handleInvite} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="invite-email">Email address</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="colleague@example.com"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="invite-role">Role</Label>
                    <select
                      id="invite-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as 'MEMBER' | 'VIEWER')}
                      className="w-full border border-white/10 rounded px-3 py-2 text-sm bg-[#0d1420] text-white"
                    >
                      <option value="MEMBER">Member — can create and edit tasks</option>
                      <option value="VIEWER">Viewer — read-only access</option>
                    </select>
                  </div>
                  <Button type="submit" size="sm" disabled={inviteMember.isPending}>
                    {inviteMember.isPending ? 'Sending…' : 'Send Invite'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </FadeContentAny>
  )
}
