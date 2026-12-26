export type AssetStatus =
  | "active"
  | "restricted"
  | "inactive"
  | "pending"
  | "disabled"
  | "die"


export type VerificationStatus = "verified" | "unverified" | "pending"

export type TaskStatus =
  | "waiting"
  | "running"
  | "success"
  | "warning"
  | "error"

export interface TaskState {
  status: TaskStatus
  message: string
  updatedAt?: string
}

export type AssetType =
  | "page"
  | "business"
  | "adAccount"
  | "facebookAccount"

export type AssetTaskKey = `${AssetType}:${string}`

export interface FacebookPage {
  id: string
  name: string
  pageId: string
  profileId: string
  avatar: string
  cover?: string
  accessToken: string
  business?: {
    id: string
    name: string
  }
  username?: string
  category: string
  followers: number
  status: AssetStatus
  owner: string
  createdAt: string
  task: TaskState
}

export interface Business {
  id: string
  name: string
  businessId: string
  avatar: string
  typeBussiness: number
  verification: VerificationStatus
  ownedAssets: number
  members: number
  status: AssetStatus
  createdAt: string
  task: TaskState
}

export interface AdAccount {
  id: string
  name: string
  accountId: string
  currency: string
  amountSpent: number
  balance: number
  status: AssetStatus
  businessId: string
  createdAt: string
  task: TaskState
}

export interface FacebookAccount {
  id: string
  name: string
  uid: string
  email: string
  avatar: string
  status: AssetStatus
  pages: number
  businesses: number
  adAccounts: number
  lastSync: string
  task: TaskState
}

export interface ManagedUser {
  id: string
  name: string
  email: string
  role: string
  status: AssetStatus
  avatar: string
  createdAt: string
}

export type PostStatus = "published" | "scheduled" | "failed"

export interface Post {
  id: string
  postId: string
  message: string
  publishedAt: string
  reactions: number
  comments: number
  shares: number
  status: PostStatus
}

export interface Comment {
  id: string
  postId: string
  author: string
  avatar: string
  message: string
  postedAt: string
  hidden: boolean
}

export type PartnerStatus = "accepted" | "pending" | "revoked"

export interface Partner {
  id: string
  name: string
  type: "Agency" | "Vendor" | "Khách hàng"
  access: "Toàn quyền" | "Chỉ xem" | "Quản lý quảng cáo"
  status: PartnerStatus
  addedAt: string
}

export interface Activity {
  id: string
  user: string
  action: string
  target: string
  result: "success" | "warning" | "error"
  time: string
}

export interface StatItem {
  label: string
  value: string
  delta: string
  deltaType: "up" | "down" | "steady"
  comparison: string
}

export interface MonthlyPoint {
  month: string
  assets: number
  pages: number
}

export type Accent = "primary" | "success" | "warning" | "danger" | "violet"

export interface HealthMetric {
  label: string
  sub: string
  value: number
  percent: number
  accent: Accent
}

export type BulkActionGroup = "ui" | "api"

export interface BulkActionContext {
  /** Limit / Luồng / Delay hiện tại của chính table đó. null khi chưa hợp lệ. */
  runConfig: TableRunConfig | null
}

export interface BulkAction<T> {
  id: string
  label: string
  icon?: import("react").ComponentType<{ className?: string }>
  group: BulkActionGroup
  danger?: boolean
  disabled?: boolean
  requiresConfirmation?: boolean
  /**
   * `selectedRows` chỉ chứa row của chính table khai báo action này.
   * `context` chỉ được DataTable truyền vào.
   */
  onClick: (
    selectedRows: T[],
    context?: BulkActionContext,
  ) => void | Promise<void>
}

export interface ConfirmOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

export type FacebookMultiType = "post" | "comment" | "message"

export interface FacebookMultiRow {
  id: string
  name: string
  pageName: string
  type: FacebookMultiType
  queue: number
  status: AssetStatus
  lastRun: string
}

export interface FacebookMultiSettings {
  concurrency: number
  delaySeconds: number
  autoRetry: boolean
  stopOnError: boolean
  notifyOnComplete: boolean
}

export type InstagramMultiType = "post" | "story" | "comment" | "dm"

export interface InstagramMultiRow {
  id: string
  name: string
  accountName: string
  type: InstagramMultiType
  queue: number
  status: AssetStatus
  lastRun: string
}

export interface InstagramMultiSettings {
  concurrency: number
  delaySeconds: number
  autoRetry: boolean
  useProxy: boolean
  notifyOnComplete: boolean
}

export interface TableRunConfig {
  limit: number
  threads: number
  delay: number
}

export const DEFAULT_TABLE_RUN_CONFIG: TableRunConfig = {
  limit: 100,
  threads: 5,
  delay: 1000,
}

export interface MultiRunItem {
  id: string
  label: string
}
