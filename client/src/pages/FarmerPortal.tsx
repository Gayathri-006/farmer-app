import { useEffect, useState } from 'react'
import { api, type Farmer } from '../api'
import { useAuth } from '../auth'
import { href } from '../router'
import { area, Item, LandCard, LeaseReminders, PlusCard, Section, toAcres, toHectares, type Land, fmtDate, Badge, leaseStatus } from '../lands'
import { Alert, card, Icon, PageTitle, Spinner, primary, inputStyle, type IconName } from '../ui'
import { assets, Hero, Photo, Tile, today } from '../brand'
import { ProfilePhoto } from '../photo'
import { getDashboard, litres, type WaterDashboard } from '../water'

function useMyLands() {
  const [lands, setLands] = useState<Land[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    api.get<Land[]>('/my/lands').then(data => { if (alive) setLands(data) })
      .catch(e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [])
  return { lands, error }
}

const modules: { title: string; detail: string; photo: string; to: string; icon: IconName }[] = [
  { title: 'Land Overview', detail: 'View your registered lands, area and field details.', photo: 'field.jpg', to: '/farmer/lands', icon: 'land' },
  { title: 'My Crops', detail: 'Track crop stages, growth updates and harvest records.', photo: 'seedling.jpg', to: '/farmer/crops', icon: 'sprout' },
  { title: 'Soil Information', detail: 'View soil profiles, tests and nutrient guidance.', photo: 'soil.jpg', to: '/farmer/soil', icon: 'file' },
  { title: 'Crop Protection', detail: 'Report weed, pest and disease issues, record control activities and check safety intervals.', photo: 'protection.jpg', to: '/farmer/protection', icon: 'shield' },
  { title: 'Farm Services', detail: 'Fertilizer, bookings, produce sales and pickup requests.', photo: 'field.jpg', to: '/farmer/operations', icon: 'sprout' },
  { title: 'Production Management', detail: 'Manage harvests, labour, yield, inventory and stores.', photo: 'production-harvest.jpg', to: '/farmer/production', icon: 'chart' },
  { title: 'Water Management', detail: 'Manage water sources, irrigation and water usage.', photo: 'irrigation.jpg', to: '/farmer/water', icon: 'water' }
]
const actions: { label: string; icon: IconName; to: string }[] = [
  { label: 'Add Crop', icon: 'sprout', to: '/farmer/crops/new' },
  { label: 'Add Irrigation', icon: 'water', to: '/farmer/water/records/new' },
  { label: 'Add Soil Test', icon: 'file', to: '/farmer/soil' },
  { label: 'Usage Reports', icon: 'chart', to: '/farmer/water/usage' }
]
const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 })

