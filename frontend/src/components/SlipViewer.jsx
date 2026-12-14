import { useEffect, useState } from 'react'
import { paymentsApi } from '../api/admin'
import { Loading } from './States'
import { getErrorMessage } from '../utils/errors'

// สลิปเป็นไฟล์ส่วนตัว (ต้องแนบ token) จึงโหลดเป็น blob แล้วสร้าง URL ชั่วคราวให้ <img>
// compact = รูปเล็กในแผงรายละเอียด (กดเพื่อขยาย/ย่อได้)
export default function SlipViewer({ paymentId, compact = false }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [big, setBig] = useState(false)

  useEffect(() => {
    let objectUrl = ''
    let ignore = false
    setUrl('')
    setError('')
    setBig(false)
    paymentsApi.slipBlob(paymentId)
      .then((blob) => { if (!ignore) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) } })
      .catch(async (e) => { if (!ignore) setError(getErrorMessage(e, 'โหลดสลิปไม่สำเร็จ')) })
    return () => { ignore = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [paymentId])

  if (error) return <p role="alert" className="text-sm text-rose-800">{error}</p>
  if (!url) return <Loading label="กำลังโหลดสลิป..." />
  if (!compact) return <img src={url} alt="สลิปโอนเงิน" className="mx-auto max-h-[70vh] w-auto rounded-sm border border-line" />
  return (
    <div>
      <img src={url} alt="สลิปโอนเงิน"
        className={`mx-auto w-auto rounded-lg border border-line bg-paper ${big ? 'max-h-[75vh]' : 'max-h-64'}`} />
      <button type="button" className="mt-1.5 text-sm font-semibold text-forest hover:underline" aria-pressed={big}
        onClick={() => setBig((v) => !v)}>
        {big ? 'ย่อสลิป' : 'ขยายสลิป'}
      </button>
    </div>
  )
}
