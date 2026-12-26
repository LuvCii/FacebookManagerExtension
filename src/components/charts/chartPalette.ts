import { useTheme } from "../../hooks/themeContext"

export const chartPalettes = {
  light: {
    grid: "#e6e9f0",
    tick: "#94a3b8",
    assets: "#2563eb",
    pages: "#7c3aed",
  },
  dark: {
    grid: "#272c39",
    tick: "#64748b",
    assets: "#3b82f6",
    pages: "#a78bfa",
  },
} as const

export function useChartPalette() {
  const { theme } = useTheme()
  return chartPalettes[theme]
}
