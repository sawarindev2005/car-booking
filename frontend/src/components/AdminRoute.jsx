import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { EmptyState, Loading } from './States'
import { Link } from 'react-router-dom'

// หน้าเฉพาะ ADMIN — USER ธรรมดาจะเห็นข้อความไม่มีสิทธิ์ (backend ตรวจซ้ำอีกชั้นเสมอ)
export default function AdminRoute() {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />
  if (!isAdmin) {
    return (
      <div className="py-16">
        <EmptyState title="คุณไม่มีสิทธิ์เข้าหน้านี้" hint="หน้านี้สำหรับผู้ดูแลระบบเท่านั้น">
          <Link to="/" className="btn-primary">กลับหน้าแรก</Link>
        </EmptyState>
      </div>
    )
  }
  return <Outlet />
}
