import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { adminApi } from '../../api/admin'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { MONTHS_TH, formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'

const ROAD = '#0f6b6b'
const nf = new Intl.NumberFormat('th-TH')

export default function Reports() {
  usePageTitle('รายงาน | ผู้ดูแลระบบ')
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const [revenue, setRevenue] = useState(null)
  const [popular, setPopular] = useState([])
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setState('loading')
    Promise.all([adminApi.revenue(year), adminApi.popularCars(5)])
      .then(([r, p]) => { if (!ignore) { setRevenue(r); setPopular(p); setState('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setState('error') } })
    return () => { ignore = true }
  }, [year, reload])

  const monthly = revenue?.months.map((m) => ({ ...m, name: MONTHS_TH[m.month - 1], revenue: Number(m.revenue) })) ?? []
  const noData = revenue && Number(revenue.total) === 0

  return (
    <div className="space-y-10">
      <section aria-labelledby="rev-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="rev-title" className="text-xl">รายได้รายเดือน</h2>
            <p className="text-sm text-muted">นับจากการจองที่คืนรถแล้ว (COMPLETED) จัดเข้าเดือนที่คืนรถ</p>
          </div>
          <div>
            <label htmlFor="year" className="label">ปี (ค.ศ.)</label>
            <select id="year" className="input" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[thisYear, thisYear - 1, thisYear - 2].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {state === 'loading' && <Loading />}
        {state === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
        {state === 'done' && (
          <>
            <p className="mb-3">รายได้รวมปี {year}: <strong className="font-display text-2xl">{formatPrice(revenue.total)}</strong></p>
            {noData ? (
              <EmptyState title={`ยังไม่มีรายได้ในปี ${year}`} hint="รายได้จะปรากฏเมื่อมีการจองที่เปลี่ยนเป็น “คืนรถแล้ว”" />
            ) : (
              <div className="panel p-4">
                <div className="h-72" role="img" aria-label={`กราฟรายได้รายเดือนปี ${year}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#e1e8e6" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis tickFormatter={(v) => nf.format(v)} width={64} tickLine={false} axisLine={false} fontSize={12} />
                      <Tooltip formatter={(v, _n, p) => [`${formatPrice(v)} (${p.payload.bookings} การจอง)`, 'รายได้']} cursor={{ fill: '#e8f5f2' }} />
                      <Bar dataKey="revenue" fill={ROAD} radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted">ดูเป็นตาราง</summary>
                  <table className="mt-2 w-full text-left">
                    <thead className="text-muted"><tr><th className="py-1 font-medium">เดือน</th><th className="py-1 text-right font-medium">การจอง</th><th className="py-1 text-right font-medium">รายได้</th></tr></thead>
                    <tbody>{monthly.map((m) => (
                      <tr key={m.month} className="border-t border-line"><td className="py-1">{m.name}</td><td className="py-1 text-right">{m.bookings}</td><td className="py-1 text-right">{formatPrice(m.revenue)}</td></tr>
                    ))}</tbody>
                  </table>
                </details>
              </div>
            )}
          </>
        )}
      </section>

      {state === 'done' && (
        <section aria-labelledby="pop-title">
          <h2 id="pop-title" className="text-xl">รถยอดนิยม</h2>
          <p className="mb-3 text-sm text-muted">เรียงตามจำนวนการจอง (ไม่นับที่ยกเลิก) ทุกช่วงเวลา</p>
          {popular.length === 0 ? (
            <EmptyState title="ยังไม่มีข้อมูลการจอง" />
          ) : (
            <div className="panel p-4">
              <div style={{ height: popular.length * 52 + 24 }} role="img" aria-label="กราฟรถยอดนิยมตามจำนวนการจอง">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={popular} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                    <CartesianGrid horizontal={false} stroke="#e1e8e6" />
                    <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis type="category" dataKey="carName" width={130} tickLine={false} axisLine={false} fontSize={12} />
                    <Tooltip formatter={(v) => [`${v} ครั้ง`, 'จำนวนการจอง']} cursor={{ fill: '#e8f5f2' }} />
                    <Bar dataKey="bookings" fill={ROAD} radius={[0, 3, 3, 0]} barSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
