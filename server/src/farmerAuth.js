import { Router } from 'express'
import { pool } from './db.js'
import { requireOperations, signFarmerToken } from './auth.js'

const router = Router()
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next)
const digits = v => (typeof v === 'string' ? v.replace(/\D/g, '') : '')

// Very small brute-force guard: 5 wrong tries per Farmer ID + IP in 15 minutes.
const attempts = new Map()
const WINDOW = 15 * 60 * 1000
const tooMany = key => {
  const list = (attempts.get(key) || []).filter(t => Date.now() - t < WINDOW)
  attempts.set(key, list)
  return list.length >= 5
}

const farmerSession = f => ({
  farmerId: f.farmer_id, fullName: f.full_name, mobile: f.mobile,
  village: f.village, district: f.district, state: f.state, primaryCrop: f.primary_crop, photoUrl: f.photo_path || null,
})

/** Farmers sign in with their Farmer ID and the mobile number they registered with. */
router.post('/farmer-auth/login', wrap(async (req, res) => {
  const farmerId = String(req.body?.farmerId || '').trim().toUpperCase()
  const mobile = digits(req.body?.mobile)
  const key = `${req.ip}:${farmerId}`
  if (tooMany(key)) return res.status(429).json({ error: 'Too many attempts. Please try again in 15 minutes.' })

  const { rows } = await pool.query('SELECT * FROM farmers WHERE farmer_id = $1', [farmerId])
  if (!rows[0] || mobile.length < 7 || digits(rows[0].mobile) !== mobile) {
    attempts.set(key, [...(attempts.get(key) || []), Date.now()])
    return res.status(401).json({ error: 'Farmer ID and mobile number do not match.' })
  }
  attempts.delete(key)
  res.json({ token: signFarmerToken(rows[0]), farmer: farmerSession(rows[0]) })
}))

/** Who am I? Works for both members and farmers. */
router.get('/session', requireOperations, (req, res) => {
  if (req.farmer) return res.json({ role: 'farmer', farmer: farmerSession(req.farmer) })
  res.json({ role: 'member', member: { id: req.member.id, fullName: req.member.full_name, email: req.member.email, staffRole: req.member.staff_role } })
})

export default router