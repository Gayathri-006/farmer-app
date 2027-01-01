import { Router, json } from 'express'
import { createHash } from 'node:crypto'
import { pool } from './db.js'
import { aiConfigured, generateCropAI } from './cropAI.js'
export const farmerCrops=Router(), adminCrops=Router()
const bad=(message,status=400)=>{throw Object.assign(Error(message),{status})}
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(e=>{
  if(e.status>=400&&e.status<600)return res.status(e.status).json({error:e.message})
  if(e.code==='23503'||e.code==='23505')return res.status(409).json({error:'An associated record changed. Refresh and try again.'})
  next(e)
})
const me=req=>req.farmer.farmer_id
function id(v,optional=false){if(optional&&(v==null||v===''))return null;if(!/^\d+$/.test(String(v))||Number(v)<1||Number(v)>2147483647)bad('Invalid record ID.');return Number(v)}
function text(v,max=1000,required=false){if(v==null)v='';if(typeof v!=='string'||v.trim().length>max||v.includes('\0'))bad('Invalid or overly long text.');v=v.trim();if(required&&!v)bad('Enter required information.');return v||null}
function date(v,optional=false){if(optional&&(v==null||v===''))return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))bad('Enter a valid date.');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v||v<'1900-01-01')bad('Enter a valid date.');return v}
function number(v,{optional=false,max=1e12,min=0,scale=3}={}){if(optional&&(v==null||v===''))return null;if(!['number','string'].includes(typeof v)||!/^\d+(\.\d+)?$/.test(String(v)))bad('Enter a valid number.');const n=Number(v);if(!Number.isFinite(n)||n<min||n>max||Math.abs(n*10**scale-Math.round(n*10**scale))>0.001)bad('Number outside allowed range.');return n}
const today=async(c=pool)=>(await c.query("SELECT to_char(CURRENT_DATE,'YYYY-MM-DD') AS today")).rows[0].today
const days=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)
const shift=(a,n)=>new Date(Date.parse(a+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}}
const cropSelect=`p.id,p.land_id AS "landId",l.land_name AS "landName",l.survey_number AS "surveyNumber",l.area_unit AS "areaUnit",
 l.district,l.state,l.village,l.soil_type AS "soilType",l.water_availability AS "waterAvailability",p.major_crop AS "majorCrop",p.variety,p.crop_category AS "cropCategory",
 p.crop_role AS "cropRole",p.area_under_crop::float AS "areaUnderCrop",p.farming_method AS "farmingMethod",p.season,p.crop_year AS "cropYear",
 to_char(p.sowing_date,'YYYY-MM-DD') AS "sowingDate",to_char(p.expected_harvest_date,'YYYY-MM-DD') AS "expectedHarvestDate",
 to_char(p.updated_harvest_date,'YYYY-MM-DD') AS "updatedHarvestDate",p.expected_duration_days AS "expectedDurationDays",p.expected_yield::float AS "expectedYield",
 p.yield_unit AS "yieldUnit",p.irrigation_method AS "irrigationMethod",p.sowing_method AS "sowingMethod",p.seed_type AS "seedType",p.seed_source AS "seedSource",
 p.crop_status AS "cropStatus",p.notes`
const cropFrom='FROM crop_plans p JOIN lands l ON l.id=p.land_id'
async function owned(c,farmer,cropId,lock=false){const {rows:[p]}=await c.query(`SELECT ${cropSelect} ${cropFrom} WHERE p.id=$1 AND l.farmer_id=$2 ${lock?'FOR UPDATE OF p':''}`,[cropId,farmer]);if(!p)bad('Crop not found.',404);return p}
const stageSelect=`s.id,s.position,s.name,s.description,to_char(s.estimated_start,'YYYY-MM-DD') AS "estimatedStart",to_char(s.estimated_end,'YYYY-MM-DD') AS "estimatedEnd",
 to_char(s.actual_completed,'YYYY-MM-DD') AS "actualCompleted",s.guidance`
