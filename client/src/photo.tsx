import { useState, type ChangeEvent } from 'react'
import { api, ApiError, imgUrl } from './api'
import { Avatar } from './brand'
import { Icon, secondary } from './ui'

/** Shrinks a photo taken on the phone to a small JPEG (text) before it is sent to the server. */
export async function resizeImage(file: File, max = 1280, quality = 0.82): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => fail(new Error('That photo could not be read. Try a JPEG or PNG.'))
      i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally { URL.revokeObjectURL(url) }
}

const msg = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong.')

/** A "choose photo" box for forms. `value` is what is shown; onChange gets a new photo (or null = removed). */
export function PhotoPicker({ label, hint, value, onChange }: { label: string; hint?: string; value: string | null; onChange: (dataUrl: string | null) => void }) {
  const [error, setError] = useState('')
  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    try { onChange(await resizeImage(file)) } catch (err) { setError(msg(err)) }
  }
  return <div>
    <span className="mb-1.5 block text-sm font-bold">{label}</span>
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-[#9fc7a4] bg-[#f1f8ec] p-3">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-green">
        {value ? <img src={value} alt="Selected land photo" className="size-full object-cover"/> : <Icon name="camera" size={30}/>}
      </div>
      <div className="min-w-0 flex-1">
        {hint && <p className="mb-2.5 text-sm text-muted">{hint}</p>}
        <div className="flex flex-wrap gap-2">
          <label className={`${secondary} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2`}>
            <input type="file" accept="image/*" onChange={pick} className="sr-only"/>
            <Icon name="camera" size={17}/>{value ? 'Change photo' : 'Add photo'}
          </label>
          {value && <button type="button" onClick={() => { setError(''); onChange(null) }} className={`${secondary} !text-[#8a2f21]`}><Icon name="trash" size={17}/>Remove</button>}
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#982125]">{error}</p>}
      </div>
    </div>
  </div>
}

/** The farmer's round profile picture with a camera button. Saves to the server straight away. */
export function ProfilePhoto({ name, photoUrl, onChange }: { name: string; photoUrl: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const shown = imgUrl(photoUrl) ?? null

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setError('')
    try {
      const image = await resizeImage(file, 640)
      onChange((await api.put<{ photoUrl: string }>('/my/profile/photo', { image })).photoUrl)
    } catch (err) { setError(msg(err)) } finally { setBusy(false) }
  }
  async function remove() {
    setBusy(true); setError('')
    try { await api.delete('/my/profile/photo'); onChange(null) } catch (err) { setError(msg(err)) } finally { setBusy(false) }
  }

  return <div className="flex flex-col items-center gap-1.5">
    <div className="relative">
      <div className={busy ? 'opacity-60' : ''}><Avatar name={name} size={84} src={shown}/></div>
      <label className="absolute -right-1 -bottom-1 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-white bg-green text-white shadow-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2" title={photoUrl ? 'Change photo' : 'Add photo'}>
        <input type="file" accept="image/*" onChange={pick} disabled={busy} className="sr-only" aria-label={photoUrl ? 'Change profile photo' : 'Add profile photo'}/>
        <Icon name="camera" size={17}/>
      </label>
    </div>
    {photoUrl && <button type="button" onClick={remove} disabled={busy} className="inline-flex min-h-8 items-center text-xs font-bold text-[#cdeec0] underline">Remove photo</button>}
    {error && <p role="alert" className="max-w-40 rounded-md bg-[#fff0ef] px-2 py-1 text-center text-xs font-semibold text-[#982125]">{error}</p>}
  </div>
}
