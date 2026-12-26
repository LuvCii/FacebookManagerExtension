import { useEffect, useState } from "react"
import {
  makeTaskKey,
  snapshotTaskStates,
  subscribeTaskState,
} from "../services/taskStateService"
import type { AssetTaskKey, AssetType, TaskState } from "../types"

export function useTaskStates(): ReadonlyMap<AssetTaskKey, TaskState> {
  const [snapshot, setSnapshot] = useState(snapshotTaskStates)

  useEffect(() => {
    return subscribeTaskState(() => {
      setSnapshot(snapshotTaskStates())
    })
  }, [])

  return snapshot
}

export function resolveTaskState<T extends { id: string; task: TaskState }>(
  states: ReadonlyMap<AssetTaskKey, TaskState>,
  type: AssetType,
  row: T,
): TaskState {
  return states.get(makeTaskKey(type, row.id)) ?? row.task
}
