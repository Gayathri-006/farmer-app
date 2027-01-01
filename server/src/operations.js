import { Router } from 'express'
import { createHash } from 'node:crypto'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'
import { pool } from './db.js'
import { kinds, modules, roles } from './operationsCatalog.js'

export const operationsRouter=Router()
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(e=>e.status?res.status(e.status).json({error:e.message}):next(e))
function check(ok,message,status=400){if(!ok)throw Object.assign(new Error(message),{status})}
const str=v=>typeof v==='string'?v.trim():''
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})
const id=v=>/^[1-9]\d{0,17}$/.test(String(v))?String(v):null
const num=v=>Number(v)
const validNum=(v,scale)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(num(v))&&num(v)>=0&&num(v)<=1e9&&Math.abs(num(v)*scale-Math.round(num(v)*scale))<.0001
const money=v=>Math.round(v*100)/100
const role=req=>req.farmer?'farmer':req.member.staff_role
const actor=req=>req.farmer?'farmer:'+req.farmer.farmer_id:'staff:'+req.member.id
const admin=req=>role(req)==='administrator'
const manager=req=>admin(req)||role(req)==='manager'
const moduleAccess=(req,m)=>manager(req)||modules[m].roles.includes(role(req))
const canRead=(req,k)=>req.farmer?!!k.farmerRead:moduleAccess(req,k.module)
const createRoles={supplier:['procurement'],quotation:['procurement'],purchase_order:['procurement'],goods_receipt:['storekeeper','warehouse'],supplier_invoice:['finance'],fertilizer_plan:['production'],fertilizer_request:['production'],fertilizer_application:['production'],asset:['maintenance'],booking:['maintenance'],fault:['maintenance'],work_order:['maintenance'],buyer:['production'],produce_listing:['production'],sale_offer:['production'],pickup:['warehouse','production'],trip:['warehouse'],expense:['finance'],purchase_request:['procurement']}
const canCreate=(req,k,key)=>req.farmer?!!k.farmerCreate:manager(req)||!!createRoles[key]?.includes(role(req))
const allowedKinds=req=>Object.keys(kinds).filter(k=>canRead(req,kinds[k]))
const ownFarmer=(req,value)=>{const f=req.farmer?.farmer_id||str(value);check(f,'Select a farmer.');if(req.farmer&&value)check(value===f,'Access denied.',403);return f}
const one=async(db,sql,args)=>(await db.query(sql,args)).rows[0]
async function transaction(fn){const db=await pool.connect();try{await db.query('BEGIN');const r=await fn(db);await db.query('COMMIT');return r}catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}}
async function lockFarmer(db,f){check(await one(db,'SELECT farmer_id FROM farmers WHERE farmer_id=$1 FOR UPDATE',[f]),'Farmer not found.')}
async function record(db,rid,f,kind){check(id(rid),'Invalid record reference.');const r=await one(db,'SELECT * FROM operations_records WHERE id=$1 AND farmer_id=$2',[rid,f]);check(r&&(!kind||r.kind===kind),'Linked record not found.');return r}
async function production(db,f,kind,rid){check(id(rid),'Choose a valid '+kind+' record.');const r=await one(db,'SELECT * FROM production_records WHERE farmer_id=$1 AND kind=$2 AND id=$3',[f,kind,rid]);check(r,'Production reference was not found.');return r}
async function crop(db,f,cid){check(id(cid),'Select a crop.');const r=await one(db,'SELECT p.id,p.land_id,p.area_under_crop,l.area_unit,c.id AS cycle_id FROM crop_plans p JOIN lands l ON l.id=p.land_id LEFT JOIN crop_cycles c ON c.crop_id=p.id WHERE p.id=$1 AND l.farmer_id=$2',[cid,f]);check(r,'Crop is not registered under the selected farmer.');return r}
async function fields(db,f,def,raw,context){const out={};for(const field of def.fields){let v=raw?.[field.key];if(v==null||v===''){check(!field.required,field.label+' is required.');continue}
 if(field.type==='number'){check(validNum(v,100),field.label+' is invalid.');v=num(v)}
 else if(field.type==='date'){check(typeof v==='string'&&date(v),field.label+' is invalid.')}
 else if(field.type==='select'){check(field.options.includes(v),field.label+' is invalid.')}
 else if(field.type==='ref'){check(id(v),'Invalid '+field.label);v=String(v);if(['items','stores'].includes(field.source))await production(db,f,field.source,v);else if(field.source==='soilTests'){check(context&&await one(db,'SELECT id FROM soil_tests WHERE id=$1 AND land_id=$2',[v,context.land_id]),'Soil test is not for this field.')}else await record(db,v,f,field.source)}
 else{v=str(v);check(v&&v.length<=1000,field.label+' is invalid.')}
 out[field.key]=v
 }return out}
