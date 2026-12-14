import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { adminApi } from '../../api/admin'

const pill = ({ isActive }) =>
  `inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-ink text-white' : 'text-muted hover:bg-paper hover:text-ink'}`

export default function AdminLayout() {
  const { pathname } = useLocation()
  const [pending, setPending] = useState(0)

  // ตัวเลขงานค้างบนเมนู: โหลดใหม่ทุกครั้งที่เปลี่ยนหน้า (ไม่สำคัญพอจะแสดง error)
  useEffect(() => {
    let ignore = false
    adminApi.dashboard()
      .then((d) => { if (!ignore) setPending(d.bookingsByStatus.PENDING ?? 0) })
      .catch(() => {})
    return () => { ignore = true }
  }, [pathname])

  return (
    <div>
      <h1 className="sr-only">จัดการระบบ</h1>
      <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 pb-3" aria-label="เมนูผู้ดูแลระบบ">
        <NavLink to="/admin" end className={pill}>ภาพรวม</NavLink>
        <NavLink to="/admin/bookings" className={pill}>
          การจอง
          {pending > 0 && (
            <span className="rounded-full bg-brass px-2 text-xs font-semibold text-ink">
              {pending}<span className="sr-only"> รอยืนยัน</span>
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/cars" className={pill}>รถ</NavLink>
        <NavLink to="/admin/users" className={pill}>ผู้ใช้</NavLink>
        <NavLink to="/admin/reports" className={pill}>รายงาน</NavLink>
      </nav>
      <div className="mt-6"><Outlet /></div>
    </div>
  )
}
