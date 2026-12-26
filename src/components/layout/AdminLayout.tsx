import { useState } from "react"
import { Outlet } from "react-router-dom"
import { SidebarProvider } from "../../hooks/useSidebar"
import { Footer } from "./Footer"
import { Header } from "./Header"
import { MobileSidebar, Sidebar } from "./Sidebar"

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <SidebarProvider>
      <div className="flex h-screen overflow-hidden bg-app">
        <Sidebar />
        <MobileSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header onOpenSidebar={() => setSidebarOpen(true)} />
          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
          <Footer />
        </div>
      </div>
    </SidebarProvider>
  )
}
