import {
  useCallback,
  useEffect,
  useState,
  type ReactNode
} from 'react'

import { imgUrl } from './api'
import { AuthProvider, useAuth } from './auth'
import { go, href, useRoute } from './router'
import { Icon, iconBtn, Spinner, type IconName } from './ui'
import { APP_NAME, AuthShell, Avatar, BrandLockup, Splash } from './brand'

import Sidebar, { DesktopNav } from './Sidebar'

import Home from './pages/Home'

import {
  RegisterChoice,
  FarmerRegister,
  FarmerSuccess,
  MemberRegister
} from './pages/Register'

import Login from './pages/Login'
import FarmerLogin from './pages/FarmerLogin'

import { AdminDashboard } from './pages/AdminReports'
import { Farmers, FarmerDetail } from './pages/Farmers'

import AdminReports from './pages/AdminReports'
import LegacyReports from './pages/Reports'

import {
  FarmerHome,
  FarmerLands,
  FarmerProfile
} from './pages/FarmerPortal'

import LandForm from './pages/LandForm'
import CropForm from './pages/CropForm'
import CropPages from './pages/CropPages'
import LandDetail from './pages/LandDetail'
import MemberLands from './pages/MemberLands'

import WaterPages from './pages/WaterPages'
import ProtectionPages from './pages/ProtectionPages'
import ProductionPages from './pages/ProductionPages'
import OperationsPages from './pages/OperationsPages'

import AIPages from './pages/AIPages'
import ModuleAnalysisLink from './ModuleAnalysisLink'

import TechnologyPages from './pages/TechnologyPages'

import {
  SoilDashboard,
  SoilDetails,
  SoilProfileForm,
  SoilTestForm,
  SoilTestDetails,
  SoilHistory
} from './pages/SoilPages'

import {
  NotificationProvider,
  NotificationBell,
  Notifications
} from './notifications'

// NEW REPORT SCREENS

import ReportScreens, {
  ModuleReportLinks
} from './pages/ReportScreens'

import {
  isReportDirectoryPath
} from './reportCatalog'

import './web-layout.css'


// ==========================================
// MOBILE BOTTOM NAVIGATION
// ==========================================

type Tab = {
  to: string
  label: string
  icon: IconName
}

const MEMBER_TABS: Tab[] = [

  {
    to: '/dashboard',
    label: 'Home',
    icon: 'home'
  },

  {
    to: '/farmers',
    label: 'Farmers',
    icon: 'users'
  },

  {
    to: '/lands',
    label: 'Lands',
    icon: 'land'
  },

  {
    to: '/reports',
    label: 'Reports',
    icon: 'chart'
  },

]

const FARMER_TABS: Tab[] = [

  {
    to: '/farmer',
    label: 'Home',
    icon: 'home'
  },

  {
    to: '/farmer/lands',
    label: 'My Lands',
    icon: 'land'
  },

  {
    to: '/farmer/lands/new',
    label: 'Add Land',
    icon: 'plus'
  },

  {
    to: '/farmer/profile',
    label: 'Profile',
    icon: 'member'
  },

]


// ==========================================
// APPLICATION HEADER
// ==========================================

