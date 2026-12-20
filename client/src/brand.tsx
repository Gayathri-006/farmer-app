import { useEffect, useState, type ReactNode } from 'react'
import { href } from './router'
import { Icon, type IconName } from './ui'

export const APP_NAME = 'AgriSeva'
export const TAGLINE = 'Grow · Manage · Prosper'
export const assets = import.meta.env.BASE_URL + 'agri/'

export function Leaf({ size = 82 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size * .87} viewBox="0 0 106 92" fill="none">
    <defs><linearGradient id="leaf-main" x1="74" y1="8" x2="49" y2="68" gradientUnits="userSpaceOnUse"><stop stopColor="#60ad34"/><stop offset=".49" stopColor="#25832a"/><stop offset="1" stopColor="#064e2a"/></linearGradient><linearGradient id="leaf-side" x1="37" y1="41" x2="16" y2="79" gradientUnits="userSpaceOnUse"><stop stopColor="#5daa2b"/><stop offset="1" stopColor="#087333"/></linearGradient></defs>
    <path d="M49 76C45 62 34 52 18 48m29 34C56 53 67 34 88 17m-40 65c10-13 26-17 42-14" stroke="#083f25" strokeWidth="4" strokeLinecap="round"/>
    <path d="M50 66C43 52 48 30 63 20 76 11 91 12 100 3c1 22-3 43-21 53-10 6-21 7-29 10Z" fill="url(#leaf-main)" stroke="#14732d" strokeWidth="1.3"/>
    <path d="M44 67C23 65 12 58 10 48c-2-5-4-8-7-11 25 1 39 9 41 30Z" fill="url(#leaf-side)" stroke="#15752e" strokeWidth="1.3"/>
    <path d="M55 75c12-16 31-18 47-9-8 1-12 12-24 14-9 2-15-2-23-5Z" fill="#087238" stroke="#07572f" strokeWidth="1.3"/>
    <path d="M48 76c8-24 24-40 42-52M42 67c-7-13-17-21-28-25m42 32c13-6 22-8 33-7" stroke="#f4fff3" strokeWidth="2.4" strokeLinecap="round"/>
  </svg>
}

export function FarmerArt() {
  return <svg aria-hidden="true" width="76" height="76" viewBox="0 0 80 80"><path d="M13 74c0-17 4-24 21-29h12c17 5 21 12 21 29" fill="#65a936" stroke="#2a6b28" strokeWidth="2"/><path d="M32 41h16v12l-8 6-8-6" fill="#cc8550"/><path d="M26 23h28v13c0 11-7 17-14 17s-14-6-14-17Z" fill="#edb273"/><path d="M27 34c2 8 7 13 13 13s11-5 13-13c1 12-4 19-13 19s-14-7-13-19Z" fill="#513116"/><path d="M23 24c1-8 4-18 8-19 4-1 6 2 9 2s5-3 9-2c4 1 7 11 8 19" fill="#e7b539" stroke="#8a6424" strokeWidth="2"/><ellipse cx="40" cy="24" rx="24" ry="5" fill="#c38c25" stroke="#8a6424" strokeWidth="2"/><path d="M29 51v23h22V51m-18 8h14" fill="#166133" stroke="#174d28" strokeWidth="4"/><path d="M34 32h.1m12 0h.1" stroke="#282019" strokeWidth="3" strokeLinecap="round"/><path d="M37 43h6" stroke="#fff3e1" strokeWidth="2" strokeLinecap="round"/></svg>
}

