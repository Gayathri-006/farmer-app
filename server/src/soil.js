
import { Router } from 'express'
import { pool } from './db.js'

const router = Router()

const wrap = fn => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res, next))
    .catch(e => {
      if (e.status === 400)
        return res.status(400).json({ error: e.message })
      next(e)
    })

const invalid = message => {
  throw Object.assign(new Error(message), { status: 400 })
}

const id = n =>
  /^\d+$/.test(n) &&
  Number(n) > 0 &&
  Number(n) <= 2147483647
    ? Number(n)
    : null

const notFound = res =>
  res.status(404).json({
    error: 'Soil record or land not found.'
  })

const txt = (v, max = 180) => {
  if (v == null) return ''

  if (
    typeof v !== 'string' ||
    v.trim().length > max ||
    v.includes('\0')
  ) invalid('Invalid text field.')

  return v.trim()
}

const number = (v, max = 1e9) => {
  if (v == null || v === '') return null

  if (
    !['string', 'number'].includes(typeof v) ||
    String(v).trim() === ''
  ) invalid('Enter a valid number.')

  const n = Number(v)

  if (!Number.isFinite(n) || n < 0 || n > max)
    invalid('Enter a valid non-negative value.')

  return n
}

const profileKeys = [
  'soilType',
  'texture',
  'colour',
  'depth',
  'drainage',
  'structure',
  'fertility',
  'condition'
]

const params = {
  pH: ['pH'],
  EC: ['dS/m', 'mS/cm', 'µS/cm'],
  organicCarbon: ['%', 'g/kg'],
  organicMatter: ['%', 'g/kg'],
  moisture: ['%'],
  nitrogen: ['kg/ha', 'mg/kg', 'ppm', '%'],
  phosphorus: ['kg/ha', 'mg/kg', 'ppm'],
  potassium: ['kg/ha', 'mg/kg', 'ppm'],
  sulphur: ['kg/ha', 'mg/kg', 'ppm'],
  zinc: ['mg/kg', 'ppm'],
  iron: ['mg/kg', 'ppm'],
  boron: ['mg/kg', 'ppm'],
  copper: ['mg/kg', 'ppm'],
  manganese: ['mg/kg', 'ppm']
}

const testSelect = `
  t.id,
  t.land_id AS "landId",
  to_char(t.test_date,'YYYY-MM-DD') AS "testDate",
  t.laboratory,
  t.reference_number AS "referenceNumber",
  t.remarks,
  t.updated_at AS "updatedAt",

  COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'name',p.name,
          'value',p.value,
          'unit',p.unit,
          'method',p.method,
          'low',p.reference_low,
          'high',p.reference_high,
          'source',p.reference_source
        ) ORDER BY p.name
      )
      FROM soil_parameters p
      WHERE p.test_id=t.id
    ),
    '[]'::jsonb
  ) AS parameters
`

const docSelect = `
  id,
  test_id AS "testId",
  kind,
  name,
  mime,
  octet_length(content) AS size,
  uploaded_at AS "uploadedAt"
`

const landSelect = `
  l.id,
  l.land_name AS "landName",
  l.survey_number AS "surveyNumber",
  l.total_area::float AS "totalArea",
  l.area_unit AS "areaUnit",
  l.soil_type AS "landSoilType",
  l.village,
  l.district,
  l.state,
  l.photo_path AS "photoUrl"
`

// Soil dashboard

