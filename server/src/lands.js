
import express, { Router } from 'express'
import { pool } from './db.js'
import { deleteImage, saveImage } from './photos.js'

const wrap = fn => (req, res, next) =>
  fn(req, res, next).catch(e =>
    e.status === 400 || e.status === 404
      ? res.status(e.status).json({ error: e.message })
      : next(e)
  )

const str = v =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : ''

const num = v =>
  v === '' || v == null ? null : Number(v)

const isDate = v =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(new Date(v).getTime()) &&
  new Date(v).toISOString().slice(0, 10) === v

const idParam = v =>
  /^\d+$/.test(v) ? Number(v) : null

const AREA_UNITS = [
  'Acres', 'Hectares', 'Guntha', 'Cents'
]

const SEASONS = [
  'Kharif', 'Rabi', 'Zaid', 'Perennial / year-round'
]

const YIELD_UNITS = [
  'Quintal', 'Kg', 'Tonne'
]

const STATUSES = [
  'Planned', 'Sown', 'Planted',
  'Growing', 'Harvested', 'Failed'
]

// ====================================================
// LAND VALIDATION
// ====================================================

const LAND_COLS = [
  ['land_name', 'landName'],
  ['ownership', 'ownership'],
  ['survey_number', 'surveyNumber'],
  ['sub_division', 'subDivision'],
  ['total_area', 'totalArea'],
  ['cultivable_area', 'cultivableArea'],
  ['area_unit', 'areaUnit'],
  ['land_type', 'landType'],
  ['soil_type', 'soilType'],
  ['irrigation_source', 'irrigationSource'],
  ['water_availability', 'waterAvailability'],
  ['has_electricity', 'hasElectricity'],
  ['state', 'state'],
  ['district', 'district'],
  ['taluk', 'taluk'],
  ['village', 'village'],
  ['pincode', 'pincode'],
  ['latitude', 'latitude'],
  ['longitude', 'longitude'],
  ['ownership_type', 'ownershipType'],
  ['document_type', 'documentType'],
  ['document_number', 'documentNumber'],
  ['owner_name', 'ownerName'],
  ['owner_mobile', 'ownerMobile'],
  ['lease_type', 'leaseType'],
  ['lease_start', 'leaseStart'],
  ['lease_end', 'leaseEnd'],
  ['lease_amount', 'leaseAmount'],
  ['notes', 'notes']
]