/** Photo with a green icon fallback if the image is missing. */
export function Photo({ src, alt = '', className = '', fallback = 'sprout' }: { src?: string; alt?: string; className?: string; fallback?: IconName }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  return src && !failed
    ? <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`}/>
    : <div role={alt ? 'img' : undefined} aria-label={alt || undefined} className={`grid place-items-center bg-mint text-green ${className}`}><Icon name={fallback} size={31}/></div>
}

export function Brand({ size = 78 }: { size?: number }) {
  return <div className="flex flex-col items-center text-center text-forest"><Leaf size={size}/><div className="mt-1 text-[37px] leading-none font-extrabold tracking-[-.055em]">{APP_NAME}</div><p className="mt-2 text-sm font-semibold">{TAGLINE}</p></div>
}

export function Avatar({ name, size = 36, src }: { name: string; size?: number; src?: string | null }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || '?'
  const box = { width: size, height: size, fontSize: size * .38 }
  return src && !failed
    ? <img src={src} alt="" style={box} onError={() => setFailed(true)} className="shrink-0 rounded-full object-cover"/>
    : <span aria-hidden="true" style={box} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0b772e] to-[#073c22] font-extrabold text-white">{initials}</span>
}

/* ───────────── Big photo banners ───────────── */
export function Hero({ photo = 'field.jpg', children, className = '' }: { photo?: string; children: ReactNode; className?: string }) {
  return <section className={`relative isolate flex min-h-40 items-center overflow-hidden rounded-3xl bg-forest px-5 py-6 text-white shadow-[0_5px_14px_#133f2426] sm:min-h-52 sm:px-8 ${className}`}>
    <Photo src={assets + photo} className="absolute inset-0 -z-20 h-full w-full object-[center_56%] motion-safe:animate-kenburns"/>
    <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#052e1d] from-8% via-[#062f1ee8] via-53% to-[#092f1952]"/>
    <div className="min-w-0 flex-1">{children}</div>
  </section>
}
export const heroTitle = 'text-[clamp(1.7rem,6vw,3rem)] leading-[1.05] font-extrabold tracking-[-.04em] wrap-anywhere'

export function Banner({ title = 'Healthy Farms', sub = 'Stronger Communities' }: { title?: string; sub?: string }) {
  return <div className="relative isolate grid min-h-24 content-center overflow-hidden rounded-2xl bg-forest p-4 text-white sm:min-h-32 sm:px-6">
    <Photo src={assets + 'seedling.jpg'} alt="A seedling growing in rich soil" className="absolute inset-0 -z-20 h-full w-full object-[center_54%]"/>
    <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#062c19] via-[#123721ad] to-transparent"/>
    <p className="text-lg leading-tight font-extrabold sm:text-xl">{title}</p><p className="mt-0.5 text-sm font-semibold text-[#edf7ea]">{sub}</p>
  </div>
}

export function Tile({ icon, label, value, unit, note, dark, to }: { icon: IconName; label: string; value: string; unit?: string; note?: string; dark?: boolean; to?: string }) {
  const cls = `group block min-w-0 rounded-2xl p-3 text-left shadow-[0_2px_6px_#193a1814] transition active:scale-[.98] sm:p-4 ${to ? 'hover:shadow-md' : ''} ${dark ? 'bg-[#0b663b] text-white' : 'bg-[#e6f2db] text-[#1a432d]'}`
  const inner = <>
    <span className="flex items-center justify-between gap-1"><span className={`grid size-9 place-items-center rounded-xl ${dark ? 'bg-[#ffffff26] text-white' : 'bg-white text-[#236541]'}`}><Icon name={icon} size={19}/></span>{to && <span className="-rotate-90 transition-transform group-hover:translate-x-0.5"><Icon name="chevron" size={17}/></span>}</span>
    <span className="mt-3 block text-sm font-semibold">{label}</span>
    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5"><strong className="tabular text-[27px] leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-[34px]">{value}</strong>{unit && <span className="text-sm font-semibold">{unit}</span>}</span>
    {note && <span className="mt-1 block text-sm">{note}</span>}
  </>
  return to ? <a href={href(to)} className={cls}>{inner}</a> : <div className={cls}>{inner}</div>
}

export const today = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

/* ───────────── Splash screen (shown once when the app opens) ───────────── */
export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 1850)
    return () => window.clearTimeout(t)
  }, [onDone])
  return <main aria-label={`Welcome to ${APP_NAME}`} className="safe-t grid min-h-app place-items-center bg-[#e5efe1] sm:px-6 sm:py-7 lg:px-10">
    <section className="relative isolate grid min-h-[max(540px,calc(100dvh-var(--sat,0px)))] w-full max-w-[1120px] grid-rows-[auto_1fr] overflow-hidden bg-[#fbfcf6] sm:min-h-[min(720px,calc(100dvh-56px))] sm:rounded-[30px] sm:border sm:border-[#c3d6be] sm:shadow-[0_20px_65px_#254b292b] md:grid-cols-[1.03fr_1fr] md:grid-rows-1">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-[69%] overflow-hidden bg-[#dfead6] md:relative md:z-auto md:h-full">
        <Photo src={assets + 'tractor.jpg'} alt="A tractor in a sunlit green field" className="h-full w-full object-[59%_center] motion-safe:animate-kenburns"/>
        <div className="absolute inset-0 bg-linear-to-b from-[#fbfcf6] via-transparent via-33% to-[#052a1def] md:from-transparent"/>
        <p className="safe-b absolute inset-x-0 bottom-9 px-5 text-center text-[clamp(1.6rem,4vw,2.8rem)] leading-[1.08] font-extrabold tracking-tight text-white md:bottom-11 md:px-10 md:text-left">Smart Farming<br/>For a Better Tomorrow</p>
      </div>
      <div className="relative flex flex-col items-center justify-start pt-[clamp(3.4rem,12dvh,7rem)] md:col-start-2 md:row-start-1 md:justify-center md:pt-0">
        <div className="flex flex-col items-center text-center text-forest motion-safe:animate-brand">
          <Leaf size={104}/>
          <h1 className="mt-1 text-[clamp(3rem,7vw,4.3rem)] leading-none font-extrabold tracking-[-.065em]">{APP_NAME}</h1>
          <p className="mt-3 text-sm font-semibold tracking-[.075em]">{TAGLINE}</p>
        </div>
        <div aria-hidden="true" className="mt-6 h-1 w-24 overflow-hidden rounded-full bg-[#d5e7cd]"><div className="h-full origin-left rounded-full bg-[#38864d] motion-safe:animate-progress"/></div>
      </div>
    </section>
  </main>
}

