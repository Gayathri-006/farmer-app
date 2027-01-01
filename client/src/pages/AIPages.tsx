import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { assets } from '../brand'
import { href } from '../router'
import { Alert, Icon, Spinner } from '../ui'
import './admin-reports.css'
import './technology.css'

export type ScopeOptions = {
 farmers:{id:string;name:string}[]
 lands:{id:number;farmer_id:string;name:string;survey_number:string;total_area:number;area_unit:string}[]
 crops:{id:number;land_id:number;farmer_id:string;name:string;season:string;crop_year:number}[]
}
export type Selection={farmerId:string;landId:string;cropId:string}
export const emptyOptions:ScopeOptions={farmers:[],lands:[],crops:[]}
export function ScopeFields({options,value,onChange,farmer}:{options:ScopeOptions;value:Selection;onChange:(v:Selection)=>void;farmer:boolean}){
 return <div className="tech-fields">
  {!farmer&&<label>Farmer<select value={value.farmerId} onChange={e=>onChange({farmerId:e.target.value,landId:'',cropId:''})}><option value="">All farmers (aggregate)</option>{options.farmers.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}</select></label>}
  <label>Choose a Field<select disabled={!value.farmerId} value={value.landId} onChange={e=>onChange({...value,landId:e.target.value,cropId:''})}><option value="">All fields</option>{options.lands.filter(x=>x.farmer_id===value.farmerId).map(x=><option key={x.id} value={x.id}>{x.name} · {x.survey_number||'No survey no.'} · {x.total_area} {x.area_unit}</option>)}</select></label>
  <label>Choose a Crop<select disabled={!value.landId} value={value.cropId} onChange={e=>onChange({...value,cropId:e.target.value})}><option value="">All crops</option>{options.crops.filter(x=>String(x.land_id)===value.landId).map(x=><option key={x.id} value={x.id}>{x.name} · {x.season} {x.crop_year}</option>)}</select></label>
 </div>
}
type Mode='auto'|'quick'|'detailed'|'advanced'
type Status={configured:boolean;model:string;modes:{key:Mode;model:string}[];topics:{key:string;label:string}[]}
type Saved={id:string;mode?:string;topic:string;scope_farmer_id:string|null;land_id:number|null;crop_id:number|null;model:string;period_start:string|null;period_end:string|null;created_at:string;summary?:string}
type Source={referenceGroups?:{label:string;status:string;count:number}[];cropsBreakdown?:{label:string;count:number;measure:number|null}[];previousPeriod?:{from:string;to:string;recordCount:number;measure:number|null}|null;key:string;title:string;recordCount:number;measure:number|null;measureLabel:string|null;scopeNote:string;statusCounts:{status:string;count:number}[];breakdown?:{label:string;count:number;measure:number|null}[];breakdownMeasureLabel?:string|null;latestSample:Record<string,unknown>[]}
type Report=Saved&{source_snapshot:{mode?:string;asOf:string;scope:string;sources:Source[]};result:{summary:string;findings:{source:string;observation:string}[];recommendations:{priority:string;source:string;action:string;reason:string}[];limitations:string[];risks?:{priority:string;sources:string[];risk:string;precaution:string}[];connections?:{sources:string[];relationship:string;implication:string}[];actionPlan?:{priority:string;source:string;window:string;action:string;check:string}[];precautions?:{source:string;stage:string;action:string}[];detailSections?:{heading:string;sources:string[];analysis:string}[]}}
const dateText=(s:string|null)=>s?s.slice(0,10):'All dates'
const fmt=(v:number)=>v.toLocaleString('en-IN',{maximumFractionDigits:2})
function SourceLink({source,report,admin}:{source:string;report:Report;admin:boolean}){
 if(!admin)return <span className="tech-source">{source}</span>
 const q=new URLSearchParams()
 if(report.scope_farmer_id)q.set('farmer_id',report.scope_farmer_id)
 if(report.land_id)q.set('land_id',String(report.land_id))
 // AI includes crop-independent field context in addition to the chosen crop.
 if(report.period_start)q.set('from',dateText(report.period_start))
 if(report.period_end)q.set('to',dateText(report.period_end))
 return <a className="mis-link" href={href('/reports/'+source+'?'+q.toString())}>Open source register: {source}</a>
}
export default function AIPages({history=false,query=new URLSearchParams()}:{history?:boolean;query?:URLSearchParams}){
 const {farmer}=useAuth(), admin=!farmer
 const root=farmer?'/farmer/ai':'/ai', reports=farmer?'/farmer/ai/reports':'/reports/ai'
 const [config,setConfig]=useState<Status|null>(null), [options,setOptions]=useState(emptyOptions)
 const [scope,setScope]=useState<Selection>({farmerId:farmer?.farmerId||'',landId:'',cropId:''})
 const [mode,setMode]=useState<Mode>('auto')
 const [topic,setTopic]=useState(query.get('topic')||'overview'), [from,setFrom]=useState(query.get('from')||''), [to,setTo]=useState(query.get('to')||''), [consent,setConsent]=useState(false)
 const [working,setWorking]=useState(false), [error,setError]=useState(''), [result,setResult]=useState<Report|null>(null)
 const [records,setRecords]=useState<Saved[]>([]), [more,setMore]=useState(false), [page,setPage]=useState(1), [loaded,setLoaded]=useState(false), [refresh,setRefresh]=useState(0)
 const [opening,setOpening]=useState(false), [exporting,setExporting]=useState('')
 const [search,setSearch]=useState(''), [topicFilter,setTopicFilter]=useState('')
 useEffect(()=>{let live=true;Promise.all([api.get<Status>('/ai/status'),api.get<ScopeOptions>('/ai/options')]).then(([s,o])=>{if(live){setConfig(s);setOptions(o);setTopic(t=>s.topics.some(x=>x.key===t)?t:'overview')
 const crop=o.crops.find(x=>String(x.id)===query.get('cropId')), land=o.lands.find(x=>String(x.id)===(crop?String(crop.land_id):query.get('landId')))
 const fid=farmer?.farmerId||land?.farmer_id||o.farmers.find(x=>x.id===query.get('farmerId'))?.id||''
 setScope({farmerId:fid,landId:land&&land.farmer_id===fid?String(land.id):'',cropId:crop&&land?.farmer_id===fid?String(crop.id):''})}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
 useEffect(()=>{let live=true;setLoaded(false);api.get<{rows:Saved[];more:boolean}>('/ai/reports?page='+page).then(x=>{if(live){setRecords(x.rows);setMore(x.more);setLoaded(true)}}).catch(e=>{if(live){setError(e.message);setLoaded(true)}});return()=>{live=false}},[page,refresh])
 const title=(s:string)=>config?.topics.find(x=>x.key===s)?.label||s
 async function generate(e:FormEvent){e.preventDefault();if(working||!consent)return;setWorking(true);setError('');setResult(null)
  try {const r=await api.post<Report>('/ai/reports',{topic,mode,...scope,from,to,consent},240000);setResult(r);setPage(1);setRefresh(x=>x+1);setConsent(false)}
  catch(e){setError((e as Error).message)}finally{setWorking(false)}
 }
 async function open(id:string){setOpening(true);setError('');try{setResult(await api.get<Report>('/ai/reports/'+id))}catch(e){setError((e as Error).message)}finally{setOpening(false)}}
 async function download(format:'pdf'|'xlsx'){if(!result)return;setExporting(format);setError('');try{await api.openFile('/ai/reports/'+result.id+'/export/'+format,'ifames-ai-'+result.id+'.'+format,'download')}catch(e){setError((e as Error).message)}finally{setExporting('')}}
 return <div className="mis-shell tech-shell">
  <section className="tech-hero" style={{backgroundImage:'linear-gradient(90deg,#f5f5ea 22%,#f5f5eae8 52%,#f5f5ea15 100%),url("'+assets+'field.jpg")'}}>
   <div><h1>{history?'AI Reports & MIS':'AI Analysis & Recommendations'}</h1><p>{history?'Review and export saved, record-based analyses.':'Analyse registered farm records, identify gaps and plan your next review.'}</p>
   <div className="mis-actions"><a className="mis-secondary" href={href(history?root:reports)}>{history?'New analysis':'Saved AI reports'}</a>{admin&&<a className="mis-secondary" href={href('/reports')}>Standard MIS</a>}</div></div>
  </section>
  {error&&<Alert>{error}</Alert>}
  {!config&&!error&&<Spinner/>}
  {config&&<div className="tech-notice"><Icon name={config.configured?'check':'lock'}/><span><strong>{config.configured?'Gemini key configured':'Gemini key not configured'}</strong> · {config.configured?'Automatic model routing':'Add GEMINI_API_KEY to server/.env and restart the backend.'} {config.configured&&'Provider access is checked when analysis is requested.'}</span></div>}
  {!history&&<section className="mis-card mis-panel">
   <h2>Analysis Scope</h2><p>Choose a topic, field, crop and period. The report uses existing records and current exceptions; no live hardware data is included.</p>
   <form className="tech-form" onSubmit={generate}>
    <fieldset disabled={working} className="ai-fieldset">
     <label>Analysis Depth<select value={mode} onChange={e=>{setMode(e.target.value as Mode);setConsent(false)}}><option value="auto">Automatic (recommended)</option><option value="quick">Quick record review</option><option value="detailed">Detailed module analysis</option><option value="advanced">Advanced integrated / MIS report</option></select></label>
     {config&&<p className="tech-source">Model: {config.modes?.find(x=>x.key===(mode==='auto'?(admin||['overview','integrated','finance','operations'].includes(topic)?'advanced':'detailed'):mode))?.model||config.model}. Advanced reports may take longer and use more API quota. Preview model availability can change.</p>}
     <label>Analysis Topic<select value={topic} onChange={e=>{setTopic(e.target.value);setConsent(false)}}>{config?.topics.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
     <ScopeFields options={options} value={scope} onChange={v=>{setScope(v);setConsent(false)}} farmer={!!farmer}/>
     <div className="tech-fields"><label>From Date<input type="date" value={from} max={to||undefined} onChange={e=>{setFrom(e.target.value);setConsent(false)}}/></label><label>To Date<input type="date" value={to} min={from||undefined} onChange={e=>{setTo(e.target.value);setConsent(false)}}/></label></div>
     <label className="tech-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I agree to send selected agricultural record summaries and limited sample data to Google's Gemini API. Names, contact details, GPS coordinates and uploaded documents are not intentionally included. AI output requires review.</span></label>
    </fieldset>
     <div className="mis-actions"><button className="mis-primary" disabled={!config?.configured||!consent||working} type="submit"><Icon name="chart" size={18}/>{working?'Analysing Records…':'Generate AI Analysis'}</button></div>
   </form>
   {working&&<div role="status"><Spinner/><p>Reading records and waiting for Gemini. This may take a minute or more.</p></div>}
  </section>}
  {opening&&<Spinner/>}
  {result&&<section className="tech-result">
    <div className="mis-card mis-panel"><div className="mis-title-row"><div><h2>{title(result.topic)}</h2><p>{new Date(result.created_at).toLocaleString()} · {result.model} · {result.source_snapshot.mode||'legacy'}</p><p>{result.source_snapshot.scope} · {dateText(result.period_start)} – {dateText(result.period_end)}</p></div><div className="mis-actions"><button className="mis-secondary" disabled={!!exporting} onClick={()=>download('xlsx')}>Excel</button><button className="mis-primary" disabled={!!exporting} onClick={()=>download('pdf')}>PDF</button><button className="mis-secondary" onClick={()=>setResult(null)}>Close</button></div></div>
    <p className="tech-notice">AI advisory only. Verify conclusions against the source records and consult an agricultural expert before acting.</p><h3>Executive Summary</h3><p className="tech-copy">{result.result.summary}</p></div>
    <div className="tech-result-grid"><section className="mis-card mis-panel"><h2>Findings</h2>{result.result.findings.length?result.result.findings.map((f,i)=><article className="tech-finding" key={i}><p>{f.observation}</p><SourceLink source={f.source} report={result} admin={admin}/></article>):<p>No findings returned.</p>}</section>
    <section className="mis-card mis-panel"><h2>Recommended Next Actions</h2>{result.result.recommendations.length?result.result.recommendations.map((r,i)=><article className="tech-finding" key={i}><span className={'tech-priority '+r.priority.toLowerCase()}>{r.priority} priority</span><h3>{r.action}</h3><p>{r.reason}</p><SourceLink source={r.source} report={result} admin={admin}/></article>):<p>No recommendations returned.</p>}</section></div>
    {result.result.detailSections?.map((x,i)=><section className="mis-card mis-panel" key={i}><h2>{x.heading}</h2><p className="tech-copy">{x.analysis}</p><p className="tech-source">{x.sources.join(' · ')}</p></section>)}
    {!!result.result.risks?.length&&<section className="mis-card mis-panel"><h2>Risks & Precautions</h2>{result.result.risks.map((x,i)=><article className="tech-finding" key={i}><span className={'tech-priority '+x.priority.toLowerCase()}>{x.priority}</span><h3>{x.risk}</h3><p>{x.precaution}</p><p className="tech-source">{x.sources.join(' · ')}</p></article>)}</section>}
    {!!result.result.connections?.length&&<section className="mis-card mis-panel"><h2>Cross-Module Intelligence</h2>{result.result.connections.map((x,i)=><article className="tech-finding" key={i}><h3>{x.relationship}</h3><p>{x.implication}</p><p className="tech-source">{x.sources.join(' · ')}</p></article>)}</section>}
    {!!result.result.precautions?.length&&<section className="mis-card mis-panel"><h2>Crop-Stage Precautions</h2>{result.result.precautions.map((x,i)=><article className="tech-finding" key={i}><h3>{x.stage}</h3><p>{x.action}</p><SourceLink source={x.source} report={result} admin={admin}/></article>)}</section>}
    {!!result.result.actionPlan?.length&&<section className="mis-card mis-panel"><h2>Action Plan</h2>{result.result.actionPlan.map((x,i)=><article className="tech-finding" key={i}><span className={'tech-priority '+x.priority.toLowerCase()}>{x.priority} · {x.window}</span><h3>{x.action}</h3><p>Review check: {x.check}</p><SourceLink source={x.source} report={result} admin={admin}/></article>)}</section>}
    <section className="mis-card mis-panel"><h2>Limitations & Missing Information</h2><ul className="tech-list">{result.result.limitations.map((s,i)=><li key={i}>{s}</li>)}</ul></section>
    <section className="mis-card mis-panel"><h2>Source Evidence</h2><p>Database snapshot · {new Date(result.source_snapshot.asOf).toLocaleString()}. Registers can contain overlapping records; do not sum counts across sources. Samples are limited to five rows per register and grouped status counts and category breakdowns to ten.</p>
      <div className="tech-source-grid">{result.source_snapshot.sources.map(s=><details key={s.key} className="tech-evidence"><summary><span>{s.title}</span><strong>{fmt(s.recordCount)} records</strong></summary>{s.measure!==null&&<p>{s.measureLabel}: <strong>{fmt(s.measure)}</strong></p>}{s.scopeNote&&<p>{s.scopeNote}</p>}{s.previousPeriod&&<p>Previous period ({s.previousPeriod.from} – {s.previousPeriod.to}): {fmt(s.previousPeriod.recordCount)} records{s.previousPeriod.measure!==null?' · '+s.measureLabel+': '+fmt(s.previousPeriod.measure):''}</p>}{s.statusCounts.map((v,i)=><p key={i}>{v.status}: {v.count}</p>)}{s.breakdown&&s.breakdown.length>0&&<><h3>Grouped Data</h3>{s.breakdown.map((g,i)=><p key={i}>{g.label}: {g.count} records{g.measure===null?'':' · '+(s.breakdownMeasureLabel||'Measure')+': '+fmt(g.measure)}</p>)}</>}{!!s.referenceGroups?.length&&<><h3>Recorded Reference Exceptions</h3>{s.referenceGroups.map((g,i)=><p key={i}>{g.label} · {g.status}: {g.count}</p>)}</>}{!!s.cropsBreakdown?.length&&<><h3>By Crop</h3>{s.cropsBreakdown.map((g,i)=><p key={i}>{g.label}: {g.count} records{g.measure===null?'':' · '+s.measureLabel+': '+fmt(g.measure)}</p>)}</>}{s.latestSample.length>0&&<><h3>Recent Sample</h3>{s.latestSample.map((row,i)=><dl key={i} className="tech-sample">{Object.entries(row).map(([k,v])=><div key={k}><dt>{k.replaceAll('_',' ')}</dt><dd>{v==null?'Not recorded':String(v)}</dd></div>)}</dl>)}</>}<SourceLink source={s.key} report={result} admin={admin}/></details>)}</div>
    </section>
  </section>}
  <section className="mis-card mis-panel"><div className="mis-title-row"><h2>Saved Analyses</h2><button className="mis-secondary" onClick={()=>setRefresh(x=>x+1)}>Refresh</button></div>
    <div className="tech-fields"><label>Search This Page<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Farmer ID, topic, summary"/></label><label>Filter This Page<select value={topicFilter} onChange={e=>setTopicFilter(e.target.value)}><option value="">All topics</option>{config?.topics.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select></label></div>
    {!loaded?<Spinner/>:!records.length?<p>No saved analyses yet.</p>:<div className="tech-history">{records.filter(r=>(!topicFilter||r.topic===topicFilter)&&[title(r.topic),r.scope_farmer_id,r.summary].join(' ').toLowerCase().includes(search.toLowerCase())).map(r=><button type="button" key={r.id} className="tech-history-row" onClick={()=>open(r.id)} disabled={opening}><div><strong>{title(r.topic)}</strong><p>{r.scope_farmer_id||'All farmers'} · {new Date(r.created_at).toLocaleDateString()} · {r.model} · {r.mode||'legacy'}</p><small>{r.summary}</small></div><Icon name="arrow" size={20}/></button>)}</div>}
    <div className="mis-actions mis-pagination"><button className="mis-secondary" disabled={page===1||!loaded} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page}</span><button className="mis-secondary" disabled={!more||!loaded} onClick={()=>setPage(p=>p+1)}>Next</button></div>
  </section>
 </div>
}