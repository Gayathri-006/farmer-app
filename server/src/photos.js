import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
/** Uploaded photos are saved here (server/uploads) and served at /api/uploads/<file>. */
export const uploadsDir = path.join(here, '..', 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

export const URL_PREFIX = '/api/uploads/'
const MAX_BYTES = 3 * 1024 * 1024

// type → [file extension, check that the file really starts like that image type]
const TYPES = {
  'image/jpeg': ['jpg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  'image/png': ['png', b => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))],
  'image/webp': ['webp', b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'],
}

/** Saves a "data:image/...;base64,..." string as a file. Returns { path } or { error }. */
export function saveImage(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === 'string' ? dataUrl : '')
  if (!m) return { error: 'Please choose a JPEG, PNG or WebP photo.' }
  const bytes = Buffer.from(m[2], 'base64')
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return { error: 'The photo is too large. Please choose one under 3 MB.' }
  const [ext, looksRight] = TYPES[m[1]]
  if (!looksRight(bytes)) return { error: 'That file is not a valid image.' }
  const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`   // unguessable file name
  fs.writeFileSync(path.join(uploadsDir, name), bytes)
  return { path: URL_PREFIX + name }
}

/** Removes a previously saved photo (ignored if it is not one of ours). */
export function deleteImage(urlPath) {
  if (typeof urlPath !== 'string' || !urlPath.startsWith(URL_PREFIX)) return
  fs.unlink(path.join(uploadsDir, path.basename(urlPath)), () => {})
}
