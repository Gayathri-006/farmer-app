import { landText } from './displayText'
/* Land documents (PDF) and land photos: the picker used in the land form and the manager shown on the land page. */
import { useEffect, useState, type ChangeEvent } from 'react'
import { api, imgUrl } from './api'
import { Photo } from './brand'
import { Badge, DOC_KINDS, fmtDate } from './lands'
import { resizeImage } from './photo'
import { card, Icon, secondary, SelectBox } from './ui'

export const MAX_PDF_MB = 4
export type PendingDoc = { name: string; docType: string; file: string; size: number }
type Doc = { id: number; docType: string; name: string; size: number; uploadedAt: string }
type Pic = { id: number; url: string; cover: boolean }

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
const fileSize = (n: number) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`
const small = '!min-h-10 !px-3.5'

/** Checks a chosen file (PDF only, up to 4 MB) and turns it into text that can be sent to the server. */
export async function readPdf(file: File, docType: string): Promise<PendingDoc> {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error(`"${file.name}" is not a PDF. Only PDF files are allowed.`)
  if (file.size > MAX_PDF_MB * 1024 * 1024) throw new Error(`"${file.name}" is larger than ${MAX_PDF_MB} MB.`)
  const dataUrl = await new Promise<string>((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => fail(new Error('That file could not be read.'))
    r.readAsDataURL(file)
  })
  return { name: file.name, docType, size: file.size, file: dataUrl.replace(/^data:[^;]*;base64,/, 'data:application/pdf;base64,') }   // some phones report no file type
}

export const uploadDoc = (landId: number, d: PendingDoc) => api.post(`/my/lands/${landId}/documents`, { docType: d.docType, fileName: d.name, file: d.file })

/** Land form: choose PDFs to upload together with the land. They are sent after the land is saved. */
export function DocumentPicker({ value, onChange, defaultType }: { value: PendingDoc[]; onChange: (v: PendingDoc[]) => void; defaultType: string }) {
  const [type, setType] = useState(defaultType)
  const [error, setError] = useState('')
  useEffect(() => setType(defaultType), [defaultType])

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    setError('')
    const next = [...value]
    for (const f of files) {
      if (next.length >= 10) { setError('You can add up to 10 documents at a time.'); break }
      try { next.push(await readPdf(f, type)) } catch (err) { setError(msg(err)) }
    }
    onChange(next)
  }

  return <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-[#9fc7a4] bg-[#f1f8ec] p-3 sm:p-4">
    <div className="min-w-[220px] flex-1">
      <label htmlFor="docType" className="mb-1.5 block text-sm font-bold">Document Type</label>
      <SelectBox id="docType" value={type} onChange={e => setType(e.target.value)} placeholder="Select document type" items={DOC_KINDS}/>
    </div>
    <label className={`${secondary} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2`}>
      <input type="file" accept="application/pdf,.pdf" multiple onChange={pick} className="sr-only"/>
      <Icon name="file" size={17}/>Choose PDF
    </label>
    <p className="w-full text-xs text-muted">PDF only, up to {MAX_PDF_MB} MB each. Optional: you can also add documents later from the Land page.</p>
    {value.length > 0 && <ul className="w-full space-y-2">{value.map((d, i) => <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2">
      <span className="text-green"><Icon name="file" size={20}/></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{d.name}</span><span className="text-xs text-muted">{landText(d.docType)} · {fileSize(d.size)}</span></span>
      <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-[#8a2f21] hover:bg-[#fff0ef]" aria-label={`Remove ${d.name}`}><Icon name="trash" size={17}/></button>
    </li>)}</ul>}
    {error && <p role="alert" className="w-full text-sm font-semibold text-[#982125]">{error}</p>}
  </div>
}

/** Land page (farmer): uploaded documents (view, download, replace, remove) and land photographs. */
export function LandFiles({ landId, onChanged }: { landId: number; onChanged: () => void }) {
  const [data, setData] = useState<{ documents: Doc[]; photos: Pic[] } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [type, setType] = useState(DOC_KINDS[0])
  const base = `/my/lands/${landId}`
  const load = () => api.get<NonNullable<typeof data>>(`${base}/files`).then(setData).catch(e => setError(msg(e)))
  useEffect(() => { load() }, [landId])  // eslint-disable-line react-hooks/exhaustive-deps

  async function run(job: () => Promise<unknown>, landChanged = false) {
    setBusy(true); setError('')
    try { await job(); await load(); if (landChanged) onChanged() } catch (e) { setError(msg(e)) } finally { setBusy(false) }
  }
  const files = (e: ChangeEvent<HTMLInputElement>) => { const list = Array.from(e.target.files ?? []); e.target.value = ''; return list }

  const addDocs = (e: ChangeEvent<HTMLInputElement>) => { const list = files(e); if (list.length) run(async () => { for (const f of list) await uploadDoc(landId, await readPdf(f, type)) }) }
  const replaceDoc = (d: Doc, e: ChangeEvent<HTMLInputElement>) => { const [f] = files(e); if (f) run(async () => { const p = await readPdf(f, d.docType); await api.put(`${base}/documents/${d.id}`, { docType: p.docType, fileName: p.name, file: p.file }) }) }
  const removeDoc = (d: Doc) => { if (window.confirm(`Remove "${d.name}"?`)) run(() => api.delete(`${base}/documents/${d.id}`)) }
  const openDoc = (d: Doc, mode: 'view' | 'download') => { setError(''); api.openFile(`${base}/documents/${d.id}/file`, d.name, mode).catch(e => setError(msg(e))) }

  const addPhotos = (e: ChangeEvent<HTMLInputElement>) => { const list = files(e); if (list.length) run(async () => { for (const f of list) await api.post(`${base}/photos`, { image: await resizeImage(f) }) }, true) }
  const removePhoto = (p: Pic) => { if (window.confirm('Remove this photo?')) run(() => api.delete(`${base}/photos/${p.id}`), true) }

  const head = (title: string, action: React.ReactNode) => <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-extrabold text-forest">{title}</h2>{action}</div>
  const picker = 'cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2'

  return <>
    {error && <p role="alert" className="animate-page rounded-xl bg-[#fff0ef] px-4 py-3 text-sm font-semibold text-[#982125]">{error}</p>}

    <section className={`${card} p-5 sm:p-6`} aria-busy={busy}>
      {head('Uploaded documents', <div className="flex flex-wrap items-center gap-2">
        <div className="w-56"><SelectBox aria-label="Document type for new upload" value={type} onChange={e => setType(e.target.value)} placeholder="Document type" items={DOC_KINDS}/></div>
        <label className={`${secondary} ${picker} ${busy ? 'pointer-events-none opacity-60' : ''}`}><input type="file" accept="application/pdf,.pdf" multiple onChange={addDocs} disabled={busy} className="sr-only"/><Icon name="plus" size={17}/>Add PDF</label>
      </div>)}
      {!data ? <p className="text-sm text-muted">Loading…</p> : data.documents.length === 0
        ? <p className="rounded-xl bg-[#f1f8ec] px-4 py-6 text-center text-sm text-muted">No documents uploaded yet. Add your ownership, title or lease agreement as PDF (up to {MAX_PDF_MB} MB each).</p>
        : <ul className="space-y-3">{data.documents.map(d => <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name="file"/></span>
          <span className="min-w-0 flex-1 basis-48"><span className="block truncate font-bold">{d.name}</span>
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted"><Badge tone={d.docType === 'Lease agreement' ? 'amber' : 'green'}>{landText(d.docType)}</Badge>{fileSize(d.size)} · uploaded {fmtDate(d.uploadedAt.slice(0, 10))}</span></span>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openDoc(d, 'view')} className={`${secondary} ${small}`}><Icon name="eye" size={16}/>View</button>
            <button type="button" onClick={() => openDoc(d, 'download')} className={`${secondary} ${small}`}><Icon name="download" size={16}/>Download</button>
            <label className={`${secondary} ${small} ${picker} ${busy ? 'pointer-events-none opacity-60' : ''}`}><input type="file" accept="application/pdf,.pdf" onChange={e => replaceDoc(d, e)} disabled={busy} className="sr-only" aria-label={`Replace ${d.name}`}/><Icon name="edit" size={16}/>Replace</label>
            <button type="button" onClick={() => removeDoc(d)} disabled={busy} className={`${secondary} ${small} !text-[#8a2f21]`}><Icon name="trash" size={16}/>Remove</button>
          </span>
        </li>)}</ul>}
    </section>

    <section className={`${card} p-5 sm:p-6`}>
      {head('Land photographs', <label className={`${secondary} ${picker} ${busy ? 'pointer-events-none opacity-60' : ''}`}><input type="file" accept="image/*" multiple onChange={addPhotos} disabled={busy} className="sr-only"/><Icon name="camera" size={17}/>Add Photos</label>)}
      {!data ? <p className="text-sm text-muted">Loading…</p> : data.photos.length === 0
        ? <p className="rounded-xl bg-[#f1f8ec] px-4 py-6 text-center text-sm text-muted">No photographs yet. Photos are optional.</p>
        : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{data.photos.map(p => <li key={p.id} className="relative overflow-hidden rounded-xl border border-line">
          <Photo src={imgUrl(p.url)} fallback="land" alt="Land photo" className="aspect-[4/3] w-full"/>
          {p.cover && <span className="absolute top-2 left-2"><Badge>Main photo</Badge></span>}
          <button type="button" onClick={() => removePhoto(p)} disabled={busy} aria-label="Remove photo" className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-lg bg-white/95 text-[#8a2f21] shadow hover:bg-white"><Icon name="trash" size={17}/></button>
        </li>)}</ul>}
    </section>
  </>
}
