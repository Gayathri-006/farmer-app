import { Router, json } from 'express'
import { pool } from './db.js'
import { identifyIssue, protectionAIConfigured } from './protectionAI.js'

export const protectionRouter=Router()
const bad=(message,status=400)=>{throw Object.assign(Error(message),{status})}
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(e=>{
  if(e.status>=400&&e.status<600)return res.status(e.status).json({error:e.message})
  if(['23503','23505'].includes(e.code))return res.status(409).json({error:'Associated record changed or is in use.'})
  next(e)
})
const me=r=>r.farmer.farmer_id
const id=v=>{if(!/^\d+$/.test(String(v))||+v<1||+v>2147483647)bad('Invalid record ID.');return +v}
const optionalId=v=>v==null||v===''?null:id(v)
const text=(v,max=2000,required=false)=>{if(v==null)v='';if(typeof v!=='string'||v.includes('\0')||v.trim().length>max||(required&&!v.trim()))bad('Invalid or missing text.');return v.trim()}
const pick=(v,a)=>{if(!a.includes(v))bad('Invalid selection.');return v}
const num=(v,precision=3)=>{if(!['string','number'].includes(typeof v)||!new RegExp('^\\d+(\\.\\d{1,'+precision+'})?$').test(String(v))||!Number.isFinite(+v)||+v<=0||+v>1e9)bad('Enter a positive number with up to '+precision+' decimal places.');return +v}
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v||v<'1900-01-01')bad('Invalid date.');return v}
const utcToday=()=>new Date().toISOString().slice(0,10)
const localDay=(instant,offset)=>new Date(new Date(instant).getTime()-offset*60000).toISOString().slice(0,10)
const pastDate=(v,offset=0)=>{const d=date(v);if(d>localDay(new Date(),offset))bad('Observation date cannot be in the future.');return d}
const offsetOf=b=>{const n=b?.offsetMinutes;if(!Number.isInteger(n)||n< -840||n>720)bad('Invalid time zone offset.');return n}
const nextDate=(v,observed)=>{if(!v)return null;const d=date(v);if(d<observed)bad('Follow-up cannot be before the observation.');return d}
const instant=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v||Date.parse(v)>Date.now()+60000)bad('Choose a valid past application date and time.');return new Date(v)}
const types=['Weed','Pest','Disease'],states=['Open','Monitoring','Resolved']
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}}
const cropSQL=`SELECT p.id,p.land_id AS "landId",p.major_crop AS "cropName",p.variety,p.area_under_crop::float AS area,l.area_unit AS unit,l.land_name AS "landName",l.survey_number AS survey,l.state,f.country,p.crop_status AS status FROM crop_plans p JOIN lands l ON l.id=p.land_id JOIN farmers f ON f.farmer_id=l.farmer_id`
async function crop(c,farmer,cropId,landId,lock=false){const {rows:[p]}=await c.query(cropSQL+' WHERE p.id=$1 AND l.farmer_id=$2'+(lock?' FOR UPDATE OF p':''),[cropId,farmer]);if(!p||p.landId!==landId)bad('Choose a crop belonging to your selected land.',404);return p}
async function issue(c,farmer,issueId,lock=false){const {rows:[r]}=await c.query('SELECT i.* FROM protection_issues i JOIN lands l ON l.id=i.land_id WHERE i.id=$1 AND l.farmer_id=$2'+(lock?' FOR UPDATE OF i':''),[issueId,farmer]);if(!r)bad('Issue not found.',404);return r}
const labelsSelect=`id,registration_number AS "registrationNumber",product_name AS "productName",active_ingredient AS "activeIngredient",formulation,country,state,crop_name AS "cropName",target,issue_type AS "issueType",application_method AS "applicationMethod",status,registration_valid_from::text AS "validFrom",registration_expires_on::text AS "expiresOn",checked_on::text AS "checkedOn",review_due_on::text AS "reviewDue",label_revision AS revision,source_url AS "sourceUrl",verified_by AS "verifiedBy",dose_min::float AS "doseMin",dose_max::float AS "doseMax",dose_unit AS "doseUnit",phi_days AS "phiDays",rei_hours AS "reiHours",max_applications AS "maxApplications",min_interval_days AS "minIntervalDays",safety_instructions AS safety,use_conditions AS conditions`
const validLabel=`status IN ('Registered','Restricted') AND registration_valid_from<=CURRENT_DATE AND registration_expires_on>=CURRENT_DATE AND checked_on<=CURRENT_DATE AND review_due_on>=CURRENT_DATE`
const sameUse=`lower(country)=lower($1) AND lower(state)=lower($2) AND lower(crop_name)=lower($3)`
const areaHa=(n,u)=>n*({Acres:0.40468564224,Hectares:1,Guntha:0.010117141056,Cents:0.0040468564224}[u]||0)
function checkArea(n,p){if(n>p.area)bad('Area cannot exceed the registered crop area.')}
function photos(v){if(!Array.isArray(v)||v.length>5)bad('Maximum five photographs.');return v.map(x=>{if(typeof x!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x)||x.length>1400000)bad('Use compressed JPEG photos, up to 1 MB each.');const b=Buffer.from(x.split(',')[1],'base64');if(b.length<4||b.length>1048576||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)bad('Invalid JPEG.');return b})}
protectionRouter.get('/',wrap(async(req,res)=>{
 const farmer=me(req)
 const [crops,issues,records,followups,analyses,photoRows]=await Promise.all([
 pool.query(cropSQL+' WHERE l.farmer_id=$1 ORDER BY l.land_name,p.major_crop',[farmer]),
 pool.query(`SELECT i.id,i.crop_id AS "cropId",i.land_id AS "landId",i.issue_type AS "issueType",i.symptoms,i.observations,i.affected_area::float AS "affectedArea",i.area_unit AS unit,i.severity,i.observed_on::text AS "observedOn",i.status,i.follow_up_on::text AS "followUpOn",p.major_crop AS "cropName",l.land_name AS "landName" FROM protection_issues i JOIN lands l ON l.id=i.land_id JOIN crop_plans p ON p.id=i.crop_id WHERE l.farmer_id=$1 ORDER BY i.id DESC`,[farmer]),
 pool.query(`SELECT t.id,t.kind,t.crop_id AS "cropId",t.land_id AS "landId",t.issue_id AS "issueId",t.applied_at AS "appliedAt",t.area_treated::float AS "areaTreated",t.area_unit AS unit,t.method,t.notes,t.label_snapshot AS label,t.dose::float AS dose,t.batch_number AS "batchNumber",t.batch_expires_on::text AS "batchExpiresOn",t.harvest_after AS "harvestAfter",t.reentry_after AS "reentryAfter",p.major_crop AS "cropName",l.land_name AS "landName",t.harvest_after>now() AS "harvestBlocked",t.reentry_after>now() AS "reentryBlocked", (t.kind='Spray' AND (pl.status NOT IN ('Registered','Restricted') OR pl.registration_expires_on<CURRENT_DATE OR pl.review_due_on<CURRENT_DATE OR COALESCE(pa.revoked,false))) AS "reviewRequired" FROM protection_treatments t JOIN lands l ON l.id=t.land_id JOIN crop_plans p ON p.id=t.crop_id LEFT JOIN protection_labels pl ON pl.id=t.label_id LEFT JOIN protection_approvals pa ON pa.id=t.approval_id WHERE l.farmer_id=$1 ORDER BY t.applied_at DESC,t.id DESC`,[farmer]),
 pool.query(`SELECT f.id,f.issue_id AS "issueId",f.observed_on::text AS "observedOn",f.observations,f.status,f.next_follow_up::text AS "nextFollowUp" FROM protection_followups f JOIN protection_issues i ON i.id=f.issue_id JOIN lands l ON l.id=i.land_id WHERE l.farmer_id=$1 ORDER BY f.id DESC`,[farmer]),
 pool.query(`SELECT a.id,a.issue_id AS "issueId",a.model,a.used_photos AS "usedPhotos",a.result,a.created_at AS "createdAt" FROM protection_analyses a JOIN protection_issues i ON i.id=a.issue_id JOIN lands l ON l.id=i.land_id WHERE l.farmer_id=$1 ORDER BY a.id DESC`,[farmer]),
 pool.query(`SELECT p.id,p.issue_id AS "issueId" FROM protection_photos p JOIN protection_issues i ON i.id=p.issue_id JOIN lands l ON l.id=i.land_id WHERE l.farmer_id=$1 ORDER BY p.id`,[farmer])
 ])
 res.json({crops:crops.rows,issues:issues.rows,records:records.rows,followups:followups.rows,analyses:analyses.rows,photos:photoRows.rows,aiConfigured:protectionAIConfigured(),visionEnabled:process.env.AI_PROTECTION_VISION==='true'})
}))
protectionRouter.post('/issues',json({limit:'8mb'}),wrap(async(req,res)=>{
 const b=req.body??{},land=id(b.landId),cropId=id(b.cropId),area=num(b.affectedArea),on=pastDate(b.observedOn,offsetOf(b)),images=photos(b.photos??[])
 const r=await tx(async c=>{
  const p=await crop(c,me(req),cropId,land,true);checkArea(area,p)
  const {rows:[i]}=await c.query(`INSERT INTO protection_issues(land_id,crop_id,issue_type,symptoms,observations,affected_area,area_unit,severity,observed_on,follow_up_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,[land,cropId,pick(b.issueType,types),text(b.symptoms,2000,true),text(b.observations),area,p.unit,pick(b.severity,['Low','Moderate','High','Severe']),on,nextDate(b.followUpOn,on)])
  for(const image of images)await c.query("INSERT INTO protection_photos(issue_id,mime,content) VALUES($1,'image/jpeg',$2)",[i.id,image])
  return i
 });res.status(201).json(r)
}))
protectionRouter.get('/photos/:id',wrap(async(req,res)=>{
 const {rows:[p]}=await pool.query('SELECT p.content FROM protection_photos p JOIN protection_issues i ON i.id=p.issue_id JOIN lands l ON l.id=i.land_id WHERE p.id=$1 AND l.farmer_id=$2',[id(req.params.id),me(req)]);if(!p)bad('Photo not found.',404)
 res.set('Cache-Control','no-store').json({image:'data:image/jpeg;base64,'+p.content.toString('base64')})
}))
const inFlight=new Set(),lastCall=new Map()
protectionRouter.post('/issues/:id/analyze',wrap(async(req,res)=>{
 const farmer=me(req),issueId=id(req.params.id),i=await issue(pool,farmer,issueId)
 if(inFlight.has(farmer)||Date.now()-(lastCall.get(farmer)||0)<20000)bad('Wait before requesting another identification.',429)
 if(!protectionAIConfigured())bad('AI is not configured. Your issue remains saved.',503)
 inFlight.add(farmer);lastCall.set(farmer,Date.now())
 try{
  const p=await crop(pool,farmer,i.crop_id,i.land_id)
  const {rows}=await pool.query('SELECT content FROM protection_photos WHERE issue_id=$1 ORDER BY id LIMIT 5',[issueId])
  const output=await identifyIssue({crop:p.cropName,variety:p.variety,issueType:i.issue_type,symptoms:i.symptoms,observations:i.observations,severity:i.severity,affectedArea:i.affected_area,areaUnit:i.area_unit,observedOn:i.observed_on,country:p.country,state:p.state},rows)
  const {rows:[a]}=await pool.query('INSERT INTO protection_analyses(issue_id,model,used_photos,result) VALUES($1,$2,$3,$4) RETURNING id',[issueId,output.model,output.usedPhotos,output.result]);res.status(201).json(a)
 }finally{inFlight.delete(farmer);setTimeout(()=>{if(Date.now()-(lastCall.get(farmer)||0)>=20000)lastCall.delete(farmer)},21000).unref()}
}))
protectionRouter.post('/issues/:id/followups',wrap(async(req,res)=>{
 const b=req.body??{},on=pastDate(b.observedOn,offsetOf(b)),status=pick(b.status,states),next=status==='Resolved'?null:nextDate(b.nextFollowUp,on)
 await tx(async c=>{const i=await issue(c,me(req),id(req.params.id),true);if(on<new Date(i.observed_on).toISOString().slice(0,10))bad('Follow-up cannot precede the issue.');await c.query('INSERT INTO protection_followups(issue_id,observed_on,observations,status,next_follow_up) VALUES($1,$2,$3,$4,$5)',[i.id,on,text(b.observations,2000,true),status,next]);await c.query('UPDATE protection_issues SET status=$2,follow_up_on=$3 WHERE id=$1',[i.id,status,next])});res.status(201).json({ok:true})
}))
protectionRouter.get('/labels',wrap(async(req,res)=>{
 const p=await crop(pool,me(req),id(req.query.cropId),id(req.query.landId))
 const {rows}=await pool.query(`SELECT ${labelsSelect} FROM protection_labels WHERE ${sameUse} AND ${validLabel} ORDER BY product_name,target`,[p.country,p.state,p.cropName]);res.json(rows)
}))
protectionRouter.post('/treatments',wrap(async(req,res)=>{
 const b=req.body??{},land=id(b.landId),cropId=id(b.cropId),issueId=optionalId(b.issueId),area=num(b.areaTreated),when=instant(b.appliedAt),offset=offsetOf(b),day=localDay(when,offset),kind=pick(b.kind,['Weeding','Spray','Other control'])
 const result=await tx(async c=>{
  const p=await crop(c,me(req),cropId,land,true);checkArea(area,p)
  let i=null;if(issueId){i=await issue(c,me(req),issueId);if(i.crop_id!==cropId||i.land_id!==land)bad('Issue must belong to the selected crop.')}
  let label=null,approval=null,dose=null,batch=null,expiry=null,phi=null,rei=null,method
  if(kind==='Spray'){
   // Current verification AND historical registration validity both required.
   const {rows:[l]}=await c.query(`SELECT ${labelsSelect} FROM protection_labels WHERE ${sameUse} AND ${validLabel} AND id=$4 AND registration_valid_from<=$5::date AND registration_expires_on>=$5::date FOR SHARE`,[p.country,p.state,p.cropName,id(b.labelId),day])
   if(!l)bad('No currently verified registered label for this crop and jurisdiction.',409)
   if(!i||i.issue_type!==l.issueType)bad('Link an issue matching the registered label target type.')
   if(b.confirmTarget!==true||b.confirmConditions!==true)bad('Confirm expert identification matches the exact label target and all label conditions.')
   dose=num(b.dose,6);if(dose<l.doseMin||dose>l.doseMax)bad('Recorded dose is outside the verified label range.')
   method=pick(b.method,[l.applicationMethod])
   batch=text(b.batchNumber,100,true);expiry=date(b.batchExpiresOn);if(expiry<day||expiry<utcToday())bad('Expired product cannot be entered in a normal spray record.')
   if(l.status==='Restricted'){
    const {rows:[a]}=await c.query('SELECT id,approval_reference FROM protection_approvals WHERE farmer_id=$1 AND label_id=$2 AND crop_id=$3 AND revoked=false AND valid_from<=$4::date AND valid_until>=$4::date AND valid_until>=CURRENT_DATE ORDER BY id DESC LIMIT 1 FOR SHARE',[me(req),l.id,cropId,day])
    if(!a)bad('Restricted product requires independently verified authority approval.',403);approval=a
   }
   // Count all existing sprays with the same registration, including prior revisions.
   const {rows:prior}=await c.query("SELECT applied_at FROM protection_treatments WHERE crop_id=$1 AND kind='Spray' AND label_snapshot->>'registrationNumber'=$2",[cropId,l.registrationNumber])
   if(prior.length>=l.maxApplications)bad('Maximum label applications for this crop record reached.')
   if(prior.some(r=>Math.abs(when-new Date(r.applied_at))<l.minIntervalDays*86400000))bad('Minimum label interval between applications not met.')
   phi=new Date(+when+l.phiDays*86400000);rei=new Date(+when+l.reiHours*3600000)
   label={...l,approvalReference:approval?.approval_reference??null,areaHectares:areaHa(area,p.unit)}
  }else{
   method=pick(b.method,kind==='Weeding'?['Manual','Mechanical','Mulching','Other non-chemical']:['Monitoring','Manual removal','Mechanical','Biological non-pesticide','Cultural control'])
  }
  const {rows:[r]}=await c.query(`INSERT INTO protection_treatments(land_id,crop_id,issue_id,kind,method,applied_at,area_treated,area_unit,notes,label_id,approval_id,label_snapshot,dose,batch_number,batch_expires_on,harvest_after,reentry_after) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id,harvest_after AS "harvestAfter",reentry_after AS "reentryAfter"`,[land,cropId,issueId,kind,method,when,area,p.unit,text(b.notes),label?.id??null,approval?.id??null,label,dose,batch,expiry,phi,rei]);return r
 });res.status(201).json(result)
}))
