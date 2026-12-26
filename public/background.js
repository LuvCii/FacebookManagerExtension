const DASHBOARD_URL = chrome.runtime.getURL('index.html')

chrome.action.onClicked.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: DASHBOARD_URL })
  if (tabs.length > 0) {
    const existing = tabs[0]
    await chrome.tabs.update(existing.id, { active: true })
    if (existing.windowId !== undefined) {
      await chrome.windows.update(existing.windowId, { focused: true })
    }
    return
  }
  await chrome.tabs.create({ url: DASHBOARD_URL })
})


chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CHECK_FACEBOOK_SESSION") {
    return
  }

  checkFacebookSession()
    .then(sendResponse)
    .catch((error) => {
      console.error("Facebook session error:", error)

      sendResponse({
        loggedIn: false,
        message: "Không thể kiểm tra trạng thái đăng nhập Facebook.",
      })
    })

  return true
})

async function checkFacebookSession() {
  const cookies = await chrome.cookies.getAll({
    domain: ".facebook.com",
  })

  const hasUserCookie = cookies.some(
    (cookie) => cookie.name === "c_user",
  )

  const hasSessionCookie = cookies.some(
    (cookie) => cookie.name === "xs",
  )

  const loggedIn = hasUserCookie && hasSessionCookie

  return {
    loggedIn,
    message: loggedIn
      ? "Chrome đang đăng nhập Facebook."
      : "Chrome chưa đăng nhập Facebook.",
  }
}