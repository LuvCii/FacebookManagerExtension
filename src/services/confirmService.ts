import type { ConfirmOptions } from "../types"

type ConfirmResolver = (confirmed: boolean) => void

interface ConfirmRequest extends Required<Pick<ConfirmOptions, "title" | "message">> {
  confirmText: string
  cancelText: string
  danger: boolean
  resolve: ConfirmResolver
}

type ConfirmListener = (request: ConfirmRequest | null) => void

let current: ConfirmRequest | null = null
const listeners = new Set<ConfirmListener>()

function notify() {
  for (const listener of listeners) listener(current)
}

export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    current = {
      title: options.title,
      message: options.message,
      confirmText: options.confirmText ?? "Xác nhận",
      cancelText: options.cancelText ?? "Hủy",
      danger: options.danger ?? false,
      resolve,
    }
    notify()
  })
}

export function resolveConfirm(confirmed: boolean): void {
  const request = current
  current = null
  notify()
  request?.resolve(confirmed)
}

export function getConfirmRequest(): ConfirmRequest | null {
  return current
}

export function subscribeConfirm(listener: ConfirmListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export type { ConfirmRequest }
