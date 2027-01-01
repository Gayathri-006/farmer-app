import { landText, titleText } from './displayText'

import type { ReactNode } from 'react'
import { href } from './router'
import { card, Field, Icon, inputStyle, SelectBox } from './ui'
import { imgUrl } from './api'
import { Photo } from './brand'

export type SubCrop = {
  id?: number
  cropName: string
  cropType: string
  variety: string
  area: number | string | null
  notes: string
}

export type Crop = {
  id: number
  landId: number
  season: string
  cropYear: number
  cropCategory: string | null
  majorCrop: string
  variety: string | null
  areaUnderCrop: number
  sowingDate: string | null
  expectedHarvestDate: string | null
  expectedYield: number | null
  yieldUnit: string
  cropRole?: string
  sowingMethod?: string | null
  seedType?: string | null
  expectedDurationDays?: number | null
  farmingMethod: string
  seedSource: string | null
  irrigationMethod: string | null
  cropStatus: string
  notes: string | null
  subCrops: SubCrop[]
}

export type Land = {
  id: number
  farmerId: string
  farmerName?: string
  landName: string
  ownership: 'Owned' | 'Leased' | 'Family land' | 'State land permit' | 'Scheme land'
  surveyNumber: string
  subDivision: string | null
  totalArea: number
  cultivableArea: number
  areaUnit: string
  landType: string
  soilType: string | null
  irrigationSource: string
  waterAvailability: string | null
  hasElectricity: boolean
  state: string
  district: string
  taluk: string
  village: string
  pincode: string | null
  latitude: number | null
  longitude: number | null
  ownershipType: string | null
  documentType: string | null
  documentNumber: string | null
  ownerName: string | null
  ownerMobile: string | null
  leaseType: string | null
  leaseStart: string | null
  leaseEnd: string | null
  leaseAmount: number | null
  notes: string | null
  cropCount: number
  cropNames: string | null
  crops?: Crop[]
  photoUrl: string | null
  titleNumber: string | null
  schemeName: string | null
  issuingAuthority: string | null
  slope: string | null
  elevationM: number | null
  roadAccess: string | null
  waterAccess: string | null
  floodRisk: string | null
  steepRisk: string | null
}

// Dropdown options

export const AREA_UNITS = ['Acres', 'Hectares', 'Guntha', 'Cents']

export const LAND_TYPES = [
  'Agricultural (cultivable)',
  'Horticulture',
  'Plantation',
  'Pasture / grazing',
  'Fallow',
  'Greenhouse / polyhouse'
]

export const SOIL_TYPES = [
  'Alluvial', 'Black (regur)', 'Red', 'Laterite',
  'Sandy', 'Clay', 'Loamy', 'Other'
]

export const IRRIGATION_SOURCES = [
  'Borewell / tubewell',
  'Open well',
  'Canal',
  'River / stream',
  'Tank / pond',
  'Rain-fed (no irrigation)'
]

export const WATER_AVAILABILITY = [
  'Year-round', 'Seasonal', 'Limited', 'None'
]

export const OWNERSHIP_TYPES = [
  'Self-acquired / purchased',
  'Inherited',
  'Gifted',
  'Joint family',
  'Government grant'
]

export const DOCUMENT_TYPES = [
  'Patta', 'Khata / Pahani (RTC)', '7/12 extract',
  'Title deed', 'Other'
]

export const LEASE_TYPES = [
  'Fixed rent (cash)',
  'Crop share',
  'Mixed (rent + share)',
  'Verbal agreement'
]

export const LAND_TENURES = [
  {
    value: 'Owned',
    title: 'Owned',
    text: 'The land belongs to me.'
  },
  {
    value: 'Leased',
    title: 'Leased',
    text: 'I farm land that belongs to someone else.'
  },
  {
    value: 'Family land',
    title: 'Family land',
    text: 'Held by my family or a relative.'
  },
  {
    value: 'State land permit',
    title: 'State land permit',
    text: 'Government land I use under a permit.'
  },
  {
    value: 'Scheme land',
    title: 'Scheme land',
    text: 'Land given under a government or estate scheme.'
  },
] as const

