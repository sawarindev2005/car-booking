import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="จองรถ หน้าแรก">
      <span className="grid h-8 w-8 place-items-center rounded-md border-2 border-ink bg-plate font-display text-base font-bold text-ink">จ</span>
      <span className="font-display text-xl font-semibold tracking-tight">จองรถ</span>
    </Link>
  )
}

const linkCls = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-road-tint text-road-dark' : 'text-ink hover:bg-road-tint'}`

export default function Layout() {
  const { user, isAdmin, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const close = () => setOpen(false)

  const handleLogout = () => {
    logout()
    close()
    navigate('/')
  }

  const links = (
    <>
      <NavLink to="/cars" className={linkCls} onClick={close}>รถทั้งหมด</NavLink>
      {user && <NavLink to="/my-bookings" className={linkCls} onClick={close}>การจองของฉัน</NavLink>}
      {isAdmin && <NavLink to="/admin" className={linkCls} onClick={close}>จัดการระบบ</NavLink>}
    </>
  )

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex" aria-label="เมนูหลัก">{links}</nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <NavLink to="/profile" className={linkCls}>{user.name}</NavLink>
                <button type="button" onClick={handleLogout} className="btn-outline py-2">ออกจากระบบ</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-outline py-2">เข้าสู่ระบบ</Link>
                <Link to="/register" className="btn-primary py-2">สมัครสมาชิก</Link>
              </>
            )}
          </div>
          <button
            type="button"
            className="btn-outline px-3 py-2 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? 'ปิด' : 'เมนู'}
          </button>
        </div>
        {open && (
          <div id="mobile-menu" className="flex flex-col gap-1 border-t border-line px-4 py-3 md:hidden">
            {links}
            {user ? (
              <>
                <NavLink to="/profile" className={linkCls} onClick={close}>โปรไฟล์ ({user.name})</NavLink>
                <button type="button" onClick={handleLogout} className="btn-outline mt-2">ออกจากระบบ</button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link to="/login" onClick={close} className="btn-outline flex-1">เข้าสู่ระบบ</Link>
                <Link to="/register" onClick={close} className="btn-primary flex-1">สมัครสมาชิก</Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted">
          จองรถ ระบบจองและเช่ารถออนไลน์ — โปรเจกต์ตัวอย่างสำหรับเรียนรู้
        </div>
      </footer>
    </div>
  )
}
