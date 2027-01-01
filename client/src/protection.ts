import { api } from './api'
export const protectionRoot='/farmer/protection'
const base='/my/protection'
export type CropChoice={id:number;landId:number;cropName:string;variety:string|null;area:number;unit:string;landName:string;survey:string;state:string;country:string;status:string}
export type Issue={id:number;cropId:number;landId:number;issueType:string;symptoms:string;observations:string;affectedArea:number;unit:string;severity:string;observedOn:string;status:string;followUpOn:string|null;cropName:string;landName:string}
export type Label={id:number;registrationNumber:string;productName:string;activeIngredient:string;formulation:string;country:string;state:string;cropName:string;target:string;issueType:string;applicationMethod:string;status:string;validFrom:string;expiresOn:string;checkedOn:string;reviewDue:string;revision:string;sourceUrl:string;verifiedBy:string;doseMin:number;doseMax:number;doseUnit:string;phiDays:number;reiHours:number;maxApplications:number;minIntervalDays:number;safety:string;conditions:string;approvalReference?:string|null}
export type Treatment={id:number;kind:string;cropId:number;landId:number;issueId:number|null;appliedAt:string;areaTreated:number;unit:string;method:string;notes:string;label:Label|null;dose:number|null;batchNumber:string|null;batchExpiresOn:string|null;harvestAfter:string|null;reentryAfter:string|null;cropName:string;landName:string;harvestBlocked:boolean;reentryBlocked:boolean;reviewRequired:boolean}
export type Followup={id:number;issueId:number;observedOn:string;observations:string;status:string;nextFollowUp:string|null}
export type Analysis={id:number;issueId:number;model:string;usedPhotos:boolean;createdAt:string;result:{possibleIdentification:string;confidence:string;symptoms:string;possibleCauses:string;managementCodes:string[]}}
export type ProtectionData={crops:CropChoice[];issues:Issue[];records:Treatment[];followups:Followup[];analyses:Analysis[];photos:{id:number;issueId:number}[];aiConfigured:boolean;visionEnabled:boolean}
export const getProtection=()=>api.get<ProtectionData>(base)
export const getLabels=(cropId:number,landId:number)=>api.get<Label[]>(base+'/labels?cropId='+cropId+'&landId='+landId)
export const saveIssue=(body:unknown)=>api.post<{id:number}>(base+'/issues',body,60000)
export const analyzeIssue=(id:number)=>api.post<{id:number}>(base+'/issues/'+id+'/analyze',{},70000)
export const saveFollowup=(id:number,body:unknown)=>api.post(base+'/issues/'+id+'/followups',body)
export const saveTreatment=(body:unknown)=>api.post(base+'/treatments',body)
export const getIssuePhoto=(id:number)=>api.get<{image:string}>(base+'/photos/'+id)
export const offsetMinutes=()=>new Date().getTimezoneOffset()
export const localDay=()=>localDateTime().slice(0,10)
export function localDateTime(){const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
export const dateTime=(s:string|null)=>s?new Date(s).toLocaleString():'Not recorded'
export const management:Record<string,string>={
 inspect:'Inspect several affected and unaffected plants; record changes.',
 monitor:'Monitor the issue and compare new observations before deciding on treatment.',
 clean_tools:'Clean equipment and avoid transferring affected plant material between fields.',
 prevent_spread:'Ask an extension specialist about crop-specific prevention and hygiene.',
 manual_removal:'Consider manual removal only after the issue is identified and appropriate handling is confirmed.',
 mechanical_control:'Consider a suitable mechanical control after checking the crop and growth stage.',
 biological_expert:'Discuss appropriate biological control with a qualified local specialist.',
 extension_review:'Seek local agricultural extension or laboratory confirmation before choosing treatment.'
}
