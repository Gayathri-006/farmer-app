import { landText, titleText } from '../displayText'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { href, go } from '../router'
import { useAuth } from '../auth'
import { Alert, Icon, Spinner } from '../ui'
import { assets } from '../brand'
import './admin-reports.css'

type Measure = { key: string; label: string; aggregate: 'sum' | 'avg' }
type Report = {key:string; section:string; title:string; note:string; snapshot:boolean; groupFields?:string[]; measure:Measure|null; columns:{key:string;label:string}[]}
type Option = {id:string|number; name:string; farmer_id?:string;land_id?:number;state?:string;district?:string;village?:string;survey_number?:string;season?:string;crop_year?:number}
type Options={farmers:Option[];lands:Option[];crops:Option[]}
type Row=Record<string,unknown>
type Group={name:string;count:number;measure:number|null}
type Result={report:Report;totals:{count:number;measure:number|null};rows:Row[];groups:Group[];moreGroups:boolean;page:number;pages:number;generatedAt:string}
type Metric={key:string;title:string;count:number;measure:number|null;measureLabel:string|null}
const root='/admin/reporting'
const num=(n:number)=>n.toLocaleString('en-IN',{maximumFractionDigits:2})
const value=(v:unknown):string=>v===null||v===undefined||v===''?'—':typeof v==='object'?JSON.stringify(v):String(v)
const groupOptions=[['category','Category'],['farmer','Farmer'],['land','Field'],['crop','Crop'],['state','State'],['district','District'],['village','Village'],['status','Status'],['month','Month']]
const blank={farmer_id:'',land_id:'',crop_id:'',state:'',district:'',village:'',category:'',status:'',from:'',to:'',search:'',group:'category',sort:'record_date',dir:'desc'}
type Filters=typeof blank
const query=(f:Filters,page=1)=>new URLSearchParams({...Object.fromEntries(Object.entries(f).filter(([,v])=>v)),page:String(page)}).toString()
const sectionPhotos:Record<string,string>={'Land':'field.jpg','Crop & seed':'seedling.jpg','Soil':'soil.jpg','Water':'irrigation.jpg','Protection':'protection.jpg','Production':'production-harvest.jpg','Inventory':'production-storage.jpg','Stores':'production-storage.jpg','Labour':'field.jpg','Registration':'field.jpg'}

