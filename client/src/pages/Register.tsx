import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode
} from 'react'

import {
  api,
  ApiError,
  type Option
} from '../api'

import { useAuth } from '../auth'

import {
  go,
  href
} from '../router'

import {
  Alert,
  Combobox,
  Field,
  Icon,
  IconField,
  inputStyle,
  primary,
  secondary,
  SelectBox
} from '../ui'

import {
  Brand,
  PoweredBy
} from '../brand'

// ==========================================
// SHARED BACK BUTTON
// ==========================================

const Back = ({
  to,
  children
}: {
  to: string
  children: ReactNode
}) => (

  <a
    href={href(to)}
    className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-forest hover:underline"
  >

    <Icon name="back" size={18}/>

    {children}

  </a>

)

// ==========================================
// REGISTRATION ROLE SELECTION
// ==========================================

export function RegisterChoice() {

  return (

    <>

      <section className="m-auto w-full max-w-[420px]">

        <Back to="/">

          Back to Home

        </Back>

        <div className="flex justify-center">

          <Brand size={60}/>

        </div>

        <h1 className="mt-5 text-center text-[28px] leading-tight font-extrabold tracking-tight text-forest">

          Register

        </h1>

        <div className="mt-6 grid gap-3.5">

          <a
            href={href('/register/farmer')}
            className={`${primary} !min-h-14 text-base`}
          >

            <Icon name="sprout"/>

            Register as Farmer

          </a>

          <a
            href={href('/register/admin')}
            className={`${secondary} !min-h-14 text-base`}
          >

            <Icon name="users"/>

            Register as Admin

          </a>

        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink">

          Already have an account?

          <a
            href={href('/login')}
            className="inline-flex min-h-11 items-center rounded-md font-extrabold text-forest hover:underline"
          >

            Login

          </a>

        </div>

      </section>

      {/* LOGO OUTSIDE THE REGISTRATION CARD */}

      <PoweredBy placement="outside"/>

    </>

  )

}

// ==========================================
// LOCATION TYPES
// ==========================================

type Loc = {
  name: string
  code?: string
}

const blank: Loc = {
  name: ''
}

// ==========================================
// FARMER REGISTRATION
// ==========================================

