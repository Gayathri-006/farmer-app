
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api'
import { go, href } from '../router'
import { Badge, fmtDate, group, grid, legend, Section, Item, TextInput, TextAreaInput, SelectInput, type Land, type Crop } from '../lands'
import { ActionCard, card, Alert, Field, Icon, inputStyle, PageTitle, primary, secondary, Spinner } from '../ui'
import { Tile, Photo } from '../brand'
import { resizeImage } from '../photo'
import { waterPath, waterApi, sourceTypes, waterStatuses, irrigationMethods, getLands, getCrops, getSources, getDashboard, getRecords, getSchedules, landLabel, cropLabel, litres, localDate, type WaterSource, type IrrigationRecord, type Schedule, type Usage, type Bucket } from '../water'

const shell='mx-auto w-full max-w-[1100px] space-y-6'
const blank='rounded-xl bg-[#f1f8ec] px-4 py-6 text-sm text-muted'
const link=(part:string,label:string,main=false)=><a className={main?primary:secondary} href={href(waterPath+part)}>{label}</a>
const statusTone=(s:string):'green'|'grey'|'orange'|'red'=>['Available','Completed','Upcoming'].includes(s)?'green':['Limited','Missed'].includes(s)?'orange':['Dry','Unavailable'].includes(s)?'red':'grey'
function Panel({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}){return <section className={`${card} p-4 sm:p-6 space-y-4`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-extrabold text-forest">{title}</h2>{action}</div>{children}</section>}
function useLoad<T,>(load:()=>Promise<T>,key:string){
  const [data,setData]=useState<T|null>(null),[error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  useEffect(()=>{let active=true;setData(null);setError('');load().then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[key,revision])
  return {data,error,reload:()=>setRevision(v=>v+1)}
}
function Loading({error,reload}:{error:string;reload:()=>void}){return error?<><Alert>{error}</Alert><button className={secondary} onClick={reload}>Retry</button></>:<Spinner/>}
function LandSelect({lands,value,onChange,optional=false}:{lands:Land[];value:string;onChange:(v:string)=>void;optional?:boolean}){
  return <Field label={optional?'Select Land (all)':'Select Land'} htmlFor="waterLand"><select className={inputStyle} id="waterLand" value={value} onChange={e=>onChange(e.target.value)} required={!optional}>
    <option value="">{optional?'All lands':'Choose a field'}</option>{lands.map(l=><option key={l.id} value={l.id}>{landLabel(l)}</option>)}</select></Field>
}
function CropSelect({crops,value,onChange,loading,error,disabled=false,filter=false}:{crops:Crop[];value:string;onChange:(v:string)=>void;loading:boolean;error:string;disabled?:boolean;filter?:boolean}){
  return <Field label={filter?'Select Crop (all)':'Select Crop (optional)'} htmlFor="waterCrop" hint={error||(!loading&&!disabled&&!crops.length?'No crops registered for this land yet. You can continue without a crop.':undefined)}>
    <select id="waterCrop" className={inputStyle} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled||loading||!!error}>
      <option value="">{loading?'Loading crops…':filter?'All crops':'No crop selected'}</option>{crops.map(c=><option key={c.id} value={c.id}>{cropLabel(c)}</option>)}
    </select>
  </Field>
}
function useCrops(landId:string){
  const [crops,setCrops]=useState<Crop[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false)
  useEffect(()=>{let active=true;setCrops([]);setError('');setLoading(!!landId);if(landId)getCrops(landId).then(v=>{if(active)setCrops(v)}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[landId])
  return {crops,error,loading}
}
function SourceRow({s}:{s:WaterSource}){return <a href={href(waterPath+'/sources/'+s.id)} className="agri-record-row flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-mint">
  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name="water" size={24}/></span><div className="min-w-0 flex-1"><p className="font-extrabold text-forest break-words">{s.name}</p><p className="text-xs text-muted">{s.sourceType} · {s.landName}</p><p className="text-xs text-muted mt-1">{s.capacityLitres===null?'Capacity not recorded':litres(s.capacityLitres)}{s.photoCount>0?' · '+s.photoCount+' photos':''}</p></div><Badge tone={s.archived?'grey':statusTone(s.availability)}>{s.archived?'Archived':s.availability}</Badge><Icon name="arrow" size={18}/>
</a>}
function RecordRow({r}:{r:IrrigationRecord}){return <a href={href(waterPath+'/records/'+r.id)} className="agri-record-row flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-mint"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name="water"/></span><div className="min-w-0 flex-1"><p className="font-bold text-forest">{fmtDate(r.irrigationDate)} · {r.landName}</p><p className="text-sm text-muted">{r.cropName??'No crop selected'} · {r.sourceName} · {r.method}</p></div><div className="text-right shrink-0"><p className="font-extrabold text-forest">{litres(r.quantityLitres)}</p><p className="text-xs text-muted">{r.durationMinutes} min</p></div></a>}
function ScheduleRow({s}:{s:Schedule}){return <a href={href(waterPath+'/schedules/'+s.id)} className="agri-record-row flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-mint"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name="calendar"/></span><div className="min-w-0 flex-1"><p className="font-bold text-forest">{fmtDate(s.plannedDate)} · {s.landName}</p><p className="text-xs text-muted">{s.cropName??'No crop selected'} · {s.sourceName}</p><p className="text-sm font-semibold">{litres(s.plannedLitres)}</p></div><Badge tone={statusTone(s.status)}>{s.status}</Badge><Icon name="arrow" size={18}/></a>}
function SourceList({rows}:{rows:WaterSource[]}){return <><div className="agri-mobile-only space-y-3">{rows.map(s=><SourceRow key={s.id} s={s}/>)}</div><div className="agri-desktop-only agri-table-wrap"><table className="agri-table"><thead><tr><th>Source</th><th>Land</th><th>Type</th><th>Capacity</th><th>Status</th><th>Photos</th><th>Actions</th></tr></thead><tbody>{rows.map(s=><tr key={s.id}><td><a className="agri-table-link" href={href(waterPath+'/sources/'+s.id)}>{s.name}</a></td><td>{s.landName}</td><td>{s.sourceType}</td><td>{litres(s.capacityLitres)}</td><td><Badge tone={s.archived?'grey':statusTone(s.availability)}>{s.archived?'Archived':s.availability}</Badge></td><td>{s.photoCount}</td><td>{link('/sources/'+s.id,'View')}</td></tr>)}</tbody></table></div></>}
function RecordList({rows}:{rows:IrrigationRecord[]}){return <><div className="agri-mobile-only space-y-3">{rows.map(r=><RecordRow key={r.id} r={r}/>)}</div><div className="agri-desktop-only agri-table-wrap"><table className="agri-table"><thead><tr><th>Date</th><th>Land</th><th>Crop</th><th>Source</th><th>Method</th><th>Quantity</th><th>Duration</th><th>Actions</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{fmtDate(r.irrigationDate)}</td><td>{r.landName}</td><td>{r.cropName??'—'}</td><td>{r.sourceName}</td><td>{r.method}</td><td>{litres(r.quantityLitres)}</td><td>{r.durationMinutes} min</td><td>{link('/records/'+r.id,'View')}</td></tr>)}</tbody></table></div></>}
function ScheduleList({rows}:{rows:Schedule[]}){return <><div className="agri-mobile-only space-y-3">{rows.map(s=><ScheduleRow key={s.id} s={s}/>)}</div><div className="agri-desktop-only agri-table-wrap"><table className="agri-table"><thead><tr><th>Planned date</th><th>Land</th><th>Crop</th><th>Source</th><th>Water planned</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(s=><tr key={s.id}><td>{fmtDate(s.plannedDate)}</td><td>{s.landName}</td><td>{s.cropName??'—'}</td><td>{s.sourceName}</td><td>{litres(s.plannedLitres)}</td><td><Badge tone={statusTone(s.status)}>{s.status}</Badge></td><td>{link('/schedules/'+s.id,'View')}</td></tr>)}</tbody></table></div></>}
function Dashboard(){
  const {data,error,reload}=useLoad(getDashboard,'dashboard')
  return <div className={shell}><PageTitle eyebrow="My water" title="Water Management">Manage water sources, irrigation schedules and usage.</PageTitle>
    {!data?<Loading error={error} reload={reload}/>:<>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Tile dark icon="water" label="Water sources" value={String(data.sourceCount)} to={waterPath+'/sources'}/><Tile icon="file" label="Irrigation records" value={String(data.recordCount)} to={waterPath+'/records'}/><Tile icon="calendar" label="Upcoming schedules" value={String(data.upcomingCount)} to={waterPath+'/schedules'}/><Tile icon="chart" label="Used this month" value={litres(data.monthLitres)} to={waterPath+'/usage'}/></div>
    <Panel title="Quick actions"><div className="grid gap-3 sm:grid-cols-2"><ActionCard title="Add water source" description="Register a well, pond or other source." icon="water" to={waterPath+'/sources/new'}/><ActionCard title="Record irrigation" description="Log the water used on your field." icon="file" to={waterPath+'/records/new'}/><ActionCard title="Plan irrigation" description="Set the next irrigation date." icon="calendar" to={waterPath+'/schedules/new'}/><ActionCard title="Water usage history" description="Compare recorded consumption." icon="chart" to={waterPath+'/usage'}/></div></Panel>
    <div className="agri-panel-grid"><Panel title="Water source availability" action={link('/sources','View all')}>{data.sources.length?data.sources.slice(0,5).map(s=><SourceRow key={s.id} s={s}/>):<p className={blank}>No water sources registered. Add a source for one of your existing fields.</p>}</Panel>
    <Panel title="Upcoming irrigation" action={link('/schedules','View schedules')}>{data.upcoming.length?data.upcoming.map(s=><ScheduleRow key={s.id} s={s}/>):<p className={blank}>No upcoming irrigation.</p>}</Panel>
    </div><Panel title="Recent water usage" action={link('/records','View records')}>{data.recent.length?data.recent.map(r=><RecordRow key={r.id} r={r}/>):<p className={blank}>No water usage recorded yet.</p>}</Panel></>}
  </div>
}
function Sources({initialLand}:{initialLand:string}){
  const {data,error,reload}=useLoad(async()=>({sources:await getSources(),lands:await getLands()}),'sources')
  const [land,setLand]=useState(initialLand)
  const [archived,setArchived]=useState(false)
  const shown=data?.sources.filter(s=>(!land||String(s.landId)===land)&&(archived||!s.archived))??[]
  return <div className={shell}><PageTitle title="Water Sources" eyebrow="My water" actions={link('/sources/new'+(land?'?landId='+land:''),'Add source',true)}>Your registered sources and their availability.</PageTitle>
    {!data?<Loading error={error} reload={reload}/>:<><LandSelect lands={data.lands} value={land} onChange={setLand} optional/><label className="flex gap-2 items-center text-sm font-semibold"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/>Show archived sources</label><Panel title="Registered water sources">{shown.length?<SourceList rows={shown}/>:<p className={blank}>No matching water sources. Add a source for your land.</p>}</Panel></>}
  </div>
}
function SourceForm({id,initialLand}:{id?:number;initialLand:string}){
  const {data,error,reload}=useLoad(async()=>({lands:await getLands(),source:id?await api.get<WaterSource>(waterApi+'/sources/'+id):null}),String(id??'new'))
  return <div className={shell}><PageTitle title={id?'Edit Water Source':'Add Water Source'} eyebrow="My water">Choose a registered field and enter source information.</PageTitle>{!data?<Loading error={error} reload={reload}/>:<SourceEditor source={data.source} lands={data.lands} initialLand={initialLand}/>}</div>
}
function SourceEditor({source,lands,initialLand}:{source:WaterSource|null;lands:Land[];initialLand:string}){
  const [landId,setLand]=useState(String(source?.landId??(lands.some(l=>String(l.id)===initialLand)?initialLand:'')))
  const [name,setName]=useState(source?.name??''),[sourceType,setType]=useState(source?.sourceType??''),[availability,setAvailability]=useState(source?.availability??'Unknown')
  const [capacity,setCapacity]=useState(String(source?.capacityLitres??'')),[depth,setDepth]=useState(String(source?.depthMetres??'')),[quality,setQuality]=useState(source?.quality??''),[season,setSeason]=useState(source?.seasonalAvailability??''),[notes,setNotes]=useState(source?.notes??'')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  async function save(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError('');try{const payload={landId,name,sourceType,availability,capacityLitres:capacity,depthMetres:depth,quality,seasonalAvailability:season,notes};const saved=source?(await api.put(waterApi+'/sources/'+source.id,payload),{id:source.id}):await api.post<{id:number}>(waterApi+'/sources',payload);go(waterPath+'/sources/'+saved.id)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  if(!lands.length)return <p className={blank}>No registered lands. Register a field in My Lands first.</p>
  if(source?.archived)return <Alert>This source is archived and cannot be edited.</Alert>
  return <form onSubmit={save} className="space-y-5">{error&&<Alert>{error}</Alert>}<fieldset className={group} disabled={busy}><legend className={legend}>Basic details</legend><div className={grid}>
    <LandSelect lands={lands} value={landId} onChange={setLand}/><TextInput id="sourceName" label="Water source name" value={name} onChange={setName} required/>
    <SelectInput id="sourceType" label="Water source type" value={sourceType} onChange={setType} items={sourceTypes} required/>
    <SelectInput id="sourceAvailability" label="Water availability" value={availability} onChange={setAvailability} items={waterStatuses} required/>
    <TextInput id="capacity" label="Water capacity (litres)" type="number" min={0} step="0.001" value={capacity} onChange={setCapacity}/><TextInput id="depth" label="Approximate water depth (metres)" type="number" min={0} step="0.001" value={depth} onChange={setDepth}/>
    <TextInput id="quality" label="Water quality" value={quality} onChange={setQuality} placeholder="Enter lab results or observations"/>
    <TextInput id="season" label="Seasonal availability" value={season} onChange={setSeason} placeholder="e.g. Year-round, monsoon"/>
    <TextAreaInput id="sourceNotes" label="Notes" value={notes} onChange={setNotes}/>
  </div></fieldset><p className="text-sm text-muted">Optional photographs can be added after saving the source.</p><div className="flex flex-wrap gap-2">{link(source?'/sources/'+source.id:'/sources','Cancel')}<button className={primary} disabled={busy}>{busy?'Saving…':'Save water source'}</button></div></form>
}
function SourcePhoto({sourceId,photoId}:{sourceId:number;photoId:number}){
  const {data,error,reload}=useLoad(()=>api.get<{image:string}>(waterApi+'/sources/'+sourceId+'/photos/'+photoId),String(photoId))
  return data?<Photo src={data.image} alt="Water source photo" className="aspect-[4/3] rounded-xl w-full"/>:error?<button onClick={reload} className={secondary}>Retry photo</button>:<Spinner label="Loading photo…"/>
}
function SourceDetails({id}:{id:number}){
  const {data:s,error,reload}=useLoad(()=>api.get<WaterSource>(waterApi+'/sources/'+id),String(id))
  const [busy,setBusy]=useState(false),[actionError,setError]=useState('')
  async function run(job:()=>Promise<unknown>){if(busy)return;setBusy(true);setError('');try{await job();reload()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  async function remove(){if(!window.confirm('Delete this source? Previously logged irrigation remains available if the source is archived.'))return;setBusy(true);setError('');try{await api.delete(waterApi+'/sources/'+id);go(waterPath+'/sources')}catch(e){setError((e as Error).message);setBusy(false)}}
  return <div className={shell}><PageTitle title="Water Source Details" eyebrow="My water" actions={link('/sources','All sources')}/>{actionError&&<Alert>{actionError}</Alert>}{!s?<Loading error={error} reload={reload}/>:<>
    <section className="agri-record-hero agri-water-hero p-5 sm:p-7"><div className="flex items-center gap-3"><Icon name="water" size={36}/><div><h2 className="text-2xl font-extrabold">{s.name}</h2><p className="text-sm">{s.landName} · {s.sourceType}</p></div></div><div className="mt-4 flex flex-wrap gap-2"><Badge tone={s.archived?'grey':statusTone(s.availability)}>{s.archived?'Archived':s.availability}</Badge>{!s.archived&&link('/sources/'+id+'/edit','Edit source')}</div></section>
    <Section title="Source information"><Item label="Land" value={s.landName}/><Item label="Type" value={s.sourceType}/><Item label="Capacity" value={litres(s.capacityLitres)}/><Item label="Water depth" value={s.depthMetres===null?'Not recorded':s.depthMetres+' m'}/><Item label="Water quality" value={s.quality}/><Item label="Seasonal availability" value={s.seasonalAvailability}/><Item label="Notes" value={s.notes} full/></Section>
    <Panel title="Photographs" action={!s.archived?<label className={`${secondary} cursor-pointer ${busy?'opacity-60':''}`}><input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>{await api.post(waterApi+'/sources/'+id+'/photos',{image:await resizeImage(file)})})}}/><Icon name="camera" size={17}/>Add photo</label>:undefined}>
      {s.photos?.length?<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{s.photos.map(p=><div key={p.id} className="space-y-2"><SourcePhoto sourceId={id} photoId={p.id}/><button type="button" className={secondary} disabled={busy} onClick={()=>{if(window.confirm('Remove this photograph?'))void run(()=>api.delete(waterApi+'/sources/'+id+'/photos/'+p.id))}}>Remove</button></div>)}</div>:<p className={blank}>No source photographs.</p>}
    </Panel>
    {!s.archived&&<div className="flex flex-wrap gap-2">{link('/records/new?landId='+s.landId+'&sourceId='+id,'Record irrigation',true)}{link('/schedules/new?landId='+s.landId+'&sourceId='+id,'Plan irrigation')}<button type="button" onClick={remove} disabled={busy} className={`${secondary} !text-[#8a2f21]`}>Delete source</button></div>}
  </>}</div>
}
function Records({initialLand}:{initialLand:string}){
  const {data,error,reload}=useLoad(async()=>({records:await getRecords(),lands:await getLands()}),'records')
  const [land,setLand]=useState(initialLand)
  return <div className={shell}><PageTitle title="Irrigation Records" eyebrow="My water" actions={link('/records/new'+(land?'?landId='+land:''),'Add record',true)}>Actual irrigation and water quantities.</PageTitle>{!data?<Loading error={error} reload={reload}/>:<><LandSelect lands={data.lands} value={land} onChange={setLand} optional/><Panel title="Recorded irrigation">{data.records.filter(r=>!land||String(r.landId)===land).length?<RecordList rows={data.records.filter(r=>!land||String(r.landId)===land)}/>:<p className={blank}>No irrigation records for this selection.</p>}</Panel></>}</div>
}
function Schedules({initialLand}:{initialLand:string}){
  const {data,error,reload}=useLoad(async()=>({schedules:await getSchedules(),lands:await getLands()}),'schedules')
  const [land,setLand]=useState(initialLand)
  return <div className={shell}><PageTitle title="Irrigation Schedule" eyebrow="My water" actions={link('/schedules/new'+(land?'?landId='+land:''),'Add schedule',true)}>Plan irrigation and confirm when it is completed.</PageTitle>{!data?<Loading error={error} reload={reload}/>:<><LandSelect lands={data.lands} value={land} onChange={setLand} optional/>{(['Upcoming','Completed','Missed','Cancelled'] as const).map(status=>{const rows=data.schedules.filter(s=>s.status===status&&(!land||String(s.landId)===land));return <Panel key={status} title={status} action={<Badge tone={statusTone(status)}>{rows.length}</Badge>}>{rows.length?<ScheduleList rows={rows}/>:<p className={blank}>No {status.toLowerCase()} schedules.</p>}</Panel>})}</>}</div>
}
function IrrigationForm({id,planned,initialLand,initialSource}:{id?:number;planned:boolean;initialLand:string;initialSource:string}){
  const part=planned?'schedules':'records'
  const {data,error,reload}=useLoad(async()=>{const [lands,sources,existing,dashboard]=await Promise.all([getLands(),getSources(),id?api.get<IrrigationRecord|Schedule>(waterApi+'/'+part+'/'+id):Promise.resolve(null),getDashboard()]);return{lands,sources,existing,today:dashboard.today}},part+id)
  return <div className={shell}><PageTitle title={(id?'Edit ':'Add ')+(planned?'Irrigation Schedule':'Irrigation Record')} eyebrow="My water">Select an existing field, water source and crop when available.</PageTitle>{!data?<Loading error={error} reload={reload}/>:<IrrigationEditor {...data} planned={planned} initialLand={initialLand} initialSource={initialSource}/>}</div>
}
function IrrigationEditor({lands,sources,existing,planned,initialLand,initialSource,today}:{lands:Land[];sources:WaterSource[];existing:IrrigationRecord|Schedule|null;planned:boolean;initialLand:string;initialSource:string;today:string}){
  const oldRecord=existing&&'irrigationDate'in existing?existing:null,oldSchedule=existing&&'plannedDate'in existing?existing:null
  const [landId,setLand]=useState(String(existing?.landId??(lands.some(l=>String(l.id)===initialLand)?initialLand:''))),[cropId,setCrop]=useState(String(existing?.cropId??'')),[sourceId,setSource]=useState(String(existing?.sourceId??initialSource))
  const {crops,loading,error:cropError}=useCrops(landId)
  const [date,setDate]=useState(oldRecord?.irrigationDate??oldSchedule?.plannedDate??today)
  const [method,setMethod]=useState(existing?.method??''),[qty,setQty]=useState(String(oldRecord?.quantityLitres??oldSchedule?.plannedLitres??'')),[duration,setDuration]=useState(String(oldRecord?.durationMinutes??'')),[notes,setNotes]=useState(existing?.notes??'')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const eligible=sources.filter(s=>String(s.landId)===landId&&(!s.archived||(!planned&&s.id===existing?.sourceId)))
  const part=planned?'schedules':'records'
  async function save(e:FormEvent){e.preventDefault();if(busy||loading)return;setBusy(true);setError('');try{const base={landId,cropId:cropId||null,sourceId,method,notes};const payload=planned?{...base,plannedDate:date,plannedLitres:qty}:{...base,irrigationDate:date,quantityLitres:qty,durationMinutes:duration};const result=existing?(await api.put(waterApi+'/'+part+'/'+existing.id,payload),{id:existing.id}):await api.post<{id:number}>(waterApi+'/'+part,payload);go(waterPath+'/'+part+'/'+result.id)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  if(!lands.length)return <p className={blank}>No registered lands. Register a field in My Lands first.</p>
  if(oldSchedule&&['Completed','Cancelled'].includes(oldSchedule.status))return <Alert>This schedule can no longer be edited.</Alert>
  return <form className="space-y-5" onSubmit={save}>{error&&<Alert>{error}</Alert>}<fieldset className={group} disabled={busy}><legend className={legend}>Irrigation details</legend><div className={grid}>
    <LandSelect lands={lands} value={landId} onChange={v=>{setLand(v);setCrop('');setSource('')}}/>
    <CropSelect crops={crops} value={cropId} onChange={setCrop} loading={loading} error={cropError} disabled={!landId}/>
    {cropError&&<Alert>{cropError}</Alert>}
    <Field label="Select Water Source" htmlFor="sourceSelect"><select required id="sourceSelect" className={inputStyle} value={sourceId} onChange={e=>setSource(e.target.value)} disabled={!landId}><option value="">Choose source</option>{eligible.map(s=><option key={s.id} value={s.id}>{s.name} · {s.availability}{s.archived?' (archived)':''}</option>)}</select></Field>
    {landId&&!eligible.length&&<div className="space-y-2"><p className="text-sm text-muted">No active water sources for this field.</p>{link('/sources/new?landId='+landId,'Add water source')}</div>}
    <TextInput id="irrigationDate" label={planned?'Planned date':'Irrigation date'} type="date" value={date} onChange={setDate} min={planned?today:undefined} max={planned?undefined:today} required/>
    <SelectInput id="irrigationMethod" label="Irrigation method" value={method} onChange={setMethod} items={irrigationMethods} required/>
    <TextInput id="waterQty" label={planned?'Planned water quantity (litres)':'Water used (litres)'} type="number" min="0.001" step="0.001" value={qty} onChange={setQty} required/>
    {!planned&&<TextInput id="duration" label="Duration (minutes)" type="number" min="0.01" step="0.01" value={duration} onChange={setDuration} required/>}
    <TextAreaInput id="waterNotes" label="Notes" value={notes} onChange={setNotes}/>
  </div></fieldset><div className="flex flex-wrap gap-2">{link('/'+part+(existing?'/'+existing.id:''),'Cancel')}<button className={primary} disabled={busy||loading||!!cropError||!eligible.length}>{busy?'Saving…':planned?'Save schedule':'Save irrigation record'}</button></div></form>
}
function RecordDetails({id}:{id:number}){
  const {data:r,error,reload}=useLoad(()=>api.get<IrrigationRecord>(waterApi+'/records/'+id),String(id))
  const [busy,setBusy]=useState(false),[actionError,setError]=useState('')
  async function remove(){if(!window.confirm('Delete this actual irrigation record? Its water usage will be removed from totals.'))return;setBusy(true);try{await api.delete(waterApi+'/records/'+id);go(waterPath+'/records')}catch(e){setError((e as Error).message);setBusy(false)}}
  return <div className={shell}><PageTitle title="Irrigation Details" eyebrow="My water" actions={link('/records','All records')}/>{actionError&&<Alert>{actionError}</Alert>}{!r?<Loading error={error} reload={reload}/>:<><Section title="Actual water usage" action={link('/records/'+id+'/edit','Edit record')}><Item label="Land" value={r.landName}/><Item label="Crop" value={r.cropName??'No crop selected'}/><Item label="Water source" value={r.sourceName}/><Item label="Irrigation date" value={fmtDate(r.irrigationDate)}/><Item label="Method" value={r.method}/><Item label="Water used" value={litres(r.quantityLitres)}/><Item label="Duration" value={r.durationMinutes+' minutes'}/><Item label="Notes" value={r.notes} full/></Section><button className={`${secondary} !text-[#8a2f21]`} disabled={busy} onClick={remove}>Delete record</button></>}</div>
}
function ScheduleDetails({id}:{id:number}){
  const {data:s,error,reload}=useLoad(async()=>({schedule:await api.get<Schedule>(waterApi+'/schedules/'+id),today:(await getDashboard()).today}),String(id))
  const [busy,setBusy]=useState(false),[actionError,setError]=useState(''),[completing,setCompleting]=useState(false)
  const pending=s&&['Upcoming','Missed'].includes(s.schedule.status)
  async function action(kind:'cancel'|'delete'){if(!window.confirm(kind==='cancel'?'Cancel this irrigation schedule?':'Delete this schedule? Completed actual irrigation records will remain.'))return;setBusy(true);setError('');try{if(kind==='cancel'){await api.post(waterApi+'/schedules/'+id+'/cancel',{});reload()}else{await api.delete(waterApi+'/schedules/'+id);go(waterPath+'/schedules')}}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  return <div className={shell}><PageTitle title="Schedule Details" eyebrow="My water" actions={link('/schedules','All schedules')}/>{actionError&&<Alert>{actionError}</Alert>}{!s?<Loading error={error} reload={reload}/>:<>
    <Section title="Planned irrigation" action={<Badge tone={statusTone(s.schedule.status)}>{s.schedule.status}</Badge>}><Item label="Land" value={s.schedule.landName}/><Item label="Crop" value={s.schedule.cropName??'No crop selected'}/><Item label="Source" value={s.schedule.sourceName}/><Item label="Planned date" value={fmtDate(s.schedule.plannedDate)}/><Item label="Method" value={s.schedule.method}/><Item label="Planned quantity" value={litres(s.schedule.plannedLitres)}/><Item label="Notes" full value={s.schedule.notes}/></Section>
    {pending&&!completing&&<div className="flex flex-wrap gap-2"><button className={primary} onClick={()=>setCompleting(true)} disabled={busy}>Mark completed</button>{link('/schedules/'+id+'/edit','Edit schedule')}<button className={secondary} onClick={()=>action('cancel')} disabled={busy}>Cancel schedule</button></div>}
    {pending&&completing&&<CompleteEditor schedule={s.schedule} today={s.today} onCancel={()=>setCompleting(false)} onSaved={recordId=>go(waterPath+'/records/'+recordId)}/>}
    {s.schedule.status==='Completed'&&<p className="text-sm text-muted">{s.schedule.completedRecordId?link('/records/'+s.schedule.completedRecordId,'View actual irrigation'):'The completed irrigation record was removed.'}</p>}
    {!completing&&<button className={`${secondary} !text-[#8a2f21]`} onClick={()=>action('delete')} disabled={busy}>Delete schedule</button>}
  </>}</div>
}
function CompleteEditor({schedule,today,onCancel,onSaved}:{schedule:Schedule;today:string;onCancel:()=>void;onSaved:(id:number)=>void}){
  const [date,setDate]=useState(today),[method,setMethod]=useState(schedule.method),[qty,setQty]=useState(''),[duration,setDuration]=useState(''),[notes,setNotes]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('')
  async function submit(e:FormEvent){e.preventDefault();if(!confirmed||busy)return;setBusy(true);setError('');try{const r=await api.post<{recordId:number}>(waterApi+'/schedules/'+schedule.id+'/complete',{confirmed:true,irrigationDate:date,method,quantityLitres:qty,durationMinutes:duration,notes});onSaved(r.recordId)}catch(e){setError((e as Error).message);setBusy(false)}}
  return <form className="space-y-3" onSubmit={submit}><fieldset className={group} disabled={busy}><legend className={legend}>Confirm actual irrigation</legend>{error&&<Alert>{error}</Alert>}<p className="mb-3 text-sm text-muted">Planned: {litres(schedule.plannedLitres)}. Enter the water you actually used; this creates one irrigation record.</p><div className={grid}>
    <TextInput id="actualDate" label="Actual date" type="date" max={today} value={date} onChange={setDate} required/><SelectInput id="actualMethod" label="Actual method" value={method} onChange={setMethod} items={irrigationMethods} required/>
    <TextInput id="actualQty" label="Actual water used (litres)" type="number" min="0.001" step="0.001" value={qty} onChange={setQty} required/><TextInput id="actualDuration" label="Duration (minutes)" type="number" min="0.01" step="0.01" value={duration} onChange={setDuration} required/><TextAreaInput id="actualNotes" label="Notes" value={notes} onChange={setNotes}/>
  </div><label className="mt-4 flex items-center gap-2 text-sm font-bold"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm that irrigation has been completed.</label></fieldset><div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={onCancel} disabled={busy}>Back</button><button className={primary} disabled={busy||!confirmed}>{busy?'Saving…':'Confirm and save record'}</button></div></form>
}
function Chart({title,items}:{title:string;items:Bucket[]}){
  const max=Math.max(1,...items.map(x=>x.litres))
  return <Panel title={title}>{items.length?<div className="space-y-3">{items.map((x,i)=><div key={String(x.key)+'-'+i}><div className="flex justify-between gap-3 text-sm"><span>{x.label}</span><strong>{litres(x.litres)}</strong></div><div className="mt-1.5 h-3 rounded-full bg-[#e6f2db] overflow-hidden"><div className="h-full rounded-full bg-green" style={{width:(x.litres/max*100)+'%'}}/></div></div>)}</div>:<p className={blank}>No measured water usage in this period.</p>}</Panel>
}
function History({initialLand}:{initialLand:string}){
  const {data:lands,error,reload}=useLoad(getLands,'usage-lands')
  return <div className={shell}><PageTitle title="Water Usage History" eyebrow="My water">Filter and compare actual water consumption in litres.</PageTitle>{!lands?<Loading error={error} reload={reload}/>:<UsageContent lands={lands} initialLand={initialLand}/>}</div>
}
function UsageContent({lands,initialLand}:{lands:Land[];initialLand:string}){
  const [landId,setLand]=useState(initialLand),[cropId,setCrop]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[offset,setOffset]=useState(0)
  const {crops,error:cropError,loading}=useCrops(landId)
  const [filters,setFilters]=useState({landId:initialLand,cropId:'',from:'',to:''})
  const query=new URLSearchParams({...Object.fromEntries(Object.entries(filters).filter(([,v])=>v)),limit:'50',offset:String(offset)}).toString()
  const {data,error,reload}=useLoad(()=>api.get<Usage>(waterApi+'/usage?'+query),query)
  function apply(e:FormEvent){e.preventDefault();setOffset(0);setFilters({landId,cropId,from,to})}
  return <><form className={`${card} p-4 space-y-4`} onSubmit={apply}><div className={grid}><LandSelect lands={lands} value={landId} onChange={v=>{setLand(v);setCrop('')}} optional/><CropSelect crops={crops} value={cropId} onChange={setCrop} loading={loading} error={cropError} disabled={!landId} filter/><TextInput id="from" label="From" type="date" value={from} onChange={setFrom} max={to||undefined}/><TextInput id="to" label="To" type="date" value={to} onChange={setTo} min={from||undefined}/></div><div className="flex gap-2"><button className={primary} disabled={loading}>Apply filters</button><button type="button" className={secondary} onClick={()=>{setLand('');setCrop('');setFrom('');setTo('');setFilters({landId:'',cropId:'',from:'',to:''});setOffset(0)}}>Clear filters</button></div></form>
    {!data?<Loading error={error} reload={reload}/>:<><div className="grid grid-cols-2 gap-3"><Tile dark icon="water" label="Total consumption" value={litres(data.totalLitres)}/><Tile icon="file" label="Irrigation records" value={String(data.recordCount)}/></div><div className="grid gap-4 sm:grid-cols-2"><Chart title="Monthly consumption" items={data.monthly}/><Chart title="Usage by land" items={data.byLand}/><Chart title="Usage by crop" items={data.byCrop}/><Chart title="Usage by water source" items={data.bySource}/></div>
    <Panel title="Water usage records">{data.records.length?<RecordList rows={data.records}/>:<p className={blank}>No matching records.</p>}{data.recordCount>0&&<div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted">{offset+1}–{Math.min(offset+data.limit,data.recordCount)} of {data.recordCount}</p><div className="flex gap-2"><button className={secondary} disabled={offset===0} onClick={()=>setOffset(v=>Math.max(0,v-data.limit))}>Previous</button><button className={secondary} disabled={offset+data.limit>=data.recordCount} onClick={()=>setOffset(v=>v+data.limit)}>Next</button></div></div>}</Panel></>}
  </>
}
export default function WaterPages({path,query}:{path:string;query:URLSearchParams}){
  const part=path.slice(waterPath.length),land=query.get('landId')??'',source=query.get('sourceId')??''
  if(!part)return <Dashboard/>
  if(part==='/sources')return <Sources initialLand={land}/>
  if(part==='/sources/new')return <SourceForm initialLand={land}/>
  if(part==='/records')return <Records initialLand={land}/>
  if(part==='/records/new')return <IrrigationForm planned={false} initialLand={land} initialSource={source}/>
  if(part==='/schedules')return <Schedules initialLand={land}/>
  if(part==='/schedules/new')return <IrrigationForm planned initialLand={land} initialSource={source}/>
  if(part==='/usage')return <History initialLand={land}/>
  const match=part.match(/^\/(sources|records|schedules)\/(\d+)(\/edit)?$/)
  if(match){const [,kind,raw,editing]=match,id=Number(raw);if(kind==='sources')return editing?<SourceForm id={id} initialLand={land}/>:<SourceDetails id={id}/>;if(editing)return <IrrigationForm id={id} planned={kind==='schedules'} initialLand={land} initialSource={source}/>;return kind==='records'?<RecordDetails id={id}/>:<ScheduleDetails id={id}/>}
  return <div className={shell}><Alert>Water management page not found.</Alert>{link('','Back to Water Management')}</div>
}