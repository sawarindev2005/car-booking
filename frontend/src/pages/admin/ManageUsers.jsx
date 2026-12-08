import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin'
import Pagination from '../../components/Pagination'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { formatDate } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'

export default function ManageUsers() {
  usePageTitle('ผู้ใช้ | ผู้ดูแลระบบ')
  const [input, setInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let ignore = false
    setState('loading')
    adminApi.users({ ...(keyword && { keyword }), page, size: 15 })
      .then((d) => { if (!ignore) { setData(d); setState('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setState('error') } })
    return () => { ignore = true }
  }, [keyword, page, reload])

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); setPage(0); setKeyword(input.trim()) }} className="mb-4 flex items-end gap-2" role="search">
        <div>
          <label htmlFor="uq" className="label">ค้นหาผู้ใช้</label>
          <input id="uq" className="input w-64" placeholder="ชื่อหรืออีเมล" value={input} onChange={(e) => setInput(e.target.value)} />
        </div>
        <button type="submit" className="btn-outline">ค้นหา</button>
      </form>

      {state === 'loading' && <Loading />}
      {state === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
      {state === 'done' && data.content.length === 0 && <EmptyState title="ไม่พบผู้ใช้" hint="ลองค้นหาด้วยคำอื่น" />}
      {state === 'done' && data.content.length > 0 && (
        <>
          <p className="mb-2 text-sm text-muted">ทั้งหมด {data.totalElements} คน</p>
          <div className="panel relative overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">รายชื่อผู้ใช้</caption>
              <thead className="border-b border-line bg-paper text-muted">
                <tr>
                  <th scope="col" className="p-3 font-medium">ชื่อ</th>
                  <th scope="col" className="p-3 font-medium">อีเมล</th>
                  <th scope="col" className="p-3 font-medium">เบอร์โทร</th>
                  <th scope="col" className="p-3 font-medium">บทบาท</th>
                  <th scope="col" className="p-3 font-medium">สมัครเมื่อ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.content.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3 font-medium">{u.name}</td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3">{u.phone || '-'}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.role === 'ADMIN' ? 'bg-mist text-forest-dark' : 'bg-slate-100 text-slate-700'}`}>
                        {u.role === 'ADMIN' ? 'ผู้ดูแลระบบ' : 'ลูกค้า'}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">{formatDate(u.createdAt?.slice(0, 10))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} onPage={setPage} />
        </>
      )}
    </div>
  )
}
