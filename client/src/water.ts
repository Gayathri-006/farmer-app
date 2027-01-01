import { api } from './api'
import type { Land, Crop } from './lands'
export const waterPath='/farmer/water'
export const waterApi='/my/water'
export const waterHref=(part='')=>waterPath+part
export const sourceTypes=['Open well','Borewell','Farm pond','River','Canal','Reservoir','Rainwater harvesting','Other']
export const waterStatuses=['Available','Limited','Dry','Unavailable','Unknown']
export const irrigationMethods=['Drip','Sprinkler','Flood','Furrow','Manual','Other']
export type WaterSource={id:number;landId:number;landName:string;name:string;sourceType:string;availability:string;capacityLitres:number|null;depthMetres:number|null;quality:string|null;seasonalAvailability:string|null;notes:string|null;archived:boolean;photoCount:number;photos?:{id:number;mime:string}[]}
export type IrrigationRecord={id:number;landId:number;landName:string;cropId:number|null;cropName:string|null;sourceId:number;sourceName:string;irrigationDate:string;method:string;quantityLitres:number;durationMinutes:number;notes:string|null}
export type Schedule={id:number;landId:number;landName:string;cropId:number|null;cropName:string|null;sourceId:number;sourceName:string;method:string;plannedDate:string;plannedLitres:number;notes:string|null;status:'Upcoming'|'Missed'|'Completed'|'Cancelled';completedRecordId:number|null;completedAt:string|null}
export type WaterDashboard={today:string;sourceCount:number;recordCount:number;monthLitres:number;upcomingCount:number;sources:WaterSource[];upcoming:Schedule[];recent:IrrigationRecord[]}
export type Bucket={key:string|number|null;label:string;litres:number}
export type Usage={totalLitres:number;recordCount:number;monthly:Bucket[];byLand:Bucket[];byCrop:Bucket[];bySource:Bucket[];records:IrrigationRecord[];limit:number;offset:number}
export const getLands=()=>api.get<Land[]>('/my/lands')
export const getCrops=async(landId:string|number):Promise<Crop[]>=>landId?(await api.get<Land>('/my/lands/'+landId)).crops??[]:[]
export const getSources=()=>api.get<WaterSource[]>(waterApi+'/sources')
export const getDashboard=()=>api.get<WaterDashboard>(waterApi+'/dashboard')
export const getRecords=()=>api.get<IrrigationRecord[]>(waterApi+'/records')
export const getSchedules=()=>api.get<Schedule[]>(waterApi+'/schedules')
export const landLabel=(l:Land)=>[l.landName,l.surveyNumber?'Survey '+l.surveyNumber:'',l.totalArea+' '+l.areaUnit].filter(Boolean).join(' · ')
export const cropLabel=(c:Crop)=>[c.majorCrop,c.variety,c.season,c.cropYear].filter(Boolean).join(' · ')
export const litres=(v:number|null)=>v===null?'—':v.toLocaleString(undefined,{maximumFractionDigits:3})+' L'
export const localDate=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}

