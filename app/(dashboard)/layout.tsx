import { DashboardShell } from '@/components/layout/DashboardShell'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Authentication is handled via middleware.ts
  return (
    <DashboardShell>
      {children}
    </DashboardShell>
  )
}
