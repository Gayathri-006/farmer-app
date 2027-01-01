import { api } from './api'

export const cropRoot = '/farmer/crops'
export const cropApi = '/my/crop-management'

export type Stage = {
  id: number
  position: number
  name: string
  description: string
  estimatedStart: string
  estimatedEnd: string
  durationDays: number
  actualCompleted: string | null
  varianceDays: number | null
  status: string
  guidance: Record<string, string[]>
}

export type Growth = {
  id: number
  stageId: number | null
  stageName: string | null
  observationDate: string
  event: string
  reportedProgress: number | null
  observations: string | null
  problems: string | null
  notes: string | null
  revisedHarvestDate: string | null
  createdAt: string
}

export type Harvest = {
  id: number
  harvestDate: string
  quantity: number
  yieldUnit: string
  grade: string | null
  notes: string | null
  finalBatch: boolean
}

export type CropPhoto = {
  id: number
  updateId: number | null
  harvestId: number | null
  mime: string
}

export type CropSummary = {
  id: number
  landId: number
  landName: string
  surveyNumber: string
  areaUnit: string
  district: string
  state: string
  majorCrop: string
  variety: string | null
  cropCategory: string | null
  cropRole: string
  areaUnderCrop: number
  farmingMethod: string
  season: string
  cropYear: number
  sowingDate: string | null
  expectedHarvestDate: string | null
  updatedHarvestDate: string | null
  expectedDurationDays: number | null
  expectedYield: number | null
  yieldUnit: string
  irrigationMethod: string | null
  sowingMethod: string | null
  seedType: string | null
  cropStatus: string
  notes: string | null
  currentStage: string | null
  reportedProgress: number | null
  progressSource: string
  estimatedProgress: number | null
  confirmedStages: number
  targetHarvestDate: string | null
  attention: boolean
  nearingHarvest: boolean
  timing: string
  actualYield: number
  yieldDifference: number | null
  actualHarvestDate: string | null
  latestHarvestDate: string | null
}

export type CropDetails = CropSummary & {
  stages: Stage[]
  updates: Growth[]
  harvests: Harvest[]
  photos: CropPhoto[]
  cycle: {
    id: number
    model: string
    generatedAt: string
  } | null
  today: string
  aiConfigured: boolean
}

export type AIReport = {
  id: number
  model: string
  growthStage: string | null
  generatedAt: string
  report: {
    estimatedDuration: string
    missingInformation: string[]
    overview: string
    conditions: string
    health: string
    nutrients: string
    irrigation: string
    pests: string
    nextSteps: string
  }
}

export const getCrops = () =>
  api.get<{
    crops: CropSummary[]
    today: string
    aiConfigured: boolean
  }>(cropApi)

export const getCrop = (id: number) =>
  api.get<CropDetails>(cropApi + '/' + id)

export const getAnalyses = (id: number) =>
  api.get<AIReport[]>(
    cropApi + '/' + id + '/analyses'
  )

export const events = [
  'Observation',
  'Planting confirmed',
  'Stage completed',
  'Flowering',
  'Fruiting',
  'Problem reported',
  'Progress update'
]