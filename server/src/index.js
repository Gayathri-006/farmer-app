import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { migrate, pool } from './db.js'
import { uploadsDir } from './photos.js'
import { requireFarmer, requireMember, requireAny, requireOperations } from './auth.js'
import farmerAuthRouter from './farmerAuth.js'
import { farmerLands, memberLands } from './lands.js'
import router from './routes.js'
import soilRouter from './soil.js'
import { farmerWater, adminWater } from './water.js'
import { farmerCrops, adminCrops } from './crops.js'
import { productionRouter } from './production.js'
import { protectionRouter } from './protection.js'
import { adminReports } from './adminReports.js'
import { operationsRouter } from './operations.js'
import { aiRouter } from './aiReports.js'

const app = express()
app.disable('x-powered-by')

// Browser dev server + Capacitor apps (Android WebView uses http(s)://localhost, iOS uses capacitor://localhost)
const allowedOrigins = [
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'capacitor://localhost', 'ionic://localhost', 'http://localhost', 'https://localhost',
  ...(process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
]
app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)) }))
// Normal requests are small. Photo uploads (…/photo) are parsed with a bigger limit inside lands.js.
const smallJson = express.json({ limit: '100kb' })
const soilUploadJson = express.json({ limit: '6mb' })
app.use((req, res, next) => {
  if (req.method==='POST' && req.path==='/api/production/documents') return next()
  if (req.path.endsWith('/photo')) return next()
  if (req.method==='POST' && req.path==='/api/my/protection/issues') return next()
  if(req.method==='POST' && /^\/api\/my\/crop-management\/\d+\/photos$/.test(req.path)) return next()
  if (req.method === 'POST' && /^\/api\/my\/water\/sources\/\d+\/photos$/.test(req.path)) return next()
  if (['POST','PUT'].includes(req.method) && /^\/api\/my\/soil\/lands\/\d+\/documents(?:\/\d+)?$/.test(req.path)) return next()
  return smallJson(req,res,next)
})
app.get('/api/health', (_req, res) => res.json({ ok: true }))
// Uploaded photos. File names are random, so only people who were shown a photo can see its link.
app.use('/api/uploads', express.static(uploadsDir, { maxAge: '7d', immutable: true, index: false, setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff') }))

app.use('/api', farmerAuthRouter)                    // farmer login + /session
app.use('/api/my/soil', requireFarmer, (req, res, next) => {
  if (['POST','PUT'].includes(req.method) && /^\/lands\/\d+\/documents(?:\/\d+)?$/.test(req.path)) return soilUploadJson(req,res,next)
  next()
}, soilRouter)
app.use('/api/ai', requireAny, aiRouter)
app.use('/api/operations', requireOperations, operationsRouter)
app.use('/api/admin/reporting', requireMember, adminReports)
app.use('/api/production', requireAny, productionRouter)
app.use('/api/my/protection', requireFarmer, protectionRouter)
app.use('/api/my/crop-management', requireFarmer, farmerCrops)
app.use('/api/admin/crops', requireMember, adminCrops)
app.use('/api/my/water', requireFarmer, farmerWater)
app.use('/api/admin/water', requireMember, adminWater)
app.use('/api/my', requireFarmer, farmerLands)       // a farmer's own lands and crops
app.use('/api/lands', requireMember, memberLands)    // members can view all lands (read only)
app.use('/api', router)                              // everything from the first version
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }))

// After `npm run build`, the server also serves the website itself.
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

app.use((err, _req, res, _next) => {
  if (err.code === '23503') return res.status(409).json({ error: 'This record is linked to existing history and cannot be deleted.' })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'File or request is too large.' })
  console.error(err)
  res.status(err.type === 'entity.parse.failed' ? 400 : 500).json({ error: err.type === 'entity.parse.failed' ? 'Invalid request.' : 'Something went wrong on the server.' })
})

const port = Number(process.env.PORT) || 4000
try {
  await migrate()
  // 0.0.0.0 so phones / emulators on the network can reach the API, not just localhost
  app.listen(port, '0.0.0.0', () => console.log(`✓ API running at http://localhost:${port} and on your network IP  (database connected)`))
} catch (e) {
  console.error('\n✗ Could not connect to PostgreSQL:', e.message || e.code || e)
  console.error('  Check DATABASE_URL in server/.env and make sure the database exists.\n')
  await pool.end().catch(() => {})
  process.exit(1)
}