export function FarmerRegister() {

  const {
    member,
    farmerLogin
  } = useAuth()

  const [country, setCountry] =
    useState<Loc>(blank)

  const [state, setState] =
    useState<Loc>(blank)

  const [district, setDistrict] =
    useState('')

  const [countries, setCountries] =
    useState<Option[]>([])

  const [states, setStates] =
    useState<Option[]>([])

  const [districts, setDistricts] =
    useState<Option[]>([])

  const [loading, setLoading] =
    useState({
      states: false,
      districts: false
    })

  const [error, setError] =
    useState('')

  const [busy, setBusy] =
    useState(false)

  // ========================================
  // LOAD COUNTRIES
  // ========================================

  useEffect(() => {

    api
      .get<Option[]>('/locations/countries')
      .then(setCountries)
      .catch(() => {})

  }, [])

  // ========================================
  // LOAD STATES
  // ========================================

  useEffect(() => {

    setStates([])
    setDistricts([])

    if (!country.code) return

    let live = true

    setLoading(l => ({
      ...l,
      states: true
    }))

    api
      .get<Option[]>(
        `/locations/states?country=${country.code}`
      )
      .then(r => live && setStates(r))
      .catch(() => {})
      .finally(() => {

        if (live) {

          setLoading(l => ({
            ...l,
            states: false
          }))

        }

      })

    return () => {
      live = false
    }

  }, [country.code])

  // ========================================
  // LOAD DISTRICTS
  // ========================================

  useEffect(() => {

    setDistricts([])

    if (!country.code || !state.code) {
      return
    }

    let live = true

    setLoading(l => ({
      ...l,
      districts: true
    }))

    api
      .get<string[]>(
        `/locations/districts?country=${country.code}&state=${state.code}`
      )
      .then(r => {

        if (live) {

          setDistricts(
            r.map(name => ({ name }))
          )

        }

      })
      .catch(() => {})
      .finally(() => {

        if (live) {

          setLoading(l => ({
            ...l,
            districts: false
          }))

        }

      })

    return () => {
      live = false
    }

  }, [country.code, state.code])

  // ========================================
  // FARMER REGISTRATION SUBMISSION
  // ========================================

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {

    e.preventDefault()

    const f = new FormData(
      e.currentTarget
    )

    const text = (k: string) =>
      String(f.get(k) ?? '')

    setBusy(true)
    setError('')

    try {

      const { farmerId } =
        await api.post<{
          farmerId: string
        }>('/farmers', {

          fullName: text('fullName'),

          mobile: text('mobile'),

          email: text('email'),

          dateOfBirth: text('dateOfBirth'),

          gender: text('gender'),

          country: country.name,

          state: state.name,

          district,

          city: text('city'),

          address: text('address'),

          landHolding: text('landHolding'),

          primaryCrop: text('primaryCrop')

        })

      // Automatically login newly registered farmers.
      // Preserve an existing administrator session.

      if (!member) {

        await farmerLogin(
          farmerId,
          text('mobile')
        ).catch(() => {})

      }

      go('/success/' + farmerId)

    } catch (err) {

      setError(

        err instanceof ApiError

          ? err.message

          : 'Something went wrong.'

      )

      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: 'smooth'
      })

    } finally {

      setBusy(false)

    }

  }

  // ========================================
  // FORM STYLING
  // ========================================

  const today =
    new Date()
      .toISOString()
      .slice(0, 10)

  const group =
    'agri-fieldset min-w-0 rounded-2xl border border-line bg-white p-4 shadow-[0_2px_6px_#193a1810] sm:p-6'

  const legend =
    'agri-legend rounded-lg bg-[#e3f4e4] px-3 py-1 text-base font-extrabold text-forest'

  const grid =
    'grid gap-x-5 gap-y-4 md:grid-cols-2'

  const text = (
    id: string,
    label: string,
    ph: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (

    <Field
      label={label}
      htmlFor={id}
    >

      <input
        id={id}
        name={id}
        required
        placeholder={ph}
        className={inputStyle}
        {...extra}
      />

    </Field>

  )

  // ========================================
  // FARMER REGISTRATION FORM
  // ========================================

  return (

    <section className="mx-auto w-full max-w-[920px]">

      <Back to="/register">

        Back to Role Selection

      </Back>

      <Brand size={56}/>

      <h1 className="mt-5 text-[28px] leading-tight font-extrabold tracking-tight text-forest sm:text-[32px]">

        Farmer Registration

      </h1>

      <p className="mt-3 max-w-[560px] text-base leading-relaxed text-muted">

        Enter the personal, location and farm details
        to complete the form. A unique Farmer ID is
        created when you submit.

      </p>

      <form
        onSubmit={submit}
        className="agri-registration-grid mt-7 space-y-4"
      >

        {/* ==================================
            PERSONAL INFORMATION
            ================================== */}

        <fieldset className={group}>

          <legend className={legend}>

            Personal Information

          </legend>

          <div className={grid}>

            {text(
              'fullName',
              'Full Name',
              'Enter your full name',
              {
                autoComplete: 'name'
              }
            )}

            {text(
              'mobile',
              'Mobile Number',
              'Enter your mobile number',
              {
                type: 'tel',
                autoComplete: 'tel',
                pattern: '\\+?[0-9][0-9\\s\\-]{6,17}',
                title: 'Digits only, 7 to 15 numbers. A leading + is allowed.'
              }
            )}

            {text(
              'email',
              'Email',
              'you@example.com',
              {
                type: 'email',
                autoComplete: 'email'
              }
            )}

            {text(
              'dateOfBirth',
              'Date of Birth',
              '',
              {
                type: 'date',
                max: today
              }
            )}

            <Field
              label="Gender"
              htmlFor="gender"
            >

              <SelectBox
                id="gender"
                name="gender"
                required
                defaultValue=""
                placeholder="Select gender"
                items={[
                  'Female',
                  'Male',
                  'Other',
                  'Prefer not to say'
                ]}
              />

            </Field>

          </div>

        </fieldset>

        {/* ==================================
            LOCATION AND ADDRESS
            ================================== */}

        <fieldset className={group}>

          <legend className={legend}>

            Location &amp; address

          </legend>

          <div className={grid}>

            <Field
              label="Country"
              htmlFor="country"
            >

              <Combobox
                id="country"
                value={country.name}
                options={countries}
                placeholder="Search or type a country"
                onChange={(name, code) => {

                  setCountry({
                    name,
                    code
                  })

                  setState(blank)

                  setDistrict('')

                }}
              />

            </Field>

            <Field
              label="State"
              htmlFor="state"
              hint={
                country.name &&
                !loading.states &&
                states.length === 0

                  ? 'No state list for this country. Type the state name.'

                  : undefined
              }
            >

              <Combobox
                id="state"
                value={state.name}
                options={states}
                loading={loading.states}
                disabled={!country.name}
                placeholder={

                  country.name

                    ? 'Search or type a state'

                    : 'Select a country first'

                }
                onChange={(name, code) => {

                  setState({
                    name,
                    code
                  })

                  setDistrict('')

                }}
              />

            </Field>

            <Field
              label="District"
              htmlFor="district"
              hint={

                state.name &&
                !loading.districts &&
                districts.length === 0

                  ? 'No district list available. Type the district name.'

                  : undefined

              }
            >

              <Combobox
                id="district"
                value={district}
                options={districts}
                loading={loading.districts}
                disabled={!state.name}
                placeholder={

                  state.name

                    ? 'Search or type a district'

                    : 'Select a state first'

                }
                onChange={
                  name => setDistrict(name)
                }
              />

            </Field>

            {text(
              'city',
              'City',
              'Enter your city',
              {
                autoComplete: 'address-level2'
              }
            )}

            <Field
              label="Address"
              htmlFor="address"
              full
            >

              <textarea
                id="address"
                name="address"
                required
                rows={3}
                placeholder="Enter your street address"
                autoComplete="street-address"
                className={`${inputStyle} resize-y`}
              />

            </Field>

          </div>

        </fieldset>

        {/* ==================================
            FARM DETAILS
            ================================== */}

        <fieldset className={group}>

          <legend className={legend}>

            Farm Details

          </legend>

          <div className={grid}>

            {text(
              'landHolding',
              'Land Holding (acres)',
              'e.g. 2.5',
              {
                type: 'number',
                min: 0,
                step: 'any'
              }
            )}

            {text(
              'primaryCrop',
              'Primary Crop',
              'e.g. Rice'
            )}

          </div>

        </fieldset>

        {error && (

          <Alert>

            {error}

          </Alert>

        )}

        <div className="flex flex-wrap items-center gap-4">

          <button
            type="submit"
            disabled={busy}
            className={primary}
          >

            {busy

              ? 'Submitting…'

              : 'Submit Registration'

            }

            <Icon name="arrow" size={17}/>

          </button>

          <a
            href={href('/')}
            className={secondary}
          >

            Cancel

          </a>

        </div>

      </form>

      <PoweredBy placement="card"/>

    </section>

  )

}

