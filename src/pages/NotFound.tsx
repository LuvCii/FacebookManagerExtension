import { Link } from "react-router-dom"

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-semibold tracking-widest text-faint">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-foreground">
        Không tìm thấy trang
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Trang bạn đang tìm kiếm không tồn tại hoặc đã bị di chuyển.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
      >
        Quay về Dashboard
      </Link>
    </div>
  )
}
