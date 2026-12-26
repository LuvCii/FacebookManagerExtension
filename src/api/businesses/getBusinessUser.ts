import { getFacebookSession } from "../loadFacebookUserInit/facebookSessionStore"
import type { Business } from "../../types"

const GRAPH_VERSION = "v23.0"

interface GraphBusinessNode {
  id?: string
  name?: string
  picture?: {
    data?: {
      url?: string
    }
  }
  created_time?: string
  sharing_eligibility_status?: string
  verification_status?: string
  is_disabled_for_integrity_reasons?: boolean
}

interface GraphBusinessResponse {
  businesses?: {
    data?: GraphBusinessNode[]
    paging?: {
      next?: string
      cursors?: {
        after?: string
      }
    }
  }

  // Response của paging.next
  data?: GraphBusinessNode[]

  paging?: {
    next?: string
    cursors?: {
      after?: string
    }
  }
}

function toBusiness(
  node: GraphBusinessNode,
): Business | null {
  const id = node.id

  if (!id) {
    return null
  }

  const sharingStatus =
    node.sharing_eligibility_status

  let typeBussiness = 0

  if (sharingStatus === "enabled") {
    typeBussiness = 350
  } else if (
    sharingStatus === "disabled_due_to_trust_tier"
  ) {
    typeBussiness = 50
  }

  return {
    id,
    businessId: id,
    name: node.name ?? "",
    avatar: node.picture?.data?.url ?? "",
    verification: node.verification_status === "verified" ? "verified" : node.verification_status === "pending_submission" ? "pending" : "unverified",

    ownedAssets: 0,
    members: 0,

    typeBussiness,

    status:
      node.is_disabled_for_integrity_reasons === true
        ? "die"
        : "active",

    createdAt: (
      node.created_time ?? ""
    ).slice(0, 10),

    task: {
      status: "waiting",
      message: "Chưa có tác vụ nào được chạy.",
    },
  }
}

/**
 * Load TOÀN BỘ Business của user.
 *
 * `limit` chỉ là số Business trong MỖI REQUEST.
 *
 * Ví dụ limit = 10:
 *
 * Request 1:
 *   businesses.limit(10)
 *   -> 10 Business
 *
 * Request 2:
 *   paging.next
 *   -> 10 Business
 *
 * Request 3:
 *   paging.next
 *   -> 10 Business
 *
 * ...
 *
 * Cho tới khi không còn paging.next.
 */
export async function getBusinessUser(
  limit: number = 100,
  signal?: AbortSignal,
  onBatch?: (batch: Business[]) => void,
): Promise<Business[]> {
  const token =
    getFacebookSession().tokenEAAB

  if (!token) {
    throw new Error(
      "Phiên Facebook chưa sẵn sàng. Hãy thử tải lại trang.",
    )
  }

  /*
   * LIMIT CHỈ ÁP DỤNG CHO MỖI REQUEST.
   *
   * Không dùng nó để giới hạn tổng số Business.
   */
  const pageSize = Math.min( 100, Math.max(1, Number(limit) || 100),)

  const businesses: Business[] = []

  /*
   * ============================================================
   * REQUEST ĐẦU TIÊN
   * ============================================================
   *
   * Response:
   *
   * {
   *   "businesses": {
   *      "data": [...],
   *      "paging": {
   *         "next": "..."
   *      }
   *   }
   * }
   */
  let nextUrl =
    `https://graph.facebook.com/${GRAPH_VERSION}/me` +
    `?fields=businesses.limit(${pageSize}){` +
    `id,name,verification_status,picture,created_time,` +
    `sharing_eligibility_status,` +
    `is_disabled_for_integrity_reasons` +
    `}` +
    `&access_token=${encodeURIComponent(token)}`

  let isFirstRequest = true

  while (nextUrl) {
    if (signal?.aborted) {
      throw new DOMException(
        "Aborted",
        "AbortError",
      )
    }

    const response = await fetch(
      nextUrl,
      {
        method: "GET",
        credentials: "include",
        signal,
      },
    )

    if (!response.ok) {
      throw new Error(
        `Facebook Graph API trả về HTTP ${response.status}.`,
      )
    }

    const json =
      (await response.json()) as GraphBusinessResponse

    /*
     * ============================================================
     * LẤY DATA
     * ============================================================
     *
     * Request đầu tiên:
     *
     *   json.businesses.data
     *
     * Paging request:
     *
     *   json.data
     *
     * Đây chính là điểm khác với code trước.
     */
    const businessData: GraphBusinessNode[] =
      isFirstRequest
        ? json.businesses?.data ?? []
        : json.data ?? []

    console.log(
      `[Business] ${isFirstRequest ? "First request" : "Paging request"}`,
      {
        count: businessData.length,
        hasNext:
          Boolean(
            isFirstRequest
              ? json.businesses?.paging?.next
              : json.paging?.next,
          ),
      },
    )

    /*
     * ============================================================
     * CONVERT DATA
     * ============================================================
     */
    const batch: Business[] = []

    for (const node of businessData) {
      const business = toBusiness(node)

      if (business) {
        businesses.push(business)
        batch.push(business)
      }
    }

    /*
     * Đẩy batch vừa lấy được vào Store ngay.
     *
     * Ví dụ:
     *
     * limit = 10
     *
     * Batch 1 -> 10
     * Store -> 10
     *
     * Batch 2 -> 10
     * Store -> 20
     *
     * Batch 3 -> 10
     * Store -> 30
     *
     * ...
     */
    if (batch.length > 0) {
      onBatch?.(batch)
    }

    /*
     * ============================================================
     * LẤY PAGING.NEXT
     * ============================================================
     *
     * Request đầu tiên:
     *
     *   json.businesses.paging.next
     *
     * Request tiếp theo:
     *
     *   json.paging.next
     */
    nextUrl = isFirstRequest
      ? json.businesses?.paging?.next ?? ""
      : json.paging?.next ?? ""

    /*
     * Từ request tiếp theo trở đi,
     * response sẽ có dạng:
     *
     * {
     *   "data": [...],
     *   "paging": {
     *      "next": "..."
     *   }
     * }
     */
    isFirstRequest = false

    /*
     * Nếu Facebook không trả data thì dừng.
     */
    if (businessData.length === 0) {
      break
    }
  }

  console.log(
    `[Business] Tổng số Business đã load: ${businesses.length}`,
  )

  return businesses
}