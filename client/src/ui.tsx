import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import type { Option } from './api'
import { href } from './router'

const paths = {
  water: <path d="M12 3c-2.4 4.5-7 8.6-7 13a7 7 0 0 0 14 0c0-4.4-4.6-8.5-7-13Z"/>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h2m3 0h2"/></>,
  sprout: <><path d="M12 21v-9M12 15C5 15 3 11 3 6c5 0 9 2 9 9ZM12 12c0-6 4-9 9-9 0 5-3 9-9 9Z"/><path d="M8 21h8"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  back: <path d="M20 12H5m6-6-6 6 6 6"/>,
  login: <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M3 12h12m-5-5 5 5-5 5"/>,
  add: <><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 3 .9M18 13v8m-4-4h8"/></>,
  member: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></>,
  shield: <><path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  users: <><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 4.5a3.5 3.5 0 0 1 0 7M18 14.2a5 5 0 0 1 4 4.8v1"/></>,
  search: <><circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/></>,
  chart: <path d="M4 20V4m0 16h16M8 16v-5m4 5V8m4 8v-3"/>,
  download: <path d="M12 4v11m-5-5 5 5 5-5M4 20h16"/>,
  logout: <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m5-12 5 5-5 5m5-5H9"/>,
  map: <><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></>,
  land: <path d="M3 18 9 6l4 8 3-5 5 9H3Z"/>,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="M6 6l12 12M18 6 6 18"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  edit: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4ZM14 6l4 4"/>,
  trash: <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>,
  home: <path d="m3 11 9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>,
  forward: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  file: <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>,
  camera: <path d="M4 8h3l2-3h6l2 3h3v11H4V8Zm8 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/>,
  lock: <path d="M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 0V7a4 4 0 1 1 8 0v4m-4 4v2"/>,
  eye: <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/>,
  hide: <path d="m3 3 18 18M10 6a11 11 0 0 1 12 6 13 13 0 0 1-3 3M6 7a13 13 0 0 0-4 5s4 6 10 6a10 10 0 0 0 4-1"/>,
  locate: <><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></>,
}

export type IconName = keyof typeof paths

export function Icon({ name, size = 22 }: {
  name: IconName
  size?: number
}) {
  return <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {paths[name]}
  </svg>
}

// Shared UI styles

export const primary =
  'agri-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60'

export const secondary =
  'agri-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-forest transition active:scale-[.98] disabled:opacity-60'

export const iconBtn =
  'inline-grid size-11 shrink-0 place-items-center rounded-xl text-forest transition hover:bg-mint active:scale-95'

export const wrap =
  'mx-auto w-full max-w-[1440px] px-5 sm:px-9 xl:px-16'

export const inputStyle =
  'agri-input min-h-12 w-full rounded-xl border border-line bg-[#fcfdfb] px-3.5 py-2.5 text-[15px] text-ink placeholder:text-[#526370] focus-visible:border-green focus-visible:outline-green disabled:bg-[#f1f2ec] disabled:text-[#7a857c]'

export const card =
  'agri-card rounded-2xl border border-line bg-white'

// Shared components

export function Eyebrow({ children, icon = 'sprout' }: {
  children: ReactNode
  icon?: IconName
}) {
  return <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#cbe8cc] bg-[#e3f4e4] px-3.5 py-1.5 text-sm font-bold text-forest">
    <Icon name={icon} size={16}/>
    {children}
  </span>
}

// The photos are decorative module imagery, not photographs of a user's property.
const photoFor = (key = '') => {
  const k = key.toLowerCase()
  if (/water|irrigation/.test(k)) return 'irrigation.jpg'
  if (/soil/.test(k)) return 'soil.jpg'
  if (/crop|harvest/.test(k)) return 'seedling.jpg'
  if (/farmer|profile|member/.test(k)) return 'tractor.jpg'
  return 'field.jpg'
}

export function ActionCard({ title, description, icon, to, accent = false }: {
  title: string; description: string; icon: IconName; to: string; accent?: boolean
}) {
  return <a href={href(to)} className={`agri-action-card ${accent ? 'agri-action-accent' : ''}`}>
    <div className="agri-action-picture">
      <img src={import.meta.env.BASE_URL + 'agri/' + photoFor(to)} alt="" loading="lazy"/>
    </div>
    <div className="min-w-0">
      <span className="agri-action-title">{title}</span>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
    <span className="agri-action-arrow"><Icon name={icon} size={19}/></span>
  </a>
}