export function FarmerHome() {
  const { farmer } = useAuth()
  const { lands, error } = useMyLands()
  const [waterData, setWaterData] = useState<WaterDashboard | null>(null)
  const water = waterData?.monthLitres ?? null
  const [waterError, setWaterError] = useState(false)
  useEffect(() => {
    let alive = true
    getDashboard().then(d => { if (alive) setWaterData(d) })
      .catch(() => { if (alive) setWaterError(true) })
    return () => { alive = false }
  }, [])
  const totalAcres = lands?.reduce((n, l) => n + toAcres(l.totalArea, l.areaUnit), 0)
  const cropCount = lands?.reduce((n, l) => n + l.cropCount, 0)
  const stats: { icon: IconName; label: string; value: string; to?: string }[] = [
    { icon: 'land', label: 'Lands added', value: lands ? String(lands.length) : '—', to: '/farmer/lands' },
    { icon: 'map', label: 'Total area', value: totalAcres === undefined ? '—' : fmt(totalAcres) + ' ac' },
    { icon: 'sprout', label: 'Crops added', value: cropCount === undefined ? '—' : String(cropCount), to: '/farmer/crops' },
    { icon: 'water', label: 'Water this month', value: water === null ? '—' : litres(water), to: '/farmer/water/usage' }
  ]
  return <div className="farm-home">
    <section className="farm-greeting">
      <Photo src={assets + 'field.jpg'} className="greeting-photo"/>
      <div className="greeting-copy">
        <p className="greeting-date">{today()} · {farmer?.farmerId}</p>
        <h1>Hello, {farmer?.fullName ?? 'Farmer'}</h1>
        <p>Manage your lands, crops, soil and water in one place.</p>
        <span className="greeting-rule" aria-hidden="true"/>
      </div>
    </section>
    <section className="farm-overview" aria-labelledby="overview">
      <h2 id="overview">Farm Overview</h2>
      {error && <Alert>{error}</Alert>}
      {!lands && !error && <p role="status" className="text-sm text-muted">Loading farm records…</p>}
      {waterError && <p role="status" className="text-sm text-muted">Monthly water usage is currently unavailable.</p>}
      <div className="overview-grid">
        {stats.map(s => {
          const inner = <><Icon name={s.icon} size={25}/><div><span>{s.label}</span><strong>{s.value}</strong></div></>
          return s.to ? <a key={s.label} className="overview-stat" href={href(s.to)}>{inner}</a> :
            <div key={s.label} className="overview-stat">{inner}</div>
        })}
      </div>
    </section>
    <div className="agri-dashboard-workspace"><div className="agri-dashboard-main"><section aria-label="Farm management" className="module-grid">
      {modules.map(m => <a key={m.to} href={href(m.to)} className="farm-module">
        <div className="module-picture"><Photo src={assets + m.photo} className="h-full w-full" fallback={m.icon}/></div>
        <div className="module-copy"><h2>{m.title}</h2><p>{m.detail}</p></div>
        <span className="module-arrow"><Icon name="arrow" size={18}/></span>
      </a>)}
    </section>
    <section aria-labelledby="quick-actions">
      <h2 id="quick-actions" className="farm-section-heading">Quick Actions</h2>
      <div className="quick-grid">
        {actions.map(a => <a key={a.label} className="quick-action" href={href(a.to)}>
          <Icon name={a.icon} size={27}/><span>{a.label}</span>
        </a>)}
      </div>
    </section>
    </div><aside className="agri-dashboard-aside">
      <section className={card + ' p-4 space-y-3'}><div className="flex justify-between items-center gap-2"><h2 className="text-xl">Upcoming irrigation</h2><Icon name="water" size={23}/></div>
        {waterData ? waterData.upcoming.length ? waterData.upcoming.slice(0,3).map(s => <a key={s.id} className="agri-record-row flex justify-between gap-3 p-3 rounded-xl" href={href('/farmer/water/schedules/'+s.id)}><span><strong>{s.landName}</strong><small className="block text-muted">{fmtDate(s.plannedDate)}</small></span><strong>{litres(s.plannedLitres)}</strong></a>) : <p className="text-sm text-muted">No upcoming irrigation.</p> : <p className="text-sm text-muted">{waterError ? 'Water summary unavailable.' : 'Loading irrigation records…'}</p>}
        <a className="agri-text-link" href={href('/farmer/water/schedules')}>View schedules <Icon name="arrow" size={16}/></a>
      </section>
      {lands && <section className={card + ' p-4 space-y-3'}><h2 className="text-xl">Land summary</h2><dl className="agri-summary-dl"><div><dt>Registered lands</dt><dd>{lands.length}</dd></div><div><dt>Total area</dt><dd>{fmt(totalAcres ?? 0)} ac</dd></div><div><dt>Cultivable area</dt><dd>{fmt(lands.reduce((n,l)=>n+toAcres(l.cultivableArea,l.areaUnit),0))} ac</dd></div><div><dt>Crops added</dt><dd>{cropCount}</dd></div></dl><a className="agri-text-link" href={href('/farmer/lands')}>View lands <Icon name="arrow" size={16}/></a></section>}
    </aside></div>
    {lands && <>
      <LeaseReminders lands={lands}/>
      <section aria-labelledby="my-fields">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 id="my-fields" className="farm-section-heading !mb-0">My Lands</h2>
          <a className="text-sm font-semibold text-green" href={href('/farmer/lands')}>View all lands</a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <PlusCard to="/farmer/lands/new" title="Add land details"/>
          {lands.slice(0, 5).map(l => <LandCard key={l.id} land={l} to={'/farmer/lands/' + l.id}/>)}
        </div>
      </section>
    </>}
  </div>
}