function Header({
  path,
  back,
  onMenu
}: {
  path: string
  back: boolean
  onMenu: () => void
}) {

  const { member, farmer } = useAuth()

  const home = member
    ? '/dashboard'
    : farmer
      ? '/farmer'
      : '/'

  const who =
    member?.fullName ??
    farmer?.fullName ??
    ''

  return (

    <header className="portal-header safe-t">

      <div className="header-inner">

        <div className="flex min-w-0 items-center gap-1">

          {back && (

            <button
              className={iconBtn}
              aria-label="Go back"
              onClick={() =>
                window.history.length > 1
                  ? window.history.back()
                  : go(home)
              }
            >
              <Icon name="back"/>
            </button>

          )}

          <button
            className={iconBtn + ' lg:hidden'}
            onClick={onMenu}
            aria-label="Open menu"
            aria-controls="sidebar"
          >

            <Icon name="menu"/>

          </button>

          <a
            href={href(home)}
            className="mobile-brand lg:hidden"
            aria-label={APP_NAME + ' home'}
          >

            <BrandLockup variant="mobile"/>

          </a>

          <span className="hidden text-sm font-semibold text-muted lg:block">

            {farmer
              ? (
                path === home
                  ? 'Farm dashboard'
                  : 'Farmer portal'
              )
              : 'Admin portal'
            }

          </span>

        </div>

        <div className="flex shrink-0 items-center gap-3">

          {farmer && <NotificationBell/>}

          {who && (

            <>

              <span className="hidden max-w-[180px] truncate text-sm font-semibold sm:block">
                {who}
              </span>

              {farmer ? (

                <a
                  href={href('/farmer/profile')}
                  aria-label="My profile"
                >

                  <Avatar
                    name={who}
                    src={imgUrl(farmer.photoUrl)}
                  />

                </a>

              ) : (

                <Avatar name={who}/>

              )}

            </>

          )}

        </div>

      </div>

    </header>

  )

}


// ==========================================
// BOTTOM NAVIGATION
// ==========================================

function BottomNav({
  path,
  tabs
}: {
  path: string
  tabs: Tab[]
}) {

  const active = (to: string) =>

    path === to ||

    (
      to !== '/farmer' &&
      to !== '/dashboard' &&
      path.startsWith(to + '/') &&

      !tabs.some(t =>

        t.to !== to &&
        t.to.startsWith(to + '/') &&

        (
          path === t.to ||
          path.startsWith(t.to + '/')
        )

      )
    )

  return (

    <nav
      aria-label="Bottom navigation"
      className="portal-bottom safe-b lg:hidden"
    >

      {tabs.map(t => (

        <a
          key={t.to}
          href={href(t.to)}
          aria-current={
            active(t.to)
              ? 'page'
              : undefined
          }
        >

          <Icon
            name={t.icon}
            size={22}
          />

          <span>{t.label}</span>

        </a>

      ))}

    </nav>

  )

}


// ==========================================
// AUTHENTICATION PROTECTION
// ==========================================

function Protected({
  role,
  children
}: {
  role: 'farmer' | 'member'
  children: ReactNode
}) {

  const {
    member,
    farmer,
    ready
  } = useAuth()

  const allowed =
    role === 'farmer'
      ? farmer
      : member

  useEffect(() => {

    if (ready && !allowed) {

      go(
        role === 'farmer'
          ? '/login/farmer'
          : '/login'
      )

    }

  }, [ready, allowed, role])

  return !ready
    ? <Spinner/>
    : allowed
      ? <>{children}</>
      : null

}


// ==========================================
// SPLASH SCREEN
// ==========================================

function seenSplash() {

  try {

    return sessionStorage.getItem(
      'agri_splash'
    ) === '1'

  } catch {

    return true

  }

}


// ==========================================
// MAIN APPLICATION SHELL
// ==========================================

