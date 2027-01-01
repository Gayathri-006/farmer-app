import { href } from './router'
import { Icon } from './ui'

// Navigate to a preselected record-based analysis. No request is sent before consent.
export default function ModuleAnalysisLink({path,query,farmer}:{path:string;query:URLSearchParams;farmer:boolean}){
 const p=farmer?path.replace(/^\/farmer/,''):path
 let topic='', land='', crop='', owner=''
 const bits=p.split('/').filter(Boolean), section=bits[0], id=bits[1]||''
 if((farmer&&p==='')||p==='/dashboard') topic='integrated'
 else if(section==='lands'&&(bits.length===1||/^\d+$/.test(id)&&bits.length===2)){topic='land';land=id}
 else if(section==='farmers'&&!farmer){topic='overview';owner=id?decodeURIComponent(id):''}
 else if(section==='crops'&&(bits.length===1||/^\d+$/.test(id))){topic='crop';crop=id}
 else if(section==='soil'){topic='soil';land=bits[1]==='lands'?bits[2]||'':''}
 else if(section==='water')topic='water'
 else if(section==='protection')topic='protection'
 else if(section==='production')topic=['inventory','stores'].includes(id)?'inventory':'production'
 else if(section==='operations')topic=({fertilizer:'fertilizer',purchase:'purchase',assets:'assets',maintenance:'maintenance',sales:'sales',supply:'supply',finance:'finance',costing:'finance'} as Record<string,string>)[id]||'operations'
 else if(section==='reports'&&!farmer&&id!=='ai'){
  topic=id.startsWith('soil')?'soil':/^(water|schedule)/.test(id)?'water':/^(seed)/.test(id)?'seed':/^(crop|growth|cycles|stages)/.test(id)?'crop':/^(issues|followup|overdue-followup|treatments|spray)/.test(id)?'protection':/^(harvest|prod-harvest|prod-yield|production-variance)/.test(id)?'production':/^(stock|reorder)/.test(id)?'inventory':/^(prod-attendance|prod-payment|wages)/.test(id)?'labour':id.startsWith('ops-fertilizer')?'fertilizer':id.startsWith('ops-purchase')||id==='ops-open-orders'?'purchase':id.startsWith('ops-asset')||id==='ops-warranty'?'assets':id.startsWith('ops-work')||id==='ops-overdue-maintenance'?'maintenance':id.startsWith('ops-sale')||id.startsWith('ops-produce')?'sales':id.startsWith('ops-delivery')||id.startsWith('ops-trip')||id.startsWith('ops-pickup')?'supply':id.startsWith('ops-cost')||id.startsWith('ops-journal')?'finance':'overview'
 }
 if(!topic)return null
 const q=new URLSearchParams({topic})
 const l=land||query.get('landId')||query.get('land_id'), c=crop||query.get('cropId')||query.get('crop_id'), f=owner||query.get('farmerId')||query.get('farmer_id')
 if(l&&/^\d+$/.test(l))q.set('landId',l)
 if(c&&/^\d+$/.test(c))q.set('cropId',c)
 if(f)q.set('farmerId',f)
 for(const key of ['from','to']){const value=query.get(key);if(value&&/^\d{4}-\d{2}-\d{2}$/.test(value))q.set(key,value)}
 return <div className="ai-module-action"><a className="mis-secondary" href={href((farmer?'/farmer/ai':'/ai')+'?'+q.toString())}><Icon name="chart" size={17}/> AI analysis & recommendations</a>{topic==='crop'&&<a className="mis-secondary" href={href((farmer?'/farmer/ai':'/ai')+'?'+new URLSearchParams({...Object.fromEntries(q),topic:'seed'}).toString())}>Seed analysis</a>}</div>
}