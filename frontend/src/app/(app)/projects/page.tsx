'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useProjects, useCreateProject } from '@/hooks/useProjects'
import { FolderKanban, Plus, ChevronRight } from 'lucide-react'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function ProjectsPage() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [showForm, setShowForm] = useState(false)

  const { data, isLoading, isError } = useProjects()
  const createProject = useCreateProject()

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    createProject.mutate(
      { name: name.trim(), description: description.trim() || null },
      {
        onSuccess: () => {
          setName('')
          setDescription('')
          setShowForm(false)
        },
      }
    )
  }

  const projects = data?.projects ?? []

  return (
    <FadeContentAny className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">
          <ShinyText>Projects</ShinyText>
        </h1>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus size={16} className="mr-1.5" />
          New Project
        </Button>
      </div>

      {isError && (
        <p className="text-sm text-destructive mb-4">Failed to load projects. Please try again.</p>
      )}

      {showForm && (
        <Card className="mb-6 bg-[#0d1420] border-white/10">
          <CardHeader>
            <CardTitle className="text-base">Create a project</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="project-name">Project name</Label>
                <Input
                  id="project-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Q2 Marketing Campaign"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="project-description">Description (optional)</Label>
                <Input
                  id="project-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this project about?"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={createProject.isPending}>
                  {createProject.isPending ? 'Creating…' : 'Create Project'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-[#0d1420] animate-pulse rounded-xl border border-white/10" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FolderKanban size={48} className="text-muted-foreground mb-4 opacity-40" />
          <p className="text-muted-foreground text-sm">No projects yet.</p>
          <p className="text-muted-foreground text-xs mt-1">
            Create a project to collaborate with your team.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <Card className="bg-[#0d1420] border-white/10 hover:border-indigo-500/50 transition-colors cursor-pointer">
                <CardContent className="py-4 px-5 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{project.name}</p>
                    {project.description && (
                      <p className="text-sm text-muted-foreground truncate mt-0.5">
                        {project.description}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {project.members?.length ?? 0} member
                      {(project.members?.length ?? 0) !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-muted-foreground flex-shrink-0" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </FadeContentAny>
  )
}
