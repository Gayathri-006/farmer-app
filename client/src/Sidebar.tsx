import {
  useEffect,
  useRef,
  useState,
  type TouchEvent
} from 'react'

import { imgUrl } from './api'
import { useAuth } from './auth'
import { go, href } from './router'

import {
  assets,
  Avatar,
  BrandLockup,
  PoweredBy,
  Photo
} from './brand'

import {
  Icon,
  type IconName
} from './ui'

// ==========================================
// NAVIGATION ITEM TYPE
// ==========================================

type Item = {
  to: string
  label: string
  icon: IconName
  children?: Item[]
}

// ==========================================
// TECHNOLOGY MODULES
// ==========================================

const technologyItems = (
  prefix: string
): Item[] => [

  {
    to: prefix + '/drones',
    label: 'Drones',
    icon: 'camera'
  },

  {
    to: prefix + '/robotics',
    label: 'Robotics',
    icon: 'grid'
  },

  {
    to: prefix + '/technical',
    label: 'Technical Services',
    icon: 'locate',

    children: [

      {
        to: prefix + '/technical/sensors',
        label: 'Sensors',
        icon: 'locate'
      },

      {
        to: prefix + '/technical/iot',
        label: 'IoT System',
        icon: 'grid'
      },

      {
        to: prefix + '/technical/reports',
        label: 'Reports',
        icon: 'chart'
      }

    ]

  },

  {
    to: prefix + '/ai',
    label: 'AI Analysis',
    icon: 'chart'
  }

]

// ==========================================
// ROLE BASED SIDEBAR NAVIGATION
// ==========================================

function useItems(): Item[] {

  const {
    member,
    farmer
  } = useAuth()

  // ========================================
  // STAFF WORKSPACE
  // ========================================

  if (
    member &&
    member.staffRole &&
    member.staffRole !== 'administrator'
  ) {

    return [

      {
        to: '/operations',
        label: 'Operations Workspace',
        icon: 'home'
      }

    ]

  }

  // ========================================
  // ADMIN SIDEBAR
  // ========================================

  if (member) {

    return [

      {
        to: '/dashboard',
        label: 'Home',
        icon: 'home'
      },

      {
        to: '/farmers',
        label: 'All Farmers',
        icon: 'users'
      },

      {
        to: '/lands',
        label: 'All Lands',
        icon: 'land'
      },

      {
        to: '/reports',
        label: 'Reports & MIS',
        icon: 'chart'
      },

      {
        to: '/reports/ai',
        label: 'AI Reports & MIS',
        icon: 'file'
      },

      {
        to: '/reports/activity',
        label: 'Activity Log',
        icon: 'calendar'
      },

      {
        to: '/reports/crops',
        label: 'Crop & Seed',
        icon: 'sprout'
      },

      {
        to: '/reports/soil-analytics',
        label: 'Soil Analytics',
        icon: 'sprout'
      },

      {
        to: '/reports/water',
        label: 'Water Reports',
        icon: 'water'
      },

      {
        to: '/reports/issues',
        label: 'Crop Protection',
        icon: 'shield'
      },

      {
        to: '/reports/harvest',
        label: 'Production Reports',
        icon: 'chart'
      },

      {
        to: '/reports/stock',
        label: 'Inventory & Stores',
        icon: 'chart'
      },

      {
        to: '/reports/wages-due',
        label: 'Labour & Wages',
        icon: 'users'
      },

      {
        to: '/production',
        label: 'Production Entry',
        icon: 'chart'
      },

      ...technologyItems(''),

      {
        to: '/operations',
        label: 'Management & Operations',
        icon: 'chart'
      },

      {
        to: '/operations/staff',
        label: 'Staff & Access',
        icon: 'users'
      },

      {
        to: '/reports/directory',
        label: 'Reports',
        icon: 'file'
      }

    ]

  }

  // ========================================
  // FARMER SIDEBAR
  // ========================================

  if (farmer) {

    return [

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
        label: 'Add Land Details',
        icon: 'plus'
      },

      {
        to: '/farmer/crops',
        label: 'My Crops',
        icon: 'sprout'
      },

      {
        to: '/farmer/soil',
        label: 'Soil Information',
        icon: 'sprout'
      },

      {
        to: '/farmer/water',
        label: 'Water Management',
        icon: 'water'
      },

      {
        to: '/farmer/protection',
        label: 'Crop Protection',
        icon: 'shield'
      },

      {
        to: '/farmer/production',
        label: 'Production Management',
        icon: 'chart'
      },

      ...technologyItems('/farmer'),

      {
        to: '/farmer/operations',
        label: 'Farm Services',
        icon: 'sprout'
      },

      {
        to: '/farmer/notifications',
        label: 'Notifications',
        icon: 'calendar'
      },

      {
        to: '/farmer/profile',
        label: 'My Profile',
        icon: 'member'
      },

      {
        to: '/farmer/reports',
        label: 'Reports',
        icon: 'file'
      }

    ]

  }

  // ========================================
  // PUBLIC NAVIGATION
  // ========================================

  return [

    {
      to: '/',
      label: 'Home',
      icon: 'home'
    },

    {
      to: '/login',
      label: 'Admin Login',
      icon: 'login'
    },

    {
      to: '/login/farmer',
      label: 'Farmer Login',
      icon: 'sprout'
    },

    {
      to: '/register',
      label: 'Register',
      icon: 'add'
    }

  ]

}

