import { useEffect,useState,type FormEvent } from 'react'
import { useAuth } from '../auth'
import { api } from '../api'
import { assets } from '../brand'
import { href } from '../router'
import { Alert, Icon } from '../ui'
import { ScopeFields,emptyOptions,type Selection,type ScopeOptions } from './AIPages'
import './admin-reports.css'
import './technology.css'

type Field={key:string;label:string;type?:'date'|'number'|'text';choices?:string[];placeholder?:string;required?:boolean;min?:number;max?:number}
const definitions:Record<string,{title:string;description:string;photo:string;heading:string;fields:Field[];future:string[]}>={
 drones:{title:'Drone system',description:'Prepare field survey requirements, equipment details and planned monitoring activities.',photo:'field.jpg',heading:'Drone survey plan',fields:[
  {key:'name',label:'Drone name / registration ID',required:true},{key:'model',label:'Model'},
  {key:'mission',label:'Survey purpose',choices:['Field mapping','Crop monitoring','Crop canopy survey','Plant counting','Water stress observation','Other'],required:true},
  {key:'date',label:'Planned survey date',type:'date',required:true},{key:'area',label:'Survey area (acres)',type:'number',min:0.01},
  {key:'operator',label:'Operator / service provider'},{key:'reference',label:'Survey reference'}
 ],future:['Flight logs and authorized operator details','Georeferenced imagery & field mapping','Survey report and crop observation history']},
 robotics:{title:'Robotics',description:'Plan mechanical farm tasks and equipment requirements.',photo:'tractor.jpg',heading:'Robot / equipment plan',fields:[
  {key:'name',label:'Equipment name / ID',required:true},{key:'model',label:'Equipment model'},
  {key:'task',label:'Task',choices:['Mechanical weeding','Planting','Harvest assistance','Field inspection','Transport','Other'],required:true},
  {key:'date',label:'Planned service date',type:'date',required:true},{key:'hours',label:'Estimated operating hours',type:'number',min:0.1},
  {key:'operator',label:'Responsible person'},{key:'power',label:'Power source',choices:['Battery','Electric','Fuel','Other']}
 ],future:['Equipment registration and service history','Task assignment and maintenance reminders','Utilisation, fault and operating-hour reports']},
 sensors:{title:'Sensors',description:'Plan field sensor installations and measurements.',photo:'soil.jpg',heading:'Sensor setup plan',fields:[
  {key:'name',label:'Sensor name / ID',required:true},{key:'type',label:'Sensor type',choices:['Soil moisture','Soil temperature','Soil pH','Electrical conductivity','Air temperature','Humidity','Rain gauge','Water flow','Water level','Other'],required:true},
  {key:'model',label:'Manufacturer / model'},{key:'unit',label:'Measurement unit'},
  {key:'date',label:'Planned installation date',type:'date'},{key:'interval',label:'Reading interval (minutes)',type:'number',min:1},{key:'depth',label:'Installation depth (cm)',type:'number',min:0},{key:'calibration',label:'Planned calibration date',type:'date'}
 ],future:['Device registration and calibration','Authenticated sensor telemetry and time-series charts','Threshold alerts based on validated readings']},
 iot:{title:'IoT system',description:'Plan connected farm devices and network gateways. No credentials are collected.',photo:'irrigation.jpg',heading:'Connected device plan',fields:[
  {key:'name',label:'Device / gateway name',required:true},{key:'serial',label:'Device identifier'},
  {key:'type',label:'Device type',choices:['Sensor gateway','Irrigation controller','Weather station','Equipment tracker','Other'],required:true},
  {key:'network',label:'Connectivity',choices:['Wi-Fi','LoRaWAN','Cellular','Ethernet','Other']},
  {key:'interval',label:'Reporting interval (minutes)',type:'number',min:1},{key:'date',label:'Planned connection date',type:'date'},{key:'power',label:'Power source',choices:['Solar','Battery','Mains','Other']}
 ],future:['Device authentication and gateway integration','Connectivity status and telemetry monitoring','Device alerts and offline recovery']},
 reports:{title:'Technical service reports',description:'Define reporting requirements for equipment, sensors and connected devices.',photo:'field.jpg',heading:'Report planning',fields:[
  {key:'type',label:'Report type',choices:['Drone survey summary','Robotics utilisation','Sensor readings','IoT connectivity','Maintenance and downtime','Technical service summary'],required:true},
  {key:'from',label:'From date',type:'date',required:true},{key:'to',label:'To date',type:'date',required:true},
  {key:'group',label:'Group by',choices:['Field','Crop','Device type','Date','Service status']},{key:'format',label:'Preferred export',choices:['Excel','PDF','CSV']}
 ],future:['Consolidated sensor and IoT time series','Drone and robotic service logs','Device uptime and maintenance MIS']}
}
export default function TechnologyPages({section}:{section:string}){
 const {farmer}=useAuth(), data=definitions[section], prefix=farmer?'/farmer':''
 const [options,setOptions]=useState<ScopeOptions>(emptyOptions),[scope,setScope]=useState<Selection>({farmerId:farmer?.farmerId||'',landId:'',cropId:''})
 const [values,setValues]=useState<Record<string,string>>({}),[notes,setNotes]=useState(''),[preview,setPreview]=useState<{scope:Selection;values:Record<string,string>;notes:string}|null>(null),[error,setError]=useState('')
 useEffect(()=>{let live=true;api.get<ScopeOptions>('/ai/options').then(o=>{if(live)setOptions(o)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
 function review(e:FormEvent){e.preventDefault();setError('');if(section==='reports'&&values.from>values.to){setError('Start date must precede end date.');return}setPreview({scope:{...scope},values:{...values},notes})}
 return <div className="mis-shell tech-shell">
  <section className="tech-hero" style={{backgroundImage:'linear-gradient(90deg,#f5f5ea 22%,#f5f5eae8 52%,#f5f5ea15 100%),url("'+assets+data.photo+'")'}}><div><h1>{data.title}</h1><p>{data.description}</p></div></section>
  <div className="tech-notice"><Icon name="file"/><span><strong>Planning interface only.</strong> Hardware, live tracking and persistent saving are not connected. Drafts disappear when you leave this screen.</span></div>
  {error&&<Alert>{error}</Alert>}
  <div className="tech-planning-grid">
   <section className="mis-card mis-panel"><h2>{data.heading}</h2><form className="tech-form" onSubmit={review}>
    <ScopeFields options={options} value={scope} farmer={!!farmer} onChange={v=>{setScope(v);setPreview(null)}}/>
    <div className="tech-fields">{data.fields.map(f=><label key={f.key}>{f.label}{f.required?' *':''}{f.choices?<select required={f.required} value={values[f.key]||''} onChange={e=>{setValues(v=>({...v,[f.key]:e.target.value}));setPreview(null)}}><option value="">Select</option>{f.choices.map(c=><option key={c}>{c}</option>)}</select>:<input type={f.type||'text'} min={f.min} max={f.max} step={f.type==='number'?'any':undefined} maxLength={160} required={f.required} value={values[f.key]||''} placeholder={f.placeholder} onChange={e=>{setValues(v=>({...v,[f.key]:e.target.value}));setPreview(null)}}/>}</label>)}</div>
    <label>Notes<textarea rows={4} maxLength={600} value={notes} onChange={e=>{setNotes(e.target.value);setPreview(null)}} placeholder="Additional planning details"/></label>
    <div className="mis-actions"><button className="mis-primary" type="submit">Review draft</button><button className="mis-secondary" type="button" onClick={()=>{setValues({});setNotes('');setPreview(null);setError('')}}>Clear fields</button></div>
   </form></section>
   <aside className="mis-card mis-panel"><h2>Planned integration</h2><ul className="tech-list">{data.future.map(x=><li key={x}>{x}</li>)}</ul><div className="tech-notice"><Icon name="lock"/>No device connected</div><h3>Related services</h3><div className="tech-related">{[['drones','Drones'],['robotics','Robotics'],['technical/sensors','Sensors'],['technical/iot','IoT system'],['technical/reports','Technical reports']].filter(([path])=>path.split('/').pop()!==section).map(([path,label])=><a key={path} href={href(prefix+'/'+path)}>{label}<Icon name="arrow" size={18}/></a>)}</div></aside>
  </div>
  {preview&&<section className="mis-card mis-panel"><h2>Draft preview</h2><p>This is a temporary plan, not a recorded activity, live reading or submitted service request.</p><dl className="tech-sample"><div><dt>Farmer</dt><dd>{options.farmers.find(x=>x.id===preview.scope.farmerId)?.name||'All farmers'}</dd></div><div><dt>Field</dt><dd>{options.lands.find(x=>String(x.id)===preview.scope.landId)?.name||'All fields'}</dd></div><div><dt>Crop</dt><dd>{options.crops.find(x=>String(x.id)===preview.scope.cropId)?.name||'All crops'}</dd></div>{data.fields.map(f=><div key={f.key}><dt>{f.label}</dt><dd>{preview.values[f.key]||'Not entered'}</dd></div>)}<div><dt>Notes</dt><dd>{preview.notes||'None'}</dd></div></dl></section>}
 </div>
}
