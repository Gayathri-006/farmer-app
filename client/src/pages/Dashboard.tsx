import { useEffect, useState, type FormEvent } from 'react'
import { api, type Farmer } from '../api'
import { useAuth } from '../auth'
import { go, href } from '../router'
import { ActionCard, Alert, card, Icon, inputStyle, primary, Spinner } from '../ui'
import { Banner, Hero, heroTitle, Tile, today } from '../brand'
import { FarmersTable } from './Farmers'

type Data = { total: number; states: number; crops: number; totalLand: number; thisMonth: number; recent: Farmer[] }

export default function Dashboard() {
  const { member } = useAuth()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get<Data>('/dashboard').then(setData).catch(e => setError(e.message)) }, [])

  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = String(new FormData(e.currentTarget).get('q') || '').trim()
    go('/farmers' + (q ? `?q=${encodeURIComponent(q)}` : ''))
  }

  return <div className="mx-auto w-full max-w-[1100px] space-y-6">
    <Hero>
      <p className="flex items-center gap-2 text-sm font-semibold text-[#e0f5d5]"><Icon name="chart" size={16}/>{today()}</p>
      <h1 className={`mt-3 ${heroTitle}`}>Hello, {member?.fullName.split(' ')[0]}!</h1>
      <p className="mt-2 text-sm font-medium text-[#edf7ea] sm:text-base">An overview of the farmers registered in the portal.</p>
    </Hero>
    {error && <Alert>{error}</Alert>}
    {!data && !error ? <Spinner/> : data && <>
      <section aria-labelledby="overview">
        <h2 id="overview" className="mb-2.5 text-xl font-extrabold tracking-tight">Overview</h2>
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Tile dark icon="users" label="Farmers Registered" value={data.total.toLocaleString()} note={`${data.thisMonth} this month`} to="/farmers"/>
          <Tile icon="map" label="States Covered" value={String(data.states)} to="/reports"/>
          <Tile icon="sprout" label="Crop Types" value={String(data.crops)} to="/reports"/>
          <Tile icon="land" label="Total Land Holding" value={data.totalLand.toLocaleString(undefined, { maximumFractionDigits: 1 })} unit="acres" to="/lands"/>
        </div>
      </section>

      <section aria-labelledby="actions">
        <h2 id="actions" className="mb-2.5 text-xl font-extrabold tracking-tight">Quick Actions</h2>
        <div className="stagger grid gap-3 lg:grid-cols-3">
          <ActionCard title="View All Farmers" description="Browse every registered farmer." icon="users" to="/farmers" accent/>
          <form onSubmit={search} className={`${card} flex flex-col justify-center gap-2.5 p-4 sm:px-5`}>
            <label htmlFor="q" className="text-lg leading-tight font-extrabold tracking-[-.02em] text-forest">Search Farmers</label>
            <div className="flex gap-2">
              <input id="q" name="q" placeholder="Name, ID, mobile, village…" className={`${inputStyle} !min-h-11`}/>
              <button className={`${primary} shrink-0`} aria-label="Search"><Icon name="search" size={18}/></button>
            </div>
          </form>
          <ActionCard title="Reports" description="State, district and crop-wise records." icon="chart" to="/reports"/>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-extrabold tracking-tight">Recent registrations</h2><a href={href('/farmers')} className="inline-flex min-h-11 items-center text-sm font-bold text-green hover:underline">View all</a></div>
        <FarmersTable rows={data.recent} compact/>
      </section>
      <Banner/>
    </>}
  </div>
}