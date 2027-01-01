import { landText, titleText } from './displayText'
import {
  useEffect,
  useId,
  useState,
  type ReactNode
} from 'react'

import { href } from './router'
import { Icon, type IconName } from './ui'

import './brand-footer.css'

export const APP_NAME = 'IFAMES'
export const TAGLINE = 'Grow · Manage · Prosper'

export const assets =
  import.meta.env.BASE_URL + 'agri/'

// ==========================================
// IFAMES LEAF LOGO
// ==========================================

export function Leaf({
  size = 82
}: {
  size?: number
}) {

  const id = useId()

  const mainId = id + '-main'
  const sideId = id + '-side'

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size * .87}
      viewBox="0 0 106 92"
      fill="none"
    >

      <defs>

        <linearGradient
          id={mainId}
          x1="74"
          y1="8"
          x2="49"
          y2="68"
          gradientUnits="userSpaceOnUse"
        >

          <stop stopColor="#60ad34"/>
          <stop offset=".49" stopColor="#25832a"/>
          <stop offset="1" stopColor="#064e2a"/>

        </linearGradient>

        <linearGradient
          id={sideId}
          x1="37"
          y1="41"
          x2="16"
          y2="79"
          gradientUnits="userSpaceOnUse"
        >

          <stop stopColor="#5daa2b"/>
          <stop offset="1" stopColor="#087333"/>

        </linearGradient>

      </defs>

      <path
        d="M49 76C45 62 34 52 18 48m29 34C56 53 67 34 88 17m-40 65c10-13 26-17 42-14"
        stroke="#083f25"
        strokeWidth="4"
        strokeLinecap="round"
      />

      <path
        d="M50 66C43 52 48 30 63 20 76 11 91 12 100 3c1 22-3 43-21 53-10 6-21 7-29 10Z"
        fill={`url(#${mainId})`}
        stroke="#14732d"
        strokeWidth="1.3"
      />

      <path
        d="M44 67C23 65 12 58 10 48c-2-5-4-8-7-11 25 1 39 9 41 30Z"
        fill={`url(#${sideId})`}
        stroke="#15752e"
        strokeWidth="1.3"
      />

      <path
        d="M55 75c12-16 31-18 47-9-8 1-12 12-24 14-9 2-15-2-23-5Z"
        fill="#087238"
        stroke="#07572f"
        strokeWidth="1.3"
      />

      <path
        d="M48 76c8-24 24-40 42-52M42 67c-7-13-17-21-28-25m42 32c13-6 22-8 33-7"
        stroke="#f4fff3"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

    </svg>
  )
}

// ==========================================
// EXISTING FARMER ART
// ==========================================

export function FarmerArt() {

  return (
    <svg
      aria-hidden="true"
      width="76"
      height="76"
      viewBox="0 0 80 80"
    >

      <path
        d="M13 74c0-17 4-24 21-29h12c17 5 21 12 21 29"
        fill="#65a936"
        stroke="#2a6b28"
        strokeWidth="2"
      />

      <path
        d="M32 41h16v12l-8 6-8-6"
        fill="#cc8550"
      />

      <path
        d="M26 23h28v13c0 11-7 17-14 17s-14-6-14-17Z"
        fill="#edb273"
      />

      <path
        d="M27 34c2 8 7 13 13 13s11-5 13-13c1 12-4 19-13 19s-14-7-13-19Z"
        fill="#513116"
      />

      <path
        d="M23 24c1-8 4-18 8-19 4-1 6 2 9 2s5-3 9-2c4 1 7 11 8 19"
        fill="#e7b539"
        stroke="#8a6424"
        strokeWidth="2"
      />

      <ellipse
        cx="40"
        cy="24"
        rx="24"
        ry="5"
        fill="#c38c25"
        stroke="#8a6424"
        strokeWidth="2"
      />

      <path
        d="M29 51v23h22V51m-18 8h14"
        fill="#166133"
        stroke="#174d28"
        strokeWidth="4"
      />

      <path
        d="M34 32h.1m12 0h.1"
        stroke="#282019"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <path
        d="M37 43h6"
        stroke="#fff3e1"
        strokeWidth="2"
        strokeLinecap="round"
      />

    </svg>
  )
}

// ==========================================
// SHARED PHOTO COMPONENT
// ==========================================

export function Photo({
  src,
  alt = '',
  className = '',
  fallback = 'sprout'
}: {
  src?: string
  alt?: string
  className?: string
  fallback?: IconName
}) {

  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  return src && !failed ? (

    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />

  ) : (

    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      className={`grid place-items-center bg-mint text-green ${className}`}
    >

      <Icon name={fallback} size={31}/>

    </div>

  )

}

// ==========================================
// SAVVYAN TECHNOLOGIES BRANDING
// ==========================================

export function PoweredBy({
  placement = 'card'
}: {
  placement?: 'card' | 'outside' | 'sidebar' | 'inline'
}) {

  return (

    <span className={`ifames-powered ifames-powered-${placement}`}>

      <span>Powered by</span>

      <img
        src={assets + 'savvyan-technologies.png'}
        alt="SAVVYAN TECHNOLOGIES"
      />

    </span>

  )

}

// ==========================================
// IFAMES BRAND WORDMARK
// ==========================================

