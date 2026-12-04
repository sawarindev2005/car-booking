import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="จองรถ หน้าแรก">
      <span className="grid h-9 w-9 place-items-center rounded-sm bg-forest text-white" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 14l1.6-4.4A2 2 0 0 1 6.5 8h11a2 2 0 0 1 1.9 1.6L21 14v4h-2.5M3 14v4h2.5M3 14h18" />
          <circle cx="7.5" cy="17.5" r="1.8" /><circle cx="16.5" cy="17.5" r="1.8" />
        </svg>
      </span>
      <span className="font-display text-xl font-semibold text-ink">จองรถ</span>
    </Link>
  )
}

const linkCls = ({ isActive }) =>
  `rounded-sm px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-mist text-forest' : 'text-ink hover:text-forest'}`

export default function Layout() {
  const { user, isAdmin, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const close = () => setOpen(false)
  // หน้าแรกจัดคอนเทนเนอร์เองเพื่อให้พื้นหลัง hero เต็มความกว้าง
  const fullBleed = pathname === '/'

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
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />
          {/* เมนูและปุ่มบัญชีอยู่ชิดขวาทั้งหมด ตามแบบอ้างอิง */}
          <div className="hidden items-center gap-1 md:flex">
            <nav className="flex items-center gap-1" aria-label="เมนูหลัก">{links}</nav>
            {user ? (
              <>
                <NavLink to="/profile" className={linkCls}>{user.name}</NavLink>
                <button type="button" onClick={handleLogout} className="btn-outline ml-2 py-2">ออกจากระบบ</button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 py-2 text-sm font-medium text-ink hover:text-forest">เข้าสู่ระบบ</Link>
                <Link to="/register" className="btn-outline ml-2 py-2">สมัครสมาชิก</Link>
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

      <main className={fullBleed ? 'flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-10'}>
        <Outlet />
      </main>

      <footer className="bg-navy">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-white/70">
          <span>จองรถ ระบบจองและเช่ารถออนไลน์ — โปรเจกต์ตัวอย่างสำหรับเรียนรู้</span>
          <Link to="/credits" className="hover:text-white hover:underline">เครดิตรูปภาพ</Link>
        </div>
      </footer>
    </div>
  )
}