export const DOC_KINDS = [
  'Land ownership document',
  'Land title document',
  'Lease agreement',
  'Other land document'
]

export const SLOPES = [
  'Flat (0–2°)',
  'Gentle (2–6°)',
  'Moderate (6–12°)',
  'Steep (12–25°)',
  'Very steep (over 25°)'
]

export const ROAD_ACCESS = [
  'Paved road',
  'Gravel / estate road',
  'Dirt track',
  'Footpath only',
  'No road access'
]

export const WATER_ACCESS = [
  'Piped / treated water',
  'River / stream',
  'Well / borehole',
  'Rain-fed only',
  'None'
]

export const RISK_LEVELS = ['None', 'Low', 'Medium', 'High', 'Unknown']

export const SEASONS = [
  'Kharif', 'Rabi', 'Zaid', 'Perennial / year-round'
]

export const CROP_CATEGORIES = [
  'Cereal', 'Pulse', 'Oilseed', 'Vegetable', 'Fruit',
  'Spice', 'Cash crop', 'Plantation', 'Flower', 'Fodder', 'Other'
]

export const FARMING_METHODS = [
  'Traditional',
  'Conventional',
  'Organic',
  'Natural',
  'Integrated farming',
  'Integrated (IPM)',
  'Other'
]

export const IRRIGATION_METHODS = [
  'Flood', 'Furrow', 'Drip', 'Sprinkler', 'Rain-fed'
]

export const YIELD_UNITS = ['Quintal', 'Kg', 'Tonne']

export const CROP_STATUSES = [
  'Planned', 'Planted', 'Sown', 'Growing', 'Harvested', 'Failed'
]

export const SUB_CROP_TYPES = [
  'Intercrop', 'Border crop', 'Mixed crop', 'Cover crop'
]

// Formatting

export const fmtDate = (d: string | null) =>
  d
    ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '—'

export const area = (v: number, unit: string) =>
  `${v.toLocaleString(undefined, {
    maximumFractionDigits: 2
  })} ${unit}`

const TO_ACRES: Record<string, number> = {
  Acres: 1,
  Hectares: 2.47105,
  Guntha: 0.025,
  Cents: 0.01
}

export const toAcres = (v: number, unit: string) =>
  v * (TO_ACRES[unit] ?? 1)

export const toHectares = (v: number, unit: string) =>
  toAcres(v, unit) * 0.404686

export function areaEquivalent(v: number, unit: string) {
  if (!Number.isFinite(v) || v <= 0) return ''

  const f = (n: number) => n.toLocaleString(undefined, {
    maximumFractionDigits: 2
  })

  if (unit === 'Acres') {
    return `≈ ${f(toHectares(v, unit))} hectares`
  }

  if (unit === 'Hectares') {
    return `≈ ${f(toAcres(v, unit))} acres`
  }

  return `≈ ${f(toAcres(v, unit))} acres · ${f(toHectares(v, unit))} hectares`
}

// Shared layout components

