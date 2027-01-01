import { Router, json } from 'express'
import { pool } from './db.js'

export const farmerWater = Router()
export const adminWater = Router()
const types=['Open well','Borewell','Farm pond','River','Canal','Reservoir','Rainwater harvesting','Other']
const availability=['Available','Limited','Dry','Unavailable','Unknown']
const methods=['Drip','Sprinkler','Flood','Furrow','Manual','Other']
const bad=(message,status=400)=>{throw Object.assign(new Error(message),{status})}
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(e=>{
  if(e.status>=400&&e.status<500)return res.status(e.status).json({error:e.message})
  if(e.code==='23503')return res.status(409).json({error:'A linked land, crop or water source has changed. Refresh and try again.'})
  next(e)
})
const me=req=>req.farmer.farmer_id
function id(v,label='Record',optional=false){
  if(optional&&(v==null||v===''))return null
  if(!['string','number'].includes(typeof v)||!/^\d+$/.test(String(v))||Number(v)<1||Number(v)>2147483647)bad(label+' is invalid.')
  return Number(v)
}
function text(v,label,max=180,required=false){
  if(v==null)v=''
  if(typeof v!=='string'||v.trim().length>max||v.includes('\0'))bad(label+' is invalid or too long.')
  v=v.trim();if(required&&!v)bad(label+' is required.');return v||null
}
function choice(v,options,label){if(!options.includes(v))bad('Select a valid '+label+'.');return v}
function number(v,label,{optional=false,positive=false,max=1e12,scale=3}={}){
  if(v==null||v===''){if(optional)return null;bad(label+' is required.')}
  if(!['number','string'].includes(typeof v)||!/^\d+(?:\.\d+)?$/.test(String(v)))bad('Enter a valid '+label+'.')
  const n=Number(v)
  if(!Number.isFinite(n)||n<0||(positive&&n<=0)||n>max||Math.abs(n*10**scale-Math.round(n*10**scale))>0.01)bad(label+' is out of range or has too many decimal places.')
  return n
}
function date(v,label){
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))bad('Enter a valid '+label+'.')
  const d=new Date(v+'T00:00:00Z')
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v||v<'1900-01-01'||v>'9999-12-31')bad('Enter a valid '+label+'.')
  return v
}
async function today(c=pool){return (await c.query("SELECT to_char(CURRENT_DATE,'YYYY-MM-DD') AS today")).rows[0].today}
async function tx(fn){
  const c=await pool.connect()
  try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result}
  catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
const sourceSelect=`s.id,s.land_id AS "landId",l.land_name AS "landName",s.name,s.source_type AS "sourceType",s.availability,
  s.capacity_litres::float AS "capacityLitres",s.depth_metres::float AS "depthMetres",s.quality,
  s.seasonal_availability AS "seasonalAvailability",s.notes,(s.archived_at IS NOT NULL) AS archived,
  (SELECT count(*)::int FROM water_source_photos p WHERE p.source_id=s.id) AS "photoCount"`
const recordSelect=`r.id,r.land_id AS "landId",l.land_name AS "landName",l.farmer_id AS "farmerId",r.crop_id AS "cropId",
  COALESCE(c.major_crop,r.crop_name) AS "cropName",r.source_id AS "sourceId",s.name AS "sourceName",
  to_char(r.irrigation_date,'YYYY-MM-DD') AS "irrigationDate",r.method,r.quantity_litres::float AS "quantityLitres",
  r.duration_minutes::float AS "durationMinutes",r.notes`
const recordFrom=`FROM irrigation_records r JOIN lands l ON l.id=r.land_id JOIN water_sources s ON s.id=r.source_id LEFT JOIN crop_plans c ON c.id=r.crop_id`
const scheduleSelect=`q.id,q.land_id AS "landId",l.land_name AS "landName",q.crop_id AS "cropId",
  COALESCE(c.major_crop,q.crop_name) AS "cropName",q.source_id AS "sourceId",s.name AS "sourceName",q.method,
  to_char(q.planned_date,'YYYY-MM-DD') AS "plannedDate",q.planned_litres::float AS "plannedLitres",q.notes,
  CASE WHEN q.status='Pending' THEN CASE WHEN q.planned_date<CURRENT_DATE THEN 'Missed' ELSE 'Upcoming' END ELSE q.status END AS status,
  q.completed_record_id AS "completedRecordId",q.completed_at AS "completedAt"`
