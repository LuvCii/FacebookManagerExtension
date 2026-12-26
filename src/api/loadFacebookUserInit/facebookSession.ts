export type FacebookSessionStatus = {
  loggedIn: boolean
  message: string
}

export function checkFacebookLogin(): Promise<FacebookSessionStatus> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      {
        type: "CHECK_FACEBOOK_SESSION",
      },
      (response: FacebookSessionStatus | undefined) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message))
          return
        }

        if (!response) {
          reject(new Error("Background không trả về kết quả."))
          return
        }

        resolve(response)
      },
    )
  })
}