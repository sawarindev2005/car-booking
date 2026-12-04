export default function Badge({ map, value }) {
  const s = map[value] || { label: value, cls: 'bg-slate-200 text-slate-800' }
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
}