function Shell() {

  const { path, query } = useRoute()

  const { member, farmer } = useAuth()

  const [menu, setMenu] = useState(false)

  const [splash, setSplash] = useState(
    () => !seenSplash()
  )

  const closeMenu = useCallback(
    () => setMenu(false),
    []
  )

  const endSplash = useCallback(() => {

    try {

      sessionStorage.setItem(
        'agri_splash',
        '1'
      )

    } catch {}

    setSplash(false)

  }, [])

  useEffect(() => {

    window.scrollTo(0, 0)

    setMenu(false)

  }, [path])

  let page: ReactNode

  let kind: 'auth' | 'wide' | 'app' = 'app'

  let hit: RegExpMatchArray | null

  const m = (re: RegExp) => path.match(re)

  const f = (node: ReactNode) => (

    <Protected role="farmer">
      {node}
    </Protected>

  )

  const a = (node: ReactNode) => (

    <Protected role="member">
      {node}
    </Protected>

  )

  const adminOnly = (node: ReactNode) => a(

    member?.staffRole &&
    member.staffRole !== 'administrator'

      ? (

        <div className="p-6">
          Administrator access required.
        </div>

      )

      : node

  )


  // ========================================
  // PUBLIC ROUTES
  // ========================================

  if (path === '/') {

    page = <Home/>

    kind = 'auth'

  }

  else if (
    path === '/login' ||
    path === '/login/admin'
  ) {

    page = <Login/>

    kind = 'auth'

  }

  else if (path === '/login/farmer') {

    page = <FarmerLogin/>

    kind = 'auth'

  }

  else if (path === '/register') {

    page = <RegisterChoice/>

    kind = 'auth'

  }

  else if (
    path === '/register/member' ||
    path === '/register/admin'
  ) {

    page = <MemberRegister/>

    kind = 'auth'

  }

  else if (path === '/register/farmer') {

    page = <FarmerRegister/>

    kind = 'wide'

  }

  else if (path.startsWith('/success/')) {

    page = (

      <FarmerSuccess
        id={decodeURIComponent(path.slice(9))}
      />

    )

    kind = 'wide'

  }


  // ========================================
  // ADMIN DASHBOARD
  // ========================================

  else if (path === '/dashboard') {

    page = a(

      member?.staffRole &&
      member.staffRole !== 'administrator'

        ? <OperationsPages/>

        : <AdminDashboard/>

    )

  }


  // ========================================
  // ERP AND OPERATIONS
  // ========================================

  else if (
    /^\/operations(?:\/[a-z]+)?$/.test(path)
  ) {

    page = a(

      <OperationsPages
        key={path}
        moduleKey={path.split('/')[2]}
      />

    )

  }

  else if (
    /^\/farmer\/operations(?:\/[a-z]+)?$/.test(path)
  ) {

    page = f(

      <OperationsPages
        key={path}
        moduleKey={path.split('/')[3]}
      />

    )

  }


  // ========================================
  // ADMIN FARMER MANAGEMENT
  // ========================================

  else if (path === '/farmers') {

    page = a(
      <Farmers query={query}/>
    )

  }

  else if (path.startsWith('/farmers/')) {

    page = a(

      <FarmerDetail
        id={decodeURIComponent(path.slice(9))}
      />

    )

  }


  // ========================================
  // ADMIN LAND MANAGEMENT
  // ========================================

  else if (path === '/lands') {

    page = a(
      <MemberLands query={query}/>
    )

  }

  else if (
    (hit = m(/^\/lands\/(\d+)$/))
  ) {

    page = a(

      <LandDetail
        key={path}
        id={Number(hit[1])}
        readOnly
      />

    )

  }


  // ========================================
  // EXISTING AI ANALYSIS
  // ========================================

  else if (
    path === '/ai' ||
    path === '/reports/ai'
  ) {

    page = adminOnly(

      <AIPages
        key={path + '?' + query}
        query={query}
        history={path === '/reports/ai'}
      />

    )

  }

  else if (
    path === '/farmer/ai' ||
    path === '/farmer/ai/reports'
  ) {

    page = f(

      <AIPages
        key={path + '?' + query}
        query={query}
        history={path.endsWith('/reports')}
      />

    )

  }


  // ========================================
  // DRONES, ROBOTICS AND TECHNICAL SERVICES
  // ========================================

  else if (

    (
      hit = m(
        /^\/(farmer\/)?(?:technical\/)?(drones|robotics|sensors|iot|reports)$/
      )
    ) &&

    (
      path.includes('/technical/') ||
      ['drones', 'robotics'].includes(hit[2])
    )

  ) {

    const node = (

      <TechnologyPages
        key={path}
        section={hit[2]}
      />

    )

    page = hit[1]
      ? f(node)
      : adminOnly(node)

  }

  else if (
    path === '/technical' ||
    path === '/farmer/technical'
  ) {

    const node = (

      <TechnologyPages
        key={path}
        section="sensors"
      />

    )

    page = path.startsWith('/farmer/')
      ? f(node)
      : adminOnly(node)

  }


  // ========================================
  // NEW REPORT DIRECTORY
  // 97 FRONTEND REPORT SCREENS
  // ========================================

  else if (isReportDirectoryPath(path)) {

    const farmerRoute =
      path.startsWith('/farmer/')

    const node = (

      <ReportScreens
        key={path + '?' + query}
        path={path}
        query={query}
        farmer={farmerRoute}
      />

    )

    page = farmerRoute
      ? f(node)
      : adminOnly(node)

  }


  // ========================================
  // EXISTING ADMIN REPORTS AND MIS
  // ========================================

  else if (path === '/reports/legacy') {

    page = a(
      <LegacyReports/>
    )

  }

  else if (

    path === '/reports' ||

    /^\/reports\/[a-z0-9_-]+$/.test(path)

  ) {

    page = a(

      <AdminReports
        key={path + '?' + query}
        reportKey={path.split('/')[2]}
        routeQuery={query}
      />

    )

  }


  // ========================================
  // FARMER DASHBOARD
  // ========================================

  else if (path === '/farmer') {

    page = f(
      <FarmerHome/>
    )

  }


  // ========================================
  // PRODUCTION MANAGEMENT
  // ========================================

  else if (

    /^\/farmer\/production(?:\/(harvest|yield|inventory|stores))?$/
      .test(path)

  ) {

    page = f(

      <ProductionPages path={path}/>

    )

  }

  else if (

    /^\/production(?:\/(harvest|yield|inventory|stores))?$/
      .test(path)

  ) {

    page = a(

      <ProductionPages path={path}/>

    )

  }


  // ========================================
  // NOTIFICATIONS
  // ========================================

  else if (path === '/farmer/notifications') {

    page = f(
      <Notifications/>
    )

  }


  // ========================================
  // FARMER LAND LIST
  // ========================================

  else if (path === '/farmer/lands') {

    page = f(
      <FarmerLands/>
    )

  }


  // ========================================
  // CROP MANAGEMENT
  // ========================================

  else if (

    path === '/farmer/crops' ||

    path.startsWith('/farmer/crops/')

  ) {

    page = f(

      <CropPages
        key={path + '?' + query}
        path={path}
        query={query}
      />

    )

  }


  // ========================================
  // CROP PROTECTION
  // ========================================

  else if (

    [
      '/farmer/protection',
      '/farmer/protection/management',
      '/farmer/protection/records'
    ].includes(path)

  ) {

    page = f(

      <ProtectionPages
        key={path + '?' + query}
        route={path}
        query={query}
      />

    )

  }


  // ========================================
  // WATER MANAGEMENT
  // ========================================

  else if (

    path === '/farmer/water' ||

    path.startsWith('/farmer/water/')

  ) {

    page = f(

      <WaterPages
        key={path + '?' + query}
        path={path}
        query={query}
      />

    )

  }


  // ========================================
  // SOIL MANAGEMENT
  // ========================================

  else if (path === '/farmer/soil') {

    page = f(

      <SoilDashboard/>

    )

  }

  else if (

    (hit = m(/^\/farmer\/soil\/lands\/(\d+)$/))

  ) {

    page = f(

      <SoilDetails
        key={path}
        landId={Number(hit[1])}
      />

    )

  }

  else if (

    (hit = m(/^\/farmer\/soil\/lands\/(\d+)\/profile$/))

  ) {

    page = f(

      <SoilProfileForm
        key={path}
        landId={Number(hit[1])}
      />

    )

  }

  else if (

    (hit = m(/^\/farmer\/soil\/lands\/(\d+)\/tests\/new$/))

  ) {

    page = f(

      <SoilTestForm
        key={path}
        landId={Number(hit[1])}
      />

    )

  }

  else if (

    (hit = m(/^\/farmer\/soil\/lands\/(\d+)\/tests\/(\d+)$/))

  ) {

    page = f(

      <SoilTestDetails
        key={path}
        landId={Number(hit[1])}
        testId={Number(hit[2])}
      />

    )

  }

  else if (

    (
      hit = m(
        /^\/farmer\/soil\/lands\/(\d+)\/tests\/(\d+)\/edit$/
      )
    )

  ) {

    page = f(

      <SoilTestForm
        key={path}
        landId={Number(hit[1])}
        testId={Number(hit[2])}
      />

    )

  }

  else if (

    (hit = m(/^\/farmer\/soil\/lands\/(\d+)\/history$/))

  ) {

    page = f(

      <SoilHistory
        key={path}
        landId={Number(hit[1])}
      />

    )

  }


  // ========================================
  // FARMER PROFILE
  // ========================================

  else if (path === '/farmer/profile') {

    page = f(

      <FarmerProfile/>

    )

  }


  // ========================================
  // ADD LAND
  // ========================================

  else if (path === '/farmer/lands/new') {

    page = f(

      <LandForm key={path}/>

    )

  }


  // ========================================
  // LAND DETAILS
  // ========================================

  else if (

    (hit = m(/^\/farmer\/lands\/(\d+)$/))

  ) {

    page = f(

      <LandDetail
        key={path}
        id={Number(hit[1])}
      />

    )

  }


  // ========================================
  // EDIT LAND
  // ========================================

  else if (

    (hit = m(/^\/farmer\/lands\/(\d+)\/edit$/))

  ) {

    page = f(

      <LandForm
        key={path}
        id={Number(hit[1])}
      />

    )

  }


  // ========================================
  // ADD CROP TO EXISTING LAND
  // ========================================

  else if (

    (hit = m(/^\/farmer\/lands\/(\d+)\/crops\/new$/))

  ) {

    page = f(

      <CropForm
        key={path}
        landId={Number(hit[1])}
      />

    )

  }


  // ========================================
  // FALLBACK
  // ========================================

  else {

    page = <Home/>

    kind = 'auth'

  }


  // ========================================
  // SPLASH AND AUTHENTICATION LAYOUT
  // ========================================

  if (splash) {

    return <Splash onDone={endSplash}/>

  }

  if (kind !== 'app') {

    return (

      <div className="auth-design">

        <AuthShell
          key={path}
          wide={kind === 'wide'}
        >

          {page}

        </AuthShell>

      </div>

    )

  }


  // ========================================
  // ROLE-BASED NAVIGATION
  // ========================================

  const tabs = member

    ? (

      member.staffRole &&
      member.staffRole !== 'administrator'

        ? [

          {
            to: '/operations',
            label: 'Operations',
            icon: 'home' as IconName
          }

        ]

        : MEMBER_TABS

    )

    : FARMER_TABS

  const back =

    ![
      '/farmer/crops',
      '/farmer/water',
      '/farmer/soil'
    ].includes(path) &&

    !tabs.some(t => t.to === path)


  // ========================================
  // WEBSITE AND MOBILE APPLICATION LAYOUT
  // ========================================

  return (

    <div className="web-portal">

      <div className="web-portal-shell">

        <DesktopNav path={path}/>

        <div className="portal-column">

          <Header
            path={path}
            back={back}
            onMenu={() => setMenu(true)}
          />

          <Sidebar
            path={path}
            open={menu}
            onClose={closeMenu}
          />

          <main
            key={path}
            className="web-portal-main"
          >

            {(
              farmer ||

              member && (
                !member.staffRole ||
                member.staffRole === 'administrator'
              )

            ) && !isReportDirectoryPath(path) && (

              <>

                {/* Existing AI analysis shortcuts */}

                <ModuleAnalysisLink
                  path={path}
                  query={query}
                  farmer={!!farmer}
                />

                {/* New report buttons in respective modules */}

                <ModuleReportLinks
                  key={path}
                  path={path}
                  farmer={!!farmer}
                />

              </>

            )}

            {page}

          </main>

          {(member || farmer) && (

            <BottomNav
              path={path}
              tabs={tabs}
            />

          )}

        </div>

      </div>

    </div>

  )

}


// ==========================================
// NOTIFICATION PROVIDER
// ==========================================

function SessionShell() {

  const { farmer } = useAuth()

  return (

    <NotificationProvider
      key={farmer?.farmerId ?? 'guest'}
      farmerId={farmer?.farmerId}
    >

      <Shell/>

    </NotificationProvider>

  )

}


// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {

  return (

    <AuthProvider>

      <SessionShell/>

    </AuthProvider>

  )

}