/* ───────────── Frames for pages shown before login ─────────────
   split: scenic photo on the left (desktop) + a narrow form column.
   wide : a photo strip on top and a wide column for long forms. */
export function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  if (wide) return <div className="safe-t safe-b min-h-app bg-[#e5efe1] sm:px-6 sm:py-7">
    <div className="mx-auto w-full max-w-[1120px] overflow-hidden bg-[#fcfdf9] sm:rounded-[30px] sm:border sm:border-[#c3d6be] sm:shadow-[0_20px_65px_#254b292b]">
      <div className="relative isolate flex h-28 items-end overflow-hidden bg-forest px-5 pb-4 sm:h-36 sm:px-10">
        <Photo src={assets + 'field.jpg'} className="absolute inset-0 -z-20 h-full w-full object-[center_60%]"/>
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#052e1dcc] to-[#052e1d33]"/>
        <a href={href('/')} className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-white"><Leaf size={34}/>{APP_NAME}</a>
      </div>
      <div className="animate-page px-5 pt-6 pb-10 sm:px-10">{children}</div>
    </div>
  </div>
  return <div className="safe-t safe-b grid min-h-app items-center bg-[#e5efe1] sm:px-6 sm:py-7 lg:px-10">
    <div className="mx-auto grid w-full max-w-[1120px] overflow-hidden bg-[#fcfdf9] sm:rounded-[30px] sm:border sm:border-[#c3d6be] sm:shadow-[0_20px_65px_#254b292b] md:grid-cols-[1.03fr_1fr]">
      <div className="relative isolate hidden overflow-hidden bg-[#d7e8ce] md:block">
        <Photo src={assets + 'tractor.jpg'} alt="A tractor in a sunlit green field" className="absolute inset-0 h-full w-full object-[58%_center] motion-safe:animate-kenburns"/>
        <div className="absolute inset-0 bg-linear-to-t from-[#002b20e8] via-transparent to-transparent"/>
        <div className="absolute inset-x-0 bottom-0 px-10 pb-11 text-white"><h2 className="text-[clamp(1.65rem,3.1vw,3rem)] leading-[1.04] font-extrabold tracking-[-.035em]">Smart Farming<br/>For a Better Tomorrow</h2><div className="mt-5 h-1 w-14 rounded-full bg-[#a5e880]"/></div>
      </div>
      <main className="relative flex min-h-app flex-col bg-[#fcfdf9] sm:min-h-[min(720px,calc(100dvh-56px))]">
        <div className="animate-page mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center px-6 py-4 sm:px-8 md:py-10">{children}</div>
        {/* the field photo is part of the screen (not below it), so it is visible without scrolling */}
        <div className="pointer-events-none relative h-20 shrink-0 overflow-hidden md:hidden"><Photo src={assets + 'field.jpg'} className="h-full w-full object-[center_58%]"/><div className="absolute inset-0 bg-linear-to-b from-[#fcfdf9] via-[#fcfdf980] to-transparent"/></div>
      </main>
    </div>
  </div>
}