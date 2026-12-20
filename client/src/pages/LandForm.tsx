import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError, imgUrl } from '../api'
import { go, href } from '../router'
import {
  AREA_UNITS, areaEquivalent, DOCUMENT_TYPES, grid, group, IRRIGATION_SOURCES, LAND_TENURES, LAND_TYPES, LEASE_TYPES, legend, OWNERSHIP_TYPES,
  RISK_LEVELS, ROAD_ACCESS, SelectInput, SLOPES, SOIL_TYPES, Steps, TextAreaInput, TextInput, WATER_ACCESS, WATER_AVAILABILITY, type Land,
} from '../lands'
import { Alert, Icon, primary, secondary, Spinner } from '../ui'
import { PhotoPicker } from '../photo'
import { DocumentPicker, uploadDoc, type PendingDoc } from '../landFiles'

const blank = {
  ownership: '', landName: '', surveyNumber: '', titleNumber: '', subDivision: '', state: '', district: '', taluk: '', village: '', pincode: '', latitude: '', longitude: '',
  totalArea: '', cultivableArea: '', areaUnit: 'Acres', landType: '', soilType: '', irrigationSource: '', waterAvailability: '', hasElectricity: false,
  ownershipType: '', documentType: '', documentNumber: '', schemeName: '', issuingAuthority: '', ownerName: '', ownerMobile: '', leaseType: '', leaseStart: '', leaseEnd: '', leaseAmount: '',
  slope: '', elevationM: '', roadAccess: '', waterAccess: '', floodRisk: '', steepRisk: '', notes: '',
}
type Form = typeof blank

