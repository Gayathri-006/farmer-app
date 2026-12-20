import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { imgUrl } from './api'
import { AuthProvider, useAuth } from './auth'
import { go, href, useRoute } from './router'
import { Icon, iconBtn, Spinner, type IconName } from './ui'
import { APP_NAME, AuthShell, Avatar, Leaf, Splash } from './brand'
import Sidebar, { DesktopNav } from './Sidebar'
import Home from './pages/Home'
import { RegisterChoice, FarmerRegister, FarmerSuccess, MemberRegister } from './pages/Register'
import Login from './pages/Login'
import FarmerLogin from './pages/FarmerLogin'
import Dashboard from './pages/Dashboard'
import { Farmers, FarmerDetail } from './pages/Farmers'
import Reports from './pages/Reports'
import { FarmerHome, FarmerLands, FarmerProfile } from './pages/FarmerPortal'
import LandForm from './pages/LandForm'
import CropForm from './pages/CropForm'
import LandDetail from './pages/LandDetail'
import MemberLands from './pages/MemberLands'

type Tab = { to: string; label: string; icon: IconName }
const MEMBER_TABS: Tab[] = [
  { to: '/dashboard', label: 'Home', icon: 'home' }, { to: '/farmers', label: 'Farmers', icon: 'users' },
  { to: '/lands', label: 'Lands', icon: 'land' }, { to: '/reports', label: 'Reports', icon: 'chart' },
]
const FARMER_TABS: Tab[] = [
  { to: '/farmer', label: 'Home', icon: 'home' }, { to: '/farmer/lands', label: 'My Lands', icon: 'land' },
  { to: '/farmer/lands/new', label: 'Add Land', icon: 'plus' }, { to: '/farmer/profile', label: 'Profile', icon: 'member' },
]

/** Top bar: menu button (or back arrow on inner pages), brand and the signed-in person. */
function Header({ path, back, onMenu }: { path: string; back: boolean; onMenu: () => void }) {
  const { member, farmer } = useAuth()
  const who = member?.fullName ?? farmer?.fullName ?? ''
  return <header className="safe-t sticky top-0 z-20 border-b border-line bg-[#fdfefb]/95 backdrop-blur">
    <div className="flex min-h-15 items-center justify-between gap-2 px-4 sm:px-7">
      <div className="flex min-w-0 items-center gap-1.5">
        {back
          ? <button onClick={() => window.history.back()} className={iconBtn} aria-label="Go back"><Icon name="back"/></button>
          : <button onClick={onMenu} aria-label="Open menu" aria-controls="sidebar" className={`${iconBtn} lg:hidden`}><Icon name="menu"/></button>}
        <a href={href(member ? '/dashboard' : farmer ? '/farmer' : '/')} aria-label={`${APP_NAME} home`} className="flex min-h-11 items-center gap-1.5 text-lg font-extrabold tracking-tight text-forest lg:hidden"><Leaf size={26}/>{APP_NAME}</a>
        <span className="hidden text-sm font-bold text-forest lg:block">{path === '/dashboard' || path === '/farmer' ? 'Dashboard' : ''}</span>
      </div>
      {who && <div className="flex items-center gap-3"><span className="hidden max-w-[220px] truncate text-sm font-semibold sm:block">{who}</span><Avatar name={who} src={imgUrl(farmer?.photoUrl)}/></div>}
    </div>
  </header>
}

