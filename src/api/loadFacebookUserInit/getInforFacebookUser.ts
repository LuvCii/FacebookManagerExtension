import { getAdsManager } from "./getTokenUserInit"
import { setFacebookSession } from "./facebookSessionStore"

export type FacebookUserInfo = {
  id: string
  name: string
  view_as_token: string
  pictureUrl: string
}

type FacebookUserApiResponse = {
  id: string
  name: string
  view_as_token: string
  picture?: {
    data?: {
      url?: string
    }
  }
}

const FACEBOOK_GRAPH_URL =
  "https://graph.facebook.com/v23.0/me"

export async function getInforFacebookUser(): Promise<FacebookUserInfo> {
  try {
    const tokenResult = await getAdsManager()

    if (!tokenResult.success || !tokenResult.message) {
  throw new Error("Không lấy được Facebook access token.")
}

    const params = new URLSearchParams({
      fields: "id,name,view_as_token,picture{url}",
      access_token: tokenResult.message,
    })

    const response = await fetch(
      `${FACEBOOK_GRAPH_URL}?${params.toString()}`,
      {
        method: "GET",
        credentials: "include",
      }
    )

    const body =
      await response.json() as FacebookUserApiResponse

    if (!response.ok) {
      throw new Error(
        `Facebook Graph API trả về HTTP ${response.status}.`
      )
    }

    setFacebookSession({
      tokenEAAB: body.view_as_token,
    })

    return {
      id: body.id,
      name: body.name,
      view_as_token: body.view_as_token,
      pictureUrl: body.picture?.data?.url ?? "",
    }
  } catch (error) {
    console.error(
      "getInforFacebookUser: ERROR:",
      error
    )

    throw error
  }
}