function validateLand(b) {
  const t = (k, max = 120) =>
    str(b[k]).slice(0, max)

  const f = {
    landName: t('landName'),
    ownership: t('ownership'),
    surveyNumber: t('surveyNumber', 60),
    subDivision: t('subDivision', 60),
    areaUnit: t('areaUnit'),
    landType: t('landType'),
    soilType: t('soilType'),
    irrigationSource: t('irrigationSource'),
    waterAvailability: t('waterAvailability'),
    state: t('state'),
    district: t('district'),
    taluk: t('taluk'),
    village: t('village'),
    pincode: t('pincode', 12),
    ownershipType: t('ownershipType'),
    documentType: t('documentType'),
    documentNumber: t('documentNumber', 60),
    ownerName: t('ownerName'),
    ownerMobile: t('ownerMobile', 20),
    leaseType: t('leaseType'),
    leaseStart: t('leaseStart'),
    leaseEnd: t('leaseEnd'),
    notes: t('notes', 500),

    hasElectricity:
      b.hasElectricity === true ||
      b.hasElectricity === 'true'
  }

  const required = [
    ['ownership', 'Ownership (Owned or Leased)'],
    ['landName', 'Land name'],
    ['surveyNumber', 'Survey number'],
    ['state', 'State'],
    ['district', 'District'],
    ['taluk', 'Taluk'],
    ['village', 'Village'],
    ['areaUnit', 'Area unit'],
    ['landType', 'Land type'],
    ['irrigationSource', 'Irrigation source']
  ]

  for (const [k, label] of required) {
    if (!f[k])
      return { error: `${label} is required.` }
  }

  if (!['Owned', 'Leased'].includes(f.ownership))
    return { error: 'Ownership must be Owned or Leased.' }

  if (!AREA_UNITS.includes(f.areaUnit))
    return { error: 'Choose a valid area unit.' }

  f.totalArea = num(b.totalArea)
  f.cultivableArea = num(b.cultivableArea)

  if (
    !Number.isFinite(f.totalArea) ||
    f.totalArea <= 0 ||
    f.totalArea > 1e6
  ) return {
    error: 'Total area must be a number greater than 0.'
  }

  if (
    !Number.isFinite(f.cultivableArea) ||
    f.cultivableArea < 0
  ) return {
    error: 'Cultivable area must be a number of 0 or more.'
  }

  if (f.cultivableArea > f.totalArea)
    return {
      error: 'Cultivable area cannot be more than the total area.'
    }

  f.latitude = num(b.latitude)
  f.longitude = num(b.longitude)

  if ((f.latitude === null) !== (f.longitude === null))
    return {
      error: 'Enter both latitude and longitude, or leave both empty.'
    }

  if (
    f.latitude !== null &&
    (!Number.isFinite(f.latitude) || Math.abs(f.latitude) > 90)
  ) return {
    error: 'Latitude must be between -90 and 90.'
  }

  if (
    f.longitude !== null &&
    (!Number.isFinite(f.longitude) || Math.abs(f.longitude) > 180)
  ) return {
    error: 'Longitude must be between -180 and 180.'
  }

  f.leaseAmount = num(b.leaseAmount)

  if (f.ownership === 'Owned') {

    for (const [k, label] of [
      ['ownershipType', 'How the land was acquired'],
      ['documentType', 'Document type'],
      ['documentNumber', 'Document number']
    ]) {
      if (!f[k])
        return {
          error: `${label} is required for owned land.`
        }
    }

    Object.assign(f, {
      ownerName: '',
      ownerMobile: '',
      leaseType: '',
      leaseStart: '',
      leaseEnd: '',
      leaseAmount: null
    })

  } else {

    for (const [k, label] of [
      ['ownerName', "Land owner's name"],
      ['leaseType', 'Lease type'],
      ['leaseStart', 'Lease start date'],
      ['leaseEnd', 'Lease end date']
    ]) {
      if (!f[k])
        return {
          error: `${label} is required for leased land.`
        }
    }

    if (!isDate(f.leaseStart) || !isDate(f.leaseEnd))
      return { error: 'Enter valid lease dates.' }

    if (f.leaseEnd <= f.leaseStart)
      return {
        error: 'Lease end date must be after the start date.'
      }

    if (
      f.ownerMobile &&
      !/^\+?[0-9][0-9\s-]{6,17}$/.test(f.ownerMobile)
    ) return {
      error: "Enter a valid mobile number for the land owner."
    }

    if (
      f.leaseAmount !== null &&
      (!Number.isFinite(f.leaseAmount) || f.leaseAmount < 0)
    ) return {
      error: 'Lease amount must be 0 or more.'
    }

    Object.assign(f, {
      ownershipType: '',
      documentType: '',
      documentNumber: ''
    })
  }

  return { value: f }
}

const landValues = f =>
  LAND_COLS.map(([, key]) =>
    f[key] === '' || f[key] === undefined
      ? null
      : f[key]
  )

// ====================================================
// CROP VALIDATION
// ====================================================

