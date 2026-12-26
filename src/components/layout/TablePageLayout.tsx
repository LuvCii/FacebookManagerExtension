import type { ReactNode } from "react"
import { cn } from "../../lib/cn"

interface TablePageLayoutProps {
  children: ReactNode
  className?: string
}

export function TablePageLayout({ children, className }: TablePageLayoutProps) {
  return (
    <div className={cn("flex h-full flex-col overflow-hidden", className)}>
      {children}
    </div>
  )
}
