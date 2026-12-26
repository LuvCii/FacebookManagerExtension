import type { ReactNode } from "react"

interface SectionCardProps {
  label?: string
  title: string
  description?: string
  aside?: ReactNode
  children: ReactNode
  className?: string
}

export function SectionCard({
  label,
  title,
  description,
  aside,
  children,
  className = "",
}: SectionCardProps) {
  return (
    <section
      className={`rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {label && (
            <p className="text-[10px] font-semibold tracking-widest text-faint uppercase">
              {label}
            </p>
          )}
          <h2 className="mt-1 text-base font-semibold text-foreground">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}