function validateCrop(b, land) {
  const t = (k, max = 120) =>
    str(b[k]).slice(0, max)

  const c = {
    season: t('season'),
    cropCategory: t('cropCategory'),
    majorCrop: t('majorCrop'),
    variety: t('variety'),

    sowingDate: t('sowingDate'),
    expectedHarvestDate: t('expectedHarvestDate'),

    yieldUnit: t('yieldUnit') || 'Quintal',
    farmingMethod: t('farmingMethod'),
    seedSource: t('seedSource'),
    irrigationMethod: t('irrigationMethod'),

    cropStatus: t('cropStatus') || 'Planned',
    notes: t('notes', 500),

    cropRole: t('cropRole') || 'Primary',
    sowingMethod: t('sowingMethod'),
    seedType: t('seedType'),
    expectedDurationDays: num(b.expectedDurationDays)
  }

  if (!SEASONS.includes(c.season))
    return { error: 'Choose a season.' }

  if (!c.majorCrop)
    return { error: 'Major crop is required.' }

  if (!c.farmingMethod)
    return { error: 'Farming method is required.' }

  if (!YIELD_UNITS.includes(c.yieldUnit))
    return { error: 'Choose a valid yield unit.' }

  if (!['Primary', 'Secondary'].includes(c.cropRole))
    return { error: 'Choose primary or secondary crop.' }

  if (
    c.expectedDurationDays !== null &&
    (
      !Number.isInteger(c.expectedDurationDays) ||
      c.expectedDurationDays < 1 ||
      c.expectedDurationDays > 3650
    )
  ) return {
    error: 'Duration must be between 1 and 3650 days.'
  }

  if (!STATUSES.includes(c.cropStatus))
    return { error: 'Choose a valid crop status.' }

  c.cropYear = num(b.cropYear)

  if (
    !Number.isInteger(c.cropYear) ||
    c.cropYear < 2000 ||
    c.cropYear > new Date().getFullYear() + 2
  ) return { error: 'Enter a valid crop year.' }

  c.areaUnderCrop = num(b.areaUnderCrop)

  if (
    !Number.isFinite(c.areaUnderCrop) ||
    c.areaUnderCrop < 0.01 ||
    Math.abs(
      c.areaUnderCrop * 100 -
      Math.round(c.areaUnderCrop * 100)
    ) > 0.00001
  ) return {
    error: 'Area under this crop must be greater than 0.'
  }

  if (c.areaUnderCrop > Number(land.cultivable_area))
    return {
      error:
        `Area under crop cannot be more than the cultivable area of this land (${Number(land.cultivable_area)} ${land.area_unit}).`
    }

  c.expectedYield = num(b.expectedYield)

  if (
    c.expectedYield !== null &&
    (!Number.isFinite(c.expectedYield) || c.expectedYield < 0)
  ) return {
    error: 'Expected yield must be 0 or more.'
  }

  for (const k of ['sowingDate', 'expectedHarvestDate']) {
    if (c[k] && !isDate(c[k]))
      return { error: 'Enter valid dates.' }
  }

  if (
    c.sowingDate &&
    c.expectedHarvestDate &&
    c.expectedHarvestDate < c.sowingDate
  ) return {
    error: 'Harvest date cannot be before the sowing date.'
  }

  const subs = Array.isArray(b.subCrops)
    ? b.subCrops
    : []

  if (subs.length > 20)
    return { error: 'You can add up to 20 sub crops.' }

  c.subCrops = []

  for (const s of subs) {
    const sub = {
      cropName: str(s?.cropName).slice(0, 120),
      cropType: str(s?.cropType).slice(0, 60),
      variety: str(s?.variety).slice(0, 120),
      area: num(s?.area),
      notes: str(s?.notes).slice(0, 300)
    }

    if (!sub.cropName)
      return {
        error: 'Each sub crop needs a crop name (or remove the empty one).'
      }

    if (
      sub.area !== null &&
      (
        !Number.isFinite(sub.area) ||
        sub.area < 0 ||
        sub.area > c.areaUnderCrop
      )
    ) return {
      error: `Sub crop area for "${sub.cropName}" must be between 0 and the major crop area.`
    }

    c.subCrops.push(sub)
  }

  return { value: c }
}

// ====================================================
// DATABASE TO JSON CONVERSION
// ====================================================

