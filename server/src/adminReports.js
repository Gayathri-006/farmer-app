import { Router } from 'express'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'
import { pool } from './db.js'
import { catalog } from './adminCatalog.js'

export const adminReports=Router()
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next)
const fail=(message,status=400)=>Object.assign(new Error(message),{status})
const get=(key)=>{if(!Object.hasOwn(catalog,key))throw fail('Unknown report.',404);return catalog[key]}
const meta=({sql,...rest})=>rest
const dims={farmer:'farmer_id, farmer',land:'farmer_id, farmer, land_id, land',crop:'crop',state:'state',district:'state, district',village:'state, district, village',category:'category',status:'status',month:"to_char(record_date,'YYYY-MM')"}
const MAX_EXPORT=10000
const customDims=['water_source','method','seed_type','seed_source','season','crop_year','item','store','unit','name','laboratory','severity','kind','source_type','grade','event']
const qs=(q,k)=>typeof q[k]==='string'?q[k].trim():''
const quote=k=>'"'+k+'"'
function filters(report,q){
 const params=[], conditions=[]
 const bind=v=>{params.push(v);return '$'+params.length}
 for(const k of ['farmer_id','land_id','crop_id','state','district','village','category','status']){
  const v=qs(q,k)
  if(v){ if(v.length>250)throw fail('Filter too long.');conditions.push(`${quote(k)}::text=${bind(v)}`) }
 }
 for(const [key,op] of [['from','>='],['to','<=']]){
  const v=qs(q,key)
  if(v&&!report.snapshot){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw fail('Enter a valid date.')
   conditions.push(`record_date ${op} ${bind(v)}::date`)
  }
 }
 if(!report.snapshot&&qs(q,'from')&&qs(q,'to')&&qs(q,'from')>qs(q,'to'))throw fail('Start date must precede end date.')
 const search=qs(q,'search').slice(0,200)
 if(search)conditions.push(`strpos(lower(row_to_json(d)::text),lower(${bind(search)}))>0`)
 return {base:`WITH data AS (${report.sql}), filtered AS (SELECT * FROM data d ${conditions.length?'WHERE '+conditions.join(' AND '):''})`,params}
}
function measureSQL(r){
 return r.measure?`, ${r.measure.aggregate==='avg'?'avg':'sum'}(${quote(r.measure.key)})::float8 AS measure`:', NULL::float8 AS measure'
}
function sortSQL(r,q){
 const sort=qs(q,'sort')
 return r.columns.some(c=>c.key===sort)?`${quote(sort)} ${qs(q,'dir')==='asc'?'ASC':'DESC'} NULLS LAST, id`:'record_date DESC NULLS LAST, id DESC'
}
async function reportData(r,q,exportAll=false){
 const {base,params}=filters(r,q)
 const size=100
 const page=Math.min(100000,Math.max(1,parseInt(qs(q,'page'))||1))
 const group=qs(q,'group')||'category'
 const extraGroup=customDims.includes(group)&&r.columns.some(c=>c.key===group)
 if(!Object.hasOwn(dims,group)&&!extraGroup)throw fail('Invalid grouping.')
 const dim=extraGroup?quote(group):dims[group]
 const client=await pool.connect()
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  await client.query("SET LOCAL statement_timeout='25s'")
  const totals=(await client.query(`${base} SELECT count(*)::int AS count ${measureSQL(r)} FROM filtered`,params)).rows[0]
  if(exportAll&&totals.count>MAX_EXPORT)throw fail('More than 10,000 matching rows. Narrow your filters before exporting.',413)
  const detail=await client.query(`${base} SELECT * FROM filtered ORDER BY ${sortSQL(r,q)} LIMIT ${exportAll?MAX_EXPORT:size} OFFSET ${exportAll?0:(page-1)*size}`,params)
  const numeric=detail.fields.filter(f=>[20,21,23,700,701,1700].includes(f.dataTypeID)&&f.name!=='id'&&!f.name.endsWith('_id')).map(f=>f.name)
  const rows=detail.rows.map(row=>{for(const k of numeric){const v=row[k];if(typeof v==='string'&&v.replace(/[^0-9]/g,'').length<=15&&Number.isFinite(Number(v)))row[k]=Number(v)}return row})
  const groups=(await client.query(`${base} SELECT concat_ws(' / ',${dim}) AS name,count(*)::int AS count ${measureSQL(r)} FROM filtered GROUP BY ${dim} ORDER BY count DESC,name LIMIT 101`,params)).rows
  await client.query('COMMIT')
  return {report:meta(r),totals,rows,groups:groups.slice(0,100),moreGroups:groups.length>100,page,pages:Math.max(1,Math.ceil(totals.count/size)),generatedAt:new Date().toISOString()}
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
adminReports.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()})
adminReports.get('/catalog',(_req,res)=>res.json(Object.values(catalog).map(r=>({...meta(r),groupFields:customDims.filter(k=>r.columns.some(c=>c.key===k))}))))
adminReports.get('/options',wrap(async(_req,res)=>{
 const [farmers,lands,crops]=await Promise.all([
  pool.query('SELECT farmer_id AS id,full_name AS name,state,district,village FROM farmers ORDER BY full_name'),
  pool.query('SELECT id,farmer_id,land_name AS name,survey_number FROM lands ORDER BY land_name'),
  pool.query('SELECT p.id,p.land_id,l.farmer_id,p.major_crop AS name,p.season,p.crop_year FROM crop_plans p JOIN lands l ON l.id=p.land_id ORDER BY p.major_crop')
 ])
 res.json({farmers:farmers.rows,lands:lands.rows,crops:crops.rows})
}))
adminReports.get('/dashboard',wrap(async(_req,res)=>{
 const keys=['farmers','lands','crops','harvest','soil-coverage','water','schedule','issues','spray-safety','wages-due','stock','stock-expiry','reorder','overdue-followups','ops-pending','ops-journals']
 const data=await Promise.all(keys.map(async key=>{
  const r=get(key);const {rows:[row]}=await pool.query(`SELECT count(*)::int AS count ${measureSQL(r)} FROM (${r.sql}) d`)
  return {key,title:r.title,...row,measureLabel:r.measure?.label||null}
 }))
 const trend=(await pool.query(`SELECT to_char(created_at,'YYYY-MM') AS month,count(*)::int AS count FROM farmers WHERE created_at>=date_trunc('month',now())-interval '11 months' GROUP BY 1 ORDER BY 1`)).rows
 const recent=(await pool.query('SELECT farmer_id,full_name,state,district,created_at FROM farmers ORDER BY created_at DESC LIMIT 6')).rows
 res.json({data,trend,recent,generatedAt:new Date().toISOString()})
}))
adminReports.get('/data/:key',wrap(async(req,res)=>res.json(await reportData(get(req.params.key),req.query))))
const cell=v=>v==null?'':v instanceof Date?v.toISOString():typeof v==='object'?JSON.stringify(v):typeof v==='boolean'?String(v):v
function sheetValue(v){const x=cell(v);return typeof x==='string'?x.slice(0,32767):x}
adminReports.get('/export/:key/:format',wrap(async(req,res)=>{
 const r=get(req.params.key),format=req.params.format
 if(!['xlsx','pdf'].includes(format))throw fail('Unknown export format.')
 const d=await reportData(r,req.query,true)
 if(format==='pdf'&&d.totals.count>1000)throw fail('PDF supports up to 1,000 detail rows. Narrow filters or use Excel.',413)
 const filename=r.key+'-'+new Date().toISOString().slice(0,10)+'.'+format
 if(format==='xlsx'){
  const book=new ExcelJS.Workbook()
  const summary=book.addWorksheet('Summary')
  summary.addRows([[r.title],['Generated',d.generatedAt],['Matching records',d.totals.count],[r.measure?.label||'Measure',d.totals.measure],['Filters',JSON.stringify(req.query)],['Notes',r.note],[],['Group','Records',r.measure?.label||'Measure'],...d.groups.map(g=>[g.name,g.count,g.measure])])
  if(d.moreGroups)summary.addRow(['Group summary limited to first 100; detail contains all matching rows.'])
  summary.columns=[{width:48},{width:55},{width:24}]
  summary.getRow(1).font={bold:true,size:16,color:{argb:'FF36552D'}}
  const ws=book.addWorksheet('Detailed register',{views:[{state:'frozen',ySplit:1}]})
  ws.columns=r.columns.map(c=>({header:c.label,key:c.key,width:Math.min(38,Math.max(16,c.label.length+4))}))
  for(const row of d.rows)ws.addRow(Object.fromEntries(r.columns.map(c=>[c.key,sheetValue(row[c.key])])))
  ws.autoFilter={from:{row:1,column:1},to:{row:1,column:r.columns.length}}
  ws.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}}
  ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF45613C'}}
  res.attachment(filename).type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  await book.xlsx.write(res);res.end()
 }else{
  // Record-block PDF avoids cutting wide registers across paper edges.
  const doc=new PDFDocument({size:'A4',margin:40,bufferPages:true,info:{Title:r.title,Author:'AgriSeva'}})
  res.attachment(filename).type('application/pdf');doc.pipe(res)
  doc.fontSize(20).fillColor('#36552d').text('AgriSeva | '+r.title)
  doc.fontSize(10).fillColor('#202520').text('Generated: '+d.generatedAt).text('Matching records: '+d.totals.count)
  if(r.measure)doc.text(r.measure.label+': '+(d.totals.measure??'Not recorded'))
  doc.text('Filters: '+JSON.stringify(req.query)).text(r.note||'').moveDown()
  doc.fontSize(13).text('Grouped summary').fontSize(10)
  for(const g of d.groups)doc.text(g.name+' | Records: '+g.count+(g.measure==null?'':' | '+g.measure))
  if(d.moreGroups)doc.text('First 100 groups shown.')
  for(const row of d.rows){
   if(doc.y>doc.page.height-150)doc.addPage()
   doc.moveDown().fontSize(12).fillColor('#36552d').text('Record '+row.id+' | '+(row.farmer||''))
   doc.fontSize(9).fillColor('#202520')
   for(const c of r.columns){const v=cell(row[c.key]);if(v!=='')doc.text(c.label+': '+String(v),{lineGap:1})}
  }
  const range=doc.bufferedPageRange()
  for(let i=range.start;i<range.start+range.count;i++){doc.switchToPage(i);doc.fontSize(8).text('AgriSeva • '+(i+1)+' / '+range.count,40,doc.page.height-32,{lineBreak:false})}
  doc.end()
 }
}))
adminReports.use((err,_req,res,next)=>{if(res.headersSent)return next(err);if(err.status)return res.status(err.status).json({error:err.message});next(err)})