export function PageTitle({ eyebrow, title, children, actions, photo }: {
  eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode; photo?: string | false
}) {
  const image = photo === false ? null : (photo ?? (['My Lands','Water Management','Soil Information','Add Land Details','Edit Land Details','All Lands'].includes(title) ? photoFor(eyebrow ?? title) : null))
  const src = image ? import.meta.env.BASE_URL + 'agri/' + image : null
  return <header className={`agri-page-title ${src ? 'has-photo' : ''}`}>
    {src && <img className="agri-title-photo" src={src} alt=""/>}
    <div className="agri-title-content">
      {eyebrow && <p className="agri-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {children && <div className="agri-title-description">{children}</div>}
      <span className="agri-title-rule" aria-hidden="true"/>
    </div>
    {actions && <div className="agri-title-actions">{actions}</div>}
  </header>
}

export function Alert({ children }: { children: ReactNode }) {
  return <div
    role="alert"
    className="animate-page rounded-xl bg-[#fff0ef] px-4 py-3 text-sm font-semibold text-[#982125]"
  >
    {children}
  </div>
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <p
    className="flex items-center justify-center gap-3 py-10 text-sm text-muted"
    role="status"
  >
    <span
      aria-hidden="true"
      className="size-5 animate-spin-slow rounded-full border-2 border-[#cbe8cc] border-t-green"
    />
    {label}
  </p>
}

export function Field({ label, htmlFor, children, full, hint }: {
  label: string
  htmlFor: string
  children: ReactNode
  full?: boolean
  hint?: string
}) {
  return <div className={`min-w-0 ${full ? 'md:col-span-2' : ''}`}>
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-sm font-bold"
    >
      {label}
    </label>

    {children}

    {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
  </div>
}

export function SelectBox(
  props: React.SelectHTMLAttributes<HTMLSelectElement> & {
    placeholder: string
    items: string[]
  }
) {
  const { placeholder, items, ...rest } = props

  return <div className="relative">
    <select {...rest} className={`${inputStyle} appearance-none pr-10`}>
      <option value="" disabled>{placeholder}</option>
      {items.map(v => <option key={v}>{v}</option>)}
    </select>

    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-pine">
      <Icon name="chevron" size={18}/>
    </span>
  </div>
}

// Searchable dropdown

export function Combobox({
  id, value, onChange, options, placeholder,
  disabled, loading, required = true
}: {
  id: string
  value: string
  onChange: (name: string, code?: string) => void
  options: Option[]
  placeholder: string
  disabled?: boolean
  loading?: boolean
  required?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)

  const needle = value.trim().toLowerCase()

  const matches = useMemo(
    () => options.filter(
      o => o.name.toLowerCase().includes(needle)
    ).slice(0, 80),
    [options, needle]
  )

  const exact = options.some(o => o.name.toLowerCase() === needle)
  const showManual = needle !== '' && !exact

  const rows: { label: string; option?: Option }[] = [
    ...matches.map(o => ({ label: o.name, option: o })),
    ...(showManual ? [{ label: value.trim() }] : [])
  ]

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }

    document.addEventListener('mousedown', close)

    return () => document.removeEventListener('mousedown', close)
  }, [])

  useEffect(() => {
    setActive(0)
  }, [needle])

  const pick = (row: typeof rows[number]) => {
    onChange(
      row.option ? row.option.name : row.label,
      row.option?.code
    )
    setOpen(false)
  }

  const hasList = options.length > 0

  return <div ref={box} className="relative">
    <input
      id={id}
      name={id}
      role="combobox"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      autoComplete="off"
      className={`${inputStyle} pr-10`}
      value={value}
      required={required}
      disabled={disabled}
      placeholder={loading ? 'Loading…' : placeholder}
      onFocus={() => setOpen(true)}
      onChange={e => {
        const typed = e.target.value

        const hit = options.find(
          o => o.name.toLowerCase() === typed.trim().toLowerCase()
        )

        onChange(typed, hit?.code)
        setOpen(true)
      }}
      onKeyDown={e => {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setOpen(true)
          setActive(a => Math.min(a + 1, rows.length - 1))
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setActive(a => Math.max(a - 1, 0))
        } else if (e.key === 'Enter' && open && rows[active]) {
          e.preventDefault()
          pick(rows[active])
        } else if (e.key === 'Escape') {
          setOpen(false)
        }
      }}
    />

    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-pine">
      <Icon name={hasList ? 'search' : 'chevron'} size={18}/>
    </span>

    {open && !disabled && !loading && (
      rows.length > 0 || !hasList
    ) && <ul
      id={listId}
      role="listbox"
      className="absolute z-20 mt-1.5 max-h-64 w-full overflow-auto rounded-xl border border-[#d9e1d9] bg-[#ffffff] py-1.5 shadow-[0_12px_30px_-12px_rgba(30,45,34,.35)]"
    >
      {rows.map((row, i) => <li
        key={(row.option ? 'o' : 'm') + row.label}
        role="option"
        aria-selected={i === active}
        onMouseDown={e => {
          e.preventDefault()
          pick(row)
        }}
        onMouseEnter={() => setActive(i)}
        className={`cursor-pointer px-3.5 py-2 text-[15px] ${
          i === active ? 'bg-[#e3f4e4] text-pine' : ''
        } ${
          row.option ? '' : 'border-t border-line font-semibold text-pine'
        }`}
      >
        {row.option ? row.label : <>
          Use “{row.label}”
          <span className="font-normal text-muted"> (enter manually)</span>
        </>}
      </li>)}

      {!hasList && needle === '' && <li className="px-3.5 py-2 text-sm text-muted">
        No list available — type the name to enter it manually.
      </li>}
    </ul>}
  </div>
}

// Login and registration input

export function IconField({
  label, icon, type = 'text', className = '', ...p
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string
  icon: IconName
}) {
  const [show, setShow] = useState(false)
  const isPw = type === 'password'

  return <div>
    <label htmlFor={p.id} className="mb-1.5 block text-sm font-semibold">{label}</label>

    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-[#275550]">
        <Icon name={icon} size={18}/>
      </span>

      <input
        {...p}
        type={isPw && show ? 'text' : type}
        placeholder={p.placeholder ?? label}
        className={`${inputStyle} pl-11 ${isPw ? 'pr-12' : ''} ${className}`}
      />

      {isPw && <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-muted"
      >
        <Icon name={show ? 'hide' : 'eye'} size={18}/>
      </button>}
    </div>
  </div>
}