async function stagesFor(c,cropId){return (await c.query(`SELECT ${stageSelect} FROM crop_cycle_stages s JOIN crop_cycles cy ON cy.id=s.cycle_id WHERE cy.crop_id=$1 ORDER BY s.position`,[cropId])).rows}
const updateSelect=`u.id,u.stage_id AS "stageId",s.name AS "stageName",to_char(u.observation_date,'YYYY-MM-DD') AS "observationDate",u.event,
 u.reported_progress AS "reportedProgress",u.observations,u.problems,u.notes,to_char(u.revised_harvest_date,'YYYY-MM-DD') AS "revisedHarvestDate",u.created_at AS "createdAt"`
async function updatesFor(c,cropId,limit=null){return (await c.query(`SELECT ${updateSelect} FROM crop_growth_updates u LEFT JOIN crop_cycle_stages s ON s.id=u.stage_id WHERE u.crop_id=$1 ORDER BY u.observation_date DESC,u.id DESC LIMIT $2`,[cropId,limit])).rows}
async function harvestsFor(c,cropId){return (await c.query(`SELECT id,to_char(harvest_date,'YYYY-MM-DD') AS "harvestDate",quantity::float AS quantity,yield_unit AS "yieldUnit",grade,notes,final_batch AS "finalBatch" FROM crop_harvest_records WHERE crop_id=$1 ORDER BY harvest_date DESC,id DESC`,[cropId])).rows}
const kg={Kg:1,Quintal:100,Tonne:1000}
function progress(p,stages,updates,harvests,d){
  const terminal=['Harvested','Failed'].includes(p.cropStatus)
  const confirmed=stages.filter(s=>s.actualCompleted).length, first=stages.find(s=>!s.actualCompleted)
  const annotated=stages.map(s=>({...s,durationDays:days(s.estimatedStart,s.estimatedEnd)+1,status:s.actualCompleted?'Completed':terminal?'Not completed':s.estimatedEnd<d?'Delayed':s.id===first?.id&&s.estimatedStart<=d?'Current':'Upcoming',varianceDays:s.actualCompleted?days(s.estimatedEnd,s.actualCompleted):null}))
  const reportedStage=updates.find(u=>u.stageName&&u.event!=='Stage completed'&&!stages.find(s=>s.id===u.stageId)?.actualCompleted)
  const manual=updates.find(u=>u.reportedProgress!==null)
  const reportedProgress=manual?.reportedProgress??(stages.length?Math.round(confirmed/stages.length*100):null)
  const start=stages[0]?.estimatedStart,end=stages.at(-1)?.estimatedEnd
  const estimatedProgress=start&&end?Math.max(0,Math.min(100,Math.round(days(start,d)/(days(start,end)+1)*100))):null
  const final=harvests.find(h=>h.finalBatch)
  const actualYield=harvests.reduce((sum,h)=>sum+h.quantity*(kg[h.yieldUnit]||1),0)/(kg[p.yieldUnit]||1)
  const target=p.updatedHarvestDate||p.expectedHarvestDate||(p.sowingDate&&p.expectedDurationDays?shift(p.sowingDate,p.expectedDurationDays):null)||end||null
  const attention=p.cropStatus==='Failed'||(!terminal&&(annotated.some(s=>s.status==='Delayed')||Boolean(updates[0]?.problems)||Boolean(target&&target<d)))
  const timing=terminal?'Crop closed':annotated.some(s=>s.status==='Delayed')?'Delayed estimate':annotated.some(s=>s.varianceDays!==null&&s.varianceDays>0)?'Completed later than estimate':annotated.some(s=>s.varianceDays!==null&&s.varianceDays<0)?'Completed earlier than estimate':stages.length?'No overdue stages':'No cycle estimate'
  return {stages:annotated,currentStage:reportedStage?.stageName??first?.name??(stages.length?'All stages confirmed':null),reportedProgress,progressSource:manual?'Farmer reported':stages.length?'Confirmed stages':'Not recorded',estimatedProgress,confirmedStages:confirmed,targetHarvestDate:target,attention,nearingHarvest:!terminal&&!!target&&days(d,target)>=0&&days(d,target)<=14,timing,actualYield,yieldDifference:p.expectedYield===null||!harvests.length?null:actualYield-p.expectedYield,actualHarvestDate:final?.harvestDate??null,latestHarvestDate:harvests[0]?.harvestDate??null}
}
async function detail(c,p){const [stages,updates,harvests,d,photos,cycle]=await Promise.all([stagesFor(c,p.id),updatesFor(c,p.id),harvestsFor(c,p.id),today(c),c.query('SELECT id,update_id AS "updateId",harvest_id AS "harvestId",mime FROM crop_record_photos WHERE crop_id=$1 ORDER BY id',[p.id]),c.query('SELECT id,model,generated_at AS "generatedAt" FROM crop_cycles WHERE crop_id=$1',[p.id])]);return {...p,...progress(p,stages,updates,harvests,d),updates,harvests,photos:photos.rows,cycle:cycle.rows[0]??null,today:d,aiConfigured:aiConfigured()}}
farmerCrops.get('/',wrap(async(req,res)=>{const {rows}=await pool.query(`SELECT ${cropSelect} ${cropFrom} WHERE l.farmer_id=$1 ORDER BY p.id DESC`,[me(req)]);const d=await today();const crops=[];for(const p of rows){const [s,u,h]=await Promise.all([stagesFor(pool,p.id),updatesFor(pool,p.id),harvestsFor(pool,p.id)]);const {stages,...summary}=progress(p,s,u,h,d);crops.push({...p,...summary})}res.json({crops,aiConfigured:aiConfigured(),today:d})}))
farmerCrops.get('/:cropId',wrap(async(req,res)=>res.json(await detail(pool,await owned(pool,me(req),id(req.params.cropId))))))
// A snapshot is assembled only from farmer-owned records; no contact details, IDs, coordinates, or attachments are sent.
async function context(p){
 const [soil,tests,sources,irrigation,stages,updates,d,fieldIrrigation,issues,fertilizer,harvests]=await Promise.all([
  pool.query('SELECT details FROM soil_profiles WHERE land_id=$1',[p.landId]),
  pool.query(`SELECT t.test_date::text AS date, sp.name,sp.value::float AS value,sp.unit,sp.method,sp.reference_low AS low,sp.reference_high AS high FROM soil_tests t JOIN soil_parameters sp ON sp.test_id=t.id WHERE t.id=(SELECT id FROM soil_tests WHERE land_id=$1 ORDER BY test_date DESC,id DESC LIMIT 1)`,[p.landId]),
  pool.query('SELECT source_type,availability,capacity_litres::float AS capacity_litres,seasonal_availability,quality FROM water_sources WHERE land_id=$1 AND archived_at IS NULL ORDER BY id LIMIT 20',[p.landId]),
  pool.query(`SELECT irrigation_date::text AS date, method, quantity_litres::float AS litres,duration_minutes::float AS minutes FROM irrigation_records WHERE crop_id=$1 AND land_id=$2 ORDER BY irrigation_date DESC,id DESC LIMIT 20`,[p.id,p.landId]),
  stagesFor(pool,p.id),updatesFor(pool,p.id,20),today(),
  pool.query('SELECT irrigation_date::text AS date,method,quantity_litres::float AS litres,duration_minutes::float AS minutes FROM irrigation_records WHERE land_id=$1 AND crop_id IS NULL ORDER BY irrigation_date DESC,id DESC LIMIT 10',[p.landId]),
  pool.query('SELECT observed_on::text,issue_type,severity,status,follow_up_on::text FROM protection_issues WHERE land_id=$1 AND crop_id=$2 ORDER BY observed_on DESC,id DESC LIMIT 10',[p.landId,p.id]),
  pool.query("SELECT kind,record_date::text,status FROM operations_records WHERE land_id=$1 AND (crop_id=$2 OR crop_id IS NULL) AND kind IN ('fertilizer_plan','fertilizer_application') ORDER BY record_date DESC,id DESC LIMIT 10",[p.landId,p.id]),
  harvestsFor(pool,p.id)])
 const reported=updates.find(u=>u.stageName&&u.event!=='Stage completed'&&!stages.find(s=>s.id===u.stageId)?.actualCompleted)
 const missing=[];if(!tests.rows.length)missing.push('No measured soil test results');if(!soil.rows.length&&!p.soilType)missing.push('Soil type/profile not recorded');if(!sources.rows.length&&!p.waterAvailability)missing.push('Water availability not recorded');if(!irrigation.rows.length)missing.push('No crop-linked irrigation records');if(!updates.length)missing.push('No farmer growth updates');if(!p.variety)missing.push('Crop variety not recorded');if(!p.sowingDate)missing.push('Planting date not recorded');if(!p.district)missing.push('District not recorded');missing.push('No live weather or soil moisture readings supplied unless explicitly present in measured soil tests.')
 return {crop:{name:p.majorCrop,variety:p.variety,category:p.cropCategory,role:p.cropRole,area:p.areaUnderCrop,areaUnit:p.areaUnit,plantingDate:p.sowingDate,season:p.season,method:p.farmingMethod,sowingMethod:p.sowingMethod,seedType:p.seedType,irrigationMethod:p.irrigationMethod,status:p.cropStatus,expectedHarvest:p.expectedHarvestDate,updatedHarvest:p.updatedHarvestDate,expectedDurationDays:p.expectedDurationDays,notes:p.notes},location:{district:p.district,state:p.state,village:p.village},soil:{landSoilType:p.soilType,observedProfile:soil.rows[0]?.details??null,latestMeasuredResults:tests.rows},water:{landAvailability:p.waterAvailability,registeredSources:sources.rows,recentCropIrrigation:irrigation.rows,fieldLevelUnassignedIrrigation:fieldIrrigation.rows},protectionIssues:issues.rows,fertilizerPlanAndApplicationContext:fertilizer.rows,harvestSummary:harvests.map(({harvestDate,quantity,yieldUnit,finalBatch})=>({harvestDate,quantity,yieldUnit,finalBatch})).slice(0,10),stageBasis:reported?'Farmer reported, not independently confirmed':stages.some(s=>!s.actualCompleted)?'Estimated first unconfirmed stage':'No current stage established',asOf:d,currentStage:updates.find(u=>u.stageName&&u.event!=='Stage completed'&&!stages.find(s=>s.id===u.stageId)?.actualCompleted)?.stageName??stages.find(s=>!s.actualCompleted)?.name??null,stageEstimates:stages.map(({name,estimatedStart,estimatedEnd,actualCompleted})=>({name,estimatedStart,estimatedEnd,actualCompleted})),recentUpdates:updates.map(({observationDate,event,stageName,reportedProgress,observations,problems,notes})=>({observationDate,event,stageName,reportedProgress,observations,problems,notes})),missingInformation:missing}
}
const running=new Set(),lastRequest=new Map()
async function guarded(key,farmer,fn){
 if(!aiConfigured())bad('AI is not configured. Set GEMINI_API_KEY (or AI_API_URL, AI_API_KEY and AI_MODEL) in server/.env and restart the server.',503)
 if(running.has(key))bad('Generation already in progress.',409)
 const now=Date.now();for(const [f,t] of lastRequest)if(now-t>60000)lastRequest.delete(f)
 if(lastRequest.has(farmer))bad('Please wait one minute between AI generation requests.',429)
 running.add(key);lastRequest.set(farmer,now)
 try{return await fn()}finally{running.delete(key)}
}
farmerCrops.post('/:cropId/cycle/generate',wrap(async(req,res)=>{
 const p=await owned(pool,me(req),id(req.params.cropId));if(!p.sowingDate)bad('Enter a planting date before generating a cycle.')
 const previous=await stagesFor(pool,p.id);if(previous.length)return res.json({saved:true,stages:previous})
 const result=await guarded('cycle:'+p.id,me(req),async()=>{
  const input=await context(p),generated=await generateCropAI('cycle',input)
  return tx(async c=>{const fresh=await owned(c,me(req),p.id,true);if(fresh.sowingDate!==p.sowingDate||fresh.majorCrop!==p.majorCrop||fresh.variety!==p.variety)bad('Crop changed during generation. Retry.',409)
    if((await stagesFor(c,p.id)).length)return {saved:true}
    const {rows:[cy]}=await c.query('INSERT INTO crop_cycles(crop_id,planting_date,model,input_snapshot) VALUES($1,$2,$3,$4) RETURNING id',[p.id,p.sowingDate,generated.model,input])
    for(const [i,s] of generated.output.entries())await c.query('INSERT INTO crop_cycle_stages(cycle_id,position,name,description,estimated_start,estimated_end,guidance) VALUES($1,$2,$3,$4,$5,$6,$7)',[cy.id,i+1,s.name,s.description,shift(p.sowingDate,s.startOffset),shift(p.sowingDate,s.endOffset),s.guidance])
    return {saved:true}
  })
 });res.json(result)
}))
farmerCrops.delete('/:cropId/cycle',wrap(async(req,res)=>{
 await tx(async c=>{const p=await owned(c,me(req),id(req.params.cropId),true);const s=await stagesFor(c,p.id);if(s.some(x=>x.actualCompleted)||(await c.query('SELECT 1 FROM crop_growth_updates WHERE crop_id=$1 AND stage_id IS NOT NULL LIMIT 1',[p.id])).rowCount)bad('A cycle with recorded stage progress cannot be deleted.',409);await c.query('DELETE FROM crop_cycles WHERE crop_id=$1',[p.id])});res.json({ok:true})
}))
farmerCrops.get('/:cropId/analyses',wrap(async(req,res)=>{const p=await owned(pool,me(req),id(req.params.cropId));res.json((await pool.query('SELECT id,model,growth_stage AS "growthStage",generated_at AS "generatedAt",report FROM crop_analysis_reports WHERE crop_id=$1 ORDER BY id DESC',[p.id])).rows)}))
farmerCrops.post('/:cropId/analyses',wrap(async(req,res)=>{
 const p=await owned(pool,me(req),id(req.params.cropId)),input=await context(p),hash=createHash('sha256').update(JSON.stringify(input)).digest('hex')
 const {rows:[prior]}=await pool.query('SELECT id FROM crop_analysis_reports WHERE crop_id=$1 AND input_hash=$2 ORDER BY id DESC LIMIT 1',[p.id,hash])
 if(prior&&req.body?.regenerate!==true)return res.json({id:prior.id,reused:true})
 const r=await guarded('analysis:'+p.id,me(req),async()=>{const result=await generateCropAI('analysis',input);result.output.missingInformation=[...new Set([...input.missingInformation,...result.output.missingInformation])];return tx(async c=>{await owned(c,me(req),p.id,true);return (await c.query('INSERT INTO crop_analysis_reports(crop_id,model,growth_stage,input_snapshot,input_hash,report) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[p.id,result.model,input.currentStage,input,hash,result.output])).rows[0]})});res.status(201).json(r)
}))
const events=['Observation','Planting confirmed','Stage completed','Flowering','Fruiting','Problem reported','Progress update']
farmerCrops.post('/:cropId/updates',wrap(async(req,res)=>{
 const b=req.body??{},event=b.event;if(!events.includes(event))bad('Choose an update type.')
 const result=await tx(async c=>{
  const p=await owned(c,me(req),id(req.params.cropId),true);if(['Harvested','Failed'].includes(p.cropStatus)&&event!=='Observation')bad('This crop is closed. Reopen it through crop details if appropriate.',409)
  const d=date(b.observationDate),now=await today(c);if(d>now)bad('Observation date cannot be in the future.')
  const stageId=id(b.stageId,true),stages=await stagesFor(c,p.id),stage=stages.find(s=>s.id===stageId)
  if(stageId&&!stage)bad('Stage does not belong to this crop.')
  if(event==='Stage completed'){if(!stage)bad('Choose a stage.');if(stage.actualCompleted)bad('This stage is already completed.',409);await c.query('UPDATE crop_cycle_stages SET actual_completed=$2 WHERE id=$1',[stage.id,d])}
  if(event==='Planting confirmed'){
    if(p.sowingDate!==d&&stages.length)bad('Planting date differs from the saved cycle; delete an unstarted cycle first.')
    await c.query("UPDATE crop_plans SET crop_status='Planted',sowing_date=$2 WHERE id=$1",[p.id,d])
  }else if(['Flowering','Fruiting','Stage completed'].includes(event)&&['Planned','Sown','Planted'].includes(p.cropStatus))await c.query("UPDATE crop_plans SET crop_status='Growing' WHERE id=$1",[p.id])
  const revised=date(b.revisedHarvestDate,true);if(revised&&p.sowingDate&&revised<p.sowingDate)bad('Revised harvest cannot precede planting.')
  if(revised)await c.query('UPDATE crop_plans SET updated_harvest_date=$2 WHERE id=$1',[p.id,revised])
  return (await c.query('INSERT INTO crop_growth_updates(crop_id,stage_id,observation_date,event,reported_progress,observations,problems,notes,revised_harvest_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',[p.id,stageId,d,event,number(b.reportedProgress,{optional:true,max:100,scale:0}),text(b.observations),text(b.problems),text(b.notes),revised])).rows[0]
 });res.status(201).json(result)
}))
async function harvestValues(c,p,b){const d=date(b.harvestDate);if(d>await today(c)||p.sowingDate&&d<p.sowingDate)bad('Harvest date must be between planting and today.');if(!Object.hasOwn(kg,b.yieldUnit))bad('Choose Kg, Quintal or Tonne.');return [d,number(b.quantity,{min:0.001}),b.yieldUnit,text(b.grade,120),text(b.notes),b.finalBatch===true]}
async function reviseHarvestStatus(c,p){const rows=await harvestsFor(c,p.id);if(rows.some(r=>r.finalBatch))await c.query("UPDATE crop_plans SET crop_status='Harvested' WHERE id=$1",[p.id]);else if(p.cropStatus==='Harvested'||(rows.length&&['Planned','Sown','Planted'].includes(p.cropStatus)))await c.query("UPDATE crop_plans SET crop_status='Growing' WHERE id=$1",[p.id])}
farmerCrops.post('/:cropId/harvests',wrap(async(req,res)=>{const result=await tx(async c=>{const p=await owned(c,me(req),id(req.params.cropId),true);if(p.cropStatus==='Failed')bad('Reopen this crop before recording a harvest.');const old=await harvestsFor(c,p.id);if(old.some(h=>h.finalBatch))bad('A final batch is already recorded. Edit it before adding more batches.',409)
 const values=await harvestValues(c,p,req.body??{});if(values[5]&&old.some(h=>h.harvestDate>values[0]))bad('Final batch must be the latest harvest date.')
 const r=(await c.query('INSERT INTO crop_harvest_records(crop_id,harvest_date,quantity,yield_unit,grade,notes,final_batch) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[p.id,...values])).rows[0];await reviseHarvestStatus(c,p);return r});res.status(201).json(result)}))
farmerCrops.put('/:cropId/harvests/:recordId',wrap(async(req,res)=>{await tx(async c=>{const p=await owned(c,me(req),id(req.params.cropId),true),rid=id(req.params.recordId),values=await harvestValues(c,p,req.body??{});const others=(await harvestsFor(c,p.id)).filter(h=>h.id!==rid);if(values[5]&&others.some(h=>h.finalBatch||h.harvestDate>values[0]))bad('Final batch must be unique and latest.');if(!values[5]&&others.some(h=>h.finalBatch&&h.harvestDate<values[0]))bad('Batch cannot be after final harvest.')
 const r=await c.query('UPDATE crop_harvest_records SET harvest_date=$3,quantity=$4,yield_unit=$5,grade=$6,notes=$7,final_batch=$8 WHERE id=$1 AND crop_id=$2',[rid,p.id,...values]);if(!r.rowCount)bad('Harvest not found.',404);await reviseHarvestStatus(c,p)});res.json({ok:true})}))
farmerCrops.delete('/:cropId/harvests/:recordId',wrap(async(req,res)=>{await tx(async c=>{const p=await owned(c,me(req),id(req.params.cropId),true);const r=await c.query('DELETE FROM crop_harvest_records WHERE id=$1 AND crop_id=$2',[id(req.params.recordId),p.id]);if(!r.rowCount)bad('Harvest not found.',404);await reviseHarvestStatus(c,p)});res.json({ok:true})}))
function photo(v){const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(typeof v==='string'?v:'');if(!m)bad('Choose a JPEG, PNG or WebP image.');const b=Buffer.from(m[2],'base64');if(!b.length||b.length>3145728||b.toString('base64')!==m[2])bad('Invalid image or image exceeds 3 MB.');const valid=m[1]==='image/jpeg'?b.subarray(0,3).equals(Buffer.from([255,216,255])):m[1]==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';if(!valid)bad('Invalid image.');return [m[1],b]}
farmerCrops.post('/:cropId/photos',json({limit:'5mb'}),wrap(async(req,res)=>{
 const r=await tx(async c=>{const p=await owned(c,me(req),id(req.params.cropId),true),u=id(req.body?.updateId,true),h=id(req.body?.harvestId,true);if(Boolean(u)===Boolean(h))bad('Associate the photo with one growth or harvest record.');const table=u?'crop_growth_updates':'crop_harvest_records';if(!(await c.query(`SELECT 1 FROM ${table} WHERE id=$1 AND crop_id=$2`,[u||h,p.id])).rowCount)bad('Invalid associated record.',404);if(Number((await c.query('SELECT count(*) FROM crop_record_photos WHERE crop_id=$1 AND (update_id=$2 OR harvest_id=$3)',[p.id,u,h])).rows[0].count)>=10)bad('Maximum ten photographs per record.');return (await c.query('INSERT INTO crop_record_photos(crop_id,update_id,harvest_id,mime,content) VALUES($1,$2,$3,$4,$5) RETURNING id',[p.id,u,h,...photo(req.body?.image)])).rows[0]});res.status(201).json(r)
}))
farmerCrops.get('/:cropId/photos/:photoId',wrap(async(req,res)=>{const p=await owned(pool,me(req),id(req.params.cropId));const {rows:[r]}=await pool.query('SELECT mime,content FROM crop_record_photos WHERE crop_id=$1 AND id=$2',[p.id,id(req.params.photoId)]);if(!r)bad('Photo not found.',404);res.set('Cache-Control','private, no-store').json({image:'data:'+r.mime+';base64,'+r.content.toString('base64')})}))
farmerCrops.delete('/:cropId/photos/:photoId',wrap(async(req,res)=>{const p=await owned(pool,me(req),id(req.params.cropId));if(!(await pool.query('DELETE FROM crop_record_photos WHERE crop_id=$1 AND id=$2',[p.id,id(req.params.photoId)])).rowCount)bad('Photo not found.',404);res.json({ok:true})}))
// The verified administrator guard is applied by index.js.
adminCrops.get('/summary',wrap(async(req,res)=>{const args=[],filters=[];if(req.query.farmerId){args.push(text(req.query.farmerId,100,true));filters.push('l.farmer_id=$'+args.length)}if(req.query.landId){args.push(id(req.query.landId));filters.push('p.land_id=$'+args.length)}const w=filters.length?' WHERE '+filters.join(' AND '):'';const {rows}=await pool.query(`SELECT ${cropSelect},l.farmer_id AS "farmerId" ${cropFrom}${w} ORDER BY p.id DESC`,args);const {rows:byCrop}=await pool.query(`SELECT p.major_crop AS crop,count(*)::int AS count ${cropFrom}${w} GROUP BY 1 ORDER BY count DESC`,args);const {rows:harvest}=await pool.query(`SELECT p.major_crop AS crop,h.yield_unit AS unit,SUM(h.quantity)::float AS quantity,count(*)::int AS batches ${cropFrom} JOIN crop_harvest_records h ON h.crop_id=p.id${w} GROUP BY 1,2 ORDER BY 1`,args);res.json({totalCrops:rows.length,crops:rows,byCrop,harvest})}))