const LAND_SELECT = `
  l.*,

  to_char(l.lease_start,'YYYY-MM-DD') AS lease_start_text,
  to_char(l.lease_end,'YYYY-MM-DD') AS lease_end_text,

  (
    SELECT COUNT(*)
    FROM crop_plans c
    WHERE c.land_id=l.id
  )::int AS crop_count,

  (
    SELECT string_agg(DISTINCT c.major_crop,', ')
    FROM crop_plans c
    WHERE c.land_id=l.id
  ) AS crop_names
`

const n = v =>
  v === null || v === undefined
    ? null
    : Number(v)

const landJson = r => ({
  id: r.id,
  farmerId: r.farmer_id,
  farmerName: r.farmer_name,

  landName: r.land_name,
  ownership: r.ownership,
  surveyNumber: r.survey_number,
  subDivision: r.sub_division,

  totalArea: n(r.total_area),
  cultivableArea: n(r.cultivable_area),
  areaUnit: r.area_unit,

  landType: r.land_type,
  soilType: r.soil_type,
  irrigationSource: r.irrigation_source,
  waterAvailability: r.water_availability,
  hasElectricity: r.has_electricity,

  state: r.state,
  district: r.district,
  taluk: r.taluk,
  village: r.village,
  pincode: r.pincode,

  latitude: n(r.latitude),
  longitude: n(r.longitude),

  ownershipType: r.ownership_type,
  documentType: r.document_type,
  documentNumber: r.document_number,

  ownerName: r.owner_name,
  ownerMobile: r.owner_mobile,

  leaseType: r.lease_type,
  leaseStart: r.lease_start_text,
  leaseEnd: r.lease_end_text,
  leaseAmount: n(r.lease_amount),

  notes: r.notes,
  createdAt: r.created_at,

  cropCount: r.crop_count,
  cropNames: r.crop_names,

  photoUrl: r.photo_path || null
})

async function cropsForLand(landId) {
  const { rows } = await pool.query(`
    SELECT *,
      to_char(sowing_date,'YYYY-MM-DD') AS sowing_text,
      to_char(expected_harvest_date,'YYYY-MM-DD') AS harvest_text
    FROM crop_plans
    WHERE land_id=$1
    ORDER BY crop_year DESC,id DESC
  `, [landId])

  const subs = rows.length
    ? (await pool.query(`
        SELECT *
        FROM sub_crops
        WHERE crop_plan_id=ANY($1)
        ORDER BY id
      `, [rows.map(r => r.id)])).rows
    : []

  return rows.map(r =>
    cropJson(
      r,
      subs.filter(s => s.crop_plan_id === r.id)
    )
  )
}

const cropJson = (r, subs = []) => ({
  id: r.id,
  landId: r.land_id,

  season: r.season,
  cropYear: r.crop_year,
  cropCategory: r.crop_category,
  majorCrop: r.major_crop,

  variety: r.variety,
  areaUnderCrop: n(r.area_under_crop),

  sowingDate: r.sowing_text,
  expectedHarvestDate: r.harvest_text,

  expectedYield: n(r.expected_yield),
  yieldUnit: r.yield_unit,

  farmingMethod: r.farming_method,
  seedSource: r.seed_source,
  irrigationMethod: r.irrigation_method,

  cropStatus: r.crop_status,
  notes: r.notes,

  cropRole: r.crop_role,
  sowingMethod: r.sowing_method,
  seedType: r.seed_type,
  expectedDurationDays: r.expected_duration_days,

  subCrops: subs.map(s => ({
    id: s.id,
    cropName: s.crop_name,
    cropType: s.crop_type,
    variety: s.variety,
    area: n(s.area),
    notes: s.notes
  }))
})

async function saveSubCrops(client, planId, subs) {
  await client.query(
    'DELETE FROM sub_crops WHERE crop_plan_id=$1',
    [planId]
  )

  for (const s of subs) {
    await client.query(`
      INSERT INTO sub_crops(
        crop_plan_id,
        crop_name,
        crop_type,
        variety,
        area,
        notes
      )
      VALUES($1,$2,$3,$4,$5,$6)
    `, [
      planId,
      s.cropName,
      s.cropType || null,
      s.variety || null,
      s.area,
      s.notes || null
    ])
  }
}