/** Step 1 of 2: land details. Used for adding (no id) and editing (id). */
export default function LandForm({ id }: { id?: number }) {
  const editing = id !== undefined
  const [f, setF] = useState<Form>(blank)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)           // what is shown (new pick or saved photo)
  const [photoChanged, setPhotoChanged] = useState(false)
  const [docs, setDocs] = useState<PendingDoc[]>([])                // PDFs chosen in this form, sent after the land is saved
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF(s => ({ ...s, [k]: v }))

  useEffect(() => {
    if (editing) {
      api.get<Land>(`/my/lands/${id}`).then(l => { setPhoto(imgUrl(l.photoUrl) ?? null); setF({
        ownership: l.ownership, landName: l.landName, surveyNumber: l.surveyNumber, titleNumber: l.titleNumber ?? '', subDivision: l.subDivision ?? '', state: l.state, district: l.district,
        taluk: l.taluk, village: l.village, pincode: l.pincode ?? '', latitude: l.latitude?.toString() ?? '', longitude: l.longitude?.toString() ?? '',
        totalArea: String(l.totalArea), cultivableArea: String(l.cultivableArea), areaUnit: l.areaUnit, landType: l.landType, soilType: l.soilType ?? '',
        irrigationSource: l.irrigationSource, waterAvailability: l.waterAvailability ?? '', hasElectricity: l.hasElectricity,
        ownershipType: l.ownershipType ?? '', documentType: l.documentType ?? '', documentNumber: l.documentNumber ?? '', schemeName: l.schemeName ?? '', issuingAuthority: l.issuingAuthority ?? '',
        ownerName: l.ownerName ?? '', ownerMobile: l.ownerMobile ?? '', leaseType: l.leaseType ?? '', leaseStart: l.leaseStart ?? '', leaseEnd: l.leaseEnd ?? '',
        leaseAmount: l.leaseAmount?.toString() ?? '', slope: l.slope ?? '', elevationM: l.elevationM?.toString() ?? '', roadAccess: l.roadAccess ?? '',
        waterAccess: l.waterAccess ?? '', floodRisk: l.floodRisk ?? '', steepRisk: l.steepRisk ?? '', notes: l.notes ?? '',
      }) }).catch(e => setError(e.message)).finally(() => setLoading(false))
    } else {
      // Pre-fill the location with the farmer's own village / district / state
      api.get<{ state: string; district: string; taluk: string; village: string }>('/my/profile')
        .then(p => setF(s => ({ ...s, state: p.state, district: p.district, taluk: p.taluk, village: p.village }))).catch(() => {}).finally(() => setLoading(false))
    }
  }, [id, editing])

  function useMyLocation() {
    if (!navigator.geolocation) { setError('Your browser cannot share its location.'); return }
    navigator.geolocation.getCurrentPosition(
      p => setF(s => ({ ...s, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) })),
      () => setError('Could not get your location. Allow location access, or type the coordinates.'),
    )
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!f.ownership) { setError('Please choose the ownership type of this land.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setBusy(true); setError('')
    try {
      const r = editing ? await api.put<{ id: number }>(`/my/lands/${id}`, f) : await api.post<{ id: number }>('/my/lands', f)
      const problems: string[] = []
      if (photoChanged) {
        try {
          if (photo?.startsWith('data:')) await api.put(`/my/lands/${r.id}/photo`, { image: photo })
          else if (!photo) await api.delete(`/my/lands/${r.id}/photo`)
        } catch (pe) { problems.push(`the photo (${(pe as Error).message})`) }
      }
      for (const d of docs) {
        try { await uploadDoc(r.id, d) } catch (de) { problems.push(`"${d.name}" (${(de as Error).message})`) }
      }
      if (problems.length) window.alert(`Your land was saved, but these could not be uploaded: ${problems.join(', ')}. You can add them again from the land page.`)
      go(editing ? `/farmer/lands/${r.id}` : `/farmer/lands/${r.id}/crops/new`)   // step 2 = crop details
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Something went wrong.'); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }) }
    finally { setBusy(false) }
  }

  if (loading) return <Spinner/>
  const o = f.ownership
  const choice = (value: string, title: string, text: string) =>
    <label key={value} className={`flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-pine ${o === value ? 'border-pine bg-[#e9f5e8]' : 'border-[#d9e1d9] bg-[#ffffff] hover:border-[#95b99b]'}`}>
      <input type="radio" name="ownership" value={value} checked={o === value} onChange={() => set('ownership')(value)} className="sr-only" required/>
      <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 ${o === value ? 'border-pine bg-pine text-white' : 'border-[#9aa797]'}`}>{o === value && <Icon name="check" size={14}/>}</span>
      <span><span className="block text-lg font-bold tracking-[-.02em]">{title}</span><span className="block text-sm text-muted">{text}</span></span>
    </label>

  return <section className="mx-auto w-full max-w-[920px]">
    <Steps step={1}/>
    <h1 className="mt-5 text-[28px] leading-tight font-extrabold tracking-tight text-forest sm:text-[32px]">{editing ? 'Edit Land Details' : 'Add Land Details'}</h1>
    <p className="mt-3 max-w-[560px] text-base leading-relaxed text-muted">Tell us about this piece of land. In the next step you will add the crops grown on it.</p>

    <form onSubmit={submit} className="mt-7 space-y-4">
      <fieldset className={group}><legend className={legend}>How do you hold this land?</legend>
        <div className="grid gap-4 md:grid-cols-2">{LAND_TENURES.map(t => choice(t.value, t.title, t.text))}</div>
      </fieldset>

      <fieldset className={group}><legend className={legend}>Land identification &amp; location</legend><div className={grid}>
        <TextInput id="landName" label="Land name" value={f.landName} onChange={set('landName')} required placeholder="e.g. North field" hint="A name you will recognise."/>
        <TextInput id="surveyNumber" label="Lot / survey number" value={f.surveyNumber} onChange={set('surveyNumber')} required placeholder="e.g. 112/3"/>
        <TextInput id="titleNumber" label="Land title number" value={f.titleNumber} onChange={set('titleNumber')} placeholder="If you have one"/>
        <TextInput id="subDivision" label="Sub-division / hissa number" value={f.subDivision} onChange={set('subDivision')} placeholder="e.g. 2A"/>
        <TextInput id="state" label="State / Negeri" value={f.state} onChange={set('state')} required/>
        <TextInput id="district" label="District / Daerah" value={f.district} onChange={set('district')} required/>
        <TextInput id="taluk" label="Locality / Mukim" value={f.taluk} onChange={set('taluk')} required/>
        <TextInput id="village" label="Village / Kampung" value={f.village} onChange={set('village')} required hint="Pre-filled from your registration. Change it if this land is elsewhere."/>
        <TextInput id="pincode" label="Pincode" value={f.pincode} onChange={set('pincode')} placeholder="e.g. 571105"/>
        <span className="hidden md:block" aria-hidden="true"/>
        <TextInput id="latitude" label="Latitude" value={f.latitude} onChange={set('latitude')} type="number" step="any" min={-90} max={90} placeholder="e.g. 12.295810"/>
        <TextInput id="longitude" label="Longitude" value={f.longitude} onChange={set('longitude')} type="number" step="any" min={-180} max={180} placeholder="e.g. 76.639381"/>
        <div className="md:col-span-2"><button type="button" onClick={useMyLocation} className={secondary}><Icon name="locate" size={18}/>Use my current location</button><span className="ml-3 text-xs text-muted">Optional. Stand on the land and tap to fill the coordinates.</span></div>
      </div></fieldset>

      <fieldset className={group}><legend className={legend}>Area &amp; land use</legend><div className={grid}>
        <SelectInput id="areaUnit" label="Area unit" value={f.areaUnit} onChange={set('areaUnit')} items={AREA_UNITS} required/>
        <SelectInput id="landType" label="Land type" value={f.landType} onChange={set('landType')} items={LAND_TYPES} required/>
        <TextInput id="totalArea" label={`Total area (${f.areaUnit.toLowerCase()})`} value={f.totalArea} onChange={set('totalArea')} type="number" min={0} step="any" required placeholder="e.g. 5" hint={areaEquivalent(Number(f.totalArea), f.areaUnit)}/>
        <TextInput id="cultivableArea" label={`Cultivable area (${f.areaUnit.toLowerCase()})`} value={f.cultivableArea} onChange={set('cultivableArea')} type="number" min={0} step="any" required placeholder="e.g. 4.5" hint={areaEquivalent(Number(f.cultivableArea), f.areaUnit) || 'The part that can actually be farmed.'}/>
        <SelectInput id="soilType" label="Soil type" value={f.soilType} onChange={set('soilType')} items={SOIL_TYPES}/>
      </div></fieldset>

      <fieldset className={group}><legend className={legend}>Water &amp; facilities</legend><div className={grid}>
        <SelectInput id="irrigationSource" label="Irrigation source" value={f.irrigationSource} onChange={set('irrigationSource')} items={IRRIGATION_SOURCES} required/>
        <SelectInput id="waterAvailability" label="Water availability" value={f.waterAvailability} onChange={set('waterAvailability')} items={WATER_AVAILABILITY}/>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[15px] font-semibold md:col-span-2">
          <input type="checkbox" checked={f.hasElectricity} onChange={e => set('hasElectricity')(e.target.checked)} className="size-5 accent-[#086834]"/>Electricity connection available on this land
        </label>
      </div></fieldset>

      {o === 'Owned' && <fieldset className={group}><legend className={legend}>Ownership documents</legend><div className={grid}>
        <SelectInput id="ownershipType" label="How was the land acquired?" value={f.ownershipType} onChange={set('ownershipType')} items={OWNERSHIP_TYPES} required/>
        <SelectInput id="documentType" label="Land record document" value={f.documentType} onChange={set('documentType')} items={DOCUMENT_TYPES} required/>
        <TextInput id="documentNumber" label="Document number" value={f.documentNumber} onChange={set('documentNumber')} required placeholder="e.g. Patta / Khata number"/>
      </div></fieldset>}

      {o === 'Leased' && <fieldset className={group}><legend className={legend}>Lease details</legend><div className={grid}>
        <TextInput id="ownerName" label="Land owner's name" value={f.ownerName} onChange={set('ownerName')} required/>
        <TextInput id="ownerMobile" label="Land owner's contact number" value={f.ownerMobile} onChange={set('ownerMobile')} type="tel"/>
        <SelectInput id="leaseType" label="Lease type" value={f.leaseType} onChange={set('leaseType')} items={LEASE_TYPES} required/>
        <TextInput id="leaseAmount" label="Rent per year (₹)" value={f.leaseAmount} onChange={set('leaseAmount')} type="number" min={0} step="any" placeholder="e.g. 30000"/>
        <TextInput id="leaseStart" label="Lease start date" value={f.leaseStart} onChange={set('leaseStart')} type="date" required/>
        <TextInput id="leaseEnd" label="Lease end date" value={f.leaseEnd} onChange={set('leaseEnd')} type="date" required hint="You will get a reminder before the lease ends."/>
      </div></fieldset>}

      {o === 'Family land' && <fieldset className={group}><legend className={legend}>Family land details</legend><div className={grid}>
        <TextInput id="ownerName" label="Family land holder's name" value={f.ownerName} onChange={set('ownerName')} required hint="The family member the land is registered to."/>
        <TextInput id="ownerMobile" label="Holder's contact number" value={f.ownerMobile} onChange={set('ownerMobile')} type="tel"/>
        <SelectInput id="ownershipType" label="How was the land acquired?" value={f.ownershipType} onChange={set('ownershipType')} items={OWNERSHIP_TYPES}/>
        <SelectInput id="documentType" label="Land record document" value={f.documentType} onChange={set('documentType')} items={DOCUMENT_TYPES}/>
        <TextInput id="documentNumber" label="Document number" value={f.documentNumber} onChange={set('documentNumber')} placeholder="e.g. Patta / Khata number"/>
      </div></fieldset>}

      {o === 'State land permit' && <fieldset className={group}><legend className={legend}>State land permit details</legend><div className={grid}>
        <TextInput id="documentNumber" label="Permit number" value={f.documentNumber} onChange={set('documentNumber')} required/>
        <TextInput id="issuingAuthority" label="Issuing authority" value={f.issuingAuthority} onChange={set('issuingAuthority')} placeholder="e.g. District Land Office"/>
      </div></fieldset>}

      {o === 'Scheme land' && <fieldset className={group}><legend className={legend}>Scheme land details</legend><div className={grid}>
        <TextInput id="schemeName" label="Scheme name" value={f.schemeName} onChange={set('schemeName')} required placeholder="e.g. Land development scheme"/>
        <TextInput id="issuingAuthority" label="Managing agency" value={f.issuingAuthority} onChange={set('issuingAuthority')}/>
        <TextInput id="documentNumber" label="Allotment / reference number" value={f.documentNumber} onChange={set('documentNumber')}/>
      </div></fieldset>}

      <fieldset className={group}><legend className={legend}>Additional land information (optional)</legend><div className={grid}>
        <SelectInput id="slope" label="Slope" value={f.slope} onChange={set('slope')} items={SLOPES}/>
        <TextInput id="elevationM" label="Elevation (metres above sea level)" value={f.elevationM} onChange={set('elevationM')} type="number" step="any" min={-500} max={9000} placeholder="e.g. 760"/>
        <SelectInput id="roadAccess" label="Road access" value={f.roadAccess} onChange={set('roadAccess')} items={ROAD_ACCESS}/>
        <SelectInput id="waterAccess" label="Water access" value={f.waterAccess} onChange={set('waterAccess')} items={WATER_ACCESS}/>
        <SelectInput id="floodRisk" label="Flood risk" value={f.floodRisk} onChange={set('floodRisk')} items={RISK_LEVELS} hint="Choose Unknown if you are not sure."/>
        <SelectInput id="steepRisk" label="Steep-land risk" value={f.steepRisk} onChange={set('steepRisk')} items={RISK_LEVELS} hint="Landslide or erosion risk on slopes."/>
        <TextAreaInput id="notes" label="Notes" value={f.notes} onChange={set('notes')} placeholder="Anything else about this land (boundaries, access road, disputes, etc.)"/>
      </div></fieldset>

      <fieldset className={group}><legend className={legend}>Land documents (optional)</legend>
        <DocumentPicker value={docs} onChange={setDocs} defaultType={o === 'Leased' ? 'Lease agreement' : o === 'Owned' ? 'Land ownership document' : 'Other land document'}/>
      </fieldset>

      <fieldset className={group}><legend className={legend}>Land photo (optional)</legend>
        <PhotoPicker label="A photo of this land" hint="Take a picture or choose one from your gallery. You can add more photos from the land page." value={photo} onChange={v => { setPhoto(v); setPhotoChanged(true) }}/>
      </fieldset>

      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => window.history.back()} className={secondary}><Icon name="back" size={17}/>Back</button>
        <button type="submit" disabled={busy} className={primary}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save & continue to crop details'} <Icon name="arrow" size={17}/></button>
        {!editing && <a href={href('/farmer')} className="px-2 text-sm font-semibold text-muted hover:underline">Cancel</a>}
      </div>
    </form>
  </section>
}