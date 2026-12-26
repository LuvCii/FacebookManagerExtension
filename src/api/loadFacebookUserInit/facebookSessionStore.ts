export interface FacebookSessionData {
  uid: string | null
  tokenEAAB: string | null
  tokenEAAG: string | null
  fbDtsg: string | null
}

let session: FacebookSessionData = {
  uid: null,
  tokenEAAB: null,
  tokenEAAG: null,
  fbDtsg: null,
}

export function setFacebookSession(data: Partial<FacebookSessionData>) {
  session = {
    ...session,
    ...data,
  }
}

export function getFacebookSession(): FacebookSessionData {
  return session
}

export function clearFacebookSession() {
  session = {
    uid: null,
    tokenEAAB: null,
    tokenEAAG: null,
    fbDtsg: null,
  }
}