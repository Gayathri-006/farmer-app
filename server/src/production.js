import express from 'express'
import { createHash } from 'node:crypto'
import { pool } from './db.js'
import { definitions, categories, assets } from './productionFields.js'
export const productionRouter=express.Router()
const farmerWriteKinds=new Set(['harvests','workers','gangs','assignments','attendance','yields','expenses','requisitions'])
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})}
const check=(ok,message)=>{if(!ok)fail(message)}
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key)
const date=v=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})
const num=v=>Number(v||0)
const eq=(a,b)=>Math.abs(a-b)<.0005
const id=v=>typeof v==='string'||typeof v==='number'?String(v):''
const validId=v=>/^[1-9]\d{0,17}$/.test(id(v))
const handler=fn=>async(req,res,next)=>{try{await fn(req,res)}catch(e){if(e.status)return res.status(e.status).json({error:e.message});next(e)}}
async function scope(req,db=pool){
 const requested=req.query.farmerId||req.body?.farmerId
 if(req.farmer){if(requested&&requested!==req.farmer.farmer_id)fail('Access denied.',403);return req.farmer.farmer_id}
 if(!req.member)fail('Administrator access required.',403)
 return typeof requested==='string'?requested:null
}
const mapped=r=>({kind:r.kind,id:String(r.id),farmerId:r.farmer_id,landId:r.land_id,cropId:r.crop_id,cycleId:r.cycle_id,recordDate:String(r.record_date instanceof Date?r.record_date.toISOString():r.record_date).slice(0,10),data:r.data})
async function getRecords(db,farmer){return (await db.query('SELECT *,record_date::text FROM production_records WHERE farmer_id=$1 ORDER BY production_records.record_date DESC,id DESC',[farmer])).rows.map(mapped)}
async function crops(db,farmer){return (await db.query('SELECT p.id,p.land_id,l.land_name,l.survey_number,l.area_unit,p.major_crop,p.area_under_crop,p.crop_status,p.sowing_date::text,c.id AS cycle_id FROM crop_plans p JOIN lands l ON l.id=p.land_id LEFT JOIN crop_cycles c ON c.crop_id=p.id WHERE l.farmer_id=$1 ORDER BY l.land_name,p.major_crop',[farmer])).rows}
async function stock(db,farmer){return (await db.query('SELECT *,expires_on::text,receipt_date::text FROM production_stock_balances WHERE farmer_id=$1 ORDER BY production_stock_balances.receipt_date,lot_id',[farmer])).rows}
const sum=(rows,key)=>rows.reduce((s,r)=>s+num(r.data[key]),0)
const matching=(rows,k,key,v)=>rows.filter(r=>r.kind===k&&id(r.data[key])===id(v))
const each=(rows,k)=>rows.filter(r=>r.kind===k)
const harvestKg=r=>num(r.quantity)*({Kg:1,Quintal:100,Tonne:1000}[r.yield_unit]||1)
async function snapshot(db,farmer){
 const [records,cs,balances,harvests,documents]=await Promise.all([getRecords(db,farmer),crops(db,farmer),stock(db,farmer),db.query('SELECT h.*,h.harvest_date::text,link.harvest_id FROM crop_harvest_records h JOIN crop_plans p ON p.id=h.crop_id JOIN lands l ON l.id=p.land_id LEFT JOIN production_harvest_links link ON link.crop_harvest_id=h.id WHERE l.farmer_id=$1',[farmer]),db.query('SELECT d.id,d.kind,d.record_id,d.filename FROM production_documents d JOIN production_records r ON r.kind=d.kind AND r.id=d.record_id WHERE r.farmer_id=$1',[farmer])])
 const movements=await db.query('SELECT e.source_kind,e.source_id,e.lot_id,e.store_id,e.movement_date::text,e.quantity,e.reserved_delta,l.item_id,l.unit_cost FROM production_stock_entries e JOIN production_stock_lots l ON l.id=e.lot_id WHERE l.farmer_id=$1 ORDER BY e.id',[farmer])
 return {records,crops:cs,stock:balances,cropHarvests:harvests.rows,documents:documents.rows,movements:movements.rows}
}
productionRouter.get('/',handler(async(req,res)=>{
 const farmerId=await scope(req)
 const farmers=req.member?(await pool.query('SELECT farmer_id,full_name FROM farmers ORDER BY full_name')).rows:[]
 res.json({farmerId, farmers,definitions,categories,writableKinds:Object.keys(definitions).filter(k=>!req.farmer||farmerWriteKinds.has(k)),...(farmerId?await snapshot(pool,farmerId):{records:[],crops:[],stock:[],cropHarvests:[],documents:[]})})
}))
function sanitize(def,raw){
 check(raw&&typeof raw==='object'&&!Array.isArray(raw),'Invalid form.')
 const data={}
 for(const f of def.fields){
  let v=raw[f.key]
  if(f.type==='checkbox'){data[f.key]=v===true;continue}
  if(v==null||v===''){check(!f.required,f.label+' is required.');continue}
  if(f.type==='number'){check((typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=f.min&&Number(v)<=1e10&&Math.abs(Number(v)*1000-Math.round(Number(v)*1000))<.001,'Invalid '+f.label);v=Number(v)}
  else if(f.type==='date')check(date(v),'Invalid '+f.label)
  else if(f.type==='time')check(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Invalid '+f.label)
  else if(f.type==='select')check(f.options.includes(v),'Invalid '+f.label)
  else if(f.type==='ref'){check(validId(v),'Invalid '+f.label);v=id(v)}
  else if(f.type==='multi'){check(Array.isArray(v)&&v.length>0&&v.length<=100&&v.every(validId),'Invalid '+f.label);v=[...new Set(v.map(id))]}
  else {check(typeof v==='string'&&v.trim().length>0&&v.length<=4000,'Invalid '+f.label);v=v.trim()}
  data[f.key]=v
 }
 return data
}
productionRouter.post('/records',handler(async(req,res)=>{
 const client=await pool.connect()
 try{
  await client.query('BEGIN')
  const farmer=await scope(req,client),body=req.body||{},kind=body.kind
  check(farmer,'Choose a farmer.')
  check(own(definitions,kind),'Unknown record type.')
  if(req.farmer&&!farmerWriteKinds.has(kind))fail('This stock, payment or storage operation requires authorized staff.',403)
  check(date(body.recordDate),'Choose a valid record date.')
  check(typeof body.requestId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.requestId),'Invalid request ID.')
  const locked=await client.query('SELECT farmer_id FROM farmers WHERE farmer_id=$1 FOR UPDATE',[farmer])
  check(locked.rowCount,'Farmer not found.')
  const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex')
  const previous=(await client.query('SELECT * FROM production_requests WHERE farmer_id=$1 AND request_id=$2',[farmer,body.requestId])).rows[0]
  if(previous){check(previous.fingerprint===hash,'Request ID was already used.');await client.query('COMMIT');return res.json(previous.response)}
  const def=definitions[kind],d=sanitize(def,body.data), rows=await getRecords(client,farmer),cs=await crops(client,farmer)
  const find=(k,v)=>{const r=rows.find(x=>x.kind===k&&x.id===id(v));check(r,'Referenced '+k+' record not found.');return r}
  const old=body.id?find(kind,body.id):null
  check(!old||def.edit,'Posted transactions cannot be edited.')
  let crop=def.crop?cs.find(c=>id(c.id)===id(body.cropId)):null
  if(['storage','storage_moves','payments','returns','process'].includes(kind)){const parent=kind==='storage'?find('yields',d.yield):kind==='storage_moves'?find('storage',d.storage):kind==='payments'?find('attendance',d.attendance):find('issues',d.issue);crop=cs.find(c=>id(c.id)===id(parent.cropId))||null}
  check(!def.crop||crop,'Choose a registered crop.')
  if(old)check(id(old.cropId)===id(crop?.id),'Crop cannot be changed.')
  for(const f of def.fields.filter(f=>f.ref&&d[f.key]!=null&&!['cropHarvests','lots'].includes(f.ref))){
   for(const v of Array.isArray(d[f.key])?d[f.key]:[d[f.key]]){const target=find(f.ref,v);if(crop&&target.cropId)check(id(target.cropId)===id(crop.id),'Referenced record belongs to another crop.')}
  }
  const recordDate=body.recordDate
  if(!['harvests','assignments'].includes(kind))check(recordDate<=today(),'Posted record date cannot be in the future.')
  const others=rows.filter(r=>r.id!==old?.id||r.kind!==kind)
  const total=(k,key,v,amount)=>sum(matching(others,k,key,v),amount)
  if(kind==='harvests'){
   check(!old||old.data.status!=='Completed','Completed harvests are locked.')
   check(d.end>=d.start,'Completion date must follow start date.')
   check(d.area<=num(crop.area_under_crop),'Harvested area exceeds crop area.')
   check(d.damaged<=d.actual,'Damaged quantity exceeds harvest.')
   if(d.status==='Completed'){check(d.actual>0,'Completed harvest requires actual quantity.');check(recordDate<=today()&&(!crop.sowing_date||recordDate>=crop.sowing_date),'Harvest date must be between planting and today.');check(crop.crop_status!=='Failed','Reopen the failed crop first.');const warning=await client.query("SELECT 1 FROM protection_treatments WHERE crop_id=$1 AND kind='Spray' AND applied_at < ($2::date+1)::timestamp AT TIME ZONE 'Asia/Kolkata' AND harvest_after > $2::date::timestamp AT TIME ZONE 'Asia/Kolkata' LIMIT 1",[crop.id,recordDate]);check(!warning.rowCount,'Recorded pesticide harvest waiting period overlaps the harvest date. Review Crop Protection first.');}
  }
  if(kind==='assignments'){check(Boolean(d.worker)!==Boolean(d.gang),'Select either a worker or a gang.');check(!old||!matching(rows,'attendance','assignment',old.id).length,'Assignment has attendance; wage terms are locked.')}
  if(kind==='workers'&&d.category==='Foreign')check(d.permitRef&&d.permitExpiry,'Work permit reference and expiry are required for foreign workers.')
  if(kind==='attendance'){
   const a=find('assignments',d.assignment).data
   check(a.worker===d.worker||(a.gang&&find('gangs',a.gang).data.members.includes(d.worker)),'Worker is not in this assignment.')
   check(!others.some(r=>r.kind==='attendance'&&r.data.worker===d.worker&&r.recordDate===recordDate),'Attendance already recorded for this worker and date.')
   check(num(d.hours)+num(d.overtime)<=24,'Hours cannot exceed 24.')
   check(!d.checkIn||!d.checkOut||d.checkOut>=d.checkIn,'Check-out must follow check-in.')
   if(['Absent','Leave'].includes(d.status))check(!num(d.hours)&&!num(d.overtime)&&!num(d.output),'Absent or leave attendance cannot report work.')
   const worker=find('workers',d.worker).data;check(worker.status==='Active','Worker is inactive.');check(worker.category!=='Foreign'||worker.permitExpiry>=recordDate,'Work permit is expired.');
   d.gross=Math.round(100*(a.rate*(a.wageType==='Hourly'?d.hours:a.wageType==='Piece-rate'?num(d.output):d.status==='Present'?1:d.status==='Half-day'?.5:0)+d.overtime*d.overtimeRate))/100
   check(d.deduction<=d.gross,'Deduction exceeds gross wages.')
   d.payable=d.verified?Math.round((d.gross-d.deduction)*100)/100:0
  }
  if(kind==='payments'){const a=find('attendance',d.attendance).data;check(a.verified&&total('payments','attendance',d.attendance,'amount')+d.amount<=a.payable+.0001,'Payment exceeds verified unpaid wages.')}
  if(kind==='yields'){
   const h=find('harvests',d.harvest).data
   check(h.status==='Completed','Harvest is not completed.')
   check(!matching(others,'yields','harvest',d.harvest).length,'Yield already exists; edit its draft.')
   check(!old||!matching(rows,'storage','yield',old.id).length,'Yield already received into storage.')
   const weight=d.accepted+d.rejected+d.damaged+d.waste
   check(weight<=h.actual+.0001&&(d.status!=='Completed'||eq(weight,h.actual)),'Yield quantities must balance with harvested kg.')
   check(d.moisture==null||d.moisture<=100,'Moisture cannot exceed 100%.');d.harvested=h.actual;d.marketable=d.accepted;d.expected=h.expected;d.yieldPerArea=Math.round(d.accepted/h.area*1000)/1000
  }
  const remainingStorage=r=>num(r.data.quantity)-total('storage_moves','storage',r.id,'quantity')
  if(kind==='facilities'&&old)check(d.capacity>=matching(rows,'storage','facility',old.id).reduce((s,r)=>s+remainingStorage(r),0),'Capacity is below stored quantity.')
  if(kind==='storage'){
   const y=find('yields',d.yield).data,f=find('facilities',d.facility).data
   check(y.status==='Completed'&&total('storage','yield',d.yield,'quantity')+d.quantity<=y.accepted+.0001,'Storage exceeds accepted yield.')
   check(matching(rows,'storage','facility',d.facility).reduce((s,r)=>s+remainingStorage(r),0)+d.quantity<=f.capacity+.0001,'Storage facility capacity exceeded.')
   check(d.moisture==null||d.moisture<=100,'Moisture cannot exceed 100%.')
  }
  if(kind==='storage_moves')check(d.quantity<=remainingStorage(find('storage',d.storage))+.0001,'Quantity exceeds storage balance.')
  if(kind==='items'&&old&&rows.some(r=>r.data.item===old.id))check(old.data.unit===d.unit&&old.data.category===d.category,'Item unit and category are locked after transactions.')
  if(kind==='maintenance')check(assets.includes(find('items',d.item).data.category),'Choose an equipment or asset item.')
  if(own(d,'approved'))check(d.approved,'Confirm approval before posting.')
  const saved=(await client.query(old?'UPDATE production_records SET data=$1,record_date=$2,updated_at=now() WHERE kind=$3 AND id=$4 RETURNING id':'INSERT INTO production_records(data,record_date,kind,farmer_id,land_id,crop_id,cycle_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',old?[d,recordDate,kind,old.id]:[d,recordDate,kind,farmer,crop?.land_id||null,crop?.id||null,crop?.cycle_id||null])).rows[0]
  const rid=id(saved.id)
  await client.query('DELETE FROM production_links WHERE from_kind=$1 AND from_id=$2',[kind,rid])
  for(const f of def.fields.filter(f=>f.ref&&d[f.key]!=null&&!['cropHarvests','lots'].includes(f.ref)))for(const v of Array.isArray(d[f.key])?d[f.key]:[d[f.key]])await client.query('INSERT INTO production_links VALUES($1,$2,$3,$4,$5)',[kind,rid,f.key,f.ref,v])
  if(kind==='harvests'&&d.status==='Completed'){
   await client.query('SELECT id FROM crop_plans WHERE id=$1 FOR UPDATE',[crop.id])
   const existing=(await client.query('SELECT h.*,h.harvest_date::text,l.harvest_id FROM crop_harvest_records h LEFT JOIN production_harvest_links l ON l.crop_harvest_id=h.id WHERE h.crop_id=$1',[crop.id])).rows
   let h
   if(d.existingHarvest){h=existing.find(x=>id(x.id)===d.existingHarvest);check(h&&!h.harvest_id&&eq(harvestKg(h),d.actual)&&h.harvest_date===recordDate,'Existing harvest must match crop, date and kg and be unlinked.')}
   else{check(!existing.some(x=>!x.harvest_id&&x.harvest_date===recordDate),'A Crop Cycle harvest exists on this date. Link it instead.');check(!existing.some(x=>x.final_batch),'Crop already has a final harvest.');h=(await client.query("INSERT INTO crop_harvest_records(crop_id,harvest_date,quantity,yield_unit,notes) VALUES($1,$2,$3,'Kg',$4) RETURNING id",[crop.id,recordDate,d.actual,d.notes||null])).rows[0]}
   if(!d.existingHarvest)await client.query("UPDATE crop_plans SET crop_status='Growing' WHERE id=$1 AND crop_status IN ('Planned','Sown','Planted')",[crop.id])
   await client.query('INSERT INTO production_harvest_links(harvest_id,crop_harvest_id) VALUES($1,$2)',[rid,h.id])
   const y={harvest:rid,batch:'H-'+rid,accepted:0,rejected:0,damaged:d.damaged,waste:0,status:'Draft'}
   const yid=(await client.query("INSERT INTO production_records(kind,farmer_id,land_id,crop_id,cycle_id,record_date,data) VALUES('yields',$1,$2,$3,$4,$5,$6) RETURNING id",[farmer,crop.land_id,crop.id,crop.cycle_id,recordDate,y])).rows[0].id
   await client.query("INSERT INTO production_links VALUES('yields',$1,'harvest','harvests',$2)",[yid,rid])
  }
  const balances=await stock(client,farmer)
  const item=v=>find('items',v).data
  const entry=(lot,store,q,reserved=0)=>client.query('INSERT INTO production_stock_entries(source_kind,source_id,lot_id,store_id,movement_date,quantity,reserved_delta) VALUES($1,$2,$3,$4,$5,$6,$7)',[kind,rid,lot,store,recordDate,q,reserved])
  async function newLot(itemId,store,batch,expiry,price,quantity,serial){
   const it=item(itemId);check(it.status==='Active','Item is inactive.')
   if(assets.includes(it.category)){check(serial&&quantity===1,'Asset receipts require one unique serial per unit.');check(!(await client.query('SELECT 1 FROM production_stock_lots WHERE farmer_id=$1 AND item_id=$2 AND serial_number=$3',[farmer,itemId,serial])).rowCount,'Serial already exists.')}
   if(['Seed','Pesticides'].includes(it.category))check(expiry,'Expiry date is required.')
   check(!expiry||expiry>=recordDate,'Batch is expired at receipt.')
   const lot=(await client.query('INSERT INTO production_stock_lots(farmer_id,item_id,batch_number,expires_on,unit_cost,receipt_date,serial_number) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[farmer,itemId,batch,expiry||null,price,recordDate,serial||null])).rows[0].id
   await entry(lot,store,quantity)
  }
  async function allocate(itemId,store,qty,mode,dest){
   const it=item(itemId)
   if(mode==='issue'||mode==='reserve')check(it.status==='Active','Item is inactive.')
   const list=balances.filter(b=>id(b.item_id)===itemId&&id(b.store_id)===store&&(mode==='release'||!b.expires_on||b.expires_on>=today())).sort((a,b)=>it.valuation==='FEFO'?(a.expires_on||'9999').localeCompare(b.expires_on||'9999')||a.receipt_date.localeCompare(b.receipt_date):a.receipt_date.localeCompare(b.receipt_date))
   let left=qty,cost=0
   for(const b of list){const take=Math.min(left,num(mode==='release'?b.reserved:b.available));if(take<=0)continue
    if(mode==='reserve'||mode==='release')await entry(b.lot_id,store,0,mode==='reserve'?take:-take)
    else{await entry(b.lot_id,store,-take);if(dest)await entry(b.lot_id,dest,take);cost+=take*num(b.unit_cost)}
    left=Math.round((left-take)*1000)/1000;if(!left)break}
   check(left<=.0001,'Insufficient eligible stock.');return Math.round(cost*100)/100
  }
  if(kind==='receipts'){check(eq(d.received,d.accepted+d.rejected),'Received quantity must equal accepted and rejected.');if(d.accepted>0)await newLot(d.item,d.store,d.batch,d.expiry,d.price,d.accepted,d.serial)}
  if(kind==='issues'){const isAsset=assets.includes(item(d.item).category);check(!isAsset||(d.purpose==='Equipment loan'&&d.returnable&&Number.isInteger(d.quantity)),'Assets must be issued as returnable equipment loans.');check(isAsset||d.purpose!=='Equipment loan','Choose an asset for equipment loan.');d.cost=await allocate(d.item,d.store,d.quantity,'issue')}
  if(kind==='transfers'){check(d.source!==d.destination,'Choose different stores.');d.cost=await allocate(d.item,d.source,d.quantity,'transfer',d.destination)}
  if(kind==='reservations')await allocate(d.item,d.store,d.quantity,d.type==='Reserve'?'reserve':'release')
  if(kind==='returns'){
   const issue=find('issues',d.issue).data
   check(issue.returnable&&issue.purpose!=='Processing','Issue is not returnable.')
   check(total('returns','issue',d.issue,'quantity')+d.quantity<=issue.quantity+.0001,'Return exceeds issued balance.')
   const allocation=(await client.query("SELECT e.lot_id,-e.quantity AS issued,COALESCE((SELECT SUM(x.quantity) FROM production_stock_entries x JOIN production_records r ON r.kind=x.source_kind AND r.id=x.source_id WHERE r.kind='returns' AND r.data->>'issue'=$1::text AND x.lot_id=e.lot_id),0) returned FROM production_stock_entries e WHERE e.source_kind='issues' AND e.source_id=($1::text)::bigint AND e.quantity<0",[d.issue])).rows
   let left=d.quantity
   for(const a of allocation){const q=Math.min(left,num(a.issued)-num(a.returned));if(q>0){await entry(a.lot_id,issue.store,q);left-=q}}
   check(left<.0001,'Return allocation failed.')
  }
  if(kind==='process'){
   const input=find('issues',d.issue).data
   check(input.purpose==='Processing'&&item(input.item).category!=='Packing Materials','Select a non-packing processing issue.')
   check(total('process','issue',d.issue,'consumed')+total('process','issue',d.issue,'waste')+d.consumed+d.waste<=input.quantity+.0001,'Conversion exceeds issued input.')
   check(item(d.output).category==='Finished Goods','Select a finished goods item.')
   let cost=(d.consumed+d.waste)*num(input.cost)/input.quantity
   if(d.packingIssue){const p=find('issues',d.packingIssue).data;check(p.purpose==='Processing'&&item(p.item).category==='Packing Materials'&&d.packingIssue!==d.issue,'Select a packing material processing issue.');check(total('process','packingIssue',d.packingIssue,'packing')+num(d.packing)<=p.quantity+.0001,'Packing exceeds issued quantity.');cost+=num(d.packing)*num(p.cost)/p.quantity}
   else check(!num(d.packing),'Select packing issue.')
   d.cost=Math.round(cost*100)/100
   await newLot(d.output,d.store,d.batch,d.expiry,d.cost/d.produced,d.produced)
  }
  if(kind==='adjustments'||kind==='counts'){
   const b=balances.find(x=>id(x.item_id)===d.item&&id(x.store_id)===d.store&&id(x.lot_id)===d.lot)
   check(b,'Choose a batch from this item and store.')
   let q=kind==='counts'?d.physical-num(b.on_hand):d.type==='Correction increase'?d.quantity:-d.quantity
   check(num(b.available)+q>=-.0001,'Adjustment would consume reserved or unavailable stock.')
   if(q)await entry(b.lot_id,d.store,q)
   d.variance=q
  }
  await client.query('UPDATE production_records SET data=$1 WHERE kind=$2 AND id=$3',[d,kind,rid])
  if(['items','receipts','issues','returns','transfers','reservations','process','counts','adjustments'].includes(kind)){
   const current=await stock(client,farmer)
   const all=await getRecords(client,farmer)
   for(const i of each(all,'items').filter(r=>r.data.status==='Active'&&!assets.includes(r.data.category))){
    const available=current.filter(b=>id(b.item_id)===i.id&&(!b.expires_on||b.expires_on>=today())).reduce((s,b)=>s+num(b.available),0)
    if(available<=num(i.data.reorder)&&!matching(all,'requisitions','item',i.id).length){
     const draft={item:i.id,quantity:Math.max(1,num(i.data.minimum),num(i.data.reorder)*2-available),notes:'Automatically generated at reorder level'}
     const q=(await client.query("INSERT INTO production_records(kind,farmer_id,record_date,data) VALUES('requisitions',$1,$2,$3) RETURNING id",[farmer,today(),draft])).rows[0]
     await client.query("INSERT INTO production_links VALUES('requisitions',$1,'item','items',$2)",[q.id,i.id])
    }
   }
  }
  await client.query('INSERT INTO production_audit(farmer_id,kind,record_id,actor,action,snapshot) VALUES($1,$2,$3,$4,$5,$6)',[farmer,kind,rid,req.farmer?'farmer:'+farmer:'member:'+req.member.id,old?'edit':'create',d])
  const result={id:rid}
  await client.query('INSERT INTO production_requests VALUES($1,$2,$3,$4)',[farmer,body.requestId,hash,result])
  await client.query('COMMIT');res.json(result)
 }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}))
productionRouter.post('/documents',express.json({limit:'5mb'}),handler(async(req,res)=>{
 const farmer=await scope(req),{kind,recordId,filename,mime,base64}=req.body||{}
 check(validId(recordId)&&own(definitions,kind)&&definitions[kind].photo,'Invalid document target.')
 const r=await pool.query('SELECT 1 FROM production_records WHERE farmer_id=$1 AND kind=$2 AND id=$3',[farmer,kind,recordId]);if(!r.rowCount)fail('Record not found.',404)
 check(typeof filename==='string'&&filename.length<=200&&typeof base64==='string'&&['image/jpeg','image/png','image/webp'].includes(mime),'Only JPEG, PNG and WebP images are accepted.')
 const bytes=Buffer.from(base64,'base64')
 check(bytes.length>0&&bytes.length<=3145728,'Image exceeds 3 MB.')
 const signature=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216:mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'
 check(signature,'Invalid image format.')
 const result=await pool.query('INSERT INTO production_documents(kind,record_id,filename,mime,content) VALUES($1,$2,$3,$4,$5) RETURNING id',[kind,recordId,filename,mime,bytes])
 res.json(result.rows[0])
}))
productionRouter.get('/documents/:id',handler(async(req,res)=>{
 const farmer=await scope(req);check(validId(req.params.id),'Invalid document.')
 const r=(await pool.query('SELECT d.* FROM production_documents d JOIN production_records r ON r.kind=d.kind AND r.id=d.record_id WHERE r.farmer_id=$1 AND d.id=$2',[farmer,req.params.id])).rows[0]
 if(!r)fail('Image not found.',404)
 res.set('Cache-Control','private, no-store').set('X-Content-Type-Options','nosniff').type(r.mime).send(r.content)
}))
productionRouter.get('/export',handler(async(req,res)=>{
 const farmer=await scope(req);check(farmer,'Choose a farmer.')
 const records=await getRecords(pool,farmer),cs=await crops(pool,farmer)
 const csv=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"'
 const names=['Record type','ID','Date','Land','Crop','Crop cycle','Details']
 const reports={'Production & Harvesting Report':['harvests','assignments'],'Labour & Wage Report':['workers','gangs','assignments','attendance','payments'],'Yield & Storage Report':['yields','facilities','storage','storage_moves'],'Inventory Report':['items','receipts','issues','returns','maintenance','reservations','requisitions'],'Stores & Stock Report':['stores','receipts','issues','returns','transfers','process','counts','adjustments'],'Production Cost Summary':['expenses','attendance','payments','issues','maintenance','process']}
 const types=own(reports,req.query.report)?reports[req.query.report]:null
 const data=records.filter(r=>(!types||types.includes(r.kind))&&(!req.query.kind||r.kind===req.query.kind)&&(!req.query.from||r.recordDate>=req.query.from)&&(!req.query.to||r.recordDate<=req.query.to)&&(!req.query.crop||id(r.cropId)===req.query.crop)&&(!req.query.land||id(r.landId)===req.query.land)&&(!req.query.cycle||id(r.cycleId)===req.query.cycle)&&(!req.query.status||r.data.status===req.query.status)).map(r=>{const c=cs.find(c=>c.id===r.cropId);return [r.kind,r.id,r.recordDate,c?.land_name,c?.major_crop,r.cycleId,JSON.stringify(r.data)]})
 res.type('text/csv').attachment('production.csv').send([names,...data].map(r=>r.map(csv).join(',')).join('\r\n'))
}))