// ==========================================
// FARMER REGISTRATION SUCCESS
// ==========================================

export function FarmerSuccess({
  id
}: {
  id: string
}) {

  const {
    farmer,
    member
  } = useAuth()

  const signedIn =
    farmer?.farmerId === id

  return (

    <section className="m-auto w-full max-w-[600px] text-center">

      <Brand size={56}/>

      <span className="mx-auto mb-5 grid size-16 animate-pop place-items-center rounded-full bg-gradient-to-br from-[#0b772e] to-[#073c22] text-white shadow-lg">

        <Icon name="check" size={32}/>

      </span>

      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-forest sm:text-[32px]">

        Registration Successful

      </h1>

      <p className="mx-auto mt-3 max-w-[440px] text-base leading-relaxed text-muted">

        The farmer has been registered. Please note
        down the Farmer ID below.

      </p>

      <div className="mt-7 rounded-2xl border border-[#cbe8cc] bg-[#e9f5e8] px-6 py-7">

        <p className="text-sm font-semibold text-muted">

          Your Farmer ID

        </p>

        <p
          className="tabular mt-2 text-[clamp(36px,4vw,52px)] leading-none font-bold tracking-[.04em] text-pine"
          aria-label={`Farmer ID ${id}`}
        >

          {id}

        </p>

      </div>

      {signedIn && (

        <p className="mx-auto mt-6 max-w-[440px] text-sm leading-relaxed text-muted">

          Next, add the details of your Land and the
          crops you grow on it.

        </p>

      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">

        {signedIn ? (

          <a
            href={href('/farmer')}
            className={primary}
          >

            Add Land details

            <Icon name="arrow" size={17}/>

          </a>

        ) : (

          <a
            href={href('/register/farmer')}
            className={primary}
          >

            Register another farmer

            <Icon name="arrow" size={17}/>

          </a>

        )}

        <a
          href={href(
            member
              ? '/dashboard'
              : '/'
          )}
          className={secondary}
        >

          {member

            ? 'Back to dashboard'

            : 'Back to home'

          }

        </a>

      </div>

      {!signedIn && !member && (

        <p className="mx-auto mt-5 max-w-[440px] text-sm leading-relaxed text-muted">

          To add Land details later, use{' '}

          <a
            href={href('/login/farmer')}
            className="font-bold text-pine hover:underline"
          >

            Farmer Login

          </a>

          {' '}with this Farmer ID and your mobile number.

        </p>

      )}

      <PoweredBy placement="card"/>

    </section>

  )

}

// ==========================================
// ADMIN REGISTRATION
// ==========================================

export function MemberRegister() {

  const { register } = useAuth()

  const [error, setError] =
    useState('')

  const [busy, setBusy] =
    useState(false)

  const [pending, setPending] =
    useState(false)

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {

    e.preventDefault()

    const f = new FormData(
      e.currentTarget
    )

    if (
      f.get('password') !== f.get('confirm')
    ) {

      setError(
        'Passwords do not match.'
      )

      return

    }

    setBusy(true)
    setError('')

    try {

      const active = await register(

        String(f.get('fullName')),

        String(f.get('email')),

        String(f.get('password'))

      )

      if (active) {

        go('/dashboard')

      } else {

        setPending(true)

      }

    } catch (err) {

      setError(
        (err as Error).message
      )

    } finally {

      setBusy(false)

    }

  }

  return (

    <section className="m-auto w-full max-w-[520px]">

      <Back to="/register">

        Back to Role Selection

      </Back>

      <Brand size={56}/>

      {/* ADMIN REGISTRATION TITLE ONLY */}

      <div className="mb-5 text-center">

        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-forest">

          Admin Registration

        </h1>

      </div>

      {pending ? (

        <p
          role="status"
          className="rounded-xl bg-mint p-4 text-forest"
        >

          Account registered successfully.
          An administrator must assign your staff
          role before you can sign in.

        </p>

      ) : (

        <form
          onSubmit={submit}
          className="grid gap-2.5"
        >

          <IconField
            id="fullName"
            name="fullName"
            label="Full Name"
            icon="member"
            required
            autoComplete="name"
            placeholder="Full name"
          />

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
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            placeholder="Password (min 8 characters)"
          />

          <IconField
            id="confirm"
            name="confirm"
            label="Confirm Password"
            icon="lock"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Confirm password"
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

              ? 'Creating Account…'

              : 'Register Account'

            }

            <Icon name="arrow" size={17}/>

          </button>

        </form>

      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink">

        Already have an account?

        <a
          href={href('/login')}
          className="inline-flex min-h-11 items-center rounded-md font-extrabold text-forest hover:underline"
        >

          Login

        </a>

      </div>

      <PoweredBy placement="card"/>

    </section>

  )

}