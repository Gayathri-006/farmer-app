import { landText, titleText } from './displayText'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { getCrops } from './crops'
import { getProtection, dateTime } from './protection'
import { getLands, getSchedules, localDate } from './water'
import { getSoil, outOfRange } from './soil'
import { leaseStatus } from './lands'
import { href } from './router'
import { Alert, Icon, PageTitle, Spinner, secondary, type IconName } from './ui'

type Notice = { id: string; title: string; detail: string; date: string; to: string; icon: IconName; urgent: boolean }
type Feed = {
  notices: Notice[]; unread: number; read: string[]; loading: boolean; error: string;
  refresh: () => void; toggle: (id: string) => void; markRead: (id: string) => void; markAll: () => void
}
const Context = createContext<Feed | null>(null)
const useFeed = () => {
  const feed = useContext(Context)
  if (!feed) throw new Error('Notification provider missing')
  return feed
}
function dateIn(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export async function loadNotices(): Promise<{ notices: Notice[]; error: string }> {
  const [lands, crops, schedules, soil, protection] = await Promise.allSettled([
    getLands(), getCrops(), getSchedules(), getSoil(), getProtection()
  ])
  const notices: Notice[] = []
  if (lands.status === 'fulfilled') for (const l of lands.value) {
    const status = l.ownership === 'Leased' ? leaseStatus(l.leaseEnd) : null
    if (status && status.tone !== 'green') notices.push({
      id: 'lease:' + l.id + ':' + l.leaseEnd, title: status.short,
      detail: l.landName + ' — ' + status.long, date: l.leaseEnd!,
      to: '/farmer/lands/' + l.id, icon: 'land', urgent: status.days <= 0
    })
  }
  if (crops.status === 'fulfilled') for (const c of crops.value.crops) {
    if (c.attention || c.nearingHarvest) notices.push({
      id: 'crop:' + c.id + ':' + c.targetHarvestDate + ':' + c.attention + ':' + c.nearingHarvest,
      title: c.attention ? 'Crop needs attention' : 'Harvest approaching',
      detail: c.majorCrop + ' · ' + c.landName + (c.targetHarvestDate ? ' · Target ' + c.targetHarvestDate : ''),
      date: c.targetHarvestDate ?? crops.value.today, to: '/farmer/crops/' + c.id,
      icon: 'sprout', urgent: c.attention
    })
  }
  if (schedules.status === 'fulfilled') for (const s of schedules.value) {
    if (s.status === 'Missed' || (s.status === 'Upcoming' && s.plannedDate <= dateIn(7))) {
      notices.push({
        id: 'irrigation:' + s.id + ':' + s.plannedDate + ':' + s.status,
        title: s.status === 'Missed' ? 'Missed irrigation' : s.plannedDate === localDate() ? 'Irrigation due today' : 'Upcoming irrigation',
        detail: s.landName + ' · ' + s.sourceName + ' · ' + s.plannedLitres.toLocaleString() + ' L',
        date: s.plannedDate, to: '/farmer/water/schedules/' + s.id,
        icon: 'water', urgent: s.status === 'Missed' || s.plannedDate === localDate()
      })
    }
  }
  if (soil.status === 'fulfilled') for (const l of soil.value.lands) {
    const test = l.latest
    if (!test) continue
    const count = test.parameters.filter(outOfRange).length
    if (count) notices.push({
      id: 'soil:' + test.id + ':' + test.updatedAt,
      title: 'Review soil test', detail: l.landName + ' · ' + count + ' result(s) outside recorded lab ranges',
      date: test.testDate, to: '/farmer/soil/lands/' + l.id + '/tests/' + test.id,
      icon: 'file', urgent: false
    })
  }
  if (protection.status === 'fulfilled') {
    for (const r of protection.value.records) if (r.harvestBlocked || r.reentryBlocked || r.reviewRequired) notices.push({
      id: 'protection:spray:' + r.id + ':' + r.harvestBlocked + ':' + r.reentryBlocked + ':' + r.reviewRequired,
      title: r.reviewRequired ? 'Crop protection label needs review' : 'Crop protection safety interval active',
      detail: r.landName + ' · ' + r.cropName + (r.harvestBlocked ? ' · Harvest not before ' + dateTime(r.harvestAfter) : '') + (r.reentryBlocked ? ' · Re-entry not before ' + dateTime(r.reentryAfter) : ''),
      date: r.appliedAt.slice(0,10), to: '/farmer/protection/records', icon: 'shield', urgent: true
    })
    for (const i of protection.value.issues) if (i.status !== 'Resolved' && i.followUpOn && i.followUpOn <= dateIn(7)) notices.push({
      id: 'protection:followup:' + i.id + ':' + i.followUpOn,
      title: 'Crop protection follow-up', detail: i.cropName + ' · ' + i.landName + ' · ' + i.issueType,
      date: i.followUpOn, to: '/farmer/protection/management?issue=' + i.id, icon: 'calendar', urgent: i.followUpOn <= localDate()
    })
  }
  const failed = [lands, crops, schedules, soil, protection].filter(r => r.status === 'rejected').length
  return {
    notices: notices.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.date.localeCompare(b.date)),
    error: failed ? 'Some reminders could not be loaded. Refresh to try again.' : ''
  }
}
export function NotificationProvider({ farmerId, children }: { farmerId?: string; children: ReactNode }) {
  const key = 'agriseva:notice-read:' + farmerId
  const [read, setRead] = useState<string[]>(() => {
    if (!farmerId) return []
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
    } catch { return [] }
  })
  const [notices, setNotices] = useState<Notice[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(!!farmerId)
  const generation = useRef(0)
  const refresh = useCallback(() => {
    if (!farmerId) return
    const request = ++generation.current
    setLoading(true)
    loadNotices().then(result => {
      if (generation.current !== request) return
      setNotices(result.notices); setError(result.error)
    }).catch(() => {
      if (generation.current === request) setError('Could not load reminders.')
    }).finally(() => {
      if (generation.current === request) setLoading(false)
    })
  }, [farmerId])
  useEffect(() => {
    refresh()
    if (!farmerId) return
    window.addEventListener('hashchange', refresh)
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 300_000)
    return () => {
      generation.current++
      window.removeEventListener('hashchange', refresh)
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [farmerId, refresh])
  useEffect(() => {
    if (farmerId) try { localStorage.setItem(key, JSON.stringify(read)) } catch {}
  }, [farmerId, key, read])
  const markRead = (id: string) => setRead(old => old.includes(id) ? old : [...old, id])
  const toggle = (id: string) => setRead(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id])
  const markAll = () => setRead(old => Array.from(new Set([...old, ...notices.map(n => n.id)])))
  const unread = notices.filter(n => !read.includes(n.id)).length
  return <Context.Provider value={{ notices, unread, read, error, loading, refresh, toggle, markRead, markAll }}>
    {children}
  </Context.Provider>
}