const CROP_COLS = [
  'season',
  'crop_year',
  'crop_category',
  'major_crop',
  'variety',
  'area_under_crop',
  'sowing_date',
  'expected_harvest_date',
  'expected_yield',
  'yield_unit',
  'farming_method',
  'seed_source',
  'irrigation_method',
  'crop_status',
  'notes',
  'crop_role',
  'sowing_method',
  'seed_type',
  'expected_duration_days'
]

const cropValues = c => [
  c.season,
  c.cropYear,
  c.cropCategory || null,
  c.majorCrop,
  c.variety || null,
  c.areaUnderCrop,
  c.sowingDate || null,
  c.expectedHarvestDate || null,
  c.expectedYield,
  c.yieldUnit,
  c.farmingMethod,
  c.seedSource || null,
  c.irrigationMethod || null,
  c.cropStatus,
  c.notes || null,
  c.cropRole,
  c.sowingMethod || null,
  c.seedType || null,
  c.expectedDurationDays
]

// ====================================================
// VALIDATE REMAINING CULTIVABLE AREA
// ====================================================

async function checkCropArea(client, land, crop, exclude = null) {
  const { rows: [locked] } = await client.query(`
    SELECT cultivable_area
    FROM lands
    WHERE id=$1
    FOR UPDATE
  `, [land.id])

  if (!locked)
    throw Object.assign(
      new Error('Land no longer exists.'),
      { status: 404 }
    )

  if (['Harvested', 'Failed'].includes(crop.cropStatus))
    return

  const { rows: [used] } = await client.query(`
    SELECT COALESCE(
      SUM(area_under_crop),0
    )::float AS total

    FROM crop_plans

    WHERE land_id=$1
      AND ($2::int IS NULL OR id<>$2)
      AND crop_status NOT IN ('Harvested','Failed')

      AND (
        CASE
          WHEN sowing_date IS NOT NULL
            AND expected_harvest_date IS NOT NULL
            AND $3::date IS NOT NULL
            AND $4::date IS NOT NULL

          THEN sowing_date<=$4::date
            AND expected_harvest_date>=$3::date

          ELSE (
            crop_year=$5
            AND (
              season=$6
              OR season='Perennial / year-round'
              OR $6='Perennial / year-round'
            )
          )
        END
      )
  `, [
    land.id,
    exclude,
    crop.sowingDate || null,
    crop.expectedHarvestDate || null,
    crop.cropYear,
    crop.season
  ])

  if (
    Number(used.total) + crop.areaUnderCrop >
    Number(locked.cultivable_area) + 1e-8
  ) {
    throw Object.assign(
      new Error(
        'Cultivated area exceeds the remaining area for overlapping active crops. Available: ' +
        Math.max(
          0,
          Number(locked.cultivable_area) - used.total
        ) +
        ' ' + land.area_unit + '.'
      ),
      { status: 400 }
    )
  }
}

async function transaction(fn) {
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const out = await fn(client)
    await client.query('COMMIT')
    return out

  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e

  } finally {
    client.release()
  }
}

// ====================================================
// FARMER ROUTES
// ====================================================

export const farmerLands = Router()

const ownLand = (id, farmerId) =>
  pool.query(`
    SELECT ${LAND_SELECT}
    FROM lands l
    WHERE l.id=$1 AND l.farmer_id=$2
  `, [id, farmerId]).then(r => r.rows[0])

const notFound = res =>
  res.status(404).json({ error: 'Not found.' })

// Farmer profile

