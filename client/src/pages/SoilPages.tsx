import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, imgUrl } from '../api'
import { Photo, Tile } from '../brand'
import { area, Badge, fmtDate, group, grid, Item, legend, Section, TextInput, TextAreaInput } from '../lands'
import { go, href } from '../router'
import { Alert, card, Field, Icon, inputStyle, PageTitle, primary, secondary, Spinner } from '../ui'
import { classify, comparable, getParcel, getSoil, guidanceLink, healthSummary, outOfRange, parameterLabel, parameterMeaning, parameters, parcelApi, parcelPath, phGuide, profileFields, recommendations, soilPath, valueText, type Measurement, type Profile, type SoilLand, type SoilOverview, type SoilParcel, type SoilTest } from '../soil'
import { SoilFiles } from '../soilFiles'

const shell='mx-auto w-full max-w-[1100px] space-y-6'
const heading='text-base font-extrabold text-forest'
const empty='rounded-xl bg-[#f1f8ec] px-4 py-5 text-sm text-muted'
const button=(path:string,label:string,main=false)=><a className={main?primary:secondary} href={href(path)}>{label}</a>
const todayLocal=()=>{const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function useParcel(id: number) {
  const [data,setData]=useState<SoilParcel|null>(null)
  const [error,setError]=useState('')
  const reload=async()=>{const d=await getParcel(id);setData(d);setError('')}
  useEffect(()=>{let active=true;getParcel(id).then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[id])
  return {data,error,reload}
}
function Panel({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}){
  return <section className={`${card} p-4 sm:p-6 space-y-4`}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>{title}</h2>{action}</div>{children}</section>
}
function LandHeading({land}:{land:SoilLand}){
  return <div className={`${card} overflow-hidden`}>
    <Photo src={imgUrl(land.photoUrl)} fallback="land" alt={land.landName} className="h-36 w-full sm:h-48"/>
    <div className="p-4 sm:p-5"><h2 className="text-2xl font-extrabold text-forest">{land.landName}</h2><p className="mt-1 text-sm text-muted">{land.village}, {land.district}, {land.state}</p>
      <p className="mt-2 text-sm font-semibold">{area(land.totalArea,land.areaUnit)} · Survey no. {land.surveyNumber}</p>
      {land.landSoilType && <p className="mt-1 text-xs text-muted">Existing land soil type: {land.landSoilType}</p>}
    </div>
  </div>
}
function TestRow({test,landId,showLand=false}:{test:SoilTest;landId:number;showLand?:boolean}){
  return <a href={href(`${parcelPath(landId)}/tests/${test.id}`)} className="agri-record-row flex items-center gap-3 rounded-xl border border-line bg-white p-3 hover:bg-mint">
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4e4] text-green"><Icon name="file"/></span>
    <span className="min-w-0 flex-1"><span className="block font-bold text-forest">{showLand?test.landName:fmtDate(test.testDate)}</span><span className="block text-sm text-muted">{showLand?fmtDate(test.testDate)+' · ':''}{test.laboratory}</span><span className="block text-xs text-muted">{test.parameters.length} measured parameters</span></span>
    <span className="shrink-0 text-green"><Icon name="arrow" size={18}/></span>
  </a>
}
export function SoilDashboard(){
  const [data,setData]=useState<SoilOverview|null>(null)
  const [error,setError]=useState('')
  const [selected,setSelected]=useState('')
  useEffect(()=>{let active=true;getSoil().then(d=>{if(active){setData(d);setSelected(String(d.lands[0]?.id??''))}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[])
  const lands=data?.lands??[]
  const withInfo=lands.filter(l=>l.profile||l.testCount>0).length
  const withoutTest=lands.filter(l=>!l.latest?.parameters.length).length
  return <div className={shell}>
    <PageTitle eyebrow="My soil" title="Soil Information">Manage soil profiles and test results for your registered land.</PageTitle>
    {error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}
    {data&&<>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile icon="land" dark label="Total parcels" value={String(lands.length)}/>
        <Tile icon="check" label="With soil information" value={String(withInfo)}/>
        <div className="col-span-2 sm:col-span-1"><Tile icon="file" label="Without soil information" value={String(lands.length-withInfo)}/></div>
      </div>
      <Panel title="Quick actions">
        {lands.length===0?<><p className={empty}>Register a land parcel before adding soil information.</p>{button('/farmer/lands/new','Add land',true)}</>:<>
          <Field label="Select land parcel" htmlFor="soilSelect"><select className={inputStyle} id="soilSelect" value={selected} onChange={e=>setSelected(e.target.value)}>{lands.map(l=><option key={l.id} value={l.id}>{l.landName} · {area(l.totalArea,l.areaUnit)}</option>)}</select></Field>
          {selected&&<div className="flex flex-wrap gap-2">{button(parcelPath(Number(selected))+'/profile','Add / edit soil profile')}{button(parcelPath(Number(selected))+'/tests/new','Record new soil test',true)}</div>}
          <p className="text-sm text-muted">{withoutTest} {withoutTest===1?'parcel needs':'parcels need'} recorded soil measurements.</p>
        </>}
      </Panel>
      <Panel title="Soil health by parcel">
        {lands.length===0&&<p className={empty}>No registered parcels.</p>}
        <div className="agri-mobile-only grid gap-3 sm:grid-cols-2">{lands.map(l=><a key={l.id} href={href(parcelPath(l.id))} className="agri-record-row flex min-w-0 items-start gap-3 rounded-xl border border-line p-3 hover:bg-mint">
          <Photo src={imgUrl(l.photoUrl)} fallback="land" alt="" className="h-20 w-24 shrink-0 rounded-xl"/>
          <div className="min-w-0 flex-1"><div className="flex items-start justify-between"><h3 className="font-extrabold text-forest break-words">{l.landName}</h3><Icon name="arrow" size={16}/></div>
            <p className="text-xs text-muted">{area(l.totalArea,l.areaUnit)} · {l.village}</p>
            <div className="mt-2 flex flex-wrap gap-1"><Badge tone={l.profile?'green':'grey'}>{l.profile?'Profile added':'No profile'}</Badge><Badge tone={l.latest?.parameters.length?(l.latest.parameters.some(outOfRange)?'orange':healthSummary(l.latest)==='Within recorded ranges'?'green':'grey'):'grey'}>{l.latest?.parameters.length?healthSummary(l.latest):'Testing needed'}</Badge></div>
            <p className="mt-1.5 text-xs text-muted">{l.latest?'Last test: '+fmtDate(l.latest.testDate):'No soil tests recorded'} · {l.testCount} records</p>
          </div>
        </a>)}</div>
        {lands.length>0&&<div className="agri-desktop-only agri-table-wrap"><table className="agri-table"><thead><tr><th>Land</th><th>Area</th><th>Village</th><th>Profile</th><th>Latest test</th><th>Health</th><th>Tests</th></tr></thead><tbody>{lands.map(l=><tr key={l.id}><td><a className="agri-table-link" href={href(parcelPath(l.id))}>{l.landName}</a></td><td>{area(l.totalArea,l.areaUnit)}</td><td>{l.village}</td><td>{l.profile?'Added':'Not added'}</td><td>{l.latest?fmtDate(l.latest.testDate):'—'}</td><td>{l.latest?healthSummary(l.latest):'Testing needed'}</td><td>{l.testCount}</td></tr>)}</tbody></table></div>}
      </Panel>
      <Panel title="Latest soil tests">
        {!lands.some(l=>l.latest)&&<p className={empty}>No soil tests recorded yet.</p>}
        {lands.filter(l=>l.latest).sort((a,b)=>b.latest!.testDate.localeCompare(a.latest!.testDate)).slice(0,5).map(l=><TestRow key={l.id} test={{...l.latest!,landName:l.landName}} landId={l.id} showLand/>)}
      </Panel>
      <Panel title="Recent test activity">
        {data.recent.length?data.recent.map(t=><div key={t.id}><TestRow test={t} landId={t.landId} showLand/><p className="mt-1 px-2 text-xs text-muted">Updated {fmtDate(t.updatedAt.slice(0,10))}</p></div>):<p className={empty}>No recent activity.</p>}
      </Panel>
    </>}
  </div>
}
function Analysis({test}:{test:SoilTest|null}){
  return <Panel title="Soil health analysis" action={<Badge tone={test?.parameters.some(outOfRange)?'orange':'grey'}>{healthSummary(test)}</Badge>}>
    <p className="text-sm text-muted">{test?`Measured results from ${fmtDate(test.testDate)}. Reference limits are those entered from the laboratory or applicable regional guidance; they are not universal fertility targets.`:'No measured test results available.'}</p>
    <div className="grid gap-3 sm:grid-cols-2">{(test?.parameters??[]).map(m=><div className="rounded-xl border border-line p-3" key={m.name}>
      <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-bold">{parameterLabel(m.name)}</p><Badge tone={outOfRange(m)?'orange':classify(m)==='Within reference'?'green':'grey'}>{classify(m)}</Badge></div>
      <p className="mt-1 text-xl font-extrabold text-forest tabular">{valueText(m)}</p>
      <p className="mt-1 text-xs text-muted">{parameterMeaning(m.name)}</p>
      {m.method&&<p className="mt-1 text-xs text-muted">Method: {m.method}</p>}
      {(m.low!==null||m.high!==null)&&<p className="mt-1 text-xs text-muted">Reference: {m.low!==null?m.low:'—'} to {m.high!==null?m.high:'—'} {m.unit} · {m.source}</p>}
    </div>)}</div>
    {test&&<p className="text-xs text-muted">Not measured: {parameters.filter(p=>!test.parameters.some(m=>m.name===p[0])).map(p=>p[1]).join(', ')||'None of the standard parameters'}. No missing value is estimated.</p>}
    <p className="text-xs text-muted">General pH classification: <a className="text-green underline" href={phGuide} target="_blank" rel="noreferrer">USDA NRCS Soil Quality Test Kit Guide</a>. Acidity or alkalinity alone does not establish crop suitability.</p>
  </Panel>
}
function Recommendations({profile,test}:{profile:Profile|null;test:SoilTest|null}){
  return <Panel title="Recommendations">
    <ul className="space-y-3">{recommendations(profile,test).map((r,i)=><li key={i} className="flex gap-3 rounded-xl bg-[#f1f8ec] p-3 text-sm"><span className="shrink-0 text-green"><Icon name="sprout" size={20}/></span>{r}</li>)}</ul>
    <p className="text-xs text-muted">For application rates, provide crop, parcel area, measured tests, sampling method and local agronomic guidance. For India, consult the <a href={guidanceLink} target="_blank" rel="noreferrer" className="text-green underline">Soil Health Card programme</a> or local testing centre. No fertilizer quantity is calculated here.</p>
  </Panel>
}
export function SoilDetails({landId}:{landId:number}){
  const {data,error,reload}=useParcel(landId)
  const path=parcelPath(landId)
  return <div className={shell}><PageTitle eyebrow="My soil" title="Soil Details" actions={button(soilPath,'All soil parcels')}>Soil profile and soil health for this land.</PageTitle>
    {error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}
    {data&&<><LandHeading land={data.land}/>
      <Section title="Basic soil information" action={button(path+'/profile',data.profile?'Edit profile':'Add profile')}>
        {profileFields.map(([key,label])=><Item key={key} label={label} value={data.profile?.[key]??'Not recorded'}/>)}
        <Item full label="Source" value="Farmer-entered observations (not laboratory measurements)"/>
      </Section>
      <Panel title="Latest soil test" action={button(path+'/tests/new','Record test',true)}>{data.tests.length?<TestRow test={data.tests[0]} landId={landId}/>:<p className={empty}>No test records yet. Add measured values from your laboratory report.</p>}</Panel>
      <Analysis test={data.tests[0]??null}/><Recommendations profile={data.profile} test={data.tests[0]??null}/>
      <Panel title="Test history" action={button(path+'/history','View history & comparison')}>
        {data.tests.slice(0,3).map(t=><TestRow key={t.id} test={t} landId={landId}/>)}
        {!data.tests.length&&<p className={empty}>No previous tests.</p>}
      </Panel>
      <SoilFiles landId={landId} documents={data.documents} tests={data.tests} onReload={reload}/>
    </>}
  </div>
}
export function SoilProfileForm({landId}:{landId:number}){
  const {data,error}=useParcel(landId)
  return <div className={shell}><PageTitle title="Soil Profile" eyebrow="My soil">Record the soil characteristics you know. All fields are optional; enter at least one.</PageTitle>{error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}{data&&<ProfileEditor data={data}/>}</div>
}
function ProfileEditor({data}:{data:SoilParcel}){
  const [form,setForm]=useState<Profile>(data.profile??{})
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const path=parcelPath(data.land.id)
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await api.put(parcelApi(data.land.id)+'/profile',form);go(path)}catch(e){setError((e as Error).message);setBusy(false)}}
  return <form className="space-y-5" onSubmit={submit}><LandHeading land={data.land}/>{error&&<Alert>{error}</Alert>}
    <fieldset className={group} disabled={busy}><legend className={legend}>Basic soil information</legend><div className={grid}>
      {profileFields.map(([key,label])=><TextInput key={key} id={key} label={label} value={form[key]??''} onChange={v=>setForm(f=>({...f,[key]:v}))} hint={key==='soilType'&&data.land.landSoilType?`Land record: ${data.land.landSoilType}`:undefined} placeholder={key==='depth'?'e.g. 30 cm':undefined}/>)}
    </div></fieldset>
    <div className="flex flex-wrap gap-3">{button(path,'Cancel')}<button className={primary} disabled={busy}>{busy?'Saving…':'Save profile'}</button></div>
  </form>
}
type Draft={name:string;value:string;unit:string;method:string;low:string;high:string;source:string}
const blank=(name:string,unit:string):Draft=>({name,value:'',unit,method:'',low:'',high:'',source:''})
export function SoilTestForm({landId,testId}:{landId:number;testId?:number}){
  const {data,error}=useParcel(landId)
  const test=data?.tests.find(t=>t.id===testId)
  return <div className={shell}><PageTitle title={testId?'Edit Soil Test':'Record Soil Test'} eyebrow="My soil">Enter the measured results from your laboratory report. Leave unknown values blank.</PageTitle>{error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}{data&&(testId&&!test?<Alert>Test not found.</Alert>:<TestEditor data={data} test={test}/>)}</div>
}
function TestEditor({data,test}:{data:SoilParcel;test?:SoilTest}){
  const [date,setDate]=useState(test?.testDate??todayLocal())
  const [lab,setLab]=useState(test?.laboratory??'')
  const [ref,setRef]=useState(test?.referenceNumber??'')
  const [remarks,setRemarks]=useState(test?.remarks??'')
  const [drafts,setDrafts]=useState<Draft[]>(()=>{
    const existing=(test?.parameters??[]).map(m=>({name:m.name,value:String(m.value),unit:m.unit,method:m.method??'',low:m.low===null?'':String(m.low),high:m.high===null?'':String(m.high),source:m.source??''}))
    return [...parameters.map(p=>existing.find(m=>m.name===p[0])??blank(p[0],p[2][0])),...existing.filter(m=>m.name.startsWith('other:'))]
  })
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const update=(i:number,k:keyof Draft,v:string)=>setDrafts(d=>d.map((m,j)=>i===j?{...m,[k]:v}:m))
  const path=parcelPath(data.land.id),base=parcelApi(data.land.id)+'/tests'
  async function submit(e:FormEvent){
    e.preventDefault();setError('');setBusy(true)
    try{
      if(drafts.some(d=>d.value===''&&(d.low!==''||d.high!=='')))throw new Error('Enter the measured value for every reference range you provide.')
      const payload={testDate:date,laboratory:lab,referenceNumber:ref,remarks,parameters:drafts.filter(d=>d.value!=='')}
      const saved=test?await api.put<{id:number}>(base+'/'+test.id,payload):await api.post<{id:number}>(base,payload)
      go(path+'/tests/'+saved.id)
    }catch(e){setError((e as Error).message);setBusy(false)}
  }
  const measurement=(d:Draft,i:number)=>{
    const standard=parameters.find(p=>p[0]===d.name)
    return <div key={i} className="rounded-xl border border-line bg-[#fcfdfb] p-3 space-y-3">
      <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-forest">{standard?.[1]??'Other micronutrient'}</h3>{!standard&&<button type="button" className={secondary} onClick={()=>setDrafts(v=>v.filter((_,j)=>j!==i))}>Remove</button>}</div>
      {!standard&&<TextInput id={'extra'+i} label="Nutrient name" value={d.name.slice(6)} onChange={v=>update(i,'name','other:'+v)} />}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <Field label="Measured value" htmlFor={'value'+i}><input id={'value'+i} type="number" min="0" max={d.name==='pH'?14:d.unit==='%'?100:undefined} step="any" className={inputStyle} value={d.value} onChange={e=>update(i,'value',e.target.value)} placeholder="Not measured"/></Field>
        <Field label="Unit" htmlFor={'unit'+i}>{standard?<select id={'unit'+i} className={inputStyle} value={d.unit} onChange={e=>update(i,'unit',e.target.value)}>{standard[2].map(u=><option key={u}>{u}</option>)}</select>:<input id={'unit'+i} className={inputStyle} value={d.unit} onChange={e=>update(i,'unit',e.target.value)} placeholder="e.g. mg/kg"/>}</Field>
      </div>
      <details><summary className="cursor-pointer text-sm font-semibold text-green">Test method & reference limits {d.low!==''||d.high!==''?'(entered)':''}</summary><div className="mt-3 space-y-3">
        <TextInput id={'method'+i} label="Laboratory test method" value={d.method} onChange={v=>update(i,'method',v)} placeholder="As stated on report"/>
        <div className="grid grid-cols-2 gap-3"><TextInput id={'low'+i} label="Reference minimum" type="number" min={0} step="any" value={d.low} onChange={v=>update(i,'low',v)}/><TextInput id={'high'+i} label="Reference maximum" type="number" min={0} step="any" value={d.high} onChange={v=>update(i,'high',v)}/></div>
        <TextInput id={'source'+i} label="Reference source" value={d.source} onChange={v=>update(i,'source',v)} placeholder="Report or local standard" hint="Use limits for the same unit and test method."/>
      </div></details>
    </div>
  }
  return <form onSubmit={submit} className="space-y-5"><LandHeading land={data.land}/>{error&&<Alert>{error}</Alert>}
    <fieldset className={group} disabled={busy}><legend className={legend}>Test details</legend><div className={grid}>
      <TextInput id="soilTestDate" label="Testing date" type="date" value={date} max={todayLocal()} onChange={setDate} required/>
      <TextInput id="soilLab" label="Laboratory / testing centre" value={lab} onChange={setLab} required/>
      <TextInput id="soilRef" label="Report reference number" value={ref} onChange={setRef}/>
      <TextAreaInput id="soilRemarks" label="Remarks" value={remarks} onChange={setRemarks}/>
    </div></fieldset>
    <fieldset className={group} disabled={busy}><legend className={legend}>Soil characteristics & NPK</legend><div className="grid gap-3 md:grid-cols-2">{drafts.slice(0,8).map((d,i)=>measurement(d,i))}</div></fieldset>
    <fieldset className={group} disabled={busy}><legend className={legend}>Additional nutrients</legend><div className="grid gap-3 md:grid-cols-2">{drafts.slice(8).map((d,i)=>measurement(d,i+8))}</div>
      <button type="button" className={`${secondary} mt-4`} disabled={drafts.length>=35} onClick={()=>setDrafts(d=>[...d,blank('other:','mg/kg')])}><Icon name="plus" size={16}/>Add other micronutrient</button>
    </fieldset>
    <p className="text-sm text-muted">After saving, you can attach the PDF or image report on the test details screen.</p>
    <div className="flex flex-wrap gap-3">{button(test?path+'/tests/'+test.id:path,'Cancel')}<button className={primary} disabled={busy}>{busy?'Saving…':'Save test record'}</button></div>
    {error&&<Alert>{error}</Alert>}
  </form>
}
export function SoilTestDetails({landId,testId}:{landId:number;testId:number}){
  const {data,error,reload}=useParcel(landId)
  const test=data?.tests.find(t=>t.id===testId),path=parcelPath(landId)
  return <div className={shell}><PageTitle title="Soil Test Details" eyebrow="My soil" actions={button(path+'/history','Test history')}>{test?fmtDate(test.testDate):'Recorded soil test'}</PageTitle>
    {error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}{data&&!test&&<Alert>Test not found.</Alert>}
    {data&&test&&<><LandHeading land={data.land}/><Section title="Test information" action={button(path+'/tests/'+testId+'/edit','Edit test')}>
      <Item label="Testing date" value={fmtDate(test.testDate)}/><Item label="Laboratory" value={test.laboratory}/><Item label="Reference number" value={test.referenceNumber}/><Item label="Remarks" full value={test.remarks}/>
    </Section><Analysis test={test}/><Recommendations profile={data.profile} test={test}/><SoilFiles landId={landId} documents={data.documents} tests={data.tests} onlyTest={testId} onReload={reload}/></>}
  </div>
}
export function SoilHistory({landId}:{landId:number}){
  const {data,error}=useParcel(landId)
  return <div className={shell}><PageTitle title="Soil Test History" eyebrow="My soil" actions={button(parcelPath(landId)+'/tests/new','Record test',true)}>Review earlier soil tests and measured changes.</PageTitle>{error&&<Alert>{error}</Alert>}{!data&&!error&&<Spinner/>}{data&&<HistoryContent data={data}/>}</div>
}
function HistoryContent({data}:{data:SoilParcel}){
  const tests=data.tests,latest=tests[0]
  const [earlier,setEarlier]=useState(String(tests[1]?.id??''))
  const [trend,setTrend]=useState(latest?.parameters[0]?.name??'')
  const old=tests.find(t=>String(t.id)===earlier)
  const displayed=latest?.parameters.find(p=>p.name===trend)
  const changes=latest?.parameters.flatMap(m=>{const previous=old?.parameters.find(p=>comparable(m,p));return previous?[{m,previous}]:[]})??[]
  const series=displayed?tests.slice().reverse().flatMap(t=>{const m=t.parameters.find(p=>p.name===displayed.name&&(t.id===latest.id||comparable(p,displayed)));return m?[{date:t.testDate,value:m.value,id:t.id}]:[]}):[]
  const max=Math.max(1,...series.map(p=>p.value))
  return <><LandHeading land={data.land}/><Panel title="All soil tests">{tests.length?tests.map(t=><TestRow key={t.id} test={t} landId={data.land.id}/>):<p className={empty}>No test records.</p>}</Panel>
    {tests.length>1&&<Panel title="Compare latest with earlier test">
      <p className="text-sm text-muted">Latest: {fmtDate(latest.testDate)}</p><Field label="Earlier test" htmlFor="soilEarlier"><select className={inputStyle} id="soilEarlier" value={earlier} onChange={e=>setEarlier(e.target.value)}>{tests.slice(1).map(t=><option key={t.id} value={t.id}>{fmtDate(t.testDate)} · {t.laboratory}</option>)}</select></Field>
      <p className="text-xs text-muted">Only measured parameters with matching units and a documented matching method are compared. A higher value is not always an improvement.</p>
      {!changes.length?<p className={empty}>No comparable measured values. Record matching laboratory methods and units in both tests.</p>:<div className="space-y-3">{changes.map(({m,previous})=>{const change=m.value-previous.value;const was=classify(previous),now=classify(m);const sameRef=!!m.source&&m.source===previous.source&&m.low===previous.low&&m.high===previous.high;return <div key={m.name} className="rounded-xl border border-line p-3"><h3 className="font-bold text-forest">{parameterLabel(m.name)}</h3><div className="mt-2 grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-muted">Earlier</p><p className="font-bold">{valueText(previous)}</p></div><div><p className="text-xs text-muted">Latest</p><p className="font-bold">{valueText(m)}</p></div></div><p className="mt-2 text-sm font-semibold">{change>0?'Increased':change<0?'Decreased':'Unchanged'} {change!==0?Math.abs(change).toLocaleString(undefined,{maximumFractionDigits:8})+' '+m.unit:''}</p>{sameRef&&was!==now&&<p className="text-xs text-muted">Reference status: {was} → {now}</p>}</div>})}</div>}
    </Panel>}
    {latest && latest.parameters.length>0&&<Panel title="Measured trends">
      <Field label="Parameter" htmlFor="soilTrend"><select className={inputStyle} id="soilTrend" value={trend} onChange={e=>setTrend(e.target.value)}>{latest.parameters.map(p=><option key={p.name} value={p.name}>{parameterLabel(p.name)}</option>)}</select></Field>
      <p className="text-xs text-muted">Matching laboratory methods and units only · {displayed?.unit}. Missing values are omitted.</p>
      {series.length<2?<p className={empty}>Record another comparable result to see a trend.</p>:<div className="space-y-3">{series.map(p=><div key={p.id}><div className="flex justify-between gap-2 text-sm"><span>{fmtDate(p.date)}</span><strong className="tabular">{p.value} {displayed?.unit}</strong></div><div className="mt-1 h-3 overflow-hidden rounded-full bg-[#e6f2db]"><div className="h-full rounded-full bg-[#0b663b]" style={{width:`${p.value/max*100}%`}}/></div></div>)}</div>}
    </Panel>}
    {button(parcelPath(data.land.id),'Back to soil details')}</>
}
