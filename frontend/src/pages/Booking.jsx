import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { bookingsApi } from '../api/bookings'
import { carsApi } from '../api/cars'
import CarImage from '../components/CarImage'
import PlateBadge from '../components/PlateBadge'
import { Alert, ErrorState, Loading } from '../components/States'
import { daysBetween, formatDate, formatPrice, todayISO } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

// หน้าสรุปและยืนยันการจอง — รับ carId/startDate/endDate จาก query string
export default function Booking() {
  usePageTitle('ยืนยันการจอง')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const carId = params.get('carId')
  const start = params.get('startDate')
  const end = params.get('endDate')

  const [car, setCar] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [reload, setReload] = useState(0)

  const invalidDates = !carId || !start || !end || end <= start || start < todayISO()

  useEffect(() => {
    if (invalidDates) return
    let ignore = false
    setStatus('loading')
    carsApi.get(carId)
      .then((c) => { if (!ignore) { setCar(c); setStatus('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    return () => { ignore = true }
  }, [carId, invalidDates, reload])

  if (invalidDates) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-8">
        <Alert>ข้อมูลการจองไม่ถูกต้อง หรือวันรับรถเป็นวันที่ผ่านมาแล้ว</Alert>
        <Link to="/cars" className="btn-primary">เลือกรถใหม่</Link>
      </div>
    )
  }
  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />

  const days = daysBetween(start, end)
  const estimate = days * car.pricePerDay

  const confirm = async () => {
    setSubmitting(true)
    setSubmitError('')
    try {
      // ส่งแค่ carId + วันที่ — ราคารวมคำนวณที่ backend เท่านั้น
      const b = await bookingsApi.create({ carId: car.id, startDate: start, endDate: end })
      navigate('/my-bookings', { state: { justBooked: b.id } })
    } catch (e) {
      setSubmitError(getErrorMessage(e))
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl">ยืนยันการจอง</h1>
      <p className="mt-1 text-muted">ตรวจสอบรายละเอียดก่อนกดจอง</p>

      <div className="panel mt-6 overflow-hidden">
        <div className="flex gap-4 border-b border-line p-4">
          <CarImage url={car.primaryImageUrl} alt={`${car.brand} ${car.model}`} className="h-20 w-28 shrink-0 rounded-sm" />
          <div>
            <h2 className="text-xl">{car.brand} {car.model}</h2>
            <div className="mt-1.5"><PlateBadge plate={car.plateNumber} /></div>
          </div>
        </div>
        <dl className="divide-y divide-line text-sm">
          <div className="flex justify-between gap-4 p-4"><dt className="text-muted">วันรับรถ</dt><dd className="font-medium">{formatDate(start)}</dd></div>
          <div className="flex justify-between gap-4 p-4"><dt className="text-muted">วันคืนรถ</dt><dd className="font-medium">{formatDate(end)}</dd></div>
          <div className="flex justify-between gap-4 p-4"><dt className="text-muted">ระยะเวลา</dt><dd className="font-medium">{days} วัน</dd></div>
          <div className="flex justify-between gap-4 p-4"><dt className="text-muted">ราคาต่อวัน</dt><dd className="font-medium">{formatPrice(car.pricePerDay)}</dd></div>
          <div className="flex items-baseline justify-between gap-4 bg-paper p-4">
            <dt className="font-medium">ราคารวม</dt>
            <dd className="font-display text-2xl font-semibold">{formatPrice(estimate)}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-2 text-sm text-muted">ราคารวมคำนวณและยืนยันโดยระบบอีกครั้งตอนบันทึกการจอง</p>

      {submitError && (
        <div className="mt-4 space-y-2">
          <Alert>{submitError}</Alert>
          <Link to={`/cars/${car.id}`} className="text-sm font-medium text-forest hover:underline">เลือกวันอื่นสำหรับรถคันนี้</Link>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn-accent px-6 py-3 text-base" onClick={confirm} disabled={submitting}>
          {submitting ? 'กำลังจอง...' : 'ยืนยันการจอง'}
        </button>
        <Link to={`/cars/${car.id}?startDate=${start}&endDate=${end}`} className="btn-outline px-6 py-3 text-base">กลับไปแก้ไข</Link>
      </div>
    </div>
  )
}