/** Bottom tab bar on phones. */
function BottomNav({ path, tabs }: { path: string; tabs: Tab[] }) {
  const on = (to: string) => path === to || (to !== '/farmer' && to !== '/farmers' && path.startsWith(to + '/') && !tabs.some(t => t.to !== to && t.to.startsWith(to + '/') && path.startsWith(t.to)))
    || (to === '/farmers' && path.startsWith('/farmers/'))
  return <nav aria-label="Bottom navigation" className="safe-b sticky bottom-0 z-10 border-t border-line bg-[#fdfefb]/95 backdrop-blur lg:hidden">
    <div className="grid grid-cols-4 px-2 py-1">
      {tabs.map(t => <a key={t.to} href={href(t.to)} aria-current={on(t.to) ? 'page' : undefined}
        className={`grid min-h-13 content-center justify-items-center gap-0.5 rounded-lg text-xs transition-colors active:scale-95 ${on(t.to) ? 'font-extrabold text-green' : 'font-semibold text-muted hover:bg-mint'}`}>
        <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${on(t.to) ? 'bg-[#e3f4e4]' : ''}`}><Icon name={t.icon} size={20}/></span>{t.label}
      </a>)}
    </div>
  </nav>
}

/** Pages that only logged-in members may open. */
function Protected({ children }: { children: ReactNode }) {
  const { member, ready } = useAuth()
  useEffect(() => { if (ready && !member) go('/login') }, [ready, member])
  if (!ready) return <Spinner/>
  return member ? <>{children}</> : null
}

/** Pages that only a signed-in farmer may open. */
function ProtectedFarmer({ children }: { children: ReactNode }) {
  const { farmer, ready } = useAuth()
  useEffect(() => { if (ready && !farmer) go('/login/farmer') }, [ready, farmer])
  if (!ready) return <Spinner/>
  return farmer ? <>{children}</> : null
}

const seenSplash = () => { try { return sessionStorage.getItem('agri_splash') === '1' } catch { return true } }

function Shell() {
  const route = useRoute()
  const { path } = route
  const { member, farmer } = useAuth()
  const [menu, setMenu] = useState(false)
  const [splash, setSplash] = useState(() => !seenSplash())
  const closeMenu = useCallback(() => setMenu(false), [])
  const endSplash = useCallback(() => { try { sessionStorage.setItem('agri_splash', '1') } catch { /* ignore */ } setSplash(false) }, [])
  useEffect(() => { window.scrollTo(0, 0); setMenu(false) }, [path])

  const m = (re: RegExp) => path.match(re)
  let page: ReactNode
  let kind: 'auth' | 'wide' | 'app' = 'app'
  let hit: RegExpMatchArray | null
  const farmerPage = (node: ReactNode) => <ProtectedFarmer>{node}</ProtectedFarmer>
  const memberPage = (node: ReactNode) => <Protected>{node}</Protected>

  if (path === '/') { page = <Home/>; kind = 'auth' }
  else if (path === '/login') { page = <Login/>; kind = 'auth' }
  else if (path === '/login/farmer') { page = <FarmerLogin/>; kind = 'auth' }
  else if (path === '/register') { page = <RegisterChoice/>; kind = 'auth' }
  else if (path === '/register/member') { page = <MemberRegister/>; kind = 'auth' }
  else if (path === '/register/farmer') { page = <FarmerRegister/>; kind = 'wide' }
  else if (path.startsWith('/success/')) { page = <FarmerSuccess id={decodeURIComponent(path.slice(9))}/>; kind = 'wide' }
  // members
  else if (path === '/dashboard') page = memberPage(<Dashboard/>)
  else if (path === '/farmers') page = memberPage(<Farmers query={route.query}/>)
  else if (path.startsWith('/farmers/')) page = memberPage(<FarmerDetail id={decodeURIComponent(path.slice(9))}/>)
  else if (path === '/lands') page = memberPage(<MemberLands query={route.query}/>)
  else if ((hit = m(/^\/lands\/(\d+)$/))) page = memberPage(<LandDetail key={path} id={Number(hit[1])} readOnly/>)
  else if (path === '/reports') page = memberPage(<Reports/>)
  // farmers
  else if (path === '/farmer') page = farmerPage(<FarmerHome/>)
  else if (path === '/farmer/lands') page = farmerPage(<FarmerLands/>)
  else if (path === '/farmer/profile') page = farmerPage(<FarmerProfile/>)
  else if (path === '/farmer/lands/new') page = farmerPage(<LandForm key={path}/>)
  else if ((hit = m(/^\/farmer\/lands\/(\d+)$/))) page = farmerPage(<LandDetail key={path} id={Number(hit[1])}/>)
  else if ((hit = m(/^\/farmer\/lands\/(\d+)\/edit$/))) page = farmerPage(<LandForm key={path} id={Number(hit[1])}/>)
  else if ((hit = m(/^\/farmer\/lands\/(\d+)\/crops\/new$/))) page = farmerPage(<CropForm key={path} landId={Number(hit[1])}/>)
  else if ((hit = m(/^\/farmer\/crops\/(\d+)\/edit$/))) page = farmerPage(<CropForm key={path} cropId={Number(hit[1])}/>)
  else { page = <Home/>; kind = 'auth' }

  if (splash) return <Splash onDone={endSplash}/>
  if (kind === 'auth') return <AuthShell key={path}>{page}</AuthShell>
  if (kind === 'wide') return <AuthShell key={path} wide>{page}</AuthShell>

  const tabs = member ? MEMBER_TABS : FARMER_TABS
  const back = !tabs.some(t => t.to === path)
  return <div className="min-h-app bg-[#e5efe1] sm:p-6">
    <div className="mx-auto grid min-h-app w-full max-w-[1280px] overflow-clip bg-[#fafbf8] sm:min-h-[calc(100dvh-48px)] sm:rounded-[28px] sm:border sm:border-[#c3d6be] sm:shadow-[0_16px_45px_#254b2926] lg:grid-cols-[250px_1fr]">
      <DesktopNav path={path}/>
      <div className="flex min-w-0 flex-col">
        <Header path={path} back={back} onMenu={() => setMenu(true)}/>
        <Sidebar open={menu} onClose={closeMenu} path={path}/>
        <main key={path} className="animate-page flex-1 px-4 pt-5 pb-8 sm:px-7">{page}</main>
        {(member || farmer) && <BottomNav path={path} tabs={tabs}/>}
      </div>
    </div>
  </div>
}

export default function App() {
  return <AuthProvider><Shell/></AuthProvider>
}