farmerLands.get('/profile', wrap(async (req, res) => {
  const { rows: [r] } = await pool.query(`
    SELECT *,
      to_char(date_of_birth,'YYYY-MM-DD') AS dob
    FROM farmers
    WHERE farmer_id=$1
  `, [req.farmer.farmer_id])

  res.json({
    farmerId: r.farmer_id,
    fullName: r.full_name,
    mobile: r.mobile,
    email: r.email,
    dateOfBirth: r.dob,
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
}))

// ====================================================
// FARMER PROFILE PHOTOGRAPHS
// ====================================================

const bigJson = express.json({ limit: '5mb' })
const me = req => req.farmer.farmer_id

farmerLands.put('/profile/photo', bigJson, wrap(async (req, res) => {
  const img = saveImage(req.body?.image)

  if (img.error)
    return res.status(400).json({ error: img.error })

  const { rows: [old] } = await pool.query(
    'SELECT photo_path FROM farmers WHERE farmer_id=$1',
    [me(req)]
  )

  await pool.query(
    'UPDATE farmers SET photo_path=$1 WHERE farmer_id=$2',
    [img.path, me(req)]
  )

  deleteImage(old?.photo_path)

  res.json({ photoUrl: img.path })
}))

farmerLands.delete('/profile/photo', wrap(async (req, res) => {
  const { rows: [old] } = await pool.query(
    'SELECT photo_path FROM farmers WHERE farmer_id=$1',
    [me(req)]
  )

  await pool.query(
    'UPDATE farmers SET photo_path=NULL WHERE farmer_id=$1',
    [me(req)]
  )

  deleteImage(old?.photo_path)

  res.json({ photoUrl: null })
}))

// ====================================================
// LAND MANAGEMENT
// ====================================================

// Get farmer's registered lands

farmerLands.get('/lands', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ${LAND_SELECT}
    FROM lands l
    WHERE l.farmer_id=$1
    ORDER BY l.id DESC
  `, [req.farmer.farmer_id])

  res.json(rows.map(landJson))
}))

// Register land

farmerLands.post('/lands', wrap(async (req, res) => {
  const { value: f, error } = validateLand(req.body || {})

  if (error)
    return res.status(400).json({ error })

  const cols = LAND_COLS.map(([c]) => c)

  const { rows: [{ id }] } = await pool.query(`
    INSERT INTO lands (
      farmer_id,
      ${cols.join(', ')}
    )
    VALUES (
      $1,
      ${cols.map((_, i) => '$' + (i + 2)).join(', ')}
    )
    RETURNING id
  `, [
    req.farmer.farmer_id,
    ...landValues(f)
  ])

  res.status(201).json({ id })
}))

// Land details

farmerLands.get('/lands/:id', wrap(async (req, res) => {
  const land = await ownLand(
    idParam(req.params.id),
    req.farmer.farmer_id
  )

  if (!land) return notFound(res)

  res.json({
    ...landJson(land),
    crops: await cropsForLand(land.id)
  })
}))

// Edit land

farmerLands.put('/lands/:id', wrap(async (req, res) => {
  const land = await ownLand(
    idParam(req.params.id),
    req.farmer.farmer_id
  )

  if (!land) return notFound(res)

  const { value: f, error } = validateLand(req.body || {})

  if (error)
    return res.status(400).json({ error })

  const sets = LAND_COLS
    .map(([c], i) => `${c} = $${i + 3}`)
    .join(', ')

  await pool.query(`
    UPDATE lands
    SET ${sets},updated_at=now()
    WHERE id=$1 AND farmer_id=$2
  `, [
    land.id,
    req.farmer.farmer_id,
    ...landValues(f)
  ])

  res.json({ id: land.id })
}))

// Delete land

farmerLands.delete('/lands/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    DELETE FROM lands
    WHERE id=$1 AND farmer_id=$2
    RETURNING photo_path
  `, [
    idParam(req.params.id),
    req.farmer.farmer_id
  ])

  if (!rows[0]) return notFound(res)

  deleteImage(rows[0].photo_path)

  res.json({ ok: true })
}))

// ====================================================
// LAND PHOTOGRAPHS
// ====================================================

