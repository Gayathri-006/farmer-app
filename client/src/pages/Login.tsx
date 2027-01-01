import {
  useEffect,
  useState,
  type FormEvent
} from 'react'

import { useAuth } from '../auth'
import { go, href } from '../router'

import {
  Alert,
  Icon,
  IconField,
  primary
} from '../ui'

import {
  Brand,
  PoweredBy
} from '../brand'

export default function Login() {

  const {
    member,
    login
  } = useAuth()

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {

    if (member) {
      go('/dashboard')
    }

  }, [member])

  // ========================================
  // EXISTING ADMIN LOGIN FUNCTION
  // ========================================

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {

    e.preventDefault()

    const f = new FormData(
      e.currentTarget
    )

    setBusy(true)
    setError('')

    try {

      await login(
        String(f.get('email')),
        String(f.get('password'))
      )

      go('/dashboard')

    } catch (err) {

      setError(
        (err as Error).message
      )

    } finally {

      setBusy(false)

    }

  }

  return (

    <section className="agri-auth-form m-auto w-full max-w-[520px]">

      {/* BACK BUTTON */}

      <a
        href={href('/')}
        className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-forest hover:underline"
      >

        <Icon name="back" size={18}/>

        Back to home

      </a>

      {/* IFAMES LOGO */}

      <Brand size={56}/>

      {/* PAGE TITLE */}

      <div className="mt-4 text-center">

        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-forest">

          Admin Login

        </h1>

      </div>

      {/* LOGIN FORM */}

      <form
        onSubmit={submit}
        className="mt-6 grid gap-3"
      >

        <IconField
          id="email"
          name="email"
          label="Email"
          icon="member"
          type="email"
          required
          autoComplete="email"
          placeholder="Email address"
        />

        <IconField
          id="password"
          name="password"
          label="Password"
          icon="lock"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Password"
        />

        {error && (

          <Alert>{error}</Alert>

        )}

        <button
          type="submit"
          disabled={busy}
          className={`${primary} mt-1`}
        >

          {busy
            ? 'Signing in…'
            : 'Login'}

          <Icon name="arrow" size={17}/>

        </button>

      </form>

      {/* ADMIN REGISTRATION */}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink">

        Need an admin account?

        <a
          href={href('/register/admin')}
          className="inline-flex min-h-11 items-center rounded-md font-extrabold text-forest hover:underline"
        >

          Register as Admin

        </a>

      </div>

      {/* FARMER LOGIN */}

      <div className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink">

        Are you a farmer?

        <a
          href={href('/login/farmer')}
          className="inline-flex min-h-11 items-center rounded-md font-extrabold text-forest hover:underline"
        >

          Farmer Login

        </a>

      </div>

      {/* PARTNER LOGO AT BOTTOM OF CARD */}

      <PoweredBy placement="card"/>

    </section>

  )

}