export function Steps({ step }: { step: 1 | 2 }) {
  const items = ['Land details', 'Crop details']

  return <ol
    className="flex flex-wrap items-center gap-3 text-sm font-semibold"
    aria-label="Progress"
  >
    {items.map((label, i) => {
      const n = i + 1
      const active = n === step
      const done = n < step

      return <li key={label} className="flex items-center gap-3">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 ${
            active
              ? 'border-green bg-green text-white'
              : done
                ? 'border-[#cbe8cc] bg-[#e3f4e4] text-pine'
                : 'border-line bg-[#ffffff] text-muted'
          }`}
        >
          <span className={`grid size-5 place-items-center rounded-full text-xs ${
            active ? 'bg-white text-pine' : 'bg-white/70'
          }`}>
            {done ? <Icon name="check" size={12}/> : n}
          </span>

          Step {n} of 2 · {label}
        </span>

        {n < 2 && <span className="h-px w-6 bg-line" aria-hidden="true"/>}
      </li>
    })}
  </ol>
}

export function PlusCard({ to, title, description }: {
  to: string
  title: string
  description?: string
}) {
  return <a
    href={href(to)}
    className="group flex min-h-[150px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#9fc7a4] bg-[#f1f8ec] p-6 text-center transition active:scale-[.98] hover:border-green hover:bg-[#e3f4e4]"
  >
    <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#0b772e] to-[#073c22] text-white shadow-md transition-transform group-hover:scale-110">
      <Icon name="plus" size={28}/>
    </span>

    <span>
      <span className="block text-lg font-extrabold tracking-[-.02em] text-forest">
        {title}
      </span>
      {description && <span className="mt-0.5 block text-sm text-muted">
        {description}
      </span>}
    </span>
  </a>
}

export function Badge({ children, tone = 'green' }: {
  children: ReactNode
  tone?: 'green' | 'amber' | 'grey' | 'orange' | 'red'
}) {
  const tones = {
    green: 'border-[#8acb78] bg-[#d2efc5] text-[#164b25]',
    amber: 'border-[#88b8ec] bg-[#dcecff] text-[#133951]',
    grey: 'border-line bg-[#eef0ec] text-muted',
    orange: 'border-[#f2cf8a] bg-[#fff6e0] text-[#7a4a00]',
    red: 'border-[#f0b4b0] bg-[#fff0ef] text-[#982125]'
  }

  return <span className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${tones[tone]}`}>
    {typeof children === 'string' ? landText(children) : children}
  </span>
}

// Lease expiry

const span = (days: number) =>
  days < 60
    ? `${days} day${days === 1 ? '' : 's'}`
    : days < 730
      ? `${Math.round(days / 30.44)} months`
      : `${(days / 365.25).toFixed(1)} years`

export function leaseStatus(end: string | null) {
  if (!end) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days = Math.round(
    (new Date(end + 'T00:00:00').getTime() - today.getTime()) / 86_400_000
  )

  if (days < 0) return {
    days,
    tone: 'red' as const,
    short: 'Lease expired',
    long: `Expired ${span(-days)} ago, on ${fmtDate(end)}`
  }

  if (days === 0) return {
    days,
    tone: 'red' as const,
    short: 'Lease ends today',
    long: `Ends today, ${fmtDate(end)}`
  }

  const tone = days <= 90 ? 'orange' as const : 'green' as const

  return {
    days,
    tone,
    short: tone === 'orange'
      ? `Lease ends in ${span(days)}`
      : `${span(days)} left`,
    long: `${span(days)} remaining · ends ${fmtDate(end)}`
  }
}

export function LeaseReminders({ lands }: { lands: Land[] }) {
  const due = lands
    .filter(l => l.ownership === 'Leased')
    .map(l => ({ l, s: leaseStatus(l.leaseEnd) }))
    .filter((x): x is {
      l: Land
      s: NonNullable<ReturnType<typeof leaseStatus>>
    } => !!x.s && x.s.tone !== 'green')
    .sort((a, b) => a.s.days - b.s.days)

  if (!due.length) return null

  return <section
    aria-label="Lease reminders"
    className={`${card} p-5 sm:p-6`}
  >
    <h2 className="mb-1 text-base font-extrabold text-forest">
      Lease Reminders
    </h2>

    <ul className="divide-y divide-line">
      {due.map(({ l, s }) => <li key={l.id}>
        <a
          href={href(`/farmer/lands/${l.id}`)}
          className="flex flex-wrap items-center justify-between gap-2 py-3 transition hover:text-green"
        >
          <span className="min-w-0">
            <span className="block truncate font-bold">
              {l.landName}
            </span>
            <span className="text-sm text-muted">{s.long}</span>
          </span>

          <Badge tone={s.tone}>{s.short}</Badge>
        </a>
      </li>)}
    </ul>
  </section>
}

export function LandCard({ land, to }: { land: Land; to: string }) {
  const lease = land.ownership === 'Leased'
    ? leaseStatus(land.leaseEnd)
    : null

  return <a
    href={href(to)}
    className={`${card} group flex min-h-[132px] items-stretch gap-3 p-1.5 pr-4 transition active:scale-[.985] hover:border-[#95b99b] hover:bg-[#f3f9ef]`}
  >
    <div className="w-[34%] min-w-24 shrink-0 overflow-hidden rounded-xl">
      <Photo
        src={imgUrl(land.photoUrl)}
        fallback="land"
        alt={land.photoUrl ? `${land.landName} photo` : ''}
        className="h-full min-h-28 w-full transition-transform duration-500 group-hover:scale-105"
      />
    </div>

    <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="truncate text-base font-extrabold tracking-[-.01em]">
          {land.landName}
        </h3>
        <Badge tone={land.ownership === 'Owned' ? 'green' : 'amber'}>
          {landText(land.ownership)}
        </Badge>
      </div>

      <p className="text-xs text-muted">Survey no. {land.surveyNumber}</p>

      {lease && lease.tone !== 'green' && (
        <Badge tone={lease.tone}>{lease.short}</Badge>
      )}

      <p className="tabular text-[19px] leading-tight font-extrabold text-forest">
        {area(land.totalArea, land.areaUnit)}
      </p>

      <p className="flex items-center gap-1.5 text-sm text-muted">
        <Icon name="map" size={14}/>
        <span className="truncate">{land.village}, {land.district}</span>
      </p>

      <p className="mt-auto flex items-center gap-1.5 text-sm font-medium">
        <Icon name="sprout" size={14}/>
        <span className="truncate">
          {land.cropNames
            ? land.cropNames
            : <span className="text-muted">No crops added yet</span>
          }
        </span>
      </p>
    </div>
  </a>
}

// Controlled form fields

type Common = {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  hint?: string
  full?: boolean
}

export function TextInput({
  id, label, value, onChange, required, hint, full,
  type = 'text', placeholder, min, max, step
}: Common & {
  type?: string
  placeholder?: string
  min?: number | string
  max?: number | string
  step?: string
}) {
  return <Field
    label={label + (required ? '' : ' (Optional)')}
    htmlFor={id}
    hint={hint}
    full={full}
  >
    <input
      id={id}
      name={id}
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      required={required}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      className={inputStyle}
    />
  </Field>
}

export function SelectInput({
  id, label, value, onChange, items, required, hint, full
}: Common & { items: string[] }) {
  return <Field
    label={label + (required ? '' : ' (Optional)')}
    htmlFor={id}
    hint={hint}
    full={full}
  >
    <SelectBox
      id={id}
      name={id}
      value={value}
      onChange={e => onChange(e.target.value)}
      required={required}
      placeholder={`Select ${label.toLowerCase()}`}
      items={items}
    />
  </Field>
}

export function TextAreaInput({
  id, label, value, onChange, placeholder
}: Omit<Common, 'full'> & { placeholder?: string }) {
  return <Field label={label + ' (Optional)'} htmlFor={id} full>
    <textarea
      id={id}
      name={id}
      value={value}
      onChange={e => onChange(e.target.value)}
      rows={3}
      maxLength={500}
      placeholder={placeholder}
      className={`${inputStyle} resize-y`}
    />
  </Field>
}

export const group =
  'agri-fieldset min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-6'

export const legend =
  'agri-legend rounded-lg px-3 py-1 text-base font-bold text-forest'

export const grid =
  'grid gap-x-5 gap-y-4 md:grid-cols-2'

export function Item({ label, value, full }: {
  label: string
  value: ReactNode
  full?: boolean
}) {
  return <div className={`agri-detail-item ${full ? 'sm:col-span-2' : ''}`}>
    <dt className="text-xs font-bold tracking-wide text-muted uppercase">
      {titleText(label)}
    </dt>
    <dd className="mt-1 text-[15px] font-medium break-words">
      {value === null || value === undefined || value === '' ? '—' : value}
    </dd>
  </div>
}

export function Section({ title, children, action }: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return <section className={`${card} p-5 sm:p-6`}>
    <div className="agri-section-head mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-extrabold text-forest">{titleText(title)}</h2>
      {action}
    </div>

    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {children}
    </dl>
  </section>
}