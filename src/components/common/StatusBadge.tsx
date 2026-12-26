import { Circle, Clock3 } from "lucide-react";
import type { AssetStatus } from "../../types"
import { Badge, type BadgeTone } from "../ui/Badge"

const statusContent: Record<
  AssetStatus,
  { label: string; tone: BadgeTone }
> = {
  active: {
    label: "Live",
    tone: "success",
  },

  restricted: {
    label: "Hạn chế",
    tone: "warning",
  },

  inactive: {
    label: "Không hoạt động",
    tone: "neutral",
  },

  pending: {
    label: "Chờ duyệt",
    tone: "violet",
  },

  disabled: {
    label: "Vô hiệu hóa",
    tone: "danger",
  },

  die: {
    label: "Die",
    tone: "danger",
  },
}

export function StatusBadge({
  status,
}: {
  status: AssetStatus
}) {
  const entry = statusContent[status]

  return (
   <Badge
  tone={entry.tone}
  className="h-6 min-w-[70px] justify-center whitespace-nowrap rounded-lg px-2"
>
  {entry.label}
</Badge>
  )
}

export function VerificationBadge({
  verification,
}: {
  verification: "verified" | "unverified" | "pending"
}) {
  if (verification === "verified") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground">
        <span className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center">
          {/* Verified badge */}
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px]"
            aria-hidden="true"
          >
            <path
              d="M12 2.5l2.1 1.1 2.35-.25 1.15 2.05 2.05 1.15-.25 2.35L20.5 11l1.1 2.1-1.1 2.1.25 2.35-2.05 1.15-1.15 2.05-2.35-.25L12 21.5l-2.1-1.1-2.35.25-1.15-2.05-2.05-1.15.25-2.35L3.5 13l-1.1-2.1 1.1-2.1-.25-2.35L5.55 5.3 6.7 3.25l2.35.25L12 2.5z"
              fill="#1877F2"
            />

            <path
              d="M8.2 12.2l2.35 2.35 5.25-5.25"
              fill="none"
              stroke="white"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>

        Đã xác minh
      </span>
    )
  }

  if (verification === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-amber-600">
        <Clock3 className="h-4 w-4" />
        Chờ duyệt
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-slate-500">
      <Circle className="h-4 w-4" />
      Chưa xác minh
    </span>
  )
}