export function FarmerLands() {
  const { lands, error } = useMyLands()
  const acres = (lands ?? []).reduce((sum, l) => sum + toAcres(l.totalArea, l.areaUnit), 0)
  const hectares = (lands ?? []).reduce((sum, l) => sum + toHectares(l.totalArea, l.areaUnit), 0)
  const [search,setSearch]=useState('')
  const [tenure,setTenure]=useState('')
  const shown=(lands??[]).filter(l=> (!tenure||l.ownership===tenure) && [l.landName,l.surveyNumber,l.village,l.district].some(v=>String(v??'').toLowerCase().includes(search.toLowerCase())))
  return <div className="mx-auto w-full max-w-[1100px] space-y-6">
    <PageTitle eyebrow="My lands" title="My Lands" photo="field.jpg" actions={<a className={primary} href={href('/farmer/lands/new')}><Icon name="plus" size={18}/>Add land</a>}>
      {lands ? lands.length + ' registered lands.' : 'Your registered lands.'}
    </PageTitle>
    {error && <Alert>{error}</Alert>}
    {!lands && !error ? <Spinner/> : lands && <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Tile dark icon="land" label="Lands registered" value={String(lands.length)}/>
        <Tile icon="map" label="Total area" value={fmt(acres)} unit="acres"/>
        <div className="col-span-2 sm:col-span-1"><Tile icon="map" label="Total area" value={fmt(hectares)} unit="hectares"/></div>
      </div>
      <LeaseReminders lands={lands}/>
      {!lands.length && <p className={card + ' px-6 py-8 text-center text-muted'}>
        You have not registered any land yet. Add land details to register your first field.
      </p>}
      <div className="agri-filter-row"><input className={inputStyle} aria-label="Search lands" placeholder="Search name, survey number or village" value={search} onChange={e=>setSearch(e.target.value)}/><select className={inputStyle} aria-label="Filter tenure" value={tenure} onChange={e=>setTenure(e.target.value)}><option value="">All tenure types</option>{Array.from(new Set(lands.map(l=>l.ownership))).map(v=><option key={v}>{v}</option>)}</select></div>
      <div className="agri-mobile-only grid gap-3 sm:grid-cols-2">
        <PlusCard to="/farmer/lands/new" title="Add land details"/>
        {shown.map(l => <LandCard key={l.id} land={l} to={'/farmer/lands/' + l.id}/>)}
      </div>
      <div className="agri-desktop-only agri-data-workspace">
        <div className="agri-table-wrap"><table className="agri-table"><thead><tr><th>Land</th><th>Survey no.</th><th>Village</th><th>Area</th><th>Tenure</th><th>Actions</th></tr></thead><tbody>{shown.map(l=><tr key={l.id}><td><a className="agri-table-link" href={href('/farmer/lands/'+l.id)}>{l.landName}</a></td><td>{l.surveyNumber||'—'}</td><td>{l.village}<small>{l.district}</small></td><td>{area(l.totalArea,l.areaUnit)}<small>{l.cropNames || "No crops added yet"}</small></td><td><Badge tone={l.ownership==='Owned'?'green':'amber'}>{l.ownership}</Badge>{l.ownership==='Leased' && leaseStatus(l.leaseEnd) && <small>{leaseStatus(l.leaseEnd)?.short}</small>}</td><td><a className="agri-text-link" href={href('/farmer/lands/'+l.id)}>View <Icon name="arrow" size={16}/></a></td></tr>)}</tbody></table></div>
        <section className={card+' p-5'}><h2 className="text-xl mb-3">Field summary</h2><dl className="agri-summary-dl"><div><dt>Total lands</dt><dd>{lands.length}</dd></div><div><dt>Total area</dt><dd>{fmt(acres)} ac</dd></div><div><dt>Owned area</dt><dd>{fmt(lands.filter(l=>l.ownership==='Owned').reduce((n,l)=>n+toAcres(l.totalArea,l.areaUnit),0))} ac</dd></div><div><dt>Cultivable area</dt><dd>{fmt(lands.reduce((n,l)=>n+toAcres(l.cultivableArea,l.areaUnit),0))} ac</dd></div></dl></section>
      </div>
      {!shown.length && lands.length>0 && <p className="text-sm text-muted">No matching lands.</p>}
    </>}
  </div>
}

export function FarmerProfile() {
  const { setFarmerPhoto } = useAuth()
  const [f, setF] = useState<Farmer | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    api.get<Farmer>('/my/profile').then(data => { if (alive) setF(data) })
      .catch(e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [])
  return <div className="mx-auto w-full max-w-[1000px] space-y-6">
    <PageTitle eyebrow="My profile" title="My Profile" photo="crops.jpg">Your registered details.</PageTitle>
    {error && <Alert>{error}</Alert>}
    {!f && !error ? <Spinner/> : f && <>
      <Hero photo="crops.jpg">
        <div className="flex flex-wrap items-center gap-4">
          <ProfilePhoto name={f.fullName} photoUrl={f.photoUrl ?? null} onChange={url => {
            setF({ ...f, photoUrl: url }); setFarmerPhoto(url)
          }}/>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{f.farmerId}</p>
            <h2 className="text-[26px] leading-tight wrap-anywhere sm:text-[30px]">{f.fullName}</h2>
            <p className="text-sm">Farmer account</p>
          </div>
        </div>
      </Hero>
      <Section title="Personal information">
        <Item label="Mobile" value={f.mobile}/><Item label="Email" value={f.email}/>
        <Item label="Date of birth" value={f.dateOfBirth}/><Item label="Gender" value={f.gender}/>
      </Section>
      <Section title="Location & address">
        <Item label="Country" value={f.country}/><Item label="State" value={f.state}/>
        <Item label="District" value={f.district}/><Item label="City" value={f.city}/>
        <Item label="Taluk" value={f.taluk}/><Item label="Village" value={f.village}/>
        <Item label="Address" value={f.address} full/>
      </Section>
      <Section title="Farm details">
        <Item label="Land holding (declared)" value={area(f.landHolding, 'acres')}/>
        <Item label="Primary crop" value={f.primaryCrop}/>
      </Section>
    </>}
  </div>
}
