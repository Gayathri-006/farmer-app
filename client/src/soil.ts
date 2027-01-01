import { api } from './api'

export type SoilLand = {
  id: number; landName: string; surveyNumber: string; totalArea: number; areaUnit: string;
  landSoilType: string | null; village: string; district: string; state: string; photoUrl: string | null
}
export const profileFields = [
  ['soilType','Soil type'], ['texture','Soil texture'], ['colour','Soil colour'],
  ['depth','Soil depth (include unit)'], ['drainage','Soil drainage'], ['structure','Soil structure'],
  ['fertility','Observed fertility status'], ['condition','Observed soil condition'],
] as const
export type Profile = Partial<Record<typeof profileFields[number][0], string>>
export const parameters = [
  ['pH','Soil pH',['pH'],'Acidity or alkalinity, affecting access to nutrients.'],
  ['EC','Electrical conductivity (EC)',['dS/m','mS/cm','µS/cm'],'An indicator of soluble salts. Interpretation depends on the test method.'],
  ['organicCarbon','Organic carbon',['%','g/kg'],'An indicator of soil organic material.'],
  ['organicMatter','Organic matter',['%','g/kg'],'Organic materials support soil structure and water retention.'],
  ['moisture','Soil moisture',['%'],'Water present in the soil at sampling.'],
  ['nitrogen','Nitrogen (N)',['kg/ha','mg/kg','ppm','%'],'Supports leaf growth.'],
  ['phosphorus','Phosphorus (P)',['kg/ha','mg/kg','ppm'],'Supports root development and energy transfer.'],
  ['potassium','Potassium (K)',['kg/ha','mg/kg','ppm'],'Supports plant water balance and growth.'],
  ['sulphur','Sulphur (S)',['kg/ha','mg/kg','ppm'],'Helps plants make proteins.'],
  ['zinc','Zinc (Zn)',['mg/kg','ppm'],'A micronutrient needed for plant growth.'],
  ['iron','Iron (Fe)',['mg/kg','ppm'],'Helps plants produce chlorophyll.'],
  ['boron','Boron (B)',['mg/kg','ppm'],'Supports flower and cell development.'],
  ['copper','Copper (Cu)',['mg/kg','ppm'],'Supports plant enzyme activity.'],
  ['manganese','Manganese (Mn)',['mg/kg','ppm'],'Supports photosynthesis and enzyme activity.'],
] as const
export type Measurement = { name: string; value: number; unit: string; method: string | null; low: number | null; high: number | null; source: string | null }
export type SoilTest = { id: number; landId: number; landName?: string; testDate: string; laboratory: string; referenceNumber: string | null; remarks: string | null; updatedAt: string; parameters: Measurement[] }
export type SoilDocument = { id: number; testId: number | null; kind: string; name: string; mime: string; size: number; uploadedAt: string }
export type SoilParcel = { land: SoilLand; profile: Profile | null; tests: SoilTest[]; documents: SoilDocument[] }
export type SoilOverview = { lands: (SoilLand & { profile: Profile | null; testCount: number; latest: SoilTest | null })[]; recent: SoilTest[] }
export const soilPath = '/farmer/soil'
export const soilApi = '/my/soil'
export const parcelPath = (id: number) => soilPath + '/lands/' + id
export const parcelApi = (id: number) => soilApi + '/lands/' + id
export const getSoil = () => api.get<SoilOverview>(soilApi)
export const getParcel = (id: number) => api.get<SoilParcel>(parcelApi(id))
export const parameterLabel = (name: string) => parameters.find(p => p[0] === name)?.[1] ?? name.replace(/^other:/, '')
export const parameterMeaning = (name: string) => parameters.find(p => p[0] === name)?.[3] ?? 'Refer to the testing laboratory for interpretation.'
export const valueText = (m: Measurement) => m.unit === 'pH' ? String(m.value) : `${m.value} ${m.unit}`
export const comparable = (a: Measurement, b: Measurement) => a.name === b.name && a.unit === b.unit &&
  !!a.method && !!b.method && a.method.trim().toLowerCase() === b.method.trim().toLowerCase()
export function classify(m: Measurement) {
  // Use the reference limits transcribed from a local laboratory or applicable standard, in the recorded unit/method.
  if (m.source && m.method) {
    if (m.low !== null && m.value < m.low) return 'Below reference'
    if (m.high !== null && m.value > m.high) return 'Above reference'
    if (m.low !== null && m.high !== null) return 'Within reference'
    if (m.low !== null) return 'Meets minimum'
    if (m.high !== null) return 'Meets maximum'
  }
  // Chemical meaning, not a crop-specific fertility rating. USDA NRCS Soil Quality Test Kit Guide, p. 63.
  if (m.name === 'pH' && m.unit === 'pH') return m.value < 7 ? 'Acidic' : m.value > 7 ? 'Alkaline' : 'Neutral'
  return 'No reference'
}
export const outOfRange = (m: Measurement) => ['Below reference','Above reference'].includes(classify(m))
export function healthSummary(test: SoilTest | null | undefined) {
  if (!test?.parameters.length) return 'No measured results'
  const n = test.parameters.filter(outOfRange).length
  if (n) return `${n} outside reference`
  if (test.parameters.every(m => classify(m) === 'Within reference')) return 'Within recorded ranges'
  return 'Review available results'
}
export function recommendations(profile: Profile | null, test: SoilTest | null | undefined) {
  const messages: string[] = []
  for (const m of test?.parameters ?? []) {
    const status = classify(m)
    if (m.name === 'pH' && ['Acidic','Alkaline','Below reference','Above reference'].includes(status)) {
      messages.push(`pH ${m.value}: ask your local soil laboratory about the crop's target pH and amendment needs. Do not apply lime or acidifying materials based on pH alone.`)
    } else if ((m.name === 'organicCarbon' || m.name === 'organicMatter') && status === 'Below reference') {
      messages.push(`${parameterLabel(m.name)} is below the recorded range. Discuss suitable compost, green manure or retaining crop residues with an agricultural adviser.`)
    } else if (outOfRange(m)) {
      messages.push(`${parameterLabel(m.name)} is ${status.toLowerCase()}. Confirm the result and obtain crop-specific guidance from your laboratory before changing nutrient or salt management.`)
    }
  }
  if (/poor|waterlog|slow/i.test(profile?.drainage ?? '')) messages.push('Reported drainage is limited. Inspect water pooling and discuss suitable drainage improvements with a local adviser.')
  if (/compact|hardpan/i.test(profile?.structure ?? '') || /compact/i.test(profile?.condition ?? '')) messages.push('Reported compaction: confirm field conditions, avoid working wet soil and consider locally suitable soil structure practices.')
  if (!test?.parameters.length) messages.push('Record a soil test to receive guidance based on measured values.')
  else if (test.parameters.some(m => classify(m) === 'No reference')) messages.push('Some results lack applicable reference limits. Ask your laboratory for ranges matching the test method, local soil and intended crop.')
  if (!messages.length) messages.push('No specific corrective action can be established from these results alone. Review sampling and crop-specific advice with the laboratory.')
  return messages
}
export const guidanceLink = 'https://soilhealth.dac.gov.in/files/FAQ_Final_English.pdf'
export const phGuide = 'https://www.nrcs.usda.gov/sites/default/files/2022-10/Soil%20Quality%20Test%20Kit%20Guide.pdf'
