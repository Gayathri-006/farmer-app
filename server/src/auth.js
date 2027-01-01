import jwt from 'jsonwebtoken'
import { pool } from './db.js'

if(process.env.NODE_ENV==='production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length<32)) throw new Error('Set JWT_SECRET to a strong private secret before deploying.')
const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me'
if (!process.env.JWT_SECRET) console.warn('⚠  JWT_SECRET is not set. Using an insecure development secret.')

/** Member token (office staff). */
export const signToken = member => jwt.sign({ sub: member.id, role: 'member' }, SECRET, { expiresIn: '8h' })
/** Farmer token: lets a farmer manage only their own land and crop records. */
export const signFarmerToken = farmer => jwt.sign({ sub: farmer.farmer_id, role: 'farmer' }, SECRET, { expiresIn: '7d' })

function readToken(req) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return null
  try { return jwt.verify(token, SECRET) } catch { return false }
}

// Tokens made before farmers existed have no "role"; they are member tokens.
const roleOf = payload => payload.role || 'member'

async function loadMember(id) {
  const { rows } = await pool.query('SELECT id, full_name, email, staff_role FROM members WHERE id = $1 AND staff_role <> \'pending\'', [id])
  return rows[0]
}
async function loadFarmer(farmerId) {
  const { rows } = await pool.query('SELECT * FROM farmers WHERE farmer_id = $1', [farmerId])
  return rows[0]
}

function guard(allowed, staffAllowed = false) {
  return async (req, res, next) => {
    try {
      const payload = readToken(req)
      if (payload === null) return res.status(401).json({ error: 'Please log in.' })
      if (payload === false) return res.status(401).json({ error: 'Session expired. Please log in again.' })
      const role = roleOf(payload)
      if (!allowed.includes(role)) return res.status(403).json({ error: role === 'farmer' ? 'This page is for administrators only.' : 'This page is for farmers only.' })
      if (role === 'member') {
        req.member = await loadMember(payload.sub)
        if (!req.member) return res.status(401).json({ error: 'Account not found or awaiting approval.' })
        if (!staffAllowed && req.member.staff_role !== 'administrator') return res.status(403).json({ error: 'Administrator access required.' })
      } else {
        req.farmer = await loadFarmer(payload.sub)
        if (!req.farmer) return res.status(401).json({ error: 'Account not found.' })
      }
      next()
    } catch (e) { next(e) }
  }
}

export const requireMember = guard(['member'])
export const requireFarmer = guard(['farmer'])
export const requireAny = guard(['member', 'farmer'])
export const requireOperations = guard(['member','farmer'], true)
