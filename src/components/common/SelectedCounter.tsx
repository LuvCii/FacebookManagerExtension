interface SelectedCounterProps {
  selected: number
  total: number
}

export function SelectedCounter({ selected, total }: SelectedCounterProps) {
  return (
    <span className="whitespace-nowrap text-sm text-muted">
      Đã chọn <span className="font-semibold text-foreground">{selected}</span>{" "}
      / {total}
    </span>
  )
}