// ==========================================
// ACTIVE NAVIGATION
// ==========================================

const isActive = (
  items: Item[],
  path: string,
  to: string
) =>

  path === to ||

  (

    to !== '/' &&

    to !== '/farmer' &&

    path.startsWith(to + '/') &&

    !items.some(i =>

      i.to !== to &&

      i.to.startsWith(to + '/') &&

      path.startsWith(i.to)

    )

  )

// ==========================================
// NAVIGATION LIST
// ==========================================

function NavList({
  path,
  onNavigate
}: {
  path: string
  onNavigate?: () => void
}) {

  const items = useItems()

  const [expanded, setExpanded] =
    useState<Record<string, boolean>>({})

  const activeGroup = items.find(i =>

    i.children?.some(c =>

      path === c.to ||

      path.startsWith(c.to + '/')

    )

  )?.to

  useEffect(() => {

    if (activeGroup) {

      setExpanded(v => ({

        ...v,

        [activeGroup]: true

      }))

    }

  }, [activeGroup, path])

  // Existing navigation styling

  const style = (on: boolean) =>

    `flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] transition-colors active:scale-[.98] ${

      on

        ? 'bg-[#e3f4e4] font-extrabold text-forest ring-1 ring-[#cbe8cc] ring-inset'

        : 'font-semibold text-[#23433a] hover:bg-mint'

    }`

  // Simple navigation link

  const link = (
    i: Item,
    on: boolean
  ) => (

    <a
      key={i.to}
      href={href(i.to)}
      onClick={onNavigate}
      aria-current={
        on
          ? 'page'
          : undefined
      }
      className={style(on)}
    >

      <span className="text-green">

        <Icon
          name={i.icon}
          size={20}
        />

      </span>

      {i.label}

    </a>

  )

  return (

    <nav
      aria-label="Site menu"
      className="grid gap-0.5"
    >

      {items.map(i => {

        if (!i.children) {

          return link(
            i,
            isActive(
              items,
              path,
              i.to
            )
          )

        }

        const open =
          expanded[i.to] ??
          (activeGroup === i.to)

        return (

          <div key={i.to}>

            <button
              type="button"
              aria-expanded={open}
              className={style(
                activeGroup === i.to
              )}

              onClick={() =>

                setExpanded(v => ({

                  ...v,

                  [i.to]: !open

                }))

              }
            >

              <span className="text-green">

                <Icon
                  name={i.icon}
                  size={20}
                />

              </span>

              <span className="flex-1">

                {i.label}

              </span>

              <span
                className={
                  open
                    ? 'rotate-180'
                    : ''
                }
              >

                <Icon
                  name="chevron"
                  size={16}
                />

              </span>

            </button>

            {open && (

              <div className="ml-5 grid gap-0.5 border-l border-line pl-2">

                {i.children.map(c =>

                  link(
                    c,
                    path === c.to
                  )

                )}

              </div>

            )}

          </div>

        )

      })}

    </nav>

  )

}

