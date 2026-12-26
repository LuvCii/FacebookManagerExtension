
export type AdsManagerResponse = {
  success: boolean
  status: number
  message: string
  body?: string
}

const ADS_MANAGER_URL =
  "https://adsmanager.facebook.com/adsmanager/manage/campaigns?act="

export async function getAdsManager(): Promise<AdsManagerResponse> {
  try {
    const response = await fetch(ADS_MANAGER_URL, {
      method: "GET",
      credentials: "include",
      redirect: "follow",
    })

    const body = await response.text()

    // Tìm giá trị bắt đầu bằng EAA và kết thúc bằng ZD
    const match = body.match(/EAA[\s\S]*?ZD/)

    if (match) {
  const token = match[0]


  return {
    success: true,
    status: response.status,
    message: token,
    body,
  }
}

    return {
      success: false,
      status: response.status,
      message: "Không tìm thấy token EAABs",
      body,
    }
  } catch (error) {
    console.error("Ads Manager request error:", error)

    return {
      success: false,
      status: 0,
      message: "Không thể truy cập Ads Manager.",
    }
  }
}