import { resolveTaskState } from "../../hooks/useTaskStates"
import type {
  AssetTaskKey,
  AssetType,
  TaskState,
  TaskStatus,
} from "../../types"
import type { DataTableColumn } from "./DataTable"
import { TaskStatusBadge } from "./TaskStatusBadge"

const statusRank: Record<TaskStatus, number> = {
  waiting: 0,
  running: 1,
  success: 2,
  warning: 3,
  error: 4,
}

export function createTaskColumn<T extends { id: string; task: TaskState }>(
  taskStates: ReadonlyMap<AssetTaskKey, TaskState>,
  assetType: AssetType,
): DataTableColumn<T> {
  return {
    key: "task",
    header: "Trạng thái xử lý",
    sortable: true,
    sortValue: (row) =>
      statusRank[resolveTaskState(taskStates, assetType, row).status],
    render: (row) => (
      <TaskStatusBadge task={resolveTaskState(taskStates, assetType, row)} />
    ),
  }
}
