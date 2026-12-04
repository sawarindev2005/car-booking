import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { reviewsApi } from '../api/admin'
import { carsApi } from '../api/cars'
import AvailabilityCalendar from '../components/AvailabilityCalendar'
import CarImage from '../components/CarImage'
import PlateBadge from '../components/PlateBadge'
import { RatingSummary, Stars } from '../components/StarRating'
import { Alert, ErrorState, Loading } from '../components/States'
import { CAR_TYPES, FUELS, TRANSMISSIONS, daysBetween, formatDate, formatPrice } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { usePageTitle } from '../utils/usePageTitle'

export default function CarDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [start, setStart] = useState(params.get('startDate') || '')
  const [end, setEnd] = useState(params.get('endDate') || '')

  const [car, setCar] = useState(null)
  const [booked, setBooked] = useState([])
  const [reviews, setReviews] = useState(null)
  const [reviewsError, setReviewsError] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  usePageTitle(car ? `${car.brand} ${car.model}` : 'รายละเอียดรถ')

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    Promise.all([carsApi.get(id), carsApi.availability(id)])
      .then(([c, b]) => {
        if (ignore) return
        setCar(c); setBooked(b); setStatus('done')
        // ถ้าวันที่ที่ส่งมาจากหน้าค้นหาชนกับวันที่ถูกจอง ให้ล้างทิ้ง
        const s = params.get('startDate'), e = params.get('endDate')
        if (s && e && b.some((x) => x.startDate < e && x.endDate > s)) { setStart(''); setEnd('') }
      })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setStatus('error') } })
    // รีวิวโหลดแยก — ถ้าพลาดก็ไม่ให้ทั้งหน้าพัง
    reviewsApi.forCar(id)
      .then((r) => { if (!ignore) setReviews(r) })
      .catch((e) => { if (!ignore) setReviewsError(getErrorMessage(e)) })
    return () => { ignore = true }
  }, [id, reload]) // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'loading') return <Loading label="กำลังโหลดข้อมูลรถ..." />
  if (status === 'error') return <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />

  const unavailable = car.status !== 'AVAILABLE'
  const days = start && end ? daysBetween(start, end) : 0
  const mainImage = car.images.find((i) => i.id === selectedImage) || car.images.find((i) => i.primary) || car.images[0]

  return (
    <div>
      <p className="mb-4 text-sm"><Link to="/cars" className="text-forest hover:underline">รถทั้งหมด</Link> / {car.brand} {car.model}</p>
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <div>
            <CarImage url={mainImage?.imageUrl} alt={`${car.brand} ${car.model}`} className="aspect-[16/10] w-full rounded-sm border border-line" />
            {car.images.length > 1 && (
              <ul className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="รูปภาพรถ">
                {car.images.map((img, i) => (
                  <li key={img.id} className="shrink-0">
                    <button type="button" onClick={() => setSelectedImage(img.id)} aria-label={`ดูรูปที่ ${i + 1}`} aria-current={img.id === mainImage.id}
                      className={`block overflow-hidden rounded-sm border-2 ${img.id === mainImage.id ? 'border-forest' : 'border-line'}`}>
                      <img src={img.imageUrl} alt="" loading="lazy" className="h-16 w-24 object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl">{car.brand} {car.model}</h1>
              <PlateBadge plate={car.plateNumber} size="lg" />
            </div>
            <p className="mt-1 text-muted">{CAR_TYPES[car.type]} ปี {car.year}</p>
            <div className="mt-2"><RatingSummary average={car.averageRating} count={car.reviewCount} /></div>
            {car.description && <p className="mt-4 max-w-prose leading-relaxed">{car.description}</p>}
          </div>
          <dl className="panel grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-4">
            {[['ที่นั่ง', `${car.seats} ที่นั่ง`], ['เกียร์', TRANSMISSIONS[car.transmission]], ['เชื้อเพลิง', FUELS[car.fuelType]], ['ประเภท', CAR_TYPES[car.type]]].map(([k, v]) => (
              <div key={k} className="bg-ivory p-4"><dt className="text-sm text-muted">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>
            ))}
          </dl>

          <section aria-labelledby="reviews-title">
            <h2 id="reviews-title" className="mb-3 text-xl">รีวิวจากผู้เช่า</h2>
            {reviewsError && <Alert>{reviewsError}</Alert>}
            {!reviewsError && !reviews && <Loading label="กำลังโหลดรีวิว..." />}
            {reviews && reviews.reviewCount === 0 && (
              <p className="panel border-dashed p-5 text-center text-muted">ยังไม่มีรีวิว ผู้เช่าที่คืนรถแล้วสามารถรีวิวได้ที่หน้า “การจองของฉัน”</p>
            )}
            {reviews && reviews.reviewCount > 0 && (
              <>
                <p className="mb-3 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-semibold">{reviews.averageRating.toFixed(1)}</span>
                  <Stars value={reviews.averageRating} size="text-xl" />
                  <span className="text-sm text-muted">จาก {reviews.reviewCount} รีวิว</span>
                </p>
                <ul className="space-y-3">
                  {reviews.reviews.map((r) => (
                    <li key={r.id} className="panel p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{r.reviewerName}</span>
                        <Stars value={r.rating} />
                      </div>
                      {r.comment && <p className="mt-2 whitespace-pre-line leading-relaxed">{r.comment}</p>}
                      <p className="mt-2 text-xs text-muted">{formatDate(r.createdAt?.slice(0, 10))}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="panel space-y-4 p-5">
            <p className="flex items-baseline gap-1">
              <span className="font-display text-3xl font-semibold">{formatPrice(car.pricePerDay)}</span>
              <span className="text-muted">ต่อวัน</span>
            </p>

            {unavailable ? (
              <Alert kind="info">รถคันนี้อยู่ระหว่างซ่อมบำรุง ยังไม่เปิดให้จอง</Alert>
            ) : (
              <>
                <AvailabilityCalendar booked={booked} start={start} end={end} onChange={(s, e) => { setStart(s); setEnd(e) }} />
                <div className="rounded-sm bg-paper p-3 text-sm">
                  {days > 0 ? (
                    <>
                      <p>รับรถ {formatDate(start)} คืนรถ {formatDate(end)}</p>
                      <p className="mt-1 flex justify-between font-medium">
                        <span>{days} วัน × {formatPrice(car.pricePerDay)}</span>
                        <span className="font-display text-lg font-semibold">{formatPrice(days * car.pricePerDay)}</span>
                      </p>
                    </>
                  ) : (
                    <p className="text-muted">เลือกวันรับและวันคืนรถเพื่อดูราคารวม</p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-accent w-full py-3 text-base"
                  disabled={days <= 0}
                  onClick={() => navigate(`/booking?carId=${car.id}&startDate=${start}&endDate=${end}`)}
                >
                  จองรถคันนี้
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