export function BrandLockup({
  variant = 'auth',
  showSponsor = variant === 'mobile'
}: {
  variant?: 'auth' | 'side' | 'mobile'
  showSponsor?: boolean
}) {

  const isAuth = variant === 'auth'

  const leafSize = isAuth
    ? 36
    : variant === 'side'
      ? 30
      : 26

  return (

    <span className={`agri-lockup agri-lockup-${variant}`}>

      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isAuth
            ? 'center'
            : 'flex-start',
          gap: isAuth ? 10 : 6,
          width: '100%',
          minWidth: 0
        }}
      >

        <span
          style={{
            display: 'flex',
            flexShrink: 0
          }}
        >

          <Leaf size={leafSize}/>

        </span>

        <span
          className="agri-brand-name"
          style={{
            fontFamily:
              'var(--serif, Fraunces, Georgia, serif)',

            fontSize: isAuth
              ? 'clamp(26px, 7vw, 33px)'
              : variant === 'side'
                ? '22px'
                : 'clamp(19px, 6vw, 23px)',

            fontWeight: 400,
            fontSynthesis: 'none',
            letterSpacing: '-.035em',
            lineHeight: 1.12
          }}
        >

          {APP_NAME}

        </span>

      </span>

      {showSponsor && (
        <PoweredBy placement="inline"/>
      )}

    </span>

  )

}

export function Brand({
  size = 78,
  tagline = false
}: {
  size?: number
  tagline?: boolean
}) {

  return (

    <div
      className="agri-brand-block"
      data-brand-size={size}
    >

      <BrandLockup showSponsor={tagline}/>

      {tagline && (

        <p className="agri-brand-tagline">

          {TAGLINE}

        </p>

      )}

    </div>

  )

}

// ==========================================
// USER AVATAR
// ==========================================

export function Avatar({
  name,
  size = 36,
  src
}: {
  name: string
  size?: number
  src?: string | null
}) {

  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]!.toUpperCase())
      .join('') || '?'

  const box = {
    width: size,
    height: size,
    fontSize: size * .38
  }

  return src && !failed ? (

    <img
      src={src}
      alt=""
      style={box}
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full object-cover"
    />

  ) : (

    <span
      aria-hidden="true"
      style={box}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0b772e] to-[#073c22] font-extrabold text-white"
    >

      {initials}

    </span>

  )

}

// ==========================================
// EXISTING PHOTO BANNERS
// ==========================================

export function Hero({
  photo = 'field.jpg',
  children,
  className = ''
}: {
  photo?: string
  children: ReactNode
  className?: string
}) {

  return (

    <section className={`agri-hero ${className}`}>

      <Photo
        src={assets + photo}
        className="agri-hero-picture"
      />

      <div className="agri-hero-content">

        {children}

      </div>

    </section>

  )

}

export const heroTitle =
  'text-[clamp(1.8rem,5vw,3rem)] leading-[1.08] font-bold tracking-[-.03em] wrap-anywhere'

export function Banner({
  title = 'Healthy Farms',
  sub = 'Stronger Communities'
}: {
  title?: string
  sub?: string
}) {

  return (

    <Hero
      photo="seedling.jpg"
      className="agri-small-hero"
    >

      <h2 className="text-xl">{title}</h2>

      <p className="text-sm">{sub}</p>

    </Hero>

  )

}

// ==========================================
// EXISTING DASHBOARD STATISTIC TILE
// ==========================================

export function Tile({
  icon,
  label,
  value,
  unit,
  note,
  dark,
  to
}: {
  icon: IconName
  label: string
  value: string
  unit?: string
  note?: string
  dark?: boolean
  to?: string
}) {

  const cls =
    `agri-tile ${dark ? 'agri-tile-accent' : ''}`

  const inner = (

    <>

      <span className="agri-tile-icon">

        <Icon name={icon} size={23}/>

      </span>

      <div className="min-w-0">

        <span className="block text-sm font-semibold">

          {titleText(label)}

        </span>

        <div className="flex flex-wrap items-baseline gap-1">

          <strong className="agri-tile-value">

            {value}

          </strong>

          {unit && (

            <span className="text-sm">

              {unit}

            </span>

          )}

        </div>

        {note && (

          <span className="block text-xs text-muted">

            {landText(note)}

          </span>

        )}

      </div>

      {to && <Icon name="arrow" size={16}/>}

    </>

  )

  return to ? (

    <a href={href(to)} className={cls}>

      {inner}

    </a>

  ) : (

    <div className={cls}>

      {inner}

    </div>

  )

}

export const today = () =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  })

// ==========================================
// SPLASH SCREEN
// ==========================================

export function Splash({
  onDone
}: {
  onDone: () => void
}) {

  useEffect(() => {

    const timer = window.setTimeout(
      onDone,

      window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
        ? 250
        : 1600
    )

    return () => window.clearTimeout(timer)

  }, [onDone])

  return (

    <main
      aria-label={`Welcome to ${APP_NAME}`}
      className="agri-splash safe-t safe-b"
    >

      <Photo
        src={assets + 'field.jpg'}
        className="agri-splash-photo"
      />

      <div className="agri-splash-content">

        <Brand size={94} tagline/>

        <span className="agri-splash-progress"/>

      </div>

    </main>

  )

}

// ==========================================
// AUTHENTICATION LAYOUT
// ==========================================

export function AuthShell({
  children,
  wide = false
}: {
  children: ReactNode
  wide?: boolean
}) {

  return (

    <div
      className={`agri-auth-shell safe-t safe-b ${
        wide ? 'agri-auth-wide' : ''
      }`}
    >

      <div className="agri-auth-visual">

        <Photo
          src={assets + 'field.jpg'}
          className="agri-auth-photo"
        />

        <a
          href={href('/')}
          className="agri-auth-brand"
        >

          <BrandLockup/>

        </a>

        <div className="agri-auth-caption">

          <h2>Grow with confidence.</h2>

          <p>Manage your farm, one field at a time.</p>

        </div>

      </div>

      <main className="agri-auth-content">

        {children}

      </main>

    </div>

  )

}