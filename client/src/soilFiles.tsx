import { useState, type ChangeEvent } from 'react'
import { api } from './api'
import { fmtDate, Badge } from './lands'
import { Alert, card, Icon, secondary, SelectBox, Field } from './ui'
import { parcelApi, type SoilDocument, type SoilTest } from './soil'
import { readPdf, MAX_PDF_MB } from './landFiles'

export const soilKinds = ['Lab report','Certificate','Soil document','Soil photo']
export const soilAccept = 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp'
export async function readSoilFile(file: File, kind: string) {
  if (!file.size || file.size > MAX_PDF_MB * 1048576) throw new Error('Choose a non-empty file up to 4 MB.')
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (kind === 'Soil photo') throw new Error('Choose a JPEG, PNG or WebP photo.')
    const data = await readPdf(file, kind)
    return { name: data.name, kind, file: data.file }
  }
  const mime = ['image/jpeg','image/png','image/webp'].includes(file.type) ? file.type :
    /\.jpe?g$/i.test(file.name) ? 'image/jpeg' : /\.png$/i.test(file.name) ? 'image/png' : /\.webp$/i.test(file.name) ? 'image/webp' : ''
  if (!mime) throw new Error('Choose a PDF, JPEG, PNG or WebP file.')
  const data = await new Promise<string>((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })
  return { name: file.name, kind, file: data.replace(/^data:[^;]*;base64,/, `data:${mime};base64,`) }
}
export function SoilFiles({ landId, documents, tests, onReload, onlyTest }: {
  landId: number; documents: SoilDocument[]; tests: SoilTest[]; onlyTest?: number; onReload: () => Promise<void>
}) {
  const [kind,setKind] = useState('Lab report')
  const [testId,setTestId] = useState(onlyTest ? String(onlyTest) : '')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const base = parcelApi(landId) + '/documents'
  const selected = onlyTest ? documents.filter(d => d.testId === onlyTest) : documents
  const run = async (fn: () => Promise<unknown>, reload = true) => {
    setError(''); setBusy(true)
    try { await fn(); if (reload) await onReload() } catch(e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const pick = (e: ChangeEvent<HTMLInputElement>, d?: SoilDocument) => {
    const f=e.target.files?.[0]; e.target.value=''
    if (!f) return
    void run(async () => {
      const payload = await readSoilFile(f,d?.kind ?? kind)
      if (d) await api.put(base+'/'+d.id,payload)
      else await api.post(base,{...payload,testId:testId ? Number(testId) : null})
    })
  }
  const picker = `${secondary} cursor-pointer has-[:focus-visible]:outline-2 ${busy?'pointer-events-none opacity-60':''}`
  return <section className={`${card} p-4 sm:p-6 space-y-4`} aria-busy={busy}>
    <h2 className="text-base font-extrabold text-forest">{onlyTest ? 'Test reports & documents' : 'Soil documents & photos'}</h2>
    {error && <Alert>{error}</Alert>}
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="File type" htmlFor="soilDocKind"><SelectBox id="soilDocKind" value={kind} onChange={e=>setKind(e.target.value)} items={soilKinds} placeholder="Choose type" disabled={busy}/></Field>
      {!onlyTest && <Field label="Link to a test (optional)" htmlFor="soilDocTest"><select id="soilDocTest" className="min-h-12 w-full rounded-xl border border-line bg-[#fcfdfb] px-3 py-2" value={testId} onChange={e=>setTestId(e.target.value)} disabled={busy}>
        <option value="">General parcel document</option>{tests.map(t=><option key={t.id} value={t.id}>{fmtDate(t.testDate)} · {t.laboratory}</option>)}</select></Field>}
    </div>
    <label className={picker}><input type="file" accept={soilAccept} onChange={e=>pick(e)} disabled={busy} className="sr-only"/><Icon name="plus" size={17}/>Upload file</label>
    <p className="text-xs text-muted">PDF, JPEG, PNG or WebP · up to 4 MB each. Only you can access these files through your account.</p>
    {selected.length===0 && <p className="rounded-xl bg-[#f1f8ec] p-4 text-sm text-muted">No files uploaded.</p>}
    <ul className="space-y-3">{selected.map(d=><li key={d.id} className="rounded-xl border border-line p-3 space-y-2">
      <div className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name={d.mime.startsWith('image/')?'camera':'file'}/></span><div className="min-w-0 flex-1"><p className="font-bold break-all">{d.name}</p><div className="flex flex-wrap gap-2 text-xs text-muted"><Badge>{d.kind}</Badge>{Math.ceil(d.size/1024)} KB · {fmtDate(d.uploadedAt.slice(0,10))}</div>{d.testId && <p className="text-xs text-muted">Linked test: {fmtDate(tests.find(t=>t.id===d.testId)?.testDate ?? null)}</p>}</div></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={()=>run(()=>api.openFile(base+'/'+d.id+'/file',d.name,'view'),false)}><Icon name="eye" size={16}/>View</button>
        <button type="button" className={secondary} disabled={busy} onClick={()=>run(()=>api.openFile(base+'/'+d.id+'/file',d.name,'download'),false)}><Icon name="download" size={16}/>Download</button>
        <label className={picker}><input className="sr-only" type="file" accept={soilAccept} disabled={busy} aria-label={'Replace '+d.name} onChange={e=>pick(e,d)}/><Icon name="edit" size={16}/>Replace</label>
        <button type="button" className={`${secondary} !text-[#8a2f21]`} disabled={busy} onClick={()=>{if(window.confirm('Remove this file?')) void run(()=>api.delete(base+'/'+d.id))}}><Icon name="trash" size={16}/>Remove</button>
      </div>
    </li>)}</ul>
  </section>
}