farmerLands.put('/lands/:id/photo', bigJson, wrap(async (req, res) => {
  const land = await ownLand(
    idParam(req.params.id),
    req.farmer.farmer_id
  )

  if (!land) return notFound(res)

  const img = saveImage(req.body?.image)

  if (img.error)
    return res.status(400).json({ error: img.error })

  await pool.query(
    'UPDATE lands SET photo_path=$1 WHERE id=$2',
    [img.path, land.id]
  )

  deleteImage(land.photo_path)

  res.json({ photoUrl: img.path })
}))

farmerLands.delete('/lands/:id/photo', wrap(async (req, res) => {
  const land = await ownLand(
    idParam(req.params.id),
    req.farmer.farmer_id
  )

  if (!land) return notFound(res)

  await pool.query(
    'UPDATE lands SET photo_path=NULL WHERE id=$1',
    [land.id]
  )

  deleteImage(land.photo_path)

  res.json({ photoUrl: null })
}))

// ====================================================
// REGISTER CROP UNDER EXISTING LAND
// ====================================================

farmerLands.post('/lands/:id/crops', wrap(async (req, res) => {
  const land = await ownLand(
    idParam(req.params.id),
    req.farmer.farmer_id
  )

  if (!land) return notFound(res)

  const { value: c, error } = validateCrop(
    req.body || {},
    land
  )

  if (error)
    return res.status(400).json({ error })

  const id = await transaction(async client => {
    await checkCropArea(client, land, c)

    const { rows: [{ id }] } = await client.query(`
      INSERT INTO crop_plans (
        land_id,
        ${CROP_COLS.join(', ')}
      )
      VALUES (
        $1,
        ${CROP_COLS.map((_, i) => '$' + (i + 2)).join(', ')}
      )
      RETURNING id
    `, [
      land.id,
      ...cropValues(c)
    ])

    await saveSubCrops(client, id, c.subCrops)

    return id
  })

  res.status(201).json({ id })
}))

// Verify crop ownership

async function ownCrop(cropId, farmerId) {
  const { rows } = await pool.query(`
    SELECT c.*,
      to_char(c.sowing_date,'YYYY-MM-DD') AS sowing_text,
      to_char(c.expected_harvest_date,'YYYY-MM-DD') AS harvest_text
    FROM crop_plans c
    JOIN lands l ON l.id=c.land_id
    WHERE c.id=$1 AND l.farmer_id=$2
  `, [cropId, farmerId])

  return rows[0]
}

// Get crop details

farmerLands.get('/crops/:cropId', wrap(async (req, res) => {
  const crop = await ownCrop(
    idParam(req.params.cropId),
    req.farmer.farmer_id
  )

  if (!crop) return notFound(res)

  const { rows: subs } = await pool.query(`
    SELECT *
    FROM sub_crops
    WHERE crop_plan_id=$1
    ORDER BY id
  `, [crop.id])

  const land = await ownLand(
    crop.land_id,
    req.farmer.farmer_id
  )

  res.json({
    ...cropJson(crop, subs),

    land: {
      id: land.id,
      landName: land.land_name,
      areaUnit: land.area_unit,
      cultivableArea: n(land.cultivable_area),
      surveyNumber: land.survey_number,
      totalArea: n(land.total_area)
    }
  })
}))

// Edit crop

