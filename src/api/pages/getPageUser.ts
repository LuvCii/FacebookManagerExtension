import { getFacebookSession } from "../loadFacebookUserInit/facebookSessionStore"
import type { FacebookPage } from "../../types"

const GRAPH_VERSION = "v23.0"

interface GraphNode {
  id?: string
  additional_profile_id?: string
  name?: string
  link?: string
  access_token: string
  business?: {
    id?: string
    name?: string
  }
  username?: string
  category?: string
  fan_count?: number
  followers_count?: number
  page_created_time?: string
  picture?: {
    data?: {
      url?: string
    }
  }
  cover?: {
    source?: string
  }
}

interface GraphListResponse {
  data?: GraphNode[]
  paging?: {
    next?: string
    cursors?: {
      before?: string
      after?: string
    }
  }
}

function toPage(
  node: GraphNode,
  detail?: GraphNode | null,
): FacebookPage | null {
  const id = node.id

  if (!id) {
    return null
  }

  const name =
    detail?.name ??
    node.name ??
    ""

  const created = (
    detail?.page_created_time ??
    node.page_created_time ??
    ""
  ).slice(0, 10)

  return {
    id,
    name,
    pageId: id,
    profileId:
      detail?.additional_profile_id ??
      node.additional_profile_id ??
      "",
    accessToken: node.access_token,
    business: {
      id:
        detail?.business?.id ??
        node.business?.id ??
        "",
      name:
        detail?.business?.name ??
        node.business?.name ??
        "",
    },
    avatar:
      detail?.picture?.data?.url ??
      node.picture?.data?.url ??
      "",

    cover:
      detail?.cover?.source ??
      node.cover?.source ??
      "",

    category:
      detail?.category ??
      node.category ??
      "",

    followers:
      detail?.fan_count ??
      node.followers_count ??
      0,
    username:
      detail?.username ??
      node.username ??
      "",
    status: "active",
    owner: name,
    createdAt: created,

    task: {
      status: "waiting",
      message: "Chưa có tác vụ nào được chạy.",
    },
  }
}

/**
 * Load toàn bộ Page của user hiện tại từ Facebook Graph API.
 *
 * `limit` = số lượng Page Facebook trả về TRONG MỖI REQUEST.
 *
 * Ví dụ limit = 10:
 *
 * Request 1:
 *   10 Page
 *   paging.next -> Request 2
 *
 * Request 2:
 *   10 Page
 *   paging.next -> Request 3
 *
 * Request 3:
 *   10 Page
 *   paging.next -> ...
 *
 * Tiếp tục cho đến khi Facebook không còn paging.next.
 *
 * Vì vậy:
 *
 *   limit = 10
 *   tổng dữ liệu = 122
 *
 * sẽ lấy:
 *
 *   10 + 10 + 10 + ... + 2
 *
 * và cuối cùng trả về đủ 122 Page.
 */
export async function getPageUser(
  limit: number = 100,
  signal?: AbortSignal,
  onBatch?: (batch: FacebookPage[]) => void,
): Promise<FacebookPage[]> {
  const token = getFacebookSession().tokenEAAB

  if (!token) {
    throw new Error(
      "Phiên Facebook chưa sẵn sàng. Hãy thử tải lại trang.",
    )
  }

  /**
   * Đây là số lượng dữ liệu cho MỖI REQUEST.
   *
   * Không phải tổng số Page cần lấy.
   */
  const pageSize = Math.min(
    100,
    Math.max(1, Number(limit) || 100),
  )

  const pages: FacebookPage[] = []

  /**
   * Request đầu tiên.
   *
   * Những request sau KHÔNG tự xây dựng URL nữa.
   * Chúng sẽ sử dụng trực tiếp paging.next mà Facebook trả về.
   */
  let nextUrl: string | null =
    `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts` +
    `?fields=id,name,additional_profile_id,followers_count,fan_count,access_token,business,username,category,picture,cover,page_created_time` +
    `&limit=${pageSize}` +
    `&access_token=${encodeURIComponent(token)}`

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

    const body =
      (await response.json()) as GraphListResponse

    const nodes = body.data ?? []

    /**
     * Không có data thì kết thúc.
     */
    if (nodes.length === 0) {
      break
    }

    const batch: FacebookPage[] = []

    for (const node of nodes) {
      const page = toPage(node)

      if (!page) {
        continue
      }

      pages.push(page)
      batch.push(page)
    }

    /**
     * Đẩy batch hiện tại về pageStore.
     *
     * Nếu limit = 10:
     *
     * onBatch(10)
     * onBatch(10)
     * onBatch(10)
     * ...
     */
    if (batch.length > 0) {
      onBatch?.(batch)
    }

    /**
     * CỰC KỲ QUAN TRỌNG:
     *
     * Không giới hạn:
     *
     *   pages.length < limit
     *
     * Không dùng cursor tự tạo.
     *
     * Facebook trả URL paging.next nào thì gọi
     * chính xác URL đó.
     */
    nextUrl =
      body.paging?.next ??
      null
  }

  /**
   * Trả về TOÀN BỘ dữ liệu đã paging.
   */
  return pages
}