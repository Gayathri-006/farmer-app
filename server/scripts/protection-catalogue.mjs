/* Run ONLY by the trusted database operator after independent regulator/label
   review. This is not an automated registration checker or a farmer endpoint. */
import 'dotenv/config'
import fs from 'node:fs'
import { pool,migrate } from '../src/db.js'
const [command,file]=process.argv.slice(2)
const required=(o,keys)=>{for(const k of keys)if(o[k]===undefined||o[k]===null||o[k]==='')throw Error('Missing '+k)}
const labelKeys=['registration_number','product_name','active_ingredient','formulation','country','state','crop_name','target','issue_type','application_method','status','registration_valid_from','registration_expires_on','checked_on','review_due_on','label_revision','source_url','verified_by','dose_min','dose_max','dose_unit','phi_days','rei_hours','max_applications','min_interval_days','safety_instructions','use_conditions']
const approvalKeys=['farmer_id','label_id','crop_id','approval_reference','approving_authority','verified_by','valid_from','valid_until']
try{
 if(!['label','approval','revoke','revoke-approval'].includes(command)||!file)throw Error('Usage: node scripts/protection-catalogue.mjs label|approval|revoke|revoke-approval verified-file.json')
 const v=JSON.parse(fs.readFileSync(file,'utf8'))
 if(v.independently_verified!==true)throw Error('Trusted operator must explicitly confirm independent verification.')
 await migrate()
 const c=await pool.connect()
 try{
  await c.query('BEGIN')
  if(command==='label'){
   required(v,labelKeys)
   if(new URL(v.source_url).protocol!=='https:')throw Error('Supply the authoritative HTTPS label or registration source.')
   if(!['Registered','Restricted'].includes(v.status))throw Error('Use revoke to remove a registration from normal use.')
   const d=await c.query("SELECT $1::date<=CURRENT_DATE AND $2::date>=CURRENT_DATE AND $2::date<=$1::date+30 AS valid",[v.checked_on,v.review_due_on])
   if(!d.rows[0].valid)throw Error('Review must be current and due within 30 days of checking.')
   const args=labelKeys.map(k=>v[k])
   // Replacing a revision retires earlier entries for that exact use.
   await c.query("UPDATE protection_labels SET status='Expired' WHERE registration_number=$1 AND lower(country)=lower($2) AND lower(state)=lower($3) AND lower(crop_name)=lower($4) AND lower(target)=lower($5) AND application_method=$6 AND label_revision<>$7",[v.registration_number,v.country,v.state,v.crop_name,v.target,v.application_method,v.label_revision])
   // Keep existing revision rows immutable except review/status dates. Changes in
   // safety instructions, rates or intervals must use a new label_revision.
   const {rows:[row]}=await c.query(`INSERT INTO protection_labels(${labelKeys.join(',')}) VALUES(${labelKeys.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT(registration_number,country,state,crop_name,target,application_method,label_revision) DO NOTHING RETURNING id`,args)
   if(!row)throw Error('Revision already exists. Use a new reviewed revision identifier for any renewed verification.')
   console.log('Created verified label ID',row.id)
  }else if(command==='revoke'){
   required(v,['registration_number','country','state','status','reason'])
   if(!['Banned','Suspended','Expired','Unregistered'].includes(v.status))throw Error('Invalid revocation status.')
   const r=await c.query('UPDATE protection_labels SET status=$4 WHERE registration_number=$1 AND lower(country)=lower($2) AND lower(state)=lower($3)',[v.registration_number,v.country,v.state,v.status]);console.log('Disabled label rows',r.rowCount)
  }else if(command==='approval'){
   required(v,approvalKeys)
   const {rows:[match]}=await c.query(`SELECT a.id FROM protection_labels a JOIN crop_plans p ON lower(p.major_crop)=lower(a.crop_name) JOIN lands l ON l.id=p.land_id JOIN farmers f ON f.farmer_id=l.farmer_id WHERE a.id=$1 AND p.id=$2 AND l.farmer_id=$3 AND lower(l.state)=lower(a.state) AND lower(f.country)=lower(a.country) AND a.status='Restricted' AND a.registration_expires_on>=CURRENT_DATE AND a.review_due_on>=CURRENT_DATE`,[v.label_id,v.crop_id,v.farmer_id])
   if(!match)throw Error('Approval scope does not match a currently verified restricted use.')
   const {rows:[r]}=await c.query(`INSERT INTO protection_approvals(${approvalKeys.join(',')}) VALUES(${approvalKeys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING id`,approvalKeys.map(k=>v[k]));console.log('Recorded verified approval ID',r.id)
  }else{
   required(v,['approval_id','reason'])
   const r=await c.query('UPDATE protection_approvals SET revoked=true WHERE id=$1',[v.approval_id]);console.log('Revoked approval rows',r.rowCount)
  }
  await c.query('COMMIT')
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}catch(e){console.error(e.message);process.exitCode=1}finally{await pool.end()}
