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

export default function FarmerLogin() {

  const {
    farmer,
    farmerLogin
  } = useAuth()

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {

    if (farmer) {
      go('/farmer')
    }

  }, [farmer])

  // ========================================
  // EXISTING FARMER AUTHENTICATION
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

      await farmerLogin(
        String(f.get('farmerId')),
        String(f.get('mobile'))
      )

      go('/farmer')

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
        href={href('/login')}
        className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-forest hover:underline"
      >

        <Icon name="back" size={18}/>

        Back to admin login

      </a>

      {/* IFAMES LOGO */}

      <Brand size={56}/>

      {/* PAGE TITLE */}

      <div className="mt-4 text-center">

        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-forest">

          Farmer Login

        </h1>

      </div>

      {/* FARMER LOGIN FORM */}

      <form
        onSubmit={submit}
        className="mt-6 grid gap-3"
      >

        <IconField
          id="farmerId"
          name="farmerId"
          label="Farmer ID"
          icon="member"
          required
          autoComplete="username"
          placeholder="Farmer ID, e.g. FRM-000001"
          className="uppercase placeholder:normal-case"
        />

        <IconField
          id="mobile"
          name="mobile"
          label="Registered Mobile Number"
          icon="lock"
          type="tel"
          required
          autoComplete="tel"
          placeholder="Registered mobile number"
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

      {/* FARMER REGISTRATION LINK */}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink">

        New farmer?

        <a
          href={href('/register/farmer')}
          className="inline-flex min-h-11 items-center rounded-md font-extrabold text-forest hover:underline"
        >

          Register as Farmer

        </a>

      </div>

      {/* PARTNER LOGO AT BOTTOM OF CARD */}

      <PoweredBy placement="card"/>

    </section>

  )

}