import {
  DEFAULT_TABLE_RUN_CONFIG,
  type TableRunConfig,
} from "../types"

export interface TableRunConfigDraft {
  limit: string
  threads: string
  delay: string
}

export function toDraft(config: TableRunConfig): TableRunConfigDraft {
  return {
    limit: String(config.limit),
    threads: String(config.threads),
    delay: String(config.delay),
  }
}

function isPositiveInt(value: string): boolean {
  return /^\d+$/.test(value.trim()) && Number(value) > 0
}

function isNonNegativeInt(value: string): boolean {
  return /^\d+$/.test(value.trim())
}

export function validateRunConfig(
  draft: TableRunConfigDraft,
): { config: TableRunConfig | null; errors: Partial<Record<keyof TableRunConfigDraft, string>> } {
  const errors: Partial<Record<keyof TableRunConfigDraft, string>> = {}
  if (!isPositiveInt(draft.limit)) errors.limit = "Limit phải là số nguyên > 0"
  if (!isPositiveInt(draft.threads)) errors.threads = "Luồng phải là số nguyên > 0"
  if (!isNonNegativeInt(draft.delay)) errors.delay = "Delay phải là số >= 0"
  if (Object.keys(errors).length > 0) return { config: null, errors }
  return {
    config: {
      limit: Number(draft.limit),
      threads: Number(draft.threads),
      delay: Number(draft.delay),
    },
    errors: {},
  }
}

/**
 * Returns a config guaranteed to be safe for a runner: positive integers for
 * limit/threads and a non-negative integer for delay. Invalid or missing values
 * fall back to the defaults so a runner can never receive NaN/undefined.
 */
export function sanitizeRunConfig(config: Partial<TableRunConfig> | null | undefined): TableRunConfig {
  const limit = Number.isInteger(config?.limit) && (config?.limit ?? 0) > 0
    ? (config!.limit as number)
    : DEFAULT_TABLE_RUN_CONFIG.limit
  const threads = Number.isInteger(config?.threads) && (config?.threads ?? 0) > 0
    ? (config!.threads as number)
    : DEFAULT_TABLE_RUN_CONFIG.threads
  const delay = Number.isInteger(config?.delay) && (config?.delay ?? 0) >= 0
    ? (config!.delay as number)
    : DEFAULT_TABLE_RUN_CONFIG.delay
  return { limit, threads, delay }
}
