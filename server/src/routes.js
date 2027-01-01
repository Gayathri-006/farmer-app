import { Router } from 'express'
import bcrypt from 'bcryptjs'

import { pool } from './db.js'

import {
  requireMember,
  signToken
} from './auth.js'

import {
  getCountries,
  getStates,
  getDistricts
} from './locations.js'

import { toCsv } from './csv.js'

const router = Router()

const wrap = fn => (req, res, next) =>
  fn(req, res, next).catch(next)

const str = v =>
  typeof v === 'string'
    ? v.trim().replace(/\s+/g, ' ')
    : ''

// ==========================================
// LOCATION APIS
// ==========================================

router.get('/locations/countries', (_req, res) => {

  res.json(getCountries())

})

router.get('/locations/states', (req, res) => {

  res.json(
    getStates(
      str(req.query.country)
    )
  )

})

router.get('/locations/districts', (req, res) => {

  res.json(
    getDistricts(
      str(req.query.country),
      str(req.query.state)
    )
  )

})

// ==========================================
// REQUIRED FARMER REGISTRATION FIELDS
// ==========================================

const FARMER_FIELDS = [

  ['fullName', 'Full name'],

  ['mobile', 'Mobile number'],

  ['email', 'Email'],

  ['dateOfBirth', 'Date of birth'],

  ['gender', 'Gender'],

  ['country', 'Country'],

  ['state', 'State'],

  ['district', 'District'],

  ['city', 'City'],

  ['address', 'Address'],

  ['landHolding', 'Land holding'],

  ['primaryCrop', 'Primary crop'],

]

// ==========================================
// FARMER REGISTRATION VALIDATION
// ==========================================

function validateFarmer(body) {

  const f = {}

  for (const [key] of FARMER_FIELDS) {

    f[key] = str(body[key])

  }

  // Optional legacy fields.
  // Retain database compatibility without requiring
  // farmers to enter Taluk or Village.

  f.taluk = str(body.taluk)

  f.village = str(body.village)

  // Validate remaining required fields

  for (const [key, label] of FARMER_FIELDS) {

    if (!f[key]) {

      return {
        error: `${label} is required.`
      }

    }

  }

  if (f.fullName.length > 120) {

    return {
      error: 'Full name is too long.'
    }

  }

  if (
    !/^\+?[0-9][0-9\s-]{6,17}$/.test(f.mobile)
  ) {

    return {
      error: 'Enter a valid mobile number.'
    }

  }

  if (
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)
  ) {

    return {
      error: 'Enter a valid email address.'
    }

  }

  const dob = new Date(f.dateOfBirth)

  if (
    Number.isNaN(dob.getTime()) ||
    dob > new Date()
  ) {

    return {
      error: 'Enter a valid date of birth.'
    }

  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(f.dateOfBirth)
  ) {

    return {
      error: 'Enter a valid date of birth.'
    }

  }

  const land = Number(f.landHolding)

  if (
    !Number.isFinite(land) ||
    land < 0 ||
    land > 1e6
  ) {

    return {
      error: 'Land holding must be a number of 0 or more.'
    }

  }

  f.landHolding = land

  return {
    value: f
  }

}

// ==========================================
// REGISTER FARMER
// ==========================================

