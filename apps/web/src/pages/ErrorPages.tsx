import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <p className="text-sm font-medium text-slate-500">404</p>
      <h1 className="mt-2 text-2xl font-semibold">Không tìm thấy trang</h1>
      <p className="mt-2 text-sm text-slate-500">Đường dẫn không tồn tại hoặc đã bị xoá.</p>
      <Link to="/" className="mt-6 inline-block text-sm font-medium underline">
        Về trang chủ
      </Link>
    </section>
  )
}

export function ForbiddenPage() {
  return (
    <section className="py-16 text-center">
      <p className="text-sm font-medium text-slate-500">403</p>
      <h1 className="mt-2 text-2xl font-semibold">Không có quyền truy cập</h1>
      <p className="mt-2 text-sm text-slate-500">Tài khoản của bạn không được phép xem trang này.</p>
      <Link to="/" className="mt-6 inline-block text-sm font-medium underline">
        Về trang chủ
      </Link>
    </section>
  )
}
