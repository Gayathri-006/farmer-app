import { useEffect, useState } from 'react'
import { api, type Farmer } from '../api'
import { useAuth } from '../auth'
import { href } from '../router'
import { area, Item, LandCard, LeaseReminders, PlusCard, Section, toAcres, toHectares, type Land } from '../lands'
import { Alert, card, Icon, PageTitle, Spinner, secondary } from '../ui'
import { Banner, Hero, heroTitle, Tile, today } from '../brand'
import { ProfilePhoto } from '../photo'

function useMyLands() {
  const [lands, setLands] = useState<Land[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get<Land[]>('/my/lands').then(setLands).catch(e => setError(e.message)) }, [])
  return { lands, error }
}

/* ───────────── Farmer home: stats + the big "+ Add land details" card ───────────── */
export function FarmerHome() {
  const { farmer } = useAuth()
  const { lands, error } = useMyLands()
  const totalAcres = (lands ?? []).reduce((sum, l) => sum + toAcres(l.totalArea, l.areaUnit), 0)
  return <div className="mx-auto w-full max-w-[1100px] space-y-6">
    <Hero>
      <p className="flex items-center gap-2 text-sm font-semibold text-[#e0f5d5]"><Icon name="sprout" size={16}/>{today()} · <span className="tabular">{farmer?.farmerId}</span></p>
      <h1 className={`mt-3 ${heroTitle}`}>Hello, {farmer?.fullName.split(' ')[0]}!</h1>
    </Hero>
    {error && <Alert>{error}</Alert>}
    {!lands && !error ? <Spinner/> : lands && <>
      <section aria-labelledby="overview">
        <h2 id="overview" className="mb-2.5 text-xl font-extrabold tracking-tight">Farm Overview</h2>
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <Tile dark icon="land" label="Lands added" value={String(lands.length)} to="/farmer/lands"/>
          <Tile icon="map" label="Total area" value={totalAcres.toLocaleString(undefined, { maximumFractionDigits: 1 })} unit="acres"/>
          <div className="col-span-2 sm:col-span-1"><Tile icon="sprout" label="Crops added" value={String(lands.reduce((n, l) => n + l.cropCount, 0))}/></div>
        </div>
      </section>
      <LeaseReminders lands={lands}/>
      <section>
        <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <PlusCard to="/farmer/lands/new" title="Add land details"/>
          {lands.slice(0, 5).map(l => <LandCard key={l.id} land={l} to={`/farmer/lands/${l.id}`}/>)}
        </div>
        {lands.length > 5 && <a href={href('/farmer/lands')} className={`${secondary} mt-4`}>View all {lands.length} lands <Icon name="arrow" size={17}/></a>}
      </section>
      <Banner/>
    </>}
  </div>
}

/* ───────────── My Lands ───────────── */
export function FarmerLands() {
  const { lands, error } = useMyLands()
  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 })
  const acres = (lands ?? []).reduce((sum, l) => sum + toAcres(l.totalArea, l.areaUnit), 0)
  const hectares = (lands ?? []).reduce((sum, l) => sum + toHectares(l.totalArea, l.areaUnit), 0)
  return <div className="mx-auto w-full max-w-[1100px] space-y-6">
    <PageTitle eyebrow="My lands" title="My Lands">{lands ? `${lands.length} ${lands.length === 1 ? 'land' : 'lands'} registered.` : 'Your registered lands.'}</PageTitle>
    {error && <Alert>{error}</Alert>}
    {!lands && !error ? <Spinner/> : lands && <>
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Tile dark icon="land" label="Lands registered" value={String(lands.length)}/>
        <Tile icon="map" label="Total area" value={fmt(acres)} unit="acres"/>
        <div className="col-span-2 sm:col-span-1"><Tile icon="map" label="Total area" value={fmt(hectares)} unit="hectares"/></div>
      </div>
      <LeaseReminders lands={lands}/>
      {lands.length === 0 && <p className={`${card} px-6 py-8 text-center text-muted`}>You have not registered any land yet. Tap “Add land details” to register your first land. You can add as many lands as you have.</p>}
      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <PlusCard to="/farmer/lands/new" title="Add land details"/>
        {lands.map(l => <LandCard key={l.id} land={l} to={`/farmer/lands/${l.id}`}/>)}
      </div>
    </>}
  </div>
}

/* ───────────── My Profile (the details given at registration) ───────────── */
export function FarmerProfile() {
  const { setFarmerPhoto } = useAuth()
  const [f, setF] = useState<Farmer | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get<Farmer>('/my/profile').then(setF).catch(e => setError(e.message)) }, [])
  return <div className="mx-auto w-full max-w-[1000px] space-y-6">
    <PageTitle eyebrow="My profile" title="My Profile">The details you gave when you registered.</PageTitle>
    {error && <Alert>{error}</Alert>}
    {!f && !error ? <Spinner/> : f && <>
      <Hero photo="crops.jpg">
        <div className="flex flex-wrap items-center gap-4"><ProfilePhoto name={f.fullName} photoUrl={f.photoUrl ?? null} onChange={url => { setF({ ...f, photoUrl: url }); setFarmerPhoto(url) }}/><div className="min-w-0"><p className="tabular text-sm font-bold tracking-wider text-[#cdeec0]">{f.farmerId}</p><h2 className="text-[26px] leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-[30px]">{f.fullName}</h2><p className="text-sm text-[#edf7ea]">Farmer account</p></div></div>
      </Hero>
      <Section title="Personal information"><Item label="Mobile" value={f.mobile}/><Item label="Email" value={f.email}/><Item label="Date of birth" value={f.dateOfBirth}/><Item label="Gender" value={f.gender}/></Section>
      <Section title="Location & address"><Item label="Country" value={f.country}/><Item label="State" value={f.state}/><Item label="District" value={f.district}/><Item label="City" value={f.city}/><Item label="Taluk" value={f.taluk}/><Item label="Village" value={f.village}/><Item label="Address" value={f.address} full/></Section>
      <Section title="Farm details"><Item label="Land holding (declared)" value={area(f.landHolding, 'acres')}/><Item label="Primary crop" value={f.primaryCrop}/></Section>
    </>}
  </div>
}