router.post('/farmers', wrap(async (req, res) => {

  const {
    value: f,
    error
  } = validateFarmer(req.body || {})

  if (error) {

    return res.status(400).json({
      error
    })

  }

  const client = await pool.connect()

  try {

    await client.query('BEGIN')

    // Generate unique Farmer ID.

    const {
      rows: [{ value }]
    } = await client.query(

      "UPDATE counters SET value = value + 1 WHERE name = 'farmer' RETURNING value"

    )

    const farmerId =
      'FRM-' + String(value).padStart(6, '0')

    // Preserve the existing database columns.
    // Taluk and Village may now be empty strings.

    await client.query(

      `INSERT INTO farmers (
        farmer_id,
        full_name,
        mobile,
        email,
        date_of_birth,
        gender,
        country,
        state,
        district,
        city,
        taluk,
        village,
        address,
        land_holding,
        primary_crop
      )
      VALUES (
        $1,$2,$3,$4,$5,
        $6,$7,$8,$9,$10,
        $11,$12,$13,$14,$15
      )`,

      [

        farmerId,

        f.fullName,

        f.mobile,

        f.email.toLowerCase(),

        f.dateOfBirth,

        f.gender,

        f.country,

        f.state,

        f.district,

        f.city,

        f.taluk,

        f.village,

        f.address,

        f.landHolding,

        f.primaryCrop

      ]

    )

    await client.query('COMMIT')

    res.status(201).json({
      farmerId
    })

  } catch (e) {

    await client.query('ROLLBACK')
      .catch(() => {})

    throw e

  } finally {

    client.release()

  }

}))

// ==========================================
// ADMIN AND MEMBER ACCOUNTS
// ==========================================

const memberJson = m => ({

  id: m.id,

  fullName: m.full_name,

  email: m.email,

  staffRole: m.staff_role

})

// ==========================================
// ADMIN REGISTRATION
// ==========================================

router.post(

  ['/members/register', '/admins/register'],

  wrap(async (req, res) => {

    const fullName =
      str(req.body?.fullName)

    const email =
      str(req.body?.email).toLowerCase()

    const password =
      typeof req.body?.password === 'string'

        ? req.body.password

        : ''

    if (

      !fullName ||

      fullName.length > 120 ||

      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||

      password.length < 8 ||

      Buffer.byteLength(password) > 72

    ) {

      return res.status(400).json({

        error:
          'Enter a name, valid email and password of 8–72 bytes.'

      })

    }

    const hash =
      await bcrypt.hash(password, 12)

    const db =
      await pool.connect()

    try {

      await db.query('BEGIN')

      await db.query(
        'LOCK TABLE members IN SHARE ROW EXCLUSIVE MODE'
      )

      const existing = (

        await db.query(

          "SELECT id FROM members WHERE staff_role='administrator' LIMIT 1"

        )

      ).rows[0]

      const rr =
        existing
          ? 'pending'
          : 'administrator'

      const {
        rows: [m]
      } = await db.query(

        `INSERT INTO members (
          full_name,
          email,
          password_hash,
          is_admin,
          staff_role
        )
        VALUES ($1,$2,$3,$4,$5)
        RETURNING id,full_name,email,staff_role`,

        [
          fullName,
          email,
          hash,
          rr === 'administrator',
          rr
        ]

      )

      await db.query('COMMIT')

      if (rr === 'pending') {

        return res.status(201).json({

          pending: true,

          message:
            'Your staff account is registered. Ask an administrator to assign your role before signing in.'

        })

      }

      res.status(201).json({

        token: signToken(m),

        member: memberJson(m)

      })

    } catch (e) {

      await db.query('ROLLBACK')

      if (e.code === '23505') {

        return res.status(409).json({
          error: 'Email already registered.'
        })

      }

      throw e

    } finally {

      db.release()

    }

  })

)

// ==========================================
// ADMIN LOGIN
// ==========================================

const DUMMY_HASH = bcrypt.hashSync(
  'not-a-real-password',
  12
)

router.post(

  ['/members/login', '/admins/login'],

  wrap(async (req, res) => {

    const email =
      str(req.body?.email).toLowerCase()

    const password =
      typeof req.body?.password === 'string'

        ? req.body.password

        : ''

    const {
      rows: [m]
    } = await pool.query(

      'SELECT * FROM members WHERE email=$1',

      [email]

    )

    const ok = await bcrypt.compare(

      password,

      m?.password_hash || DUMMY_HASH

    )

    if (!ok || !m) {

      return res.status(401).json({

        error: 'Incorrect email or password.'

      })

    }

    if (m.staff_role === 'pending') {

      return res.status(403).json({

        error:
          'Your account is awaiting staff role approval.'

      })

    }

    res.json({

      token: signToken(m),

      member: memberJson(m)

    })

  })

)