const scheduleFrom=`FROM irrigation_schedules q JOIN lands l ON l.id=q.land_id JOIN water_sources s ON s.id=q.source_id LEFT JOIN crop_plans c ON c.id=q.crop_id`
async function land(c,farmer,landId){
  const {rows:[row]}=await c.query('SELECT id FROM lands WHERE id=$1 AND farmer_id=$2 FOR KEY SHARE',[landId,farmer])
  if(!row)bad('Land not found.',404)
}
async function links(c,farmer,b,{allowArchivedId=null}={}){
  const landId=id(b?.landId,'Land'), cropId=id(b?.cropId,'Crop',true),sourceId=id(b?.sourceId,'Water source')
  await land(c,farmer,landId)
  const {rows:[source]}=await c.query('SELECT id,archived_at FROM water_sources WHERE id=$1 AND land_id=$2 FOR SHARE',[sourceId,landId])
  if(!source||(source.archived_at&&sourceId!==allowArchivedId))bad('Choose an available water source registered for this land.')
  let cropName=null
  if(cropId){
    const {rows:[crop]}=await c.query('SELECT major_crop FROM crop_plans WHERE id=$1 AND land_id=$2 FOR KEY SHARE',[cropId,landId])
    if(!crop)bad('Choose a crop registered under the selected land.')
    cropName=crop.major_crop
  }
  return [landId,cropId,cropName,sourceId]
}
async function owned(c,table,recordId,farmer,lock=false){
  // Table is supplied only by fixed internal calls, not by request input.
  const {rows:[r]}=await c.query(`SELECT x.* FROM ${table} x JOIN lands l ON l.id=x.land_id WHERE x.id=$1 AND l.farmer_id=$2 ${lock?'FOR UPDATE OF x':''}`,[recordId,farmer])
  if(!r)bad('Record not found.',404)
  return r
}
function sourceValues(b){return [text(b?.name,'Source name',120,true),choice(b?.sourceType,types,'source type'),choice(b?.availability,availability,'availability'),
  number(b?.capacityLitres,'capacity',{optional:true}),number(b?.depthMetres,'depth',{optional:true,max:1000000}),text(b?.quality,'Quality information',500),text(b?.seasonalAvailability,'Seasonal availability',180),text(b?.notes,'Notes',1000)]}