function Bars({rows,limit=8,measure=false}: {rows:Group[];limit?:number;measure?:boolean}) {
 const metric=(g:Group)=>measure?g.measure:g.count
 const max=Math.max(1,...rows.map(g=>Math.abs(metric(g)??0)))
 return <div className="mis-bars">{rows.slice(0,limit).map((g,i)=><div className="mis-bar" key={i}><span title={g.name}>{g.name||'Not recorded'}</span><div><i style={{width:(100*Math.abs(metric(g)??0)/max)+'%'}}/></div><strong>{metric(g)===null?'—':num(metric(g)!)}</strong></div>)}</div>
}
function ReportLinks({catalog}:{catalog:Report[]}) {
 const sections=[...new Set(catalog.map(r=>r.section))]
 return <div className="mis-module-grid">{sections.map(section=><section className="mis-card mis-module" key={section}>
  <img alt="" src={assets+(sectionPhotos[section]||'field.jpg')}/><div><h2>{titleText(section)}</h2><p>{catalog.filter(r=>r.section===section).length} registers & analyses</p><details><summary>Browse Reports</summary><ul>{catalog.filter(r=>r.section===section).map(r=><li key={r.key}><a href={href('/reports/'+r.key)}>{titleText(r.title)}<Icon name="arrow" size={14}/></a></li>)}</ul></details></div>
 </section>)}</div>
}
export function AdminDashboard(){
 const {member}=useAuth()
 const [data,setData]=useState<{data:Metric[];trend:{month:string;count:number}[];recent:{farmer_id:string;full_name:string;state:string;district:string;created_at:string}[];generatedAt:string}|null>(null)
 const [catalog,setCatalog]=useState<Report[]>([])
 const [error,setError]=useState('')
 const [refresh,setRefresh]=useState(0)
 useEffect(()=>{let live=true;setError('');Promise.all([api.get<NonNullable<typeof data>>(root+'/dashboard'),api.get<Report[]>(root+'/catalog')]).then(([d,c])=>{if(live){setData(d);setCatalog(c)}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[refresh])
 const primaryKeys=['farmers','lands','crops','water','harvest','stock']
 const exceptions=['soil-coverage','spray-safety','wages-due','stock-expiry','reorder','overdue-followups','ops-pending']
 return <div className="mis-shell">
  <div className="mis-hero"><div><p>Administrator workspace</p><h1>Farm Operations Overview</h1><p>Welcome, {member?.fullName}. Monitor registered farmers, fields and farm operations.</p></div><div className="mis-actions"><a className="mis-primary" href={href("/operations")}>Management & operations</a><button className="mis-secondary" onClick={()=>setRefresh(x=>x+1)}>Refresh Data</button></div></div>
  {error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}
  {data&&<>
   <div className="mis-kpis">{primaryKeys.map(k=>{const d=data.data.find(x=>x.key===k);return d&&<a className="mis-card mis-kpi" href={href('/reports/'+k)} key={k}><span>{titleText(d.title)}</span><strong>{num(d.measure??d.count)}</strong><small>{d.measureLabel??'Registered records'}{d.measure!==null?' · '+num(d.count)+' records':''}</small></a>})}</div>
   <div className="mis-dashboard-grid">
    <section className="mis-card mis-panel"><h2>Registration Trend</h2><p>Farmer registrations · last 12 months</p>{data.trend.length?<Bars limit={12} rows={data.trend.map(x=>({name:x.month,count:x.count,measure:null}))}/>:<p>No registrations in this period.</p>}</section>
    <section className="mis-card mis-panel"><h2>Attention Required</h2><p>Current exceptions across registered farmers</p>{exceptions.map(k=>{const d=data.data.find(x=>x.key===k);return d&&<a className="mis-exception" href={href('/reports/'+k)} key={k}><span>{titleText(d.title)}</span><strong className={d.count?'mis-warning':''}>{num(d.count)}</strong></a>})}</section>
   </div>
   <section className="mis-card mis-panel"><div className="mis-title-row"><h2>Recent Farmer Registrations</h2><a className="mis-secondary" href={href("/farmers")}>All farmers</a></div>{data.recent.length?<div className="mis-table"><table><thead><tr><th>Farmer</th><th>District</th><th>Registered</th></tr></thead><tbody>{data.recent.map(f=><tr key={f.farmer_id}><td><a className="mis-link" href={href("/farmers/"+encodeURIComponent(f.farmer_id))}>{f.full_name} · {f.farmer_id}</a></td><td>{f.district}, {f.state}</td><td>{new Date(f.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>:<p>No farmers registered yet.</p>}</section>
   <div className="mis-title-row"><h2>Reporting Modules</h2><div className="mis-actions"><a href={href('/reports/ai')} className="mis-secondary">AI reports</a><a href={href('/reports/activity')} className="mis-secondary">Activity monitoring</a><a href={href('/reports')} className="mis-secondary">All reports</a></div></div><ReportLinks catalog={catalog}/>
   <small className="mis-muted">Live database snapshot · {new Date(data.generatedAt).toLocaleString()}</small>
  </>}
 </div>
}

export default function AdminReports({reportKey,routeQuery}:{reportKey?:string;routeQuery:URLSearchParams}){
 const [catalog,setCatalog]=useState<Report[]>([])
 const [options,setOptions]=useState<Options>({farmers:[],lands:[],crops:[]})
 const [draft,setDraft]=useState<Filters>(()=>({...blank,farmer_id:routeQuery.get('farmer_id')||'',land_id:routeQuery.get('land_id')||'',crop_id:routeQuery.get('crop_id')||''}))
 const [applied,setApplied]=useState(draft)
 const [page,setPage]=useState(1)
 const [result,setResult]=useState<Result|null>(null)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [exporting,setExporting]=useState('')
 const [selected,setSelected]=useState<Row|null>(null)
 const [tab,setTab]=useState<'detail'|'summary'>('detail')
 const [useMeasure,setUseMeasure]=useState(false)
 const [refresh,setRefresh]=useState(0)
 const report=catalog.find(x=>x.key===reportKey)
 const availableGroups=[...groupOptions,...(report?.groupFields||[]).map(k=>[k,report?.columns.find(c=>c.key===k)?.label||k])]
 useEffect(()=>{let live=true;Promise.all([api.get<Report[]>(root+'/catalog'),api.get<Options>(root+'/options')]).then(([c,o])=>{if(live){setCatalog(c);setOptions(o)}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
 useEffect(()=>{
  if(!reportKey)return
  let live=true;setResult(null);setSelected(null);setLoading(true);setError('')
  api.get<Result>(root+'/data/'+encodeURIComponent(reportKey)+'?'+query(applied,page)).then(d=>{if(live)setResult(d)}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoading(false)})
  return()=>{live=false}
 },[reportKey,applied,page,refresh])
 const patch=(key:keyof Filters,v:string)=>setDraft(f=>({...f,[key]:v,...(key==='farmer_id'?{land_id:'',crop_id:''}:key==='land_id'?{crop_id:''}:key==='state'?{district:'',village:''}:key==='district'?{village:''}:{})}))
 const apply=(e:FormEvent)=>{e.preventDefault();setApplied({...draft});setPage(1)}
 const sort=(key:string)=>{const next={...applied,sort:key,dir:applied.sort===key&&applied.dir==='asc'?'desc':'asc'};setApplied(next);setDraft(f=>({...f,sort:next.sort,dir:next.dir}));setPage(1)}
 async function download(format:'xlsx'|'pdf'){
  if(!reportKey)return
  setExporting(format);setError('')
  try{await api.openFile(root+'/export/'+encodeURIComponent(reportKey)+'/'+format+'?'+query(applied),reportKey+'.'+format,'download')}
  catch(e){setError((e as Error).message)}finally{setExporting('')}
 }
 const dropdown=(key:keyof Filters,label:string,choices:{id:string;name:string}[])=> <label>{titleText(label)}<select value={draft[key]} onChange={e=>patch(key,e.target.value)}><option value="">All</option>{choices.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
 const distinct=(key:'state'|'district'|'village')=>[...new Set(options.farmers.filter(f=>(!draft.state||key==='state'||f.state===draft.state)&&(!draft.district||key!=='village'||f.district===draft.district)).map(f=>f[key]).filter((v):v is string=>!!v))].sort().map(x=>({id:x,name:x}))
 if(!reportKey)return <div className="mis-shell"><h1>MIS & Standard Reports</h1><p>Choose a register or analytical report. Drill down by field, farmer, crop and geography.</p><div className="mis-actions"><a className="mis-primary" href={href("/reports/ai")}>AI reports & recommendations</a><a className="mis-link" href={href("/reports/legacy")}>Original registration summaries / CSV</a></div>{error&&<Alert>{error}</Alert>}{catalog.length?<ReportLinks catalog={catalog}/>:!error&&<Spinner/>}</div>
 return <div className="mis-shell">
  <a className="mis-back" href={href('/reports')}>← All Reports</a>
  <div className="mis-title-row"><div><p className="mis-muted">{titleText(report?.section||'Reporting')}</p><h1>{titleText(report?.title||'Report')}</h1><p>{landText(report?.note ?? '')}</p></div><div className="mis-actions"><button className="mis-secondary" disabled={!result||!!exporting} onClick={()=>download('xlsx')}>{exporting==='xlsx'?'Exporting…':'Export Excel'}</button><button className="mis-primary" disabled={!result||!!exporting} onClick={()=>download('pdf')}>{exporting==='pdf'?'Exporting…':'Download PDF'}</button></div></div>
  <section className="mis-card mis-panel"><form onSubmit={apply}>
   <div className="mis-filter-grid">
    {dropdown('farmer_id','Farmer',options.farmers.map(o=>({id:String(o.id),name:o.name+' · '+o.id})))}
    {dropdown('land_id','Field',options.lands.filter(o=>!draft.farmer_id||o.farmer_id===draft.farmer_id).map(o=>({id:String(o.id),name:o.name+' · '+(o.survey_number||o.id)})))}
    {dropdown('crop_id','Crop',options.crops.filter(o=>(!draft.farmer_id||o.farmer_id===draft.farmer_id)&&(!draft.land_id||String(o.land_id)===draft.land_id)).map(o=>({id:String(o.id),name:o.name+' · '+o.season+' '+o.crop_year+' #'+o.id})))}
    {dropdown('state','Farmer state',distinct('state'))}{dropdown('district','Farmer district',distinct('district'))}{dropdown('village','Farmer village',distinct('village'))}
    {!report?.snapshot&&<><label>From Date<input type="date" value={draft.from} onChange={e=>patch('from',e.target.value)}/></label><label>To Date<input type="date" min={draft.from||undefined} value={draft.to} onChange={e=>patch('to',e.target.value)}/></label></>}
    <label>Category (Exact)<input value={draft.category} onChange={e=>patch('category',e.target.value)} placeholder="All categories"/></label>
    <label>Status (Exact)<input value={draft.status} onChange={e=>patch('status',e.target.value)} placeholder="All statuses"/></label>
    <label>Search Records<input value={draft.search} onChange={e=>patch('search',e.target.value)} placeholder="Search report data"/></label>
    <label>Group by<select value={draft.group} onChange={e=>patch('group',e.target.value)}>{availableGroups.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   </div>
   {report?.snapshot&&<p className="mis-muted">Current snapshot — historical date filtering is not applicable.</p>}
   <div className="mis-actions mis-filter-actions"><button type="button" className="mis-secondary" onClick={()=>{setDraft({...blank});setApplied({...blank});setPage(1)}}>Clear Filters</button><button className="mis-primary" type="submit">Run Report</button><button className="mis-secondary" type="button" onClick={()=>setRefresh(x=>x+1)}>Refresh</button></div>
  </form></section>
  {error&&<Alert>{error}</Alert>}{loading&&<Spinner/>}
  {result&&<>
   <div className="mis-kpis mis-report-kpis"><div className="mis-card mis-kpi"><span>Matching records</span><strong>{num(result.totals.count)}</strong></div>{result.report.measure&&<div className="mis-card mis-kpi"><span>{titleText(result.report.measure.label)}</span><strong>{result.totals.measure===null?'—':num(result.totals.measure)}</strong></div>}<div className="mis-card mis-kpi"><span>Grouped categories shown</span><strong>{result.groups.length}{result.moreGroups?'+':''}</strong></div></div>
   <div className="mis-tabbar"><button aria-pressed={tab==='detail'} onClick={()=>setTab('detail')}>Detailed Register</button><button aria-pressed={tab==='summary'} onClick={()=>setTab('summary')}>Grouped MIS Analysis</button></div>
   {tab==='summary'?<section className="mis-card mis-panel"><h2>Grouped Report</h2><p>Grouped by {availableGroups.find(x=>x[0]===applied.group)?.[1]} · chart shows {useMeasure&&result.report.measure?result.report.measure.label:'record counts'}</p>{result.report.measure&&<div className="mis-actions"><button className="mis-secondary" aria-pressed={!useMeasure} onClick={()=>setUseMeasure(false)}>Record Count</button><button className="mis-secondary" aria-pressed={useMeasure} onClick={()=>setUseMeasure(true)}>{titleText(result.report.measure.label)}</button></div>}<Bars rows={result.groups} measure={useMeasure&&!!result.report.measure}/>
    <div className="mis-table"><table><thead><tr><th>Group</th><th>Records</th>{result.report.measure&&<th>{titleText(result.report.measure.label)}</th>}</tr></thead><tbody>{result.groups.map((g,i)=><tr key={i}><td>{g.name||'Not recorded'}</td><td>{num(g.count)}</td>{result.report.measure&&<td>{g.measure===null?'—':num(g.measure)}</td>}</tr>)}</tbody></table></div>{result.moreGroups&&<p>First 100 groups shown. Narrow filters to see remaining groups.</p>}</section>:
   <section className="mis-card mis-panel"><h2>Transaction Register</h2>{!result.rows.length?<p>No records match the applied filters.</p>:<>
    <div className="mis-table"><table><thead><tr><th>Details</th>{result.report.columns.map(c=><th key={c.key}><button onClick={()=>sort(c.key)}>{titleText(c.label)}{applied.sort===c.key?(applied.dir==='asc'?' ↑':' ↓'):''}</button></th>)}</tr></thead><tbody>{result.rows.map((r,i)=><tr key={i}><td><button className="mis-link" onClick={()=>setSelected(r)}>View</button></td>{result.report.columns.map(c=><td key={c.key} title={value(r[c.key])}>{c.key==='farmer_id'&&r[c.key]?<a className="mis-link" href={href('/farmers/'+encodeURIComponent(String(r[c.key])))}>{value(r[c.key])}</a>:c.key==='land_id'&&r[c.key]?<a className="mis-link" href={href('/lands/'+r[c.key])}>{value(r[c.key])}</a>:value(r[c.key])}</td>)}</tr>)}</tbody></table></div>
    <div className="mis-actions mis-pagination"><span>Page {result.page} of {result.pages}</span><button className="mis-secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><button className="mis-secondary" disabled={page>=result.pages} onClick={()=>setPage(p=>p+1)}>Next</button></div></>}
   </section>}
   {selected&&<section className="mis-card mis-panel"><div className="mis-title-row"><h2>Record {value(selected.id)}</h2><button className="mis-secondary" onClick={()=>setSelected(null)}>Close Details</button></div><dl className="mis-detail">{result.report.columns.map(c=><div key={c.key}><dt>{titleText(c.label)}</dt><dd>{value(selected[c.key])}</dd></div>)}</dl><div className="mis-actions">{!!selected.farmer_id&&<button className="mis-secondary" onClick={()=>go('/farmers/'+encodeURIComponent(String(selected.farmer_id)))}>Farmer Profile</button>}{!!selected.land_id&&<button className="mis-secondary" onClick={()=>go('/lands/'+selected.land_id)}>Land Details</button>}</div></section>}
   <small className="mis-muted">Generated {new Date(result.generatedAt).toLocaleString()} · Exports use the applied filters and include up to 10,000 Excel rows or 1,000 PDF rows.</small>
  </>}
 </div>
}