// ==========================================
// CURRENT ADMIN SESSION
// ==========================================

router.get(

  '/members/me',

  requireMember,

  (req, res) => {

    res.json(
      memberJson(req.member)
    )

  }

)

// ==========================================
// AUTHENTICATED ROUTES
// ==========================================

router.use(requireMember)

// ==========================================
// FARMER RESPONSE FORMAT
// ==========================================

const farmerJson = r => ({

  farmerId: r.farmer_id,

  fullName: r.full_name,

  mobile: r.mobile,

  email: r.email,

  dateOfBirth: r.date_of_birth_text,

  gender: r.gender,

  country: r.country,

  state: r.state,

  district: r.district,

  city: r.city,

  taluk: r.taluk,

  village: r.village,

  address: r.address,

  landHolding: Number(r.land_holding),

  primaryCrop: r.primary_crop,

  registeredAt: r.created_at,

  photoUrl: r.photo_path || null

})

const COLS = `*,
  to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth_text`

// ==========================================
// FARMER SEARCH
// ==========================================

function searchClause(q) {

  if (!q) {

    return {
      where: '',
      params: []
    }

  }

  const like =
    '%' + q.replace(/[\\%_]/g, '\\$&') + '%'

  return {

    where: `WHERE farmer_id ILIKE $1
      OR full_name ILIKE $1
      OR mobile ILIKE $1
      OR email ILIKE $1
      OR village ILIKE $1
      OR city ILIKE $1
      OR district ILIKE $1
      OR state ILIKE $1
      OR primary_crop ILIKE $1`,

    params: [like]

  }

}

// ==========================================
// ADMIN DASHBOARD
// ==========================================

router.get('/dashboard', wrap(async (_req, res) => {

  const {
    rows: [t]
  } = await pool.query(

    `SELECT
      COUNT(*)::int AS total,

      COUNT(DISTINCT state)::int AS states,

      COUNT(
        DISTINCT INITCAP(TRIM(primary_crop))
      )::int AS crops,

      COALESCE(
        SUM(land_holding), 0
      )::float AS land,

      COUNT(*) FILTER (
        WHERE created_at >= date_trunc('month', now())
      )::int AS this_month

    FROM farmers`

  )

  const {
    rows: recent
  } = await pool.query(

    `SELECT ${COLS}
     FROM farmers
     ORDER BY id DESC
     LIMIT 5`

  )

  res.json({

    total: t.total,

    states: t.states,

    crops: t.crops,

    totalLand: t.land,

    thisMonth: t.this_month,

    recent: recent.map(farmerJson)

  })

}))

// ==========================================
// ALL FARMERS
// ==========================================

router.get('/farmers', wrap(async (req, res) => {

  const limit = Math.min(

    Math.max(
      parseInt(req.query.limit) || 10,
      1
    ),

    100

  )

  const page = Math.max(

    parseInt(req.query.page) || 1,

    1

  )

  const {
    where,
    params
  } = searchClause(
    str(req.query.q)
  )

  const {
    rows: [{ count }]
  } = await pool.query(

    `SELECT COUNT(*)::int AS count
     FROM farmers ${where}`,

    params

  )

  const {
    rows
  } = await pool.query(

    `SELECT ${COLS}
     FROM farmers ${where}
     ORDER BY id DESC
     LIMIT ${limit}
     OFFSET ${(page - 1) * limit}`,

    params

  )

  res.json({

    rows: rows.map(farmerJson),

    total: count,

    page,

    pages: Math.max(
      Math.ceil(count / limit),
      1
    )

  })

}))

// ==========================================
// INDIVIDUAL FARMER DETAILS
// ==========================================

router.get(

  '/farmers/:farmerId',

  wrap(async (req, res) => {

    const {
      rows
    } = await pool.query(

      `SELECT ${COLS}
       FROM farmers
       WHERE farmer_id = $1`,

      [
        req.params.farmerId.toUpperCase()
      ]

    )

    if (!rows[0]) {

      return res.status(404).json({

        error: 'Farmer not found.'

      })

    }

    res.json(
      farmerJson(rows[0])
    )

  })

)

// ==========================================
// EXISTING REPORT GROUPS
// ==========================================

const GROUPS = {

  state: {

    sql: `SELECT
      INITCAP(TRIM(state)) AS name,
      COUNT(*)::int AS count
      FROM farmers
      GROUP BY 1
      ORDER BY count DESC, name`,

    label: 'State'

  },

  district: {

    sql: `SELECT
      INITCAP(TRIM(district)) AS name,
      INITCAP(TRIM(state)) AS state,
      COUNT(*)::int AS count
      FROM farmers
      GROUP BY 1, 2
      ORDER BY count DESC, name`,

    label: 'District'

  },

  crop: {

    sql: `SELECT
      INITCAP(TRIM(primary_crop)) AS name,
      COUNT(*)::int AS count
      FROM farmers
      GROUP BY 1
      ORDER BY count DESC, name`,

    label: 'Primary crop'

  }

}

// ==========================================
// EXISTING REPORTS API
// ==========================================

router.get('/reports', wrap(async (_req, res) => {

  const [

    { rows: [{ total }] },

    state,

    district,

    crop

  ] = await Promise.all([

    pool.query(
      'SELECT COUNT(*)::int AS total FROM farmers'
    ),

    pool.query(GROUPS.state.sql),

    pool.query(GROUPS.district.sql),

    pool.query(GROUPS.crop.sql)

  ])

  res.json({

    total,

    byState: state.rows,

    byDistrict: district.rows,

    byCrop: crop.rows

  })

}))

// ==========================================
// EXISTING CSV REPORT EXPORT
// ==========================================

router.get(

  '/reports/export/:type',

  wrap(async (req, res) => {

    const type = req.params.type

    let csv

    if (type === 'farmers') {

      const {
        rows
      } = await pool.query(

        `SELECT ${COLS}
         FROM farmers
         ORDER BY id`

      )

      csv = toCsv(

        [

          ['farmerId', 'Farmer ID'],

          ['fullName', 'Full Name'],

          ['mobile', 'Mobile'],

          ['email', 'Email'],

          ['dateOfBirth', 'Date of Birth'],

          ['gender', 'Gender'],

          ['country', 'Country'],

          ['state', 'State'],

          ['district', 'District'],

          ['city', 'City'],

          ['taluk', 'Taluk'],

          ['village', 'Village'],

          ['address', 'Address'],

          ['landHolding', 'Land Holding (acres)'],

          ['primaryCrop', 'Primary Crop'],

          ['registeredAt', 'Registered On']

        ].map(([key, label]) => ({

          key,

          label

        })),

        rows.map(farmerJson)

      )

    } else if (GROUPS[type]) {

      const {
        rows
      } = await pool.query(

        GROUPS[type].sql

      )

      const cols = [

        {
          key: 'name',
          label: GROUPS[type].label
        }

      ]

      if (type === 'district') {

        cols.push({

          key: 'state',

          label: 'State'

        })

      }

      cols.push({

        key: 'count',

        label: 'Farmers'

      })

      csv = toCsv(cols, rows)

    } else {

      return res.status(404).json({

        error: 'Unknown report.'

      })

    }

    res.setHeader(

      'Content-Type',

      'text/csv; charset=utf-8'

    )

    res.setHeader(

      'Content-Disposition',

      `attachment; filename="${type}-report.csv"`

    )

    res.send(csv)

  })

)

export default router