import { Link } from 'react-router-dom'
import { EmptyState } from '../components/States'
import { usePageTitle } from '../utils/usePageTitle'

export default function NotFound() {
  usePageTitle('ไม่พบหน้านี้')
  return (
    <div className="py-12">
      <EmptyState title="ไม่พบหน้าที่ต้องการ" hint="ลิงก์อาจผิดหรือหน้านี้ถูกย้ายแล้ว">
        <Link to="/" className="btn-primary">กลับหน้าแรก</Link>
      </EmptyState>
    </div>
  )
}
