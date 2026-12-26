import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { SidebarContext } from "./sidebarContext"

const STORAGE_KEY = "fb-asset-sidebar"

function getInitialCollapsed(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "collapsed"
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(getInitialCollapsed)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? "collapsed" : "expanded")
  }, [collapsed])

  const toggle = useCallback(() => {
    setCollapsed((current) => !current)
  }, [])

  const value = useMemo(
    () => ({ collapsed, setCollapsed, toggle }),
    [collapsed, toggle],
  )

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  )
}
