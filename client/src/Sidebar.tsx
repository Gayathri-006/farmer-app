import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { imgUrl } from './api'
import { useAuth } from './auth'
import { go, href } from './router'
import { APP_NAME, assets, Avatar, Leaf, Photo } from './brand'
import { Icon, type IconName } from './ui'

type Item = { to: string; label: string; icon: IconName }

function useItems(): Item[] {
  const { member, farmer } = useAuth()
  return member ? [
    { to: '/dashboard', label: 'Home', icon: 'home' },
    { to: '/farmers', label: 'All Farmers', icon: 'users' },
    { to: '/lands', label: 'All Lands', icon: 'land' },
    { to: '/reports', label: 'Reports', icon: 'chart' },
  ] : farmer ? [
    { to: '/farmer', label: 'Home', icon: 'home' },
    { to: '/farmer/lands', label: 'My Lands', icon: 'land' },
    { to: '/farmer/lands/new', label: 'Add Land Details', icon: 'plus' },
    { to: '/farmer/profile', label: 'My Profile', icon: 'member' },
  ] : [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/login', label: 'Member Login', icon: 'login' },
    { to: '/login/farmer', label: 'Farmer Login', icon: 'sprout' },
    { to: '/register', label: 'Register', icon: 'add' },
  ]
}

const isActive = (items: Item[], path: string, to: string) =>
  path === to || (to !== '/' && to !== '/farmer' && path.startsWith(to + '/') && !items.some(i => i.to !== to && i.to.startsWith(to + '/') && path.startsWith(i.to)))

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const items = useItems()
  return <nav aria-label="Site menu" className="grid gap-0.5">
    {items.map(i => {
      const on = isActive(items, path, i.to)
      return <a key={i.to} href={href(i.to)} onClick={onNavigate} aria-current={on ? 'page' : undefined}
        className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] transition-colors active:scale-[.98] ${on ? 'bg-[#e3f4e4] font-extrabold text-forest ring-1 ring-[#cbe8cc] ring-inset' : 'font-semibold text-[#23433a] hover:bg-mint'}`}>
        <span className="text-green"><Icon name={i.icon} size={20}/></span>{i.label}
      </a>
    })}
  </nav>
}

function LogoutButton({ onDone, className = '' }: { onDone?: () => void; className?: string }) {
  const { logout } = useAuth()
  return <button onClick={() => { logout(); onDone?.(); go('/') }} className={`flex min-h-12 w-full items-center gap-3 rounded-xl bg-[#fce9e5] px-3.5 text-[15px] font-bold text-[#9a2426] transition-colors hover:bg-[#ffdbd6] active:scale-[.98] ${className}`}>
    <Icon name="logout" size={20}/>Logout
  </button>
}

/** Permanent menu on large screens. */
export function DesktopNav({ path }: { path: string }) {
  const { member, farmer } = useAuth()
  const name = member?.fullName ?? farmer?.fullName
  return <aside className="hidden flex-col border-r border-line bg-[#fdfefb] p-4 lg:flex">
    <a href={href(member ? '/dashboard' : farmer ? '/farmer' : '/')} className="mb-5 flex items-center gap-2 px-2 py-2 text-forest"><Leaf size={42}/><span className="text-2xl font-extrabold tracking-tight">{APP_NAME}</span></a>
    {name && <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-[#f2f8ee] p-3">
      <Avatar name={name} size={44} src={imgUrl(farmer?.photoUrl)}/>
      <div className="min-w-0"><p className="truncate text-sm font-extrabold">{name}</p><p className="tabular truncate text-sm text-muted">{member ? 'Member account' : farmer!.farmerId}</p></div>
    </div>}
    <NavList path={path}/>
    {(member || farmer) && <div className="mt-auto pt-6"><LogoutButton/></div>}
  </aside>
}

/** The slide-in menu. Opens with the three-line button; closes with the cross, a tap outside, or a swipe to the left. */
export default function Sidebar({ open, onClose, path }: { open: boolean; onClose: () => void; path: string }) {
  const { member, farmer } = useAuth()
  const closeBtn = useRef<HTMLButtonElement>(null)
  const name = member?.fullName ?? farmer?.fullName

  // swipe-to-close: the menu follows the finger, and closes if dragged far enough to the left
  const touch = useRef<{ x: number; y: number; moving: boolean } | null>(null)
  const [drag, setDrag] = useState<number | null>(null)      // null = not dragging, otherwise 0 … -width
  const onTouchStart = (e: TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, moving: false } }
  const onTouchMove = (e: TouchEvent) => {
    const t = touch.current
    if (!t) return
    const dx = e.touches[0].clientX - t.x
    const dy = e.touches[0].clientY - t.y
    if (!t.moving) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return   // up/down = normal scrolling of the menu
      t.moving = true
    }
    setDrag(Math.min(0, dx))
  }
  const onTouchEnd = () => {
    const t = touch.current
    touch.current = null
    if (t?.moving && drag !== null && drag < -70) onClose()
    setDrag(null)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    closeBtn.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return <>
    <div onClick={onClose} aria-hidden="true" style={drag !== null ? { opacity: Math.max(0, 1 + drag / 340), transition: 'none' } : undefined}
      className={`fixed inset-0 z-40 bg-[#102a21]/60 backdrop-blur-[2px] transition-opacity duration-300 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}/>
    <aside id="sidebar" aria-label="Site menu" aria-hidden={!open} inert={!open}
      onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
      style={drag !== null ? { transform: `translateX(${drag}px)`, transition: 'none' } : undefined}
      className={`fixed inset-y-0 left-0 z-50 flex w-[min(340px,86vw)] touch-pan-y flex-col overflow-y-auto rounded-r-3xl bg-[#fdfefb] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${open ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
      <div className="safe-t relative isolate shrink-0 overflow-hidden bg-forest text-white">
        <Photo src={assets + 'field.jpg'} className="absolute inset-0 -z-20 h-full w-full"/>
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#042e1ddd] to-[#0a321d22]"/>
        <button ref={closeBtn} onClick={onClose} aria-label="Close menu" className="absolute top-5 right-3 z-10 grid size-11 place-items-center rounded-xl bg-[#0f3026b8]"><Icon name="close" size={22}/></button>
        <div className="px-5 pt-24 pb-5">
          {name ? <><Avatar name={name} size={64} src={imgUrl(farmer?.photoUrl)}/><p className="mt-3 truncate text-lg font-extrabold">{name}</p><p className="tabular truncate text-sm">{member ? member.email : farmer!.farmerId}</p></>
            : <span className="flex items-center gap-2 text-2xl font-extrabold tracking-tight"><Leaf size={36}/>{APP_NAME}</span>}
        </div>
      </div>
      <div className="flex-1 p-3"><NavList path={path} onNavigate={onClose}/></div>
      {(member || farmer) && <div className="safe-b p-3 pt-0"><LogoutButton onDone={onClose}/></div>}
    </aside>
  </>
}