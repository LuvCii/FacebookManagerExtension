import { cn } from "../../lib/cn"
import type { TableRunConfigDraft } from "../../services/tableRunConfig"

export interface TableRunConfigFieldsProps {
  draft: TableRunConfigDraft
  onChange: (next: TableRunConfigDraft) => void
  errors?: Partial<Record<keyof TableRunConfigDraft, string>>
}

function Field({
  label,
  value,
  onChange,
  suffix,
  error,
  ariaLabel,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  suffix?: string
  error?: string
  ariaLabel: string
}) {
  return (
    <div
      className={cn(
        "flex h-9 items-center gap-2 rounded-lg border bg-surface px-2.5",
        error ? "border-danger" : "border-line",
      )}
    >
      <span className="whitespace-nowrap text-xs text-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={ariaLabel}
        aria-invalid={error ? true : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-12 min-w-0 border-0 bg-transparent p-0 text-xs font-medium text-foreground focus:outline-none"
      />
      {suffix && <span className="whitespace-nowrap text-xs text-faint">{suffix}</span>}
    </div>
  )
}

export function TableRunConfigFields({
  draft,
  onChange,
  errors,
}: TableRunConfigFieldsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Field
        label="Limit"
        ariaLabel="Limit số lượng dữ liệu mỗi lần load"
        value={draft.limit}
        error={errors?.limit}
        onChange={(limit) => onChange({ ...draft, limit })}
      />
      <Field
        label="Luồng"
        ariaLabel="Số luồng xử lý song song"
        value={draft.threads}
        error={errors?.threads}
        onChange={(threads) => onChange({ ...draft, threads })}
      />
      <Field
        label="Delay"
        ariaLabel="Delay giữa các luồng, mili giây"
        suffix="ms"
        value={draft.delay}
        error={errors?.delay}
        onChange={(delay) => onChange({ ...draft, delay })}
      />
    </div>
  )
}