function BellIcon() {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>
  </svg>
}

export function NotificationBell() {
  const { unread } = useFeed()
  return <a href={href('/farmer/notifications')} className="notification-bell"
    aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')}>
    <BellIcon/>
    {unread > 0 && <span className="bell-count">{unread > 99 ? '99+' : unread}</span>}
  </a>
}

export function Notifications() {
  const { notices, read, unread, loading, error, refresh, markRead, markAll, toggle } = useFeed()
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all')
  const visible = notices.filter(n => filter === 'all' || (filter === 'read') === read.includes(n.id))
  return <section className="notification-page space-y-5">
    <PageTitle title="Notifications" photo="field.jpg">Reminders from your farm records. {unread} unread.</PageTitle>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="notice-filters" aria-label="Filter notifications">
        {(['all', 'unread', 'read'] as const).map(x => <button key={x}
          aria-pressed={filter === x} onClick={() => setFilter(x)}>
          {x[0].toUpperCase() + x.slice(1)}
        </button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={refresh} disabled={loading}>Refresh</button>
        <button className={secondary} onClick={markAll} disabled={!unread}>Mark All Read</button>
      </div>
    </div>
    {error && <Alert>{error}</Alert>}
    {loading && !notices.length ? <Spinner/> : !visible.length ?
      <div className="notice-empty"><BellIcon/><h2>No {filter === 'all' ? '' : filter + ' '}Notifications</h2>
        <p>{error ? 'Reminders may be unavailable.' : 'You are all caught up.'}</p></div> :
      <div className="space-y-3">{visible.map(n => {
        const seen = read.includes(n.id)
        return <article key={n.id} className={'notice-row' + (seen ? '' : ' notice-unread')}>
          <span className="notice-icon"><Icon name={n.icon}/></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">{n.date} · {seen ? 'Read' : 'Unread'}{n.urgent ? ' · Attention' : ''}</p>
            <h2 className="mt-1 text-lg">{titleText(n.title)}</h2>
            <p className="mt-1 text-sm text-muted">{landText(n.detail)}</p>
            <a className="mt-2 inline-flex items-center gap-1 font-semibold text-green" href={href(n.to)}
              onClick={() => markRead(n.id)}>View record <Icon name="arrow" size={16}/></a>
          </div>
          <button className="notice-toggle" onClick={() => toggle(n.id)}>{seen ? 'Mark Unread' : 'Mark Read'}</button>
        </article>
      })}</div>}
  </section>
}