farmerWater.get('/sources',wrap(async(req,res)=>{
  const {rows}=await pool.query(`SELECT ${sourceSelect} FROM water_sources s JOIN lands l ON l.id=s.land_id WHERE l.farmer_id=$1 ORDER BY s.archived_at NULLS FIRST,s.id DESC`,[me(req)])
  res.json(rows)
}))
farmerWater.get('/sources/:id',wrap(async(req,res)=>{
  const {rows:[s]}=await pool.query(`SELECT ${sourceSelect} FROM water_sources s JOIN lands l ON l.id=s.land_id WHERE s.id=$1 AND l.farmer_id=$2`,[id(req.params.id),me(req)])
  if(!s)bad('Water source not found.',404)
  const {rows:photos}=await pool.query('SELECT id,mime FROM water_source_photos WHERE source_id=$1 ORDER BY id',[s.id])
  res.json({...s,photos})
}))
farmerWater.post('/sources',wrap(async(req,res)=>{
  const result=await tx(async c=>{const lid=id(req.body?.landId,'Land');await land(c,me(req),lid)
    return (await c.query(`INSERT INTO water_sources(land_id,name,source_type,availability,capacity_litres,depth_metres,quality,seasonal_availability,notes)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,[lid,...sourceValues(req.body)])).rows[0]})
  res.status(201).json(result)
}))
farmerWater.put('/sources/:id',wrap(async(req,res)=>{
  await tx(async c=>{
    const s=await owned(c,'water_sources',id(req.params.id),me(req),true),lid=id(req.body?.landId,'Land')
    if(s.archived_at)bad('Archived sources cannot be edited.',409)
    await land(c,me(req),lid)
    if(lid!==s.land_id&&(await c.query('SELECT 1 FROM irrigation_records WHERE source_id=$1 UNION ALL SELECT 1 FROM irrigation_schedules WHERE source_id=$1 LIMIT 1',[s.id])).rowCount)bad('A source linked to irrigation cannot be moved to another land.',409)
    await c.query(`UPDATE water_sources SET land_id=$2,name=$3,source_type=$4,availability=$5,capacity_litres=$6,depth_metres=$7,quality=$8,seasonal_availability=$9,notes=$10,updated_at=now() WHERE id=$1`,[s.id,lid,...sourceValues(req.body)])
  });res.json({ok:true})
}))
farmerWater.delete('/sources/:id',wrap(async(req,res)=>{
  const archived=await tx(async c=>{
    const s=await owned(c,'water_sources',id(req.params.id),me(req),true)
    if((await c.query("SELECT 1 FROM irrigation_schedules WHERE source_id=$1 AND status='Pending' LIMIT 1",[s.id])).rowCount)bad('Cancel or complete pending schedules using this source before deleting it.',409)
    const used=(await c.query('SELECT 1 FROM irrigation_records WHERE source_id=$1 UNION ALL SELECT 1 FROM irrigation_schedules WHERE source_id=$1 LIMIT 1',[s.id])).rowCount
    if(used){await c.query('UPDATE water_sources SET archived_at=now() WHERE id=$1',[s.id]);return true}
    await c.query('DELETE FROM water_sources WHERE id=$1',[s.id]);return false
  });res.json({ok:true,archived})
}))
function photoData(v){
  const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(typeof v==='string'?v:'')
  if(!m)bad('Choose a JPEG, PNG or WebP image.')
  const b=Buffer.from(m[2],'base64'),mime=m[1]
  if(!b.length||b.length>3145728||b.toString('base64')!==m[2])bad('Image must be valid and under 3 MB.')
  const valid=mime==='image/jpeg'?b.subarray(0,3).equals(Buffer.from([255,216,255])):mime==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP'
  if(!valid)bad('Invalid image file.')
  return [mime,b]
}
farmerWater.post('/sources/:id/photos',json({limit:'5mb'}),wrap(async(req,res)=>{
  const result=await tx(async c=>{
    const s=await owned(c,'water_sources',id(req.params.id),me(req),true)
    if(s.archived_at)bad('Archived source.',409)
    if(Number((await c.query('SELECT count(*) FROM water_source_photos WHERE source_id=$1',[s.id])).rows[0].count)>=10)bad('Up to ten photos per source.')
    return (await c.query('INSERT INTO water_source_photos(source_id,mime,content) VALUES($1,$2,$3) RETURNING id',[s.id,...photoData(req.body?.image)])).rows[0]
  });res.status(201).json(result)
}))
farmerWater.get('/sources/:id/photos/:photoId',wrap(async(req,res)=>{
  const s=await owned(pool,'water_sources',id(req.params.id),me(req))
  const {rows:[p]}=await pool.query('SELECT mime,content FROM water_source_photos WHERE id=$1 AND source_id=$2',[id(req.params.photoId),s.id])
  if(!p)bad('Photo not found.',404)
  res.set('Cache-Control','private, no-store').json({image:'data:'+p.mime+';base64,'+p.content.toString('base64')})
}))
farmerWater.delete('/sources/:id/photos/:photoId',wrap(async(req,res)=>{
  const s=await owned(pool,'water_sources',id(req.params.id),me(req))
  if(!(await pool.query('DELETE FROM water_source_photos WHERE id=$1 AND source_id=$2',[id(req.params.photoId),s.id])).rowCount)bad('Photo not found.',404)
  res.json({ok:true})
}))
function actualValues(b,when){const d=date(b?.irrigationDate,'irrigation date');if(d>when)bad('Irrigation date cannot be in the future.');return [d,choice(b?.method,methods,'irrigation method'),number(b?.quantityLitres,'water quantity',{positive:true}),number(b?.durationMinutes,'duration in minutes',{positive:true,max:1e8,scale:2}),text(b?.notes,'Notes',1000)]}
async function insertRecord(c,link,actual){return (await c.query(`INSERT INTO irrigation_records(land_id,crop_id,crop_name,source_id,irrigation_date,method,quantity_litres,duration_minutes,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,[...link,...actual])).rows[0]}
farmerWater.get('/records',wrap(async(req,res)=>res.json((await pool.query(`SELECT ${recordSelect} ${recordFrom} WHERE l.farmer_id=$1 ORDER BY r.irrigation_date DESC,r.id DESC`,[me(req)])).rows)))
farmerWater.post('/records',wrap(async(req,res)=>{
  const r=await tx(async c=>insertRecord(c,await links(c,me(req),req.body),actualValues(req.body,await today(c))))
  res.status(201).json(r)
}))
farmerWater.get('/records/:id',wrap(async(req,res)=>{
  const {rows:[r]}=await pool.query(`SELECT ${recordSelect} ${recordFrom} WHERE l.farmer_id=$1 AND r.id=$2`,[me(req),id(req.params.id)])
  if(!r)bad('Irrigation record not found.',404);res.json(r)
}))
farmerWater.put('/records/:id',wrap(async(req,res)=>{
  await tx(async c=>{
    const r=await owned(c,'irrigation_records',id(req.params.id),me(req),true)
    const link=await links(c,me(req),req.body,{allowArchivedId:r.source_id})
    if(link[0]!==r.land_id||link[1]!==r.crop_id||link[3]!==r.source_id){
      if((await c.query('SELECT 1 FROM irrigation_schedules WHERE completed_record_id=$1',[r.id])).rowCount)bad('This completed schedule record must keep its original land, crop and source.',409)
    }
    if(link[1]===null&&r.crop_id===null&&link[0]===r.land_id)link[2]=r.crop_name
    await c.query(`UPDATE irrigation_records SET land_id=$2,crop_id=$3,crop_name=$4,source_id=$5,irrigation_date=$6,method=$7,quantity_litres=$8,duration_minutes=$9,notes=$10,updated_at=now() WHERE id=$1`,[r.id,...link,...actualValues(req.body,await today(c))])
  });res.json({ok:true})
}))
farmerWater.delete('/records/:id',wrap(async(req,res)=>{
  await tx(async c=>{const r=await owned(c,'irrigation_records',id(req.params.id),me(req),true);await c.query('DELETE FROM irrigation_records WHERE id=$1',[r.id])})
  res.json({ok:true})
}))
function plannedValues(b,when){const d=date(b?.plannedDate,'planned date');if(d<when)bad('Choose today or a future date.');return [d,choice(b?.method,methods,'irrigation method'),number(b?.plannedLitres,'planned water quantity',{positive:true}),text(b?.notes,'Notes',1000)]}
farmerWater.get('/schedules',wrap(async(req,res)=>res.json((await pool.query(`SELECT ${scheduleSelect} ${scheduleFrom} WHERE l.farmer_id=$1 ORDER BY q.planned_date,q.id`,[me(req)])).rows)))
farmerWater.get('/schedules/:id',wrap(async(req,res)=>{
  const {rows:[r]}=await pool.query(`SELECT ${scheduleSelect} ${scheduleFrom} WHERE l.farmer_id=$1 AND q.id=$2`,[me(req),id(req.params.id)])
  if(!r)bad('Schedule not found.',404);res.json(r)
}))
farmerWater.post('/schedules',wrap(async(req,res)=>{
  const r=await tx(async c=>(await c.query(`INSERT INTO irrigation_schedules(land_id,crop_id,crop_name,source_id,planned_date,method,planned_litres,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,[...await links(c,me(req),req.body),...plannedValues(req.body,await today(c))])).rows[0])
  res.status(201).json(r)
}))
farmerWater.put('/schedules/:id',wrap(async(req,res)=>{
  await tx(async c=>{
    const q=await owned(c,'irrigation_schedules',id(req.params.id),me(req),true)
    if(q.status!=='Pending')bad('Only upcoming or missed schedules can be edited.',409)
    const link=await links(c,me(req),req.body)
    if(link[1]===null&&q.crop_id===null&&link[0]===q.land_id)link[2]=q.crop_name
    await c.query(`UPDATE irrigation_schedules SET land_id=$2,crop_id=$3,crop_name=$4,source_id=$5,planned_date=$6,method=$7,planned_litres=$8,notes=$9,updated_at=now() WHERE id=$1`,[q.id,...link,...plannedValues(req.body,await today(c))])
  });res.json({ok:true})
}))
farmerWater.post('/schedules/:id/cancel',wrap(async(req,res)=>{
  await tx(async c=>{const q=await owned(c,'irrigation_schedules',id(req.params.id),me(req),true)
    if(q.status!=='Pending')bad('This schedule is no longer pending.',409)
    await c.query("UPDATE irrigation_schedules SET status='Cancelled',updated_at=now() WHERE id=$1",[q.id])})
  res.json({ok:true})
}))
farmerWater.post('/schedules/:id/complete',wrap(async(req,res)=>{
  if(req.body?.confirmed!==true)bad('Confirm actual irrigation before marking complete.')
  const r=await tx(async c=>{
    const q=await owned(c,'irrigation_schedules',id(req.params.id),me(req),true)
    if(q.status!=='Pending')bad('This schedule has already been completed or cancelled.',409)
    const link=await links(c,me(req),{landId:q.land_id,cropId:q.crop_id,sourceId:q.source_id},{allowArchivedId:q.source_id})
    if(!q.crop_id)link[2]=q.crop_name
    const r=await insertRecord(c,link,actualValues(req.body,await today(c)))
    await c.query("UPDATE irrigation_schedules SET status='Completed',completed_record_id=$2,completed_at=now(),updated_at=now() WHERE id=$1",[q.id,r.id]);return r
  });res.json({recordId:r.id})
}))
farmerWater.delete('/schedules/:id',wrap(async(req,res)=>{
  await tx(async c=>{const q=await owned(c,'irrigation_schedules',id(req.params.id),me(req),true);await c.query('DELETE FROM irrigation_schedules WHERE id=$1',[q.id])})
  res.json({ok:true})
}))
function filter(req,farmer){
  const args=[],where=[]
  const add=(sql,val)=>{args.push(val);where.push(sql.replace('?', '$'+args.length))}
  if(farmer!=null)add('l.farmer_id=?',farmer)
  else if(req.query.farmerId)add('l.farmer_id=?',text(req.query.farmerId,'Farmer ID',100,true))
  if(req.query.landId)add('r.land_id=?',id(req.query.landId,'Land'))
  if(req.query.cropId)add('r.crop_id=?',id(req.query.cropId,'Crop'))
  if(req.query.from)add('r.irrigation_date>=?',date(req.query.from,'start date'))
  if(req.query.to)add('r.irrigation_date<=?',date(req.query.to,'end date'))
  if(req.query.from&&req.query.to&&req.query.from>req.query.to)bad('Start date must not be after end date.')
  return {args,where:where.length?'WHERE '+where.join(' AND '):''}
}
async function usage(req,farmer){
  const {args,where}=filter(req,farmer)
  const base=`${recordFrom} ${where}`
  const groups=async(key,label)=> (await pool.query(`SELECT ${key} AS key,${label} AS label,SUM(r.quantity_litres)::float AS litres ${base} GROUP BY 1,2 ORDER BY litres DESC,2`,args)).rows
  const month=await pool.query(`SELECT to_char(r.irrigation_date,'YYYY-MM') AS key,to_char(r.irrigation_date,'YYYY-MM') AS label,SUM(r.quantity_litres)::float AS litres ${base} GROUP BY 1,2 ORDER BY 1`,args)
  const {rows:[total]}=await pool.query(`SELECT count(*)::int AS count,COALESCE(SUM(r.quantity_litres),0)::float AS litres ${base}`,args)
  const limit=req.query.limit===undefined?100:id(req.query.limit,'Page size'),offset=req.query.offset===undefined?0:number(req.query.offset,'Offset',{max:1e7,scale:0})
  if(limit>500)bad('Page size must not exceed 500.')
  const {rows:records}=await pool.query(`SELECT ${recordSelect} ${base} ORDER BY r.irrigation_date DESC,r.id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,limit,offset])
  return {totalLitres:total.litres,recordCount:total.count,monthly:month.rows,byLand:await groups('r.land_id','l.land_name'),byCrop:await groups('r.crop_id','COALESCE(c.major_crop,r.crop_name,\'No crop selected\')'),bySource:await groups('r.source_id','s.name'),byFarmer:farmer==null?await groups('l.farmer_id','l.farmer_id'):undefined,records,limit,offset}
}
farmerWater.get('/usage',wrap(async(req,res)=>res.json(await usage(req,me(req)))))
farmerWater.get('/dashboard',wrap(async(req,res)=>{
  const farmer=me(req),d=await today()
  const {rows:sources}=await pool.query(`SELECT ${sourceSelect} FROM water_sources s JOIN lands l ON l.id=s.land_id WHERE l.farmer_id=$1 AND s.archived_at IS NULL ORDER BY s.id DESC`,[farmer])
  const {rows:[total]}=await pool.query(`SELECT count(*)::int AS count,COALESCE(SUM(r.quantity_litres) FILTER(WHERE r.irrigation_date>=date_trunc('month',CURRENT_DATE)),0)::float AS "monthLitres" ${recordFrom} WHERE l.farmer_id=$1`,[farmer])
  const {rows:upcoming}=await pool.query(`SELECT ${scheduleSelect} ${scheduleFrom} WHERE l.farmer_id=$1 AND q.status='Pending' AND q.planned_date>=CURRENT_DATE ORDER BY q.planned_date,q.id LIMIT 5`,[farmer])
  const {rows:[pending]}=await pool.query(`SELECT count(*)::int AS count FROM irrigation_schedules q JOIN lands l ON l.id=q.land_id WHERE l.farmer_id=$1 AND q.status='Pending' AND q.planned_date>=CURRENT_DATE`,[farmer])
  const {rows:recent}=await pool.query(`SELECT ${recordSelect} ${recordFrom} WHERE l.farmer_id=$1 ORDER BY r.irrigation_date DESC,r.id DESC LIMIT 5`,[farmer])
  res.json({today:d,sourceCount:sources.length,recordCount:total.count,monthLitres:total.monthLitres,upcomingCount:pending.count,sources,upcoming,recent})
}))
// The verified administrator guard is applied by index.js.
adminWater.get('/usage',wrap(async(req,res)=>res.json(await usage(req,null))))
adminWater.get('/sources',wrap(async(req,res)=>{
  const args=[],conditions=[]
  if(req.query.farmerId){args.push(text(req.query.farmerId,'Farmer ID',100,true));conditions.push('l.farmer_id=$'+args.length)}
  if(req.query.landId){args.push(id(req.query.landId,'Land'));conditions.push('s.land_id=$'+args.length)}
  const {rows}=await pool.query(`SELECT ${sourceSelect},l.farmer_id AS "farmerId" FROM water_sources s JOIN lands l ON l.id=s.land_id ${conditions.length?'WHERE '+conditions.join(' AND '):''} ORDER BY s.id DESC`,args)
  res.json(rows)
}))
adminWater.get('/schedules',wrap(async(req,res)=>{
  const args=[],conditions=[]
  if(req.query.farmerId){args.push(text(req.query.farmerId,'Farmer ID',100,true));conditions.push('l.farmer_id=$'+args.length)}
  if(req.query.landId){args.push(id(req.query.landId,'Land'));conditions.push('q.land_id=$'+args.length)}
  if(req.query.from){args.push(date(req.query.from,'start date'));conditions.push('q.planned_date >= $'+args.length)}
  if(req.query.to){args.push(date(req.query.to,'end date'));conditions.push('q.planned_date <= $'+args.length)}
  if(req.query.from&&req.query.to&&req.query.from>req.query.to)bad('Start date must not be after end date.')
  const {rows}=await pool.query(`SELECT ${scheduleSelect},l.farmer_id AS "farmerId" ${scheduleFrom} ${conditions.length?'WHERE '+conditions.join(' AND '):''} ORDER BY q.planned_date,q.id`,args)
  res.json(rows)
}))
adminWater.get('/summary',wrap(async(req,res)=>{
  const stats=await usage(req,null),args=[],conditions=['s.archived_at IS NULL']
  if(req.query.farmerId){args.push(text(req.query.farmerId,'Farmer ID',100,true));conditions.push('l.farmer_id=$'+args.length)}
  if(req.query.landId){args.push(id(req.query.landId,'Land'));conditions.push('s.land_id=$'+args.length)}
  const {rows:[s]}=await pool.query(`SELECT count(*)::int AS count FROM water_sources s JOIN lands l ON l.id=s.land_id WHERE ${conditions.join(' AND ')}`,args)
  res.json({...stats,sourceCount:s.count})
}))