router.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ${landSelect},
      p.details AS profile,

      (
        SELECT count(*)::int
        FROM soil_tests s
        WHERE s.land_id=l.id
      ) AS "testCount",

      (
        SELECT row_to_json(q)
        FROM (
          SELECT ${testSelect}
          FROM soil_tests t
          WHERE t.land_id=l.id
          ORDER BY t.test_date DESC,t.id DESC
          LIMIT 1
        ) q
      ) AS latest

    FROM lands l
    LEFT JOIN soil_profiles p ON p.land_id=l.id
    WHERE l.farmer_id=$1
    ORDER BY l.id DESC
  `, [req.farmer.farmer_id])

  const { rows: recent } = await pool.query(`
    SELECT ${testSelect},l.land_name AS "landName"
    FROM soil_tests t
    JOIN lands l ON l.id=t.land_id
    WHERE l.farmer_id=$1
    ORDER BY t.updated_at DESC,t.id DESC
    LIMIT 5
  `, [req.farmer.farmer_id])

  res.json({
    lands: rows,
    recent
  })
}))

// Verify land ownership

router.use('/lands/:landId', wrap(async (req, res, next) => {
  const { rows: [land] } = await pool.query(`
    SELECT ${landSelect}
    FROM lands l
    WHERE l.id=$1 AND l.farmer_id=$2
  `, [
    id(req.params.landId),
    req.farmer.farmer_id
  ])

  if (!land) return notFound(res)

  req.soilLand = land

  next()
}))

// Soil details

router.get('/lands/:landId', wrap(async (req, res) => {
  const lid = req.soilLand.id

  const { rows: [profile] } = await pool.query(
    'SELECT details FROM soil_profiles WHERE land_id=$1',
    [lid]
  )

  const { rows: tests } = await pool.query(`
    SELECT ${testSelect}
    FROM soil_tests t
    WHERE t.land_id=$1
    ORDER BY t.test_date DESC,t.id DESC
  `, [lid])

  const { rows: documents } = await pool.query(`
    SELECT ${docSelect}
    FROM soil_documents
    WHERE land_id=$1
    ORDER BY uploaded_at DESC,id DESC
  `, [lid])

  res.json({
    land: req.soilLand,
    profile: profile?.details || null,
    tests,
    documents
  })
}))

// Add or edit soil profile

router.put('/lands/:landId/profile', wrap(async (req, res) => {
  const details = {}

  for (const key of profileKeys) {
    const v = txt(req.body?.[key])
    if (v) details[key] = v
  }

  if (!Object.keys(details).length)
    invalid('Enter at least one soil profile detail.')

  await pool.query(`
    INSERT INTO soil_profiles(land_id,details)
    VALUES($1,$2)

    ON CONFLICT(land_id)
    DO UPDATE SET
      details=excluded.details,
      updated_at=now()
  `, [
    req.soilLand.id,
    details
  ])

  res.json({ ok: true })
}))

// Validate soil laboratory test

function validateTest(b) {
  const date = txt(b?.testDate, 10)
  const d = new Date(date + 'T00:00:00Z')

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(d.getTime()) ||
    d.toISOString().slice(0, 10) !== date ||
    date > new Date().toISOString().slice(0, 10)
  ) invalid('Enter a valid test date not in the future.')

  const lab = txt(b?.laboratory)

  if (!lab)
    invalid('Enter the laboratory or testing centre name.')

  const reference = txt(b?.referenceNumber)
  const remarks = txt(b?.remarks, 1000)

  if (
    !Array.isArray(b?.parameters) ||
    b.parameters.length > 35
  ) invalid('Invalid parameter list.')

  const seen = new Set()

  const values = b.parameters.map(p => {
    const name = txt(p?.name, 60)

    const extra =
      /^other:[\p{L}\p{N} _-]{1,50}$/u.test(name)

    if (
      (!Object.hasOwn(params, name) && !extra) ||
      seen.has(name.toLowerCase())
    ) invalid('Invalid or duplicate soil parameter.')

    seen.add(name.toLowerCase())

    const unit = txt(p.unit, 30)

    if (!(extra ? Boolean(unit) : params[name].includes(unit)))
      invalid('Choose a valid unit for ' + name + '.')

    const max =
      name === 'pH'
        ? 14
        : unit === '%'
          ? 100
          : 1e9

    const value = number(p.value, max)
    const low = number(p.low, max)
    const high = number(p.high, max)

    const source = txt(p.source, 250)
    const method = txt(p.method)

    if (value === null)
      invalid('Enter a measured value for ' + name + '.')

    if (
      (low !== null || high !== null) &&
      (!source || !method)
    ) invalid(
      'Reference limits require a laboratory/standard source and test method.'
    )

    if (
      low !== null &&
      high !== null &&
      low > high
    ) invalid('Reference minimum must not exceed maximum.')

    return [
      name,
      value,
      unit,
      method || null,
      low,
      high,
      source || null
    ]
  })

  return {
    date,
    lab,
    reference,
    remarks,
    values
  }
}

// Save soil test

async function saveTest(req, res, editing) {
  const v = validateTest(req.body)
  const lid = req.soilLand.id
  const c = await pool.connect()

  try {
    await c.query('BEGIN')

    const args = [
      lid,
      v.date,
      v.lab,
      v.reference || null,
      v.remarks || null
    ]

    const { rows: [test] } = editing
      ? await c.query(`
          UPDATE soil_tests
          SET
            test_date=$2,
            laboratory=$3,
            reference_number=$4,
            remarks=$5,
            updated_at=now()
          WHERE land_id=$1 AND id=$6
          RETURNING id
        `, [
          ...args,
          id(req.params.testId)
        ])
      : await c.query(`
          INSERT INTO soil_tests(
            land_id,
            test_date,
            laboratory,
            reference_number,
            remarks
          )
          VALUES($1,$2,$3,$4,$5)
          RETURNING id
        `, args)

    if (!test) {
      await c.query('ROLLBACK')
      return notFound(res)
    }

    if (editing) {
      await c.query(
        'DELETE FROM soil_parameters WHERE test_id=$1',
        [test.id]
      )
    }

    for (const p of v.values) {
      await c.query(`
        INSERT INTO soil_parameters(
          test_id,
          name,
          value,
          unit,
          method,
          reference_low,
          reference_high,
          reference_source
        )
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)
      `, [
        test.id,
        ...p
      ])
    }

    await c.query('COMMIT')

    res.status(editing ? 200 : 201).json({
      id: test.id
    })

  } catch (e) {
    await c.query('ROLLBACK')
    throw e

  } finally {
    c.release()
  }
}

// Create and edit soil tests

router.post(
  '/lands/:landId/tests',
  wrap((req, res) => saveTest(req, res, false))
)

router.put(
  '/lands/:landId/tests/:testId',
  wrap((req, res) => saveTest(req, res, true))
)

// Soil laboratory documents and photos

const kinds = [
  'Lab report',
  'Certificate',
  'Soil document',
  'Soil photo'
]

function fileData(b) {
  const kind = txt(b?.kind)

  const name = txt(b?.name, 180)
    .replace(/[\\/\r\n]/g, '_')

  const m =
    /^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
      .exec(typeof b?.file === 'string' ? b.file : '')

  if (!kinds.includes(kind) || !name || !m)
    invalid(
      'Choose a PDF, JPEG, PNG or WebP file and document type.'
    )

  const bytes = Buffer.from(m[2], 'base64')
  const mime = m[1]

  if (
    !bytes.length ||
    bytes.length > 4194304 ||
    bytes.toString('base64') !== m[2]
  ) invalid('File must be valid and no larger than 4 MB.')

  const match =
    mime === 'application/pdf'
      ? bytes.subarray(0, 5).toString() === '%PDF-'
      : mime === 'image/jpeg'
        ? bytes.subarray(0, 3)
            .equals(Buffer.from([255, 216, 255]))
        : mime === 'image/png'
          ? bytes.subarray(0, 8)
              .equals(Buffer.from([
                137, 80, 78, 71, 13, 10, 26, 10
              ]))
          : bytes.subarray(0, 4).toString() === 'RIFF' &&
            bytes.subarray(8, 12).toString() === 'WEBP'

  if (
    !match ||
    (kind === 'Soil photo' && mime === 'application/pdf')
  ) invalid('The file content does not match the selected type.')

  return [
    kind,
    name,
    mime,
    bytes
  ]
}

// Upload document

router.post('/lands/:landId/documents', wrap(async (req, res) => {
  const lid = req.soilLand.id

  const tid =
    req.body?.testId == null
      ? null
      : id(String(req.body.testId))

  if (req.body?.testId != null && !tid)
    invalid('Invalid test record.')

  if (
    tid &&
    !(await pool.query(
      'SELECT id FROM soil_tests WHERE id=$1 AND land_id=$2',
      [tid, lid]
    )).rowCount
  ) return notFound(res)

  const { rows: [doc] } = await pool.query(`
    INSERT INTO soil_documents(
      land_id,
      test_id,
      kind,
      name,
      mime,
      content
    )
    VALUES($1,$2,$3,$4,$5,$6)
    RETURNING id
  `, [
    lid,
    tid,
    ...fileData(req.body)
  ])

  res.status(201).json(doc)
}))

// Replace document

router.put('/lands/:landId/documents/:docId', wrap(async (req, res) => {
  const r = await pool.query(`
    UPDATE soil_documents
    SET
      kind=$3,
      name=$4,
      mime=$5,
      content=$6,
      uploaded_at=now()
    WHERE land_id=$1 AND id=$2
  `, [
    req.soilLand.id,
    id(req.params.docId),
    ...fileData(req.body)
  ])

  if (!r.rowCount) return notFound(res)

  res.json({ ok: true })
}))

// Delete document

router.delete('/lands/:landId/documents/:docId', wrap(async (req, res) => {
  const r = await pool.query(`
    DELETE FROM soil_documents
    WHERE land_id=$1 AND id=$2
  `, [
    req.soilLand.id,
    id(req.params.docId)
  ])

  if (!r.rowCount) return notFound(res)

  res.json({ ok: true })
}))

// Secure document download

router.get('/lands/:landId/documents/:docId/file', wrap(async (req, res) => {
  const { rows: [d] } = await pool.query(`
    SELECT name,mime,content
    FROM soil_documents
    WHERE land_id=$1 AND id=$2
  `, [
    req.soilLand.id,
    id(req.params.docId)
  ])

  if (!d) return notFound(res)

  res.set({
    'Content-Type': d.mime,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',

    'Content-Disposition':
      "attachment; filename*=UTF-8''" +
      encodeURIComponent(d.name)
        .replace(
          /['()*]/g,
          c => '%' + c.charCodeAt(0).toString(16)
        )
  }).send(d.content)
}))

export default router
