import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export type Member = {
  id: number
  fullName: string
  email: string
  staffRole?: string
}

export type Farmer = {
  farmerId: string
  fullName: string
  mobile: string
  email: string
  dateOfBirth: string
  gender: string
  country: string
  state: string
  district: string
  city: string
  taluk: string
  village: string
  address: string
  landHolding: number
  primaryCrop: string
  registeredAt: string
  photoUrl?: string | null
}

export type Option = {
  name: string
  code?: string
}

export type Group = {
  name: string
  count: number
  state?: string
}

const API_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? ''
).replace(/\/+$/, '')

const TOKEN_KEY = 'harvest_token'

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export const setToken = (t: string | null) => {
  try {
    t
      ? localStorage.setItem(TOKEN_KEY, t)
      : localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export const imgUrl = (p?: string | null) =>
  p
    ? (/^(https?:|data:|blob:)/.test(p) ? p : API_BASE + p)
    : undefined

const toBase64 = (blob: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader()

  r.onload = () => ok(String(r.result).split(',')[1] ?? '')
  r.onerror = () => fail(new Error('Could not read the file.'))

  r.readAsDataURL(blob)
})

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

async function send(
  path: string,
  init: RequestInit = {},
  timeout = 20000
): Promise<Response> {
  const token = getToken()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)

  let res: Response

  try {
    res = await fetch(API_BASE + '/api' + path, {
      ...init,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError(
      Capacitor.isNativePlatform()
        ? `Cannot reach the server at ${API_BASE || '(no VITE_API_URL set)'}. Check the URL in .env.mobile, that the backend is running and that the phone can reach your PC.`
        : 'Cannot reach the server. Make sure the backend is running.',
      0
    )
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))

    if (res.status === 401 && token) {
      setToken(null)
      window.dispatchEvent(new Event('harvest-logout'))
    }

    throw new ApiError(body.error || 'Request failed.', res.status)
  }

  return res
}

export const api = {
  get: async <T,>(path: string): Promise<T> =>
    (await send(path)).json(),

  post: async <T,>(
    path: string,
    body: unknown,
    timeout = 20000
  ): Promise<T> =>
    (await send(path, {
      method: 'POST',
      body: JSON.stringify(body)
    }, timeout)).json(),

  put: async <T,>(path: string, body: unknown): Promise<T> =>
    (await send(path, {
      method: 'PUT',
      body: JSON.stringify(body)
    })).json(),

  delete: async <T,>(path: string): Promise<T> =>
    (await send(path, { method: 'DELETE' })).json(),

  async download(path: string, filename: string) {
    const res = await send(path)

    if (Capacitor.isNativePlatform()) {
      const file = await Filesystem.writeFile({
        path: filename,
        data: await res.text(),
        directory: Directory.Cache,
        encoding: Encoding.UTF8
      })

      try {
        await Share.share({
          title: filename,
          url: file.uri,
          dialogTitle: 'Save or share CSV'
        })
      } catch (e) {
        if (!/cancel/i.test(String((e as Error).message))) throw e
      }

      return
    }

    const url = URL.createObjectURL(await res.blob())

    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: filename
    })

    document.body.appendChild(a)
    a.click()
    a.remove()

    URL.revokeObjectURL(url)
  },

  async openFile(
    path: string,
    filename: string,
    mode: 'view' | 'download' = 'view'
  ) {
    const blob = await (await send(path)).blob()

    if (Capacitor.isNativePlatform()) {
      const file = await Filesystem.writeFile({
        path: filename.replace(/[^\w.\- ]+/g, '_'),
        data: await toBase64(blob),
        directory: Directory.Cache
      })

      try {
        await Share.share({
          title: filename,
          url: file.uri,
          dialogTitle: 'Open or save document'
        })
      } catch (e) {
        if (!/cancel/i.test(String((e as Error).message))) throw e
      }

      return
    }

    const url = URL.createObjectURL(blob)

    if (mode === 'view' && window.open(url, '_blank')) {
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      return
    }

    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: filename
    })

    document.body.appendChild(a)
    a.click()
    a.remove()

    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
}