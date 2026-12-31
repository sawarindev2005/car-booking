import credits from '../data/photoCredits.json'
import { usePageTitle } from '../utils/usePageTitle'

// รูปรถทั้งหมดมาจาก Wikimedia Commons (ใบอนุญาต CC0 หรือ CC BY) — CC BY ต้องระบุผู้ถ่ายและใบอนุญาต
export default function Credits() {
  usePageTitle('เครดิตรูปภาพ')
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold">เครดิตรูปภาพ</h1>
      <p className="mt-3 text-muted">
        รูปรถในเว็บไซต์มาจาก Wikimedia Commons ใช้ตามใบอนุญาตของแต่ละรูป
        บางคันอาจเป็นรุ่นหรือปีที่ใกล้เคียงกับรถที่ให้เช่า
        ทุกรูปมีฉบับดัดแปลงที่ใช้ในเว็บด้วย: ตัดพื้นหลังออก ปิดเลขทะเบียน และปรับแสงบางส่วน
      </p>
      <ul className="mt-6 divide-y divide-line rounded-sm border border-line bg-white">
        {credits.map((c) => (
          <li key={c.car} className="p-4">
            <p className="font-display font-semibold">{c.car}</p>
            <p className="mt-1 text-sm text-muted">
              ภาพโดย {c.author} · ใบอนุญาต {c.license} ·{' '}
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-medium text-forest hover:underline">
                ดูต้นฉบับ
              </a>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
