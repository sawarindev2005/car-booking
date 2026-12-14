import { adminApi } from '../../api/admin'

// การจองที่ยังไม่จบ (กินวันของรถ) — API รับทีละสถานะและสูงสุด 100 ต่อหน้า
// ระบบขนาดนี้พอ ถ้าการจองค้างเกิน 100 ต่อสถานะควรเพิ่ม endpoint ที่กรองตามช่วงวันแทน
export const OPEN_STATUSES = ['PENDING', 'CONFIRMED', 'ACTIVE']

export async function loadOpenBookings() {
  const pages = await Promise.all(OPEN_STATUSES.map((status) => adminApi.bookings.list({ status, size: 100 })))
  return Object.fromEntries(OPEN_STATUSES.map((s, i) => [s, pages[i].content]))
}

// ป้ายสั้นของการจองที่ยังรอชำระ แยกตามสถานะสลิป
export function pendingStage(b) {
  if (b.paymentStatus === 'WAITING') return { label: 'รอตรวจสลิป', cls: 'bg-amber-100 text-amber-900' }
  if (b.paymentStatus === 'REJECTED') return { label: 'สลิปไม่ผ่าน · รอส่งใหม่', cls: 'bg-rose-100 text-rose-900' }
  return { label: 'ยังไม่ส่งสลิป', cls: 'bg-slate-100 text-slate-700' }
}

export const firstName = (name = '') => name.split(' ')[0]
