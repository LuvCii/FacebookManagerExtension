import { getFacebookSession } from "../loadFacebookUserInit/facebookSessionStore"
import type { FacebookPage } from "../../types"

const GRAPH_VERSION = "v23.0"

interface GraphPageResponse {
  id?: string
  additional_profile_id?: string
  name?: string
  username?: string
  category?: string
  access_token: string
  business?: {
    id?: string
    name?: string
  }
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

export interface ReloadPageData {
  success: boolean
  message: string
  warning?: boolean
  page?: FacebookPage
}

export async function reloadPage(
  idPage: string,
  signal?: AbortSignal,
): Promise<ReloadPageData> {
  const tokenEaabs = getFacebookSession().tokenEAAB

  if (!tokenEaabs) {
    throw new Error(
      "Phiên Facebook chưa sẵn sàng. Hãy thử tải lại trang.",
    )
  }

  if (!idPage) {
    throw new Error("Page ID không hợp lệ.")
  }

  const fields =
    "additional_profile_id,name,access_token,business,fan_count,followers_count,category,id,page_created_time,picture,cover,username"

  const url =
    `https://graph.facebook.com/${GRAPH_VERSION}/${idPage}` +
    `?fields=${encodeURIComponent(fields)}` +
    `&access_token=${encodeURIComponent(tokenEaabs)}`

  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    signal,
  })

  if (!response.ok) {
    let message = `Facebook Graph API trả về HTTP ${response.status}.`

    try {
      const errorBody = await response.json()

      message =
        errorBody?.error?.message ??
        message
    } catch {
      // Giữ message HTTP mặc định
    }

    return {
      success: false,
      message,
    }
  }

  const data =
    (await response.json()) as GraphPageResponse

  if (!data.id) {
    return {
      success: false,
      message: "Facebook không trả về thông tin Page.",
    }
  }

  const page: FacebookPage = {
    id: data.id,
    pageId: data.id,
    name: data.name ?? "",
    accessToken: data.access_token,
    business: data.business?.id && data.business?.name
      ? {
          id: data.business.id,
          name: data.business.name,
        }
      : undefined,
    username: data.username ?? "",
    profileId: data.additional_profile_id ?? "",
    avatar: data.picture?.data?.url ?? "",
    cover: data.cover?.source ?? "",
    category: data.category ?? "",
    followers: data.followers_count ?? data.fan_count ?? 0,
    status: "active",
    owner: data.name ?? "",
    createdAt: (data.page_created_time ?? "").slice(0, 10),
    task: {
      status: "waiting",
      message: "Chưa có tác vụ nào được chạy.",
    },
  }

  return {
    success: true,
    message: "Reload Page thành công.",
    page,
  }
}