async function state(db,r,next,req){await db.query('UPDATE operations_records SET status=$1,updated_at=now() WHERE id=$2',[next,r.id]);await db.query('INSERT INTO operations_audit(record_id,actor,action,before_status,after_status) VALUES($1,$2,$3,$4,$5)',[r.id,actor(req),'transition',r.status,next]);r.status=next}
async function journal(db,r,event,debit,credit,amount){const a=money(amount);if(a>0)await db.query('INSERT INTO operations_journals(source_id,event,farmer_id,posted_on,debit_account,credit_account,amount) VALUES($1,$2,$3,$4,$5,$6,$7)',[r.id,event,r.farmer_id,today(),debit,credit,a])}
async function stockRecord(db,r,kind,data,req){
 const row=await one(db,'INSERT INTO production_records(kind,farmer_id,land_id,crop_id,cycle_id,record_date,data) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[kind,r.farmer_id,r.land_id,r.crop_id,r.cycle_id,today(),data])
 await db.query('INSERT INTO operations_stock_links VALUES($1,$2,$3)',[r.id,kind,row.id])
 await db.query('INSERT INTO production_audit(farmer_id,kind,record_id,actor,action,snapshot) VALUES($1,$2,$3,$4,$5,$6)',[r.farmer_id,kind,row.id,actor(req),'operations',data])
 for(const [field,target] of [['item','items'],['store','stores']])await db.query('INSERT INTO production_links VALUES($1,$2,$3,$4,$5)',[kind,row.id,field,target,data[field]])
 return row.id
}
async function issue(db,r,itemId,storeId,quantity,req,purpose){
 const f=r.farmer_id,it=await production(db,f,'items',itemId);await production(db,f,'stores',storeId)
 check(it.data.status==='Active','Item is inactive.')
 check(!['Equipments','Gadgets','Devices','Vehicles','Electricals','Farm Equipments','Pesticides','Seed'].includes(it.data.category),'Use existing controlled stock issue for this item category.')
 const lots=(await db.query("SELECT * FROM production_stock_balances WHERE farmer_id=$1 AND item_id=$2 AND store_id=$3 AND available>0 AND (expires_on IS NULL OR expires_on>=CURRENT_DATE) ORDER BY expires_on NULLS LAST,receipt_date,lot_id",[f,itemId,storeId])).rows
 let left=num(quantity),cost=0;const entries=[]
 for(const l of lots){const q=Math.min(left,num(l.available));if(q>0){entries.push([l.lot_id,q]);cost+=q*num(l.unit_cost);left=Math.round((left-q)*1000)/1000}if(left===0)break}
 check(left===0,'Insufficient available stock.')
 const data={item:String(itemId),store:String(storeId),quantity:num(quantity),purpose:'Farm use',issuedBy:actor(req),ack:'Operations #'+r.id,returnable:false,approved:true,cost:money(cost),notes:purpose}
 const pid=await stockRecord(db,r,'issues',data,req)
 for(const [lot,q] of entries)await db.query("INSERT INTO production_stock_entries(source_kind,source_id,lot_id,store_id,movement_date,quantity) VALUES('issues',$1,$2,$3,$4,$5)",[pid,lot,storeId,today(),-q])
 return money(cost)
}
async function receive(db,r,order,req){
 const q=num(order.quantity),price=num(order.data.unitPrice),item=await production(db,r.farmer_id,'items',order.data.item)
 await production(db,r.farmer_id,'stores',order.data.store)
 check(item.data.status==='Active','Item is inactive.')
 check(!['Equipments','Gadgets','Devices','Vehicles','Electricals','Farm Equipments','Pesticides'].includes(item.data.category),'Controlled and capital goods must use the existing Stores workflow.')
 if(item.data.category==='Seed')check(r.data.expiry,'Seed expiry date is required.')
 check(!r.data.expiry||r.data.expiry>=today(),'Expired batches cannot be received.')
 const info={item:order.data.item,store:order.data.store,supplier:order.data.supplier,purchaseOrder:String(order.id),received:q,accepted:q,rejected:0,price,batch:r.data.batch,expiry:r.data.expiry||null,inspection:r.data.inspection,receiver:actor(req),approved:true}
 const pid=await stockRecord(db,r,'receipts',info,req)
 const lot=await one(db,'INSERT INTO production_stock_lots(farmer_id,item_id,batch_number,expires_on,unit_cost,receipt_date,serial_number) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[r.farmer_id,info.item,info.batch,info.expiry,price,today(),r.data.serial||null])
 await db.query("INSERT INTO production_stock_entries(source_kind,source_id,lot_id,store_id,movement_date,quantity) VALUES('receipts',$1,$2,$3,$4,$5)",[pid,lot.id,info.store,today(),q])
 await journal(db,r,'receipt','Inventory','Goods received not invoiced',q*price)
}
const farmerVisibleData=(row)=>{if(!row)return row;const {fingerprint,request_id,actor,...rest}=row;return rest}
function permittedAction(req,r,next){
 if(req.farmer)return [['fertilizer_request','acknowledged'],['sale_offer','accepted'],['sale_offer','rejected']].some(([k,s])=>r.kind===k&&next===s)
 if([['fertilizer_request','acknowledged'],['sale_offer','accepted'],['sale_offer','rejected']].some(([k,s])=>r.kind===k&&next===s))return false
 if(manager(req))return true
 const rr=role(req)
 const map={fertilizer_plan:{approved:['production'],closed:['production']},fertilizer_request:{approved:['production'],issued:['storekeeper'],acknowledged:[]},
 purchase_request:{approved:[]},quotation:{selected:['procurement'],rejected:['procurement']},purchase_order:{paid:['finance']},
 booking:{approved:['maintenance','production'],checked_out:['maintenance'],returned:['maintenance']},asset:{retired:[]},fault:{assigned:['maintenance']},work_order:{ongoing:['maintenance'],completed:['maintenance']},
 produce_listing:{dispatched:['warehouse'],delivered:['warehouse'],paid:['finance']},pickup:{collected:['warehouse'],delivered:['warehouse']},trip:{in_transit:['warehouse'],delivered:['warehouse']},expense:{posted:['finance']}}
 return map[r.kind]?.[next]?.includes(rr)||false
}
const transitions={fertilizer_plan:{draft:['approved'],approved:['closed']},fertilizer_request:{submitted:['approved'],approved:['issued'],issued:['acknowledged']},purchase_request:{submitted:['approved']},quotation:{submitted:['selected','rejected']},purchase_order:{invoiced:['paid']},asset:{available:['retired']},booking:{submitted:['approved'],approved:['checked_out'],checked_out:['returned']},fault:{submitted:['assigned']},work_order:{assigned:['ongoing'],ongoing:['completed']},produce_listing:{accepted:['dispatched'],dispatched:['delivered'],delivered:['paid']},sale_offer:{offered:['accepted','rejected']},pickup:{scheduled:['collected'],collected:['delivered']},trip:{scheduled:['in_transit'],in_transit:['delivered']},expense:{draft:['posted']}}
operationsRouter.get('/catalog',wrap(async(req,res)=>{
 const visible=Object.fromEntries(Object.entries(kinds).filter(([,k])=>canRead(req,k)).map(([key,k])=>[key,{...k,canCreate:canCreate(req,k,key)}]))
 const mods=Object.fromEntries(Object.entries(modules).filter(([key])=>req.farmer?Object.values(visible).some(k=>k.module===key)||['finance','costing'].includes(key):moduleAccess(req,key)))
 res.json({modules:mods,kinds:visible,role:role(req),roles,administrator:admin(req)})
}))
operationsRouter.get('/farmers',wrap(async(req,res)=>{check(!req.farmer,'Staff only.',403);res.json((await pool.query('SELECT farmer_id AS id,full_name AS name FROM farmers ORDER BY full_name')).rows)}))
operationsRouter.get('/options',wrap(async(req,res)=>{
 const f=ownFarmer(req,req.query.farmerId)
 const [c,p,s,o]=await Promise.all([
  pool.query('SELECT p.id,p.major_crop AS name,l.land_name AS land,l.survey_number,p.area_under_crop,l.area_unit FROM crop_plans p JOIN lands l ON l.id=p.land_id WHERE l.farmer_id=$1 ORDER BY l.land_name,p.major_crop',[f]),
  pool.query("SELECT id,kind,data->>'name' AS name,data->>'category' AS category,data->>'unit' AS unit FROM production_records WHERE farmer_id=$1 AND kind IN ('items','stores')",[f]),
  pool.query('SELECT t.id, l.land_name AS name,t.test_date FROM soil_tests t JOIN lands l ON l.id=t.land_id WHERE l.farmer_id=$1',[f]),
  pool.query('SELECT id,kind,title AS name,status FROM operations_records WHERE farmer_id=$1 AND kind=ANY($2::text[]) ORDER BY id DESC',[f,allowedKinds(req)])])
 res.json({crops:c.rows,items:p.rows.filter(r=>r.kind==='items'),stores:p.rows.filter(r=>r.kind==='stores'),soilTests:s.rows,records:o.rows})
}))
operationsRouter.get('/records',wrap(async(req,res)=>{
 const f=ownFarmer(req,req.query.farmerId),m=str(req.query.module);check(Object.hasOwn(modules,m),'Unknown module.')
 const ks=allowedKinds(req).filter(k=>kinds[k].module===m)
 check(ks.length||(!req.farmer&&moduleAccess(req,m))||(req.farmer&&['finance','costing'].includes(m)),'Access denied.',403)
 const where=['farmer_id=$1','kind=ANY($2::text[])'],params=[f,ks]
 for(const [key,op,col] of [['from','>=','record_date'],['to','<=','record_date'],['status','=','status'],['cropId','=','crop_id'],['kind','=','kind']]){const v=str(req.query[key]);if(v){if(['from','to'].includes(key))check(date(v),'Invalid date.');if(key==='cropId')check(id(v),'Invalid crop.');params.push(v);where.push(col+op+'$'+params.length)}}
 if(str(req.query.q)){params.push(str(req.query.q).slice(0,200));where.push('strpos(lower(title),lower($'+params.length+'))>0')}
 const clause=where.join(' AND '),page=Math.min(10000,Math.max(1,parseInt(req.query.page)||1))
 const counts=(await pool.query('SELECT status,count(*)::int AS count FROM operations_records WHERE '+clause+' GROUP BY status',params)).rows
 const rows=(await pool.query('SELECT *,record_date::text FROM operations_records WHERE '+clause+' ORDER BY operations_records.record_date DESC,operations_records.id DESC LIMIT 50 OFFSET '+((page-1)*50),params)).rows
 res.json({counts,rows:rows.map(r=>({...farmerVisibleData(r),actions:(transitions[r.kind]?.[r.status]||[]).filter(s=>permittedAction(req,r,s))})),page,total:counts.reduce((a,b)=>a+b.count,0)})
}))
operationsRouter.post('/records',wrap(async(req,res)=>{
 const body=req.body||{},def=kinds[body.kind];check(Object.hasOwn(kinds,body.kind)&&canCreate(req,def,body.kind),'Access denied.',403)
 const f=ownFarmer(req,body.farmerId),rid=str(body.requestId),title=str(body.title),day=str(body.recordDate)
 check(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid),'Invalid request ID.')
 check(title&&title.length<=150&&date(day)&&day<=today(),'Enter a title and valid record date.')
 const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex')
 const result=await transaction(async db=>{
  await lockFarmer(db,f)
  const prior=await one(db,'SELECT * FROM operations_records WHERE request_id=$1',[rid])
  if(prior){check(prior.farmer_id===f&&prior.actor===actor(req)&&prior.fingerprint===hash,'Request ID already used.',409);return {id:prior.id}}
  const parent=def.parent?await record(db,body.parentId,f,def.parent):null
  let c=def.crop?await crop(db,f,body.cropId):parent?.crop_id?await crop(db,f,parent.crop_id):null
  check(!parent?.crop_id||String(c?.id)===String(parent.crop_id),'Crop differs from linked record.')
  const data=await fields(db,f,def,body.data,c)
  let q=def.quantity?num(body.quantity):0,a=def.amount?num(body.amount):0
  check(!def.quantity||(validNum(body.quantity,1000)&&q>0),'Enter a positive quantity.')
  check(!def.amount||(validNum(body.amount,100)&&a>0),'Enter a positive amount.')
  const k=body.kind
  const uniqueChild=async()=>check(!await one(db,'SELECT id FROM operations_records WHERE parent_id=$1 AND kind=$2',[parent.id,k]),'This operation already exists.',409)
  if(k==='fertilizer_plan'){const item=await production(db,f,'items',data.item);check(item.data.category==='Raw Materials'&&/^kg$/i.test(item.data.unit),'Choose a fertilizer item recorded as Raw Materials in kg.');check(data.due>=day,'Application date precedes plan date.')}
  if(k==='fertilizer_request'){check(parent.status==='approved','Plan is not approved.');const used=await one(db,"SELECT coalesce(sum(quantity),0) AS q FROM operations_records WHERE kind='fertilizer_request' AND parent_id=$1",[parent.id]);check(num(used.q)+q<=num(parent.quantity),'Request exceeds allocated plan quantity.');data.item=parent.data.item}
  if(k==='fertilizer_application'){check(parent.status==='acknowledged','Confirm receipt before recording application.');const used=await one(db,"SELECT coalesce(sum(quantity),0) AS q FROM operations_records WHERE kind='fertilizer_application' AND parent_id=$1",[parent.id]);check(num(used.q)+q<=num(parent.quantity),'Application exceeds received quantity.');data.item=parent.data.item;const factor={Acres:.404685642,Hectares:1,Guntha:.010117141,Cents:.00404685642}[c.area_unit];data.dosePerHa=money(q/(num(c.area_under_crop)*factor));check(Number.isFinite(data.dosePerHa),'Crop area must be positive.')}
  if(k==='quotation'){check(parent.status==='approved'&&data.validUntil>=day&&data.unitPrice>0,'Requisition must be approved and quotation valid.');q=num(parent.quantity);a=money(q*data.unitPrice)}
  if(k==='purchase_order'){check(parent.status==='selected'&&parent.data.validUntil>=today(),'Select a valid quotation.');await uniqueChild();const requisition=await record(db,parent.parent_id,f,'purchase_request');check(requisition.status==='approved','Requisition already ordered.');Object.assign(data,{item:requisition.data.item,store:requisition.data.store,supplier:parent.data.supplier,unitPrice:parent.data.unitPrice});q=num(parent.quantity);a=num(parent.amount);await state(db,requisition,'ordered',req)}
  if(k==='goods_receipt'){check(parent.status==='ordered','Order is not open.');await uniqueChild();q=num(parent.quantity);a=num(parent.amount)}
  if(k==='supplier_invoice'){check(parent.status==='received'&&money(a)===money(num(parent.amount)),'Invoice must match the fully received order total.');await uniqueChild()}
  if(k==='asset'){check(!await one(db,"SELECT id FROM operations_records WHERE kind='asset' AND farmer_id=$1 AND data->>'serial'=$2",[f,data.serial]),'Asset tag already registered.')}
  if(k==='booking'){check(parent.status==='available'&&data.end>=data.start&&data.start>=today(),'Asset or booking dates are invalid.')}
  if(k==='work_order'){check(parent.status==='assigned','Assign the fault first.');await uniqueChild()}
  if(k==='produce_listing'){const item=await production(db,f,'items',data.item);check(item.data.category==='Finished Goods'&&item.data.status==='Active','Choose active finished goods.')}
  if(k==='sale_offer'){check(parent.status==='listed'&&data.unitPrice>0,'Listing is closed or offer is invalid.');q=num(parent.quantity);a=money(q*data.unitPrice)}
  if(k==='trip'){check(parent.status==='submitted','Pickup already scheduled.');await uniqueChild();q=num(parent.quantity)}
  const r=await one(db,'INSERT INTO operations_records(kind,farmer_id,land_id,crop_id,cycle_id,parent_id,record_date,title,status,quantity,amount,data,actor,request_id,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *',[k,f,c?.land_id||null,c?.id||null,c?.cycle_id||null,parent?.id||null,day,title,def.states[0],q,a,data,actor(req),rid,hash])
  await db.query('INSERT INTO operations_audit(record_id,actor,action,after_status) VALUES($1,$2,$3,$4)',[r.id,actor(req),'create',r.status])
  if(k==='goods_receipt'){await receive(db,r,parent,req);await state(db,parent,'received',req)}
  if(k==='supplier_invoice'){await journal(db,r,'invoice','Goods received not invoiced','Accounts payable',a);await state(db,parent,'invoiced',req)}
  if(k==='trip')await state(db,parent,'scheduled',req)
  return {id:r.id}
 })
 res.status(201).json(result)
}))
operationsRouter.post('/records/:id/transition',wrap(async(req,res)=>{
 const f=ownFarmer(req,req.body?.farmerId),next=str(req.body?.status)
 const result=await transaction(async db=>{
  await lockFarmer(db,f);const r=await record(db,req.params.id,f),k=r.kind
  check(canRead(req,kinds[k])&&permittedAction(req,r,next),'Access denied.',403)
  if(r.status===next)return {id:r.id,status:next}
  check(transitions[k]?.[r.status]?.includes(next),'Invalid workflow transition.',409)
  const reference=str(req.body?.reference).slice(0,200)
  if(k==='fertilizer_request'&&next==='issued'){const cost=await issue(db,r,r.data.item,r.data.store,r.quantity,req,'Fertilizer issue');await journal(db,r,'issue','Fertilizer expense','Inventory',cost);await db.query('UPDATE operations_records SET amount=$1 WHERE id=$2',[cost,r.id])}
  if(k==='quotation'&&next==='selected'){const p=await record(db,r.parent_id,f,'purchase_request');check(p.status==='approved'&&r.data.validUntil>=today(),'Requisition is not available or quotation has expired.');check(!await one(db,"SELECT id FROM operations_records WHERE parent_id=$1 AND kind='quotation' AND status='selected'",[p.id]),'A quotation is already selected.')}
  if(k==='purchase_order'&&next==='paid'){check(reference,'Enter bank/payment reference.');const invoice=await one(db,"SELECT * FROM operations_records WHERE parent_id=$1 AND kind='supplier_invoice' AND status='posted'",[r.id]);check(invoice,'Invoice is missing.');await journal(db,r,'payment','Accounts payable','Cash / bank',num(invoice.amount));await state(db,invoice,'paid',req)}
  if(k==='booking'&&next==='approved'){const p=await record(db,r.parent_id,f,'asset');check(p.status==='available','Asset unavailable.');check(!await one(db,"SELECT id FROM operations_records WHERE parent_id=$1 AND kind='booking' AND status IN ('approved','checked_out') AND data->>'start'<=$2 AND data->>'end'>=$3",[p.id,r.data.end,r.data.start]),'Booking overlaps an approved booking.')}
  if(k==='asset'&&next==='retired')check(!await one(db,"SELECT id FROM operations_records WHERE parent_id=$1 AND kind='booking' AND status IN ('approved','checked_out')",[r.id]),'Asset has open bookings.')
  if(k==='work_order'&&next==='completed'){check(reference,'Enter completed work / payment reference.');await journal(db,r,'maintenance','Maintenance expense','Cash / bank',num(r.amount));const p=await record(db,r.parent_id,f,'fault');await state(db,p,'completed',req)}
  if(k==='sale_offer'&&next==='accepted'){const p=await record(db,r.parent_id,f,'produce_listing');check(p.status==='listed','Listing already has an accepted offer.');await state(db,p,'accepted',req);await db.query('UPDATE operations_records SET amount=$1 WHERE id=$2',[r.amount,p.id])}
  if(k==='produce_listing'&&next==='dispatched'){const cost=await issue(db,r,r.data.item,r.data.store,r.quantity,req,'Sales dispatch');await journal(db,r,'dispatch','Cost of goods sold','Inventory',cost)}
  if(k==='produce_listing'&&next==='delivered'){check(reference,'Enter delivery confirmation reference.');await journal(db,r,'delivery','Accounts receivable','Sales revenue',num(r.amount))}
  if(k==='produce_listing'&&next==='paid'){check(reference,'Enter actual receipt reference.');await journal(db,r,'receipt','Cash / bank','Accounts receivable',num(r.amount))}
  if(k==='expense'&&next==='posted')await journal(db,r,'expense','Operating expense','Cash / bank',num(r.amount))
  if(k==='trip'&&next==='in_transit'){const p=await record(db,r.parent_id,f,'pickup');check(p.status==='collected','Confirm produce collection first.')}
  if(k==='trip'&&next==='delivered'){check(reference,'Enter proof-of-delivery reference.');const p=await record(db,r.parent_id,f,'pickup');await state(db,p,'delivered',req)}
  if(k==='pickup'&&next==='delivered')check(await one(db,"SELECT id FROM operations_records WHERE parent_id=$1 AND kind='trip' AND status='delivered'",[r.id]),'Confirm trip delivery first.')
  if(reference)await db.query("UPDATE operations_records SET data=data||jsonb_build_object($1::text,$2::text) WHERE id=$3",['reference_'+next,reference,r.id])
  await state(db,r,next,req);return {id:r.id,status:r.status}
 })
 res.json(result)
}))
operationsRouter.get('/staff',wrap(async(req,res)=>{check(admin(req),'Administrator only.',403);res.json((await pool.query('SELECT id,full_name,email,staff_role FROM members ORDER BY full_name')).rows)}))
operationsRouter.put('/staff/:id',wrap(async(req,res)=>{
 check(admin(req),'Administrator only.',403);const rr=str(req.body?.role);check(roles.includes(rr)&&id(req.params.id)&&String(req.member.id)!==req.params.id,'Invalid role or self-change.')
 await transaction(async db=>{const m=await one(db,'SELECT * FROM members WHERE id=$1 FOR UPDATE',[req.params.id]);check(m,'Account not found.');await db.query('UPDATE members SET staff_role=$1,is_admin=$2 WHERE id=$3',[rr,rr==='administrator',m.id]);await db.query('INSERT INTO operations_staff_audit(member_id,actor_id,old_role,new_role) VALUES($1,$2,$3,$4)',[m.id,req.member.id,m.staff_role,rr])});res.json({ok:true})
}))
// Shared live reports use only posted data. Existing production inventories and
// wages remain authoritative; this does not create a second stock or wage ledger.
const reportSpecs={
 statement:{module:'finance',title:'Farm transaction statement (not a payout statement)',sql:"SELECT r.id,r.title,r.status,j.posted_on::text AS date,j.event,j.debit_account,j.credit_account,j.amount FROM operations_journals j JOIN operations_records r ON r.id=j.source_id WHERE j.farmer_id=$1 AND r.kind IN ('fertilizer_request','produce_listing') AND j.posted_on BETWEEN $3 AND $4"},
 transactions:{module:'all',title:'Operations register',sql:"SELECT id,kind,title,status,record_date::text AS date,quantity,amount FROM operations_records WHERE farmer_id=$1 AND kind=ANY($2::text[]) AND record_date BETWEEN $3 AND $4"},
 journals:{module:'finance',title:'Posted journal register',sql:"SELECT j.id,j.posted_on::text AS date,r.title,j.event,j.debit_account,j.credit_account,j.amount FROM operations_journals j JOIN operations_records r ON r.id=j.source_id WHERE j.farmer_id=$1 AND j.posted_on BETWEEN $3 AND $4"},
 cost:{module:'costing',title:'Posted costs by crop',sql:"SELECT coalesce(p.major_crop,'Unallocated') AS crop,j.debit_account AS cost_element,sum(j.amount) AS cost FROM operations_journals j JOIN operations_records r ON r.id=j.source_id LEFT JOIN crop_plans p ON p.id=r.crop_id WHERE j.farmer_id=$1 AND j.posted_on BETWEEN $3 AND $4 AND j.debit_account IN ('Fertilizer expense','Maintenance expense','Operating expense','Cost of goods sold') GROUP BY p.major_crop,j.debit_account"},
 stock:{module:'warehouse',title:'Stock by item, location and batch (current)',snapshot:true,sql:"SELECT i.data->>'name' AS item,s.data->>'name' AS store,b.batch_number,b.expires_on::text,b.on_hand,b.reserved,b.available,b.unit_cost,b.on_hand*b.unit_cost AS value FROM production_stock_balances b JOIN production_records i ON i.kind='items' AND i.id=b.item_id JOIN production_records s ON s.kind='stores' AND s.id=b.store_id WHERE b.farmer_id=$1"},
 wages:{module:'payroll',title:'Verified attendance and outstanding wages',sql:"SELECT a.id,a.record_date::text AS date,w.data->>'name' AS worker,(a.data->>'payable')::numeric AS payable,coalesce(sum((p.data->>'amount')::numeric),0) AS paid,(a.data->>'payable')::numeric-coalesce(sum((p.data->>'amount')::numeric),0) AS outstanding FROM production_records a JOIN production_records w ON w.kind='workers' AND w.id=(a.data->>'worker')::bigint LEFT JOIN production_records p ON p.kind='payments' AND p.farmer_id=a.farmer_id AND p.data->>'attendance'=a.id::text WHERE a.kind='attendance' AND a.farmer_id=$1 AND a.data->>'verified'='true' AND a.record_date BETWEEN $3 AND $4 GROUP BY a.id,a.record_date,w.data,a.data"},
 trial:{module:'finance',title:'Trial balance (posted operations journals only)',sql:"SELECT account,sum(debit) AS debit,sum(credit) AS credit,sum(debit-credit) AS balance FROM (SELECT debit_account AS account,amount AS debit,0::numeric AS credit FROM operations_journals WHERE farmer_id=$1 AND posted_on BETWEEN $3 AND $4 UNION ALL SELECT credit_account,0::numeric,amount FROM operations_journals WHERE farmer_id=$1 AND posted_on BETWEEN $3 AND $4) x GROUP BY account ORDER BY account"}
}
async function report(req){
 const key=req.params.key,spec=reportSpecs[key];check(Object.hasOwn(reportSpecs,key),'Unknown report.',404)
 check(!req.farmer?spec.module==='all'||moduleAccess(req,spec.module):['transactions','cost','statement'].includes(key),'Access denied.',403)
 const f=ownFarmer(req,req.query.farmerId),from=str(req.query.from)||'1900-01-01',to=str(req.query.to)||today()
 check(date(from)&&date(to)&&from<=to,'Invalid date range.')
 const filter=str(req.query.module);const ks=allowedKinds(req).filter(k=>!filter||kinds[k].module===filter)
 // $2 is referenced in every non-snapshot query to give PostgreSQL an explicit type.
 const sql=spec.snapshot?spec.sql:spec.sql.replace('WHERE ','WHERE ($2::text[] IS NOT NULL) AND ')
 const rows=(await pool.query('SELECT * FROM ('+sql+') d LIMIT 10001',spec.snapshot?[f]:[f,ks,from,to])).rows
 check(rows.length<=10000,'Narrow your report filters (10,000-row limit).',413)
 return {title:spec.title,rows}
}
operationsRouter.get('/reports/:key',wrap(async(req,res)=>res.json(await report(req))))
operationsRouter.get('/reports/:key/:format',wrap(async(req,res)=>{
 const {title,rows}=await report(req),cols=Object.keys(rows[0]||{}),format=req.params.format
 const val=v=>v==null?'':String(v)
 if(format==='csv'){const safe=v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)&&!Number.isFinite(Number(v))?"'"+v:val(v)).replaceAll('"','""')+'"';res.type('text/csv').attachment(req.params.key+'.csv').send([cols.map(safe).join(','),...rows.map(r=>cols.map(c=>safe(r[c])).join(','))].join('\r\n'));return}
 if(format==='xlsx'){const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet(title.slice(0,31));ws.columns=cols.map(key=>({header:key,key,width:24}));ws.addRows(rows);ws.getRow(1).font={bold:true};res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').attachment(req.params.key+'.xlsx');await wb.xlsx.write(res);res.end();return}
 check(format==='pdf','Unknown export format.')
 const doc=new PDFDocument({size:'A4',margin:40});res.type('application/pdf').attachment(req.params.key+'.pdf');doc.pipe(res);doc.fontSize(19).text(title);doc.moveDown();doc.fontSize(10)
 for(const r of rows){doc.text(cols.map(c=>c.replaceAll('_',' ')+': '+val(r[c])).join(' | '));doc.moveDown(.6)}if(!rows.length)doc.text('No matching records.');doc.end()
}))
