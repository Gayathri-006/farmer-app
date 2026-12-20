import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../api'
import { go } from '../router'
import {
  CROP_CATEGORIES, CROP_STATUSES, FARMING_METHODS, grid, group, IRRIGATION_METHODS, legend, SEASONS, SelectInput, Steps, SUB_CROP_TYPES,
  TextAreaInput, TextInput, YIELD_UNITS, type Crop, type Land, type SubCrop,
} from '../lands'
import { Alert, card, Icon, primary, secondary, Spinner } from '../ui'

const thisYear = new Date().getFullYear()
const blank = {
  season: '', cropYear: String(thisYear), cropCategory: '', majorCrop: '', variety: '', areaUnderCrop: '', sowingDate: '', expectedHarvestDate: '',
  expectedYield: '', yieldUnit: 'Quintal', farmingMethod: '', seedSource: '', irrigationMethod: '', cropStatus: 'Planned', notes: '',
}
type Form = typeof blank
const blankSub = (): SubCrop => ({ cropName: '', cropType: 'Intercrop', variety: '', area: '', notes: '' })
type LandInfo = { id: number; landName: string; areaUnit: string; cultivableArea: number }

/** Step 2 of 2: crop details for a land. `landId` = adding a crop, `cropId` = editing one. */
export default function CropForm({ landId, cropId }: { landId?: number; cropId?: number }) {
  const editing = cropId !== undefined
  const [land, setLand] = useState<LandInfo | null>(null)
  const [f, setF] = useState<Form>(blank)
  const [subs, setSubs] = useState<SubCrop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF(s => ({ ...s, [k]: v }))

  useEffect(() => {
    if (editing) {
      api.get<Crop & { land: LandInfo }>(`/my/crops/${cropId}`).then(c => {
        setLand(c.land)
        setF({
          season: c.season, cropYear: String(c.cropYear), cropCategory: c.cropCategory ?? '', majorCrop: c.majorCrop, variety: c.variety ?? '',
          areaUnderCrop: String(c.areaUnderCrop), sowingDate: c.sowingDate ?? '', expectedHarvestDate: c.expectedHarvestDate ?? '',
          expectedYield: c.expectedYield?.toString() ?? '', yieldUnit: c.yieldUnit, farmingMethod: c.farmingMethod, seedSource: c.seedSource ?? '',
          irrigationMethod: c.irrigationMethod ?? '', cropStatus: c.cropStatus, notes: c.notes ?? '',
        })
        setSubs(c.subCrops.map(s => ({ ...s, cropType: s.cropType ?? '', variety: s.variety ?? '', notes: s.notes ?? '', area: s.area?.toString() ?? '' })))
      }).catch(e => setError(e.message)).finally(() => setLoading(false))
    } else {
      api.get<Land>(`/my/lands/${landId}`).then(l => setLand({ id: l.id, landName: l.landName, areaUnit: l.areaUnit, cultivableArea: l.cultivableArea }))
        .catch(e => setError(e.message)).finally(() => setLoading(false))
    }
  }, [cropId, landId, editing])

  const updateSub = (i: number, patch: Partial<SubCrop>) => setSubs(list => list.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const body = { ...f, subCrops: subs }
      const r = editing ? await api.put<{ landId: number }>(`/my/crops/${cropId}`, body) : await api.post<{ id: number }>(`/my/lands/${landId}/crops`, body)
      go(`/farmer/lands/${editing ? (r as { landId: number }).landId : landId}`)
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Something went wrong.'); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }) }
    finally { setBusy(false) }
  }

  if (loading) return <Spinner/>
  if (!land) return <div className="mx-auto w-full max-w-[920px]"><Alert>{error || 'Land not found.'}</Alert></div>
  const unit = land.areaUnit.toLowerCase()
  const backTo = `/farmer/lands/${land.id}`

  return <section className="mx-auto w-full max-w-[920px]">
    <Steps step={2}/>
    <h1 className="mt-5 text-[28px] leading-tight font-extrabold tracking-tight text-forest sm:text-[32px]">{editing ? 'Edit Crop Details' : 'Add Crop Details'}</h1>
    <p className="mt-3 max-w-[600px] text-base leading-relaxed text-muted">Crop grown on <strong className="text-ink">{land.landName}</strong> (cultivable area {land.cultivableArea} {unit}). Add the major crop first, then any sub crops grown with it.</p>

    <form onSubmit={submit} className="mt-7 space-y-4">
      <fieldset className={group}><legend className={legend}>Major crop</legend><div className={grid}>
        <SelectInput id="season" label="Season" value={f.season} onChange={set('season')} items={SEASONS} required/>
        <TextInput id="cropYear" label="Crop year" value={f.cropYear} onChange={set('cropYear')} type="number" min={2000} max={thisYear + 2} required/>
        <SelectInput id="cropCategory" label="Crop category" value={f.cropCategory} onChange={set('cropCategory')} items={CROP_CATEGORIES}/>
        <TextInput id="majorCrop" label="Major crop" value={f.majorCrop} onChange={set('majorCrop')} required placeholder="e.g. Paddy"/>
        <TextInput id="variety" label="Variety" value={f.variety} onChange={set('variety')} placeholder="e.g. BPT 5204"/>
        <TextInput id="areaUnderCrop" label={`Area under this crop (${unit})`} value={f.areaUnderCrop} onChange={set('areaUnderCrop')} type="number" min={0} step="any" required placeholder="e.g. 3"/>
      </div></fieldset>

      <fieldset className={group}><legend className={legend}>Sub crops</legend>
        <p className="mb-4 text-sm text-muted">Other crops grown along with the major crop, such as intercrops or border crops. Tap the button to add each one.</p>
        <div className="space-y-4">
          {subs.map((s, i) => <div key={i} className={`${card} !bg-[#f4f9f1] p-4`}>
            <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-pine">Sub crop {i + 1}</h3>
              <button type="button" onClick={() => setSubs(list => list.filter((_, j) => j !== i))} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-[#8a2f21] hover:bg-[#fbeeea]"><Icon name="trash" size={16}/>Remove</button></div>
            <div className={grid}>
              <TextInput id={`sub-name-${i}`} label="Crop name" value={s.cropName} onChange={v => updateSub(i, { cropName: v })} required placeholder="e.g. Green gram"/>
              <SelectInput id={`sub-type-${i}`} label="Type" value={s.cropType} onChange={v => updateSub(i, { cropType: v })} items={SUB_CROP_TYPES}/>
              <TextInput id={`sub-variety-${i}`} label="Variety" value={s.variety} onChange={v => updateSub(i, { variety: v })}/>
              <TextInput id={`sub-area-${i}`} label={`Area (${unit})`} value={String(s.area ?? '')} onChange={v => updateSub(i, { area: v })} type="number" min={0} step="any"/>
            </div>
          </div>)}
          <button type="button" onClick={() => setSubs(list => [...list, blankSub()])} className={secondary}><Icon name="plus" size={18}/>Add sub crop</button>
        </div>
      </fieldset>

      <fieldset className={group}><legend className={legend}>Growing details</legend><div className={grid}>
        <SelectInput id="farmingMethod" label="Farming method" value={f.farmingMethod} onChange={set('farmingMethod')} items={FARMING_METHODS} required/>
        <SelectInput id="irrigationMethod" label="Irrigation method" value={f.irrigationMethod} onChange={set('irrigationMethod')} items={IRRIGATION_METHODS}/>
        <TextInput id="seedSource" label="Seed source" value={f.seedSource} onChange={set('seedSource')} placeholder="e.g. Govt. seed depot, own seed"/>
        <SelectInput id="cropStatus" label="Crop status" value={f.cropStatus} onChange={set('cropStatus')} items={CROP_STATUSES} required/>
        <TextInput id="sowingDate" label="Sowing date" value={f.sowingDate} onChange={set('sowingDate')} type="date"/>
        <TextInput id="expectedHarvestDate" label="Expected harvest date" value={f.expectedHarvestDate} onChange={set('expectedHarvestDate')} type="date"/>
        <TextInput id="expectedYield" label="Expected yield" value={f.expectedYield} onChange={set('expectedYield')} type="number" min={0} step="any" placeholder="e.g. 60"/>
        <SelectInput id="yieldUnit" label="Yield unit" value={f.yieldUnit} onChange={set('yieldUnit')} items={YIELD_UNITS} required/>
        <TextAreaInput id="notes" label="Notes" value={f.notes} onChange={set('notes')} placeholder="Fertiliser used, pests seen, anything worth recording"/>
      </div></fieldset>

      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => window.history.back()} className={secondary}><Icon name="back" size={17}/>Back</button>
        <button type="submit" disabled={busy} className={primary}>{busy ? 'Saving…' : 'Save crop details'} <Icon name="check" size={17}/></button>
        {!editing && <a href={`#${backTo}`} className="px-2 text-sm font-semibold text-muted hover:underline">Skip for now</a>}
      </div>
    </form>
  </section>
}