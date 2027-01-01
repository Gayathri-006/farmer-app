import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { go, href } from '../router'
import { area, Badge, type Land } from '../lands'
import { Alert, card, Icon, inputStyle, PageTitle, primary, secondary, Spinner } from '../ui'
import { imgUrl } from '../api'
import { Photo } from '../brand'
import { td, th } from './Farmers'

/** Members: every registered land, with search (read only). */
export default function MemberLands({ query }: { query: URLSearchParams }) {
  const q = query.get('q') || ''
  const page = Math.max(parseInt(query.get('page') || '1') || 1, 1)
  const [data, setData] = useState<{ rows: Land[]; total: number; pages: number } | null>(null)
  const [error, setError] = useState('')
  const [input, setInput] = useState(q)
  useEffect(() => setInput(q), [q])

  useEffect(() => {
    let live = true
    setData(null); setError('')
    api.get<NonNullable<typeof data>>(`/lands?page=${page}&limit=10${q ? `&q=${encodeURIComponent(q)}` : ''}`)
      .then(r => live && setData(r)).catch(e => live && setError(e.message))
    return () => { live = false }
  }, [q, page])

  const to = (p: number, search = q) => '/lands?' + new URLSearchParams({ ...(search ? { q: search } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()
  const onSearch = (e: FormEvent) => { e.preventDefault(); go(to(1, input.trim())) }

  return <div className="space-y-6">
    <PageTitle eyebrow="Land records" title="All Lands" photo="field.jpg">{data ? `${data.total.toLocaleString()} ${data.total === 1 ? 'land' : 'lands'}${q ? ` matching “${q}”` : ' registered'}.` : 'Every land added by farmers.'}</PageTitle>
    <form onSubmit={onSearch} className="flex max-w-[640px] gap-3" role="search">
      <div className="relative flex-1">
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-pine"><Icon name="search" size={18}/></span>
        <input value={input} onChange={e => setInput(e.target.value)} aria-label="Search lands" placeholder="Search by land, survey no., farmer, village, crop…" className={`${inputStyle} pl-11`}/>
      </div>
      <button className={primary}>Search</button>
      {q && <a href={href('/lands')} className={secondary}>Clear</a>}
    </form>

    {error && <Alert>{error}</Alert>}
    {!data && !error ? <Spinner/> : data && (data.rows.length === 0 ? <div className={`${card} px-6 py-14 text-center text-muted`}>No lands found.</div> : <>
      <ul className="stagger grid gap-3 md:hidden" aria-label="Lands">
        {data.rows.map(l => <li key={l.id}><a href={href('/lands/' + l.id)} className={`${card} flex gap-3 p-1.5 pr-4 transition active:scale-[.985] hover:bg-[#f3f9ef]`}>
          <div className="w-[32%] min-w-24 shrink-0 overflow-hidden rounded-xl"><Photo src={imgUrl(l.photoUrl)} fallback="land" className="h-full min-h-28 w-full"/></div>
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
            <div className="flex items-start justify-between gap-2"><p className="truncate text-base font-extrabold">{l.landName}</p><Badge tone={l.ownership === 'Owned' ? 'green' : 'amber'}>{l.ownership}</Badge></div>
            <p className="tabular text-[19px] leading-tight font-extrabold text-forest">{area(l.totalArea, l.areaUnit)}</p>
            <p className="truncate text-sm text-muted">{l.farmerName} · {l.farmerId}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted"><Icon name="map" size={14}/><span className="truncate">{l.village}, {l.district}</span></p>
            <p className="mt-auto flex items-center gap-1.5 text-sm font-medium"><Icon name="sprout" size={14}/><span className="truncate">{l.cropNames || <span className="text-muted">No crops yet</span>}</span></p>
          </div>
        </a></li>)}
      </ul>
      <div className={`${card} hidden overflow-x-auto md:block`}>
        <table className="w-full min-w-[980px] border-collapse">
          <thead><tr><th className={th}>Land</th><th className={th}>Farmer</th><th className={th}>Ownership</th><th className={`${th} text-right`}>Total area</th><th className={th}>Land type</th><th className={th}>Irrigation</th><th className={th}>Crops</th><th className={th}>Location</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{data.rows.map(l => <tr key={l.id} onClick={() => go('/lands/' + l.id)} className="cursor-pointer border-t border-line transition-colors hover:bg-[#f1f8ec]">
            <td className={td}><span className="font-bold">{l.landName}</span><span className="block text-xs text-muted">Survey {l.surveyNumber}</span></td>
            <td className={td}><a href={href('/farmers/' + l.farmerId)} onClick={e => e.stopPropagation()} className="font-semibold text-pine hover:underline">{l.farmerName}</a><span className="tabular block text-xs text-muted">{l.farmerId}</span></td>
            <td className={td}><Badge tone={l.ownership === 'Owned' ? 'green' : 'amber'}>{l.ownership}</Badge></td>
            <td className={`${td} tabular text-right font-semibold`}>{area(l.totalArea, l.areaUnit)}</td>
            <td className={td}>{l.landType}</td><td className={td}>{l.irrigationSource}</td>
            <td className={td}>{l.cropNames || <span className="text-muted">—</span>}</td>
            <td className={td}>{l.village}, {l.district}</td>
            <td className={td}><a href={href('/lands/' + l.id)} onClick={e => e.stopPropagation()} className="font-bold whitespace-nowrap text-pine hover:underline">View</a></td>
          </tr>)}</tbody>
        </table>
      </div>
      {data.pages > 1 && <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
        <span className="text-muted">Page {page} of {data.pages}</span>
        <div className="flex gap-3">
          {page > 1 ? <a href={href(to(page - 1))} className={secondary}>Previous</a> : <span className={`${secondary} opacity-50`}>Previous</span>}
          {page < data.pages ? <a href={href(to(page + 1))} className={secondary}>Next</a> : <span className={`${secondary} opacity-50`}>Next</span>}
        </div>
      </nav>}
    </>)}
  </div>
}