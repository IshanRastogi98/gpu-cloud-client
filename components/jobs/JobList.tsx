'use client'

import type { Job } from '@/types/job'
import { Skeleton } from '@/components/ui/skeleton'
import { JobRow }   from './JobRow'

export function JobList({
  jobs,
  loading,
  onRefresh
}: {
  jobs: Job[]
  loading: boolean
  onRefresh: () => void
}) {
  if (loading && jobs.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl bg-white/5" />
        ))}
      </div>
    )
  }

  if (jobs.length === 0) {
    return (
      <div className="p-12 border border-dashed border-white/10 rounded-xl text-center flex flex-col items-center gap-2">
        <span className="text-white/40 font-medium">No jobs found.</span>
        <span className="text-sm text-white/30">Submit a new job above to get started.</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} onActionComplete={onRefresh} />
      ))}
    </div>
  )
}