// ==========================================
// LOGOUT BUTTON
// ==========================================

function LogoutButton({
  onDone,
  className = ''
}: {
  onDone?: () => void
  className?: string
}) {

  const { logout } = useAuth()

  return (

    <button
      onClick={() => {

        logout()

        onDone?.()

        go('/')

      }}

      className={`flex min-h-12 w-full items-center gap-3 rounded-xl bg-[#fce9e5] px-3.5 text-[15px] font-bold text-[#9a2426] transition-colors hover:bg-[#ffdbd6] active:scale-[.98] ${className}`}
    >

      <Icon
        name="logout"
        size={20}
      />

      Logout

    </button>

  )

}

// ==========================================
// DESKTOP WEBSITE SIDEBAR
// ==========================================

export function DesktopNav({
  path
}: {
  path: string
}) {

  const {
    member,
    farmer
  } = useAuth()

  const name =
    member?.fullName ??
    farmer?.fullName

  return (

    <aside className="ifames-desktop-sidebar hidden flex-col border-r border-line bg-[#fdfefb] p-4 lg:flex">

      {/* IFAMES LOGO ONLY AT TOP */}

      <a
        href={href(
          member

            ? '/dashboard'

            : farmer

              ? '/farmer'

              : '/'
        )}

        className="agri-desktop-brand"

        aria-label="IFAMES Home"
      >

        <BrandLockup variant="side"/>

      </a>

      {/* USER PROFILE */}

      {name && (

        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-[#f2f8ee] p-3">

          <Avatar
            name={name}
            size={44}
            src={imgUrl(
              farmer?.photoUrl
            )}
          />

          <div className="min-w-0">

            <p className="truncate text-sm font-extrabold">

              {name}

            </p>

            <p className="tabular truncate text-sm text-muted">

              {member

                ? 'Administrator'

                : farmer!.farmerId

              }

            </p>

          </div>

        </div>

      )}

      {/* SCROLLABLE NAVIGATION */}

      <div className="ifames-sidebar-scroll">

        <NavList path={path}/>

      </div>

      {/* FIXED SIDEBAR FOOTER */}

      <div className="ifames-sidebar-footer">

        {(member || farmer) && (

          <LogoutButton/>

        )}

        {/* SAVVYAN LOGO BELOW LOGOUT */}

        <PoweredBy placement="sidebar"/>

      </div>

    </aside>

  )

}

// ==========================================
// MOBILE SIDEBAR
// ==========================================

export default function Sidebar({
  open,
  onClose,
  path
}: {
  open: boolean
  onClose: () => void
  path: string
}) {

  const {
    member,
    farmer
  } = useAuth()

  const closeBtn =
    useRef<HTMLButtonElement>(null)

  const name =
    member?.fullName ??
    farmer?.fullName

  // ========================================
  // MOBILE SWIPE NAVIGATION
  // ========================================

  const touch = useRef<{

    x: number

    y: number

    moving: boolean

  } | null>(null)

  const [drag, setDrag] =
    useState<number | null>(null)

  // Touch start

  const onTouchStart = (
    e: TouchEvent
  ) => {

    touch.current = {

      x: e.touches[0].clientX,

      y: e.touches[0].clientY,

      moving: false

    }

  }

  // Touch move

  const onTouchMove = (
    e: TouchEvent
  ) => {

    const t = touch.current

    if (!t) return

    const dx =
      e.touches[0].clientX - t.x

    const dy =
      e.touches[0].clientY - t.y

    if (!t.moving) {

      if (

        Math.abs(dx) < 8 ||

        Math.abs(dx) < Math.abs(dy)

      ) return

      t.moving = true

    }

    setDrag(
      Math.min(0, dx)
    )

  }

  // Touch end

  const onTouchEnd = () => {

    const t = touch.current

    touch.current = null

    if (

      t?.moving &&

      drag !== null &&

      drag < -70

    ) {

      onClose()

    }

    setDrag(null)

  }

  // Close mobile sidebar with Escape

  useEffect(() => {

    if (!open) return

    const onKey = (
      e: KeyboardEvent
    ) => {

      if (e.key === 'Escape') {

        onClose()

      }

    }

    document.addEventListener(
      'keydown',
      onKey
    )

    closeBtn.current?.focus()

    return () => {

      document.removeEventListener(
        'keydown',
        onKey
      )

    }

  }, [open, onClose])

  // ========================================
  // MOBILE SIDEBAR LAYOUT
  // ========================================

  return (

    <>

      {/* BACKGROUND OVERLAY */}

      <div
        onClick={onClose}
        aria-hidden="true"

        style={
          drag !== null

            ? {

                opacity: Math.max(
                  0,
                  1 + drag / 340
                ),

                transition: 'none'

              }

            : undefined
        }

        className={`fixed inset-0 z-40 bg-[#102a21]/60 backdrop-blur-[2px] transition-opacity duration-300 ${

          open

            ? 'opacity-100'

            : 'pointer-events-none opacity-0'

        }`}
      />

      {/* MOBILE DRAWER */}

      <aside
        id="sidebar"
        aria-label="Site menu"
        aria-hidden={!open}
        inert={!open}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}

        style={
          drag !== null

            ? {

                transform:
                  `translateX(${drag}px)`,

                transition: 'none'

              }

            : undefined
        }

        className={`fixed inset-y-0 left-0 z-50 flex w-[min(340px,86vw)] touch-pan-y flex-col overflow-y-auto rounded-r-3xl bg-[#fdfefb] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${

          open

            ? 'translate-x-0 shadow-2xl'

            : '-translate-x-full'

        }`}
      >

        {/* EXISTING AGRICULTURAL HEADER */}

        <div className="agri-sidebar-hero safe-t relative isolate shrink-0 overflow-hidden">

          <Photo
            src={assets + 'field.jpg'}
            className="absolute inset-0 -z-20 h-full w-full"
          />

          <div className="agri-sidebar-shade"/>

          {/* CLOSE MENU */}

          <button
            ref={closeBtn}
            onClick={onClose}
            aria-label="Close menu"
            className="absolute top-5 right-3 z-10 grid size-11 place-items-center rounded-xl bg-white text-forest"
          >

            <Icon
              name="close"
              size={22}
            />

          </button>

          {/* IFAMES WORDMARK */}

          <div className="agri-drawer-brand">

            <BrandLockup variant="side"/>

          </div>

          {/* PROFILE INFORMATION */}

          <div className="agri-drawer-profile px-5 pb-5">

            {name ? (

              <>

                <Avatar
                  name={name}
                  size={64}
                  src={imgUrl(
                    farmer?.photoUrl
                  )}
                />

                <p className="mt-3 truncate text-lg font-extrabold">

                  {name}

                </p>

                <p className="tabular truncate text-sm">

                  {member

                    ? member.email

                    : farmer!.farmerId

                  }

                </p>

              </>

            ) : null}

          </div>

        </div>

        {/* MOBILE SCROLLABLE NAVIGATION */}

        <div className="ifames-sidebar-scroll flex-1 p-3">

          <NavList
            path={path}
            onNavigate={onClose}
          />

        </div>

        {/* MOBILE SIDEBAR FOOTER */}

        <div className="ifames-sidebar-footer safe-b p-3 pt-0">

          {(member || farmer) && (

            <LogoutButton
              onDone={onClose}
            />

          )}

          {/* PARTNER LOGO BELOW LOGOUT */}

          <PoweredBy placement="sidebar"/>

        </div>

      </aside>

    </>

  )

}