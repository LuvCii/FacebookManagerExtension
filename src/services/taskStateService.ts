import type { AssetTaskKey, AssetType, TaskState } from "../types"

type TaskStateListener = (key: AssetTaskKey, state: TaskState) => void

const states = new Map<AssetTaskKey, TaskState>()
const listeners = new Set<TaskStateListener>()

export function makeTaskKey(type: AssetType, assetId: string): AssetTaskKey {
  return `${type}:${assetId}`
}

export function getTaskState(key: AssetTaskKey): TaskState | undefined {
  return states.get(key)
}

export function snapshotTaskStates(): Map<AssetTaskKey, TaskState> {
  return new Map(states)
}

export function updateTaskState(key: AssetTaskKey, state: TaskState): void {
  states.set(key, state)
  for (const listener of listeners) {
    listener(key, state)
  }
}

export function removeTaskState(key: AssetTaskKey): void {
  states.delete(key)
}

export function clearTaskStates(): void {
  states.clear()
}

export function subscribeTaskState(listener: TaskStateListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