farmerLands.put('/crops/:cropId', wrap(async (req, res) => {
  const crop = await ownCrop(
    idParam(req.params.cropId),
    req.farmer.farmer_id
  )

  if (!crop) return notFound(res)

  const land = await ownLand(
    crop.land_id,
    req.farmer.farmer_id
  )

  const { value: c, error } = validateCrop(
    req.body || {},
    land
  )

  if (error)
    return res.status(400).json({ error })

  await transaction(async client => {
    await checkCropArea(client, land, c, crop.id)

    const { rows: [cycle] } = await client.query(`
      SELECT id,
        to_char(planting_date,'YYYY-MM-DD') AS planted
      FROM crop_cycles
      WHERE crop_id=$1
    `, [crop.id])

    if (cycle && (c.sowingDate || null) !== cycle.planted) {
      throw Object.assign(
        new Error(
          'A saved crop cycle uses the original planting date. Delete an unstarted cycle before changing it.'
        ),
        { status: 400 }
      )
    }

    const { rowCount: finalCount } = await client.query(`
      SELECT 1
      FROM crop_harvest_records
      WHERE crop_id=$1 AND final_batch
    `, [crop.id])

    if (finalCount && c.cropStatus !== 'Harvested') {
      throw Object.assign(
        new Error(
          'This crop has a confirmed final harvest. Edit its harvest record first.'
        ),
        { status: 400 }
      )
    }

    await client.query(`
      UPDATE crop_plans
      SET ${CROP_COLS.map(
        (col, i) => `${col} = $${i + 2}`
      ).join(', ')}
      WHERE id=$1
    `, [
      crop.id,
      ...cropValues(c)
    ])

    await saveSubCrops(client, crop.id, c.subCrops)
  })

  res.json({
    id: crop.id,
    landId: crop.land_id
  })
}))

// Delete crop

farmerLands.delete('/crops/:cropId', wrap(async (req, res) => {
  const crop = await ownCrop(
    idParam(req.params.cropId),
    req.farmer.farmer_id
  )

  if (!crop) return notFound(res)

  await pool.query(
    'DELETE FROM crop_plans WHERE id=$1',
    [crop.id]
  )

  res.json({ ok: true })
}))

// ====================================================
// EXISTING MEMBER / ADMINISTRATOR LAND ROUTES
// Read-only access
// ====================================================

export const memberLands = Router()

memberLands.get('/', wrap(async (req, res) => {
  const limit = Math.min(
    Math.max(parseInt(req.query.limit) || 10, 1),
    100
  )

  const page = Math.max(
    parseInt(req.query.page) || 1,
    1
  )

  const q = str(req.query.q)
  const farmerId = str(req.query.farmerId).toUpperCase()

  const params = []
  const where = []

  if (farmerId) {
    params.push(farmerId)
    where.push(`l.farmer_id = $${params.length}`)
  }

  if (q) {
    params.push(
      '%' + q.replace(/[\\%_]/g, '\\$&') + '%'
    )

    const p = `$${params.length}`

    where.push(`
      (
        l.land_name ILIKE ${p}
        OR l.survey_number ILIKE ${p}
        OR l.village ILIKE ${p}
        OR l.district ILIKE ${p}
        OR l.state ILIKE ${p}
        OR l.farmer_id ILIKE ${p}
        OR f.full_name ILIKE ${p}
        OR EXISTS (
          SELECT 1
          FROM crop_plans c
          WHERE c.land_id=l.id
            AND c.major_crop ILIKE ${p}
        )
      )
    `)
  }

  const clause = where.length
    ? 'WHERE ' + where.join(' AND ')
    : ''

  const { rows: [{ count }] } = await pool.query(`
    SELECT COUNT(*)::int AS count
    FROM lands l
    JOIN farmers f ON f.farmer_id=l.farmer_id
    ${clause}
  `, params)

  const { rows } = await pool.query(`
    SELECT ${LAND_SELECT},
      f.full_name AS farmer_name
    FROM lands l
    JOIN farmers f ON f.farmer_id=l.farmer_id
    ${clause}
    ORDER BY l.id DESC
    LIMIT ${limit}
    OFFSET ${(page - 1) * limit}
  `, params)

  res.json({
    rows: rows.map(landJson),
    total: count,
    page,
    pages: Math.max(Math.ceil(count / limit), 1)
  })
}))

memberLands.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ${LAND_SELECT},
      f.full_name AS farmer_name
    FROM lands l
    JOIN farmers f ON f.farmer_id=l.farmer_id
    WHERE l.id=$1
  `, [idParam(req.params.id)])

  if (!rows[0]) return notFound(res)

  res.json({
    ...landJson(rows[0]),
    crops: await cropsForLand(rows[0].id)
  })
}))
