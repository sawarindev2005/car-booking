import { NavLink, Outlet } from 'react-router-dom'

const tab = ({ isActive }) =>
  `whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'border-forest text-forest-dark' : 'border-transparent text-muted hover:text-ink'}`

export default function AdminLayout() {
  return (
    <div>
      <h1 className="text-3xl">จัดการระบบ</h1>
      <nav className="-mx-4 mt-4 flex overflow-x-auto border-b border-line px-4" aria-label="เมนูผู้ดูแลระบบ">
        <NavLink to="/admin" end className={tab}>ภาพรวม</NavLink>
        <NavLink to="/admin/cars" className={tab}>จัดการรถ</NavLink>
        <NavLink to="/admin/bookings" className={tab}>จัดการการจอง</NavLink>
        <NavLink to="/admin/users" className={tab}>ผู้ใช้</NavLink>
        <NavLink to="/admin/reports" className={tab}>รายงาน</NavLink>
      </nav>
      <div className="mt-6"><Outlet /></div>
    </div>
  )
}
