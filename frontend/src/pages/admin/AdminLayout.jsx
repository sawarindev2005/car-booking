import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { adminApi } from '../../api/admin'

const pill = ({ isActive }) =>
  `inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-ink text-white' : 'text-muted hover:bg-paper hover:text-ink'}`

export default function AdminLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [pending, setPending] = useState(0)
  const [term, setTerm] = useState('')
  const searchRef = useRef(null)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  // ตัวเลขงานค้างบนเมนู: โหลดใหม่ทุกครั้งที่เปลี่ยนหน้า (ไม่สำคัญพอจะแสดง error)
  useEffect(() => {
    let ignore = false
    adminApi.bookings.counts()
      .then((c) => { if (!ignore) setPending(c.needsAction) })
      .catch(() => {})
    return () => { ignore = true }
  }, [pathname])

  // Ctrl+K / ⌘K = ไปที่ช่องค้นหารวม
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    const q = term.trim()
    if (!q) return
    navigate(`/admin/bookings?tab=ALL&q=${encodeURIComponent(q)}`)
    setTerm('')
    searchRef.current?.blur()
  }

  return (
    <div>
      <h1 className="sr-only">จัดการระบบ</h1>
      <div className="-mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 pb-3">
        <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1" aria-label="เมนูผู้ดูแลระบบ">
          <NavLink to="/admin" end className={pill}>ภาพรวม</NavLink>
          <NavLink to="/admin/bookings" className={pill}>
            การจอง
            {pending > 0 && (
              <span className="rounded-full bg-brass px-2 text-xs font-semibold text-ink">
                {pending}<span className="sr-only"> งานที่ต้องจัดการ</span>
              </span>
            )}
          </NavLink>
          <NavLink to="/admin/fleet" className={pill}>ตารางรถ</NavLink>
          <NavLink to="/admin/cars" className={pill}>รถ</NavLink>
          <NavLink to="/admin/users" className={pill}>ผู้ใช้</NavLink>
          <NavLink to="/admin/reports" className={pill}>รายงาน</NavLink>
        </nav>
        <form role="search" aria-label="ค้นหาการจองทั้งระบบ" onSubmit={submit} className="relative w-full sm:w-80">
          <label htmlFor="admin-search" className="sr-only">ค้นหาการจอง (เลขที่ ชื่อลูกค้า ทะเบียน)</label>
          <input id="admin-search" ref={searchRef} value={term} onChange={(e) => setTerm(e.target.value)}
            placeholder="ค้นหาเลขที่จอง ชื่อลูกค้า ทะเบียน"
            className="input min-h-10 rounded-full bg-paper py-2 pr-16" />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 text-xs text-muted sm:block">
            {isMac ? '⌘K' : 'Ctrl K'}
          </kbd>
        </form>
      </div>
      <div className="mt-6"><Outlet /></div>
    </div>
  )
}
