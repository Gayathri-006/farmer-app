import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api'
import { go, href } from '../router'
import {
  Badge, fmtDate, area, group, grid, legend,
  Item, Section, SelectInput, TextInput,
  TextAreaInput, YIELD_UNITS
} from '../lands'
import {
  Alert, card, Field, Icon, inputStyle,
  PageTitle, primary, secondary, Spinner
} from '../ui'
import { Tile, Photo } from '../brand'
import { resizeImage } from '../photo'
import {
  cropRoot, cropApi, getCrops, getCrop,
  getAnalyses, events,
  type CropSummary,
  type CropDetails,
  type Stage,
  type Harvest,
  type AIReport
} from '../crops'
import CropForm from './CropForm'

const shell = 'mx-auto w-full max-w-[1100px] space-y-6'
const empty = 'rounded-xl bg-[#f1f8ec] p-4 text-sm text-muted'

const url = (id: number, part = '') =>
  cropRoot + '/' + id + part

const endpoint = (id: number, part = '') =>
  cropApi + '/' + id + part

const link = (path: string, label: string, main = false) =>
  <a href={href(path)} className={main ? primary : secondary}>
    {label}
  </a>

const tone = (s: string): 'green' | 'grey' | 'orange' | 'red' =>
  ['Growing', 'Planted', 'Sown', 'Completed', 'Current'].includes(s)
    ? 'green'
    : s === 'Delayed'
      ? 'orange'
      : s === 'Failed'
        ? 'red'
        : 'grey'

const fmt = (n: number | null, unit = '') =>
  n === null
    ? 'Not recorded'
    : n.toLocaleString(undefined, {
        maximumFractionDigits: 3
      }) + (unit ? ' ' + unit : '')

// Shared components

function Panel({ title, action, children }: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return <section className={`${card} p-4 sm:p-6 space-y-4`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-extrabold text-forest">{title}</h2>
      {action}
    </div>
    {children}
  </section>
}

function useLoad<T,>(fn: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true

    setError('')
    setData(null)

    fn()
      .then(d => {
        if (active) setData(d)
      })
      .catch(e => {
        if (active) setError(e.message)
      })

    return () => {
      active = false
    }
  }, [key, revision])

  return {
    data,
    error,
    reload: () => setRevision(v => v + 1)
  }
}

function Loading({ error, reload }: {
  error: string
  reload: () => void
}) {
  return error
    ? <>
        <Alert>{error}</Alert>
        <button className={secondary} onClick={reload}>
          Retry
        </button>
      </>
    : <Spinner/>
}

function Bar({ label, value }: {
  label: string
  value: number | null
}) {
  return <div>
    <div className="flex justify-between text-sm gap-3">
      <span>{label}</span>
      <strong>
        {value === null ? 'Not recorded' : value + '%'}
      </strong>
    </div>

    {value !== null && (
      <div className="mt-2 h-3 rounded-full bg-[#e6f2db] overflow-hidden">
        <div
          className="h-full rounded-full bg-green"
          style={{
            width: Math.max(0, Math.min(value, 100)) + '%'
          }}
        />
      </div>
    )}
  </div>
}

function CropHeading({ crop }: { crop: CropSummary }) {
  return <section className="agri-record-hero agri-crop-hero p-5 sm:p-7">
    <div className="flex items-center gap-3">
      <Icon name="sprout" size={36}/>

      <div>
        <h2 className="text-2xl font-extrabold">
          {crop.majorCrop}
        </h2>

        <p className="text-sm">
          {crop.variety ?? 'Variety not recorded'} · {crop.landName}
        </p>
      </div>
    </div>

    <div className="mt-3 flex flex-wrap gap-2">
      <Badge tone={tone(crop.cropStatus)}>
        {crop.cropStatus}
      </Badge>

      {crop.attention && (
        <Badge tone="orange">Review needed</Badge>
      )}
    </div>
  </section>
}

// Crop dashboard card

function CropCard({ c }: { c: CropSummary }) {
  return <article className={`${card} agri-crop-card p-4 space-y-3`}>
    <div className="flex gap-3 items-start">

      <span className="agri-tile-icon shrink-0"><Icon name="sprout" size={27}/></span>

      <div className="min-w-0 flex-1">
        <a
          className="font-extrabold text-lg text-forest"
          href={href(url(c.id))}
        >
          {c.majorCrop}
        </a>

        <p className="text-sm text-muted">
          {c.variety ?? 'Variety not recorded'} · {c.landName}
        </p>

        <p className="text-xs text-muted">
          {area(c.areaUnderCrop, c.areaUnit)} · {c.cropRole}
        </p>
      </div>

      <Badge tone={tone(c.cropStatus)}>
        {c.cropStatus}
      </Badge>
    </div>

    <div className="grid grid-cols-2 gap-2 text-sm">
      <div>
        <p className="text-xs text-muted">Planting</p>
        {fmtDate(c.sowingDate)}
      </div>

      <div>
        <p className="text-xs text-muted">Expected harvest</p>
        {fmtDate(c.targetHarvestDate)}
      </div>
    </div>

    <p className="text-sm">
      Stage: {c.currentStage ?? 'No cycle generated'}
    </p>

    <Bar
      label={c.progressSource}
      value={c.reportedProgress}
    />

    {c.attention && (
      <Badge tone="orange">Needs review</Badge>
    )}

    <div className="flex flex-wrap gap-2">
      {link(url(c.id), 'Details', true)}
      {link(url(c.id, '/edit'), 'Edit')}
      {link(url(c.id, '/cycle'), 'Cycle')}
      {link(url(c.id, '/analysis'), 'AI analysis')}
      {link(url(c.id, '/updates/new'), 'Update')}
      {link(url(c.id, '/harvests/new'), 'Harvest')}
    </div>
  </article>
}

// My Crops Dashboard

function Dashboard() {
  const { data, error, reload } = useLoad(
    getCrops,
    'dashboard'
  )

  const [filter, setFilter] = useState('All')

  const list = data?.crops ?? []

  const growing = list.filter(c =>
    ['Growing', 'Planted', 'Sown'].includes(c.cropStatus)
  )

  const near = list.filter(c => c.nearingHarvest)

  const harvested = list.filter(c =>
    c.cropStatus === 'Harvested'
  )

  const attention = list.filter(c => c.attention)

  const display =
    filter === 'Growing' ? growing
      : filter === 'Nearing harvest' ? near
      : filter === 'Harvested' ? harvested
      : filter === 'Needs review' ? attention
      : list

  return <div className={shell}>
    <PageTitle
      title="My Crops"
      eyebrow="Crop Management"
      actions={link(cropRoot + '/new', 'Add Crop', true)}
    >
      Manage registered crops and track their actual growth.
    </PageTitle>

    {!data
      ? <Loading error={error} reload={reload}/>
      : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

          <Tile
            dark
            icon="sprout"
            label="Registered Crops"
            value={String(list.length)}
          />

          <Tile
            icon="sprout"
            label="Growing"
            value={String(growing.length)}
          />

          <Tile
            icon="calendar"
            label="Nearing Harvest"
            value={String(near.length)}
          />

          <Tile
            icon="check"
            label="Harvested"
            value={String(harvested.length)}
          />

          <Tile
            icon="file"
            label="Needs Review"
            value={String(attention.length)}
          />
        </div>

        <Field label="Filter Crops" htmlFor="cropFilter">
          <select
            id="cropFilter"
            className={inputStyle}
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            {[
              'All',
              'Growing',
              'Nearing harvest',
              'Harvested',
              'Needs review'
            ].map(v => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>

        <div className="agri-mobile-only grid gap-3 sm:grid-cols-2">
          {display.map(c => <CropCard key={c.id} c={c}/>)}
        </div>
        {display.length > 0 && <div className="agri-desktop-only agri-table-wrap">
          <table className="agri-table">
            <thead><tr><th>Crop / variety</th><th>Land</th><th>Status</th><th>Planting</th><th>Growth Progress</th><th>Actions</th></tr></thead>
            <tbody>{display.map(c => <tr key={c.id}>
              <td><a className="agri-table-link" href={href(url(c.id))}>{c.majorCrop}</a><small>{c.variety ?? 'Variety not recorded'}</small></td>
              <td>{c.landName}<small>{area(c.areaUnderCrop,c.areaUnit)} · {c.cropRole}</small></td>
              <td><Badge tone={tone(c.cropStatus)}>{c.cropStatus}</Badge>{c.attention && <small>Needs review</small>}</td>
              <td>{fmtDate(c.sowingDate)}<small>Harvest: {fmtDate(c.targetHarvestDate)}</small></td>
              <td><small>{c.currentStage ?? "No cycle generated"}</small><Bar label={c.progressSource} value={c.reportedProgress}/></td>
              <td><details className="agri-table-actions"><summary>Manage</summary><div>
                {link(url(c.id),'Details',true)}{link(url(c.id,'/edit'),'Edit')}{link(url(c.id,'/cycle'),'Cycle')}{link(url(c.id,'/analysis'),'AI analysis')}{link(url(c.id,'/updates/new'),'Update')}{link(url(c.id,'/harvests/new'),'Harvest')}
              </div></details></td>
            </tr>)}</tbody>
          </table>
        </div>}

        {!display.length && (
          <p className={empty}>
            No matching registered crops.
          </p>
        )}
      </>
    }
  </div>
}

// Crop Details

function Detail({ c }: { c: CropDetails }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return <>
    <CropHeading crop={c}/>

    {error && <Alert>{error}</Alert>}

    <Section title="Crop Information">
      <Item
        label="Land"
        value={c.landName + ' · Survey ' + (c.surveyNumber || '—')}
      />

      <Item
        label="Area Cultivated"
        value={area(c.areaUnderCrop, c.areaUnit)}
      />

      <Item
        label="Season"
        value={c.season + ' ' + c.cropYear}
      />

      <Item label="Category" value={c.cropCategory}/>
      <Item label="Cultivation" value={c.farmingMethod}/>

      <Item
        label="Planting Date"
        value={fmtDate(c.sowingDate)}
      />

      <Item
        label="Expected Harvest"
        value={fmtDate(c.expectedHarvestDate)}
      />

      <Item
        label="Updated Estimate"
        value={fmtDate(c.targetHarvestDate)}
      />

      <Item
        label="Expected Yield"
        value={fmt(c.expectedYield, c.yieldUnit)}
      />

      <Item label="Current Stage" value={c.currentStage}/>
      <Item label="Irrigation Method" value={c.irrigationMethod}/>
      <Item label="Notes" value={c.notes} full/>
    </Section>

    <Panel title="Crop Cycle Summary">
      <Bar
        label={c.progressSource}
        value={c.reportedProgress}
      />

      <p className="text-sm text-muted">
        {c.confirmedStages} of {c.stages.length} stages confirmed.
        {' '}{c.timing}. Estimated dates do not confirm actual progress.
      </p>
    </Panel>

    <Panel title="Crop Records">
      <div className="grid gap-2 sm:grid-cols-2">
        {link(url(c.id, '/edit'), 'Edit crop')}
        {link(url(c.id, '/cycle'), 'Crop Cycle', true)}
        {link(url(c.id, '/analysis'), 'AI Crop Analysis')}
        {link(url(c.id, '/updates'), 'Growth Updates')}
        {link(url(c.id, '/progress'), 'Actual vs Expected')}
        {link(url(c.id, '/harvests'), 'Harvest Records')}

        {link(
          '/farmer/water/records?landId=' + c.landId,
          'Field irrigation'
        )}

        {link(
          '/farmer/soil/lands/' + c.landId,
          'Soil Information'
        )}
      </div>
    </Panel>

    <button
      className={`${secondary} !text-[#8a2f21]`}
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(
          'Delete this crop and its cycle, growth updates, analyses and harvest records?'
        )) return

        setBusy(true)

        try {
          await api.delete('/my/crops/' + c.id)
          go(cropRoot)
        } catch (e) {
          setError((e as Error).message)
          setBusy(false)
        }
      }}
    >
      Delete Crop
    </button>
  </>
}

// Crop Cycle Stage Guidance

const guidanceLabels: Record<string, string> = {
  activities: 'Important activities',
  nutrients: 'Nutrient guidance',
  irrigation: 'Irrigation guidance',
  pests: 'Pest and disease precautions',
  monitor: 'Observations to monitor',
  healthySigns: 'Signs of healthy growth',
  problems: 'Potential problems'
}

function StageContent({ s }: { s: Stage }) {
  return <div className="space-y-3">
    <p className="text-sm">{s.description}</p>

    <p className="text-xs text-muted">
      Estimated {fmtDate(s.estimatedStart)} – {fmtDate(s.estimatedEnd)}
      {' '}· {s.durationDays} days

      {s.actualCompleted
        ? ' · Confirmed ' + fmtDate(s.actualCompleted)
        : ''
      }
    </p>

    {Object.entries(guidanceLabels).map(([key, label]) => (
      <div key={key}>
        <h4 className="text-sm font-bold text-forest">
          {label}
        </h4>

        <ul className="list-disc pl-5 text-sm text-muted">
          {(s.guidance[key] ?? []).map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ul>
      </div>
    ))}
  </div>
}

// Crop Cycle Timeline

function Cycle({ c, reload }: {
  c: CropDetails
  reload: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(remove = false) {
    if (busy) return

    if (
      remove &&
      !window.confirm('Remove this unstarted cycle?')
    ) return

    if (
      !remove &&
      !window.confirm(
        'Send the crop, soil, water and recorded growth information to the configured AI provider to generate estimates?'
      )
    ) return

    setBusy(true)
    setError('')

    try {
      if (remove) {
        await api.delete(endpoint(c.id, '/cycle'))
      } else {
        await api.post(
          endpoint(c.id, '/cycle/generate'),
          {},
          65000
        )
      }

      reload()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <>
    <CropHeading crop={c}/>

    {error && <Alert>{error}</Alert>}

    <Panel
      title="Crop Cycle"
      action={<Badge tone="grey">Estimated timeline</Badge>}
    >
      <Bar
        label="Farmer Progress"
        value={c.reportedProgress}
      />

      {!c.cycle ? <>
        <p className={empty}>
          Generate a crop-specific cycle using registered
          information. Estimated stages are not automatically completed.
        </p>

        {!c.aiConfigured && (
          <Alert>
            AI provider not configured. Ask the server administrator
            to set GEMINI_API_KEY in server/.env and restart the backend.
          </Alert>
        )}

        {!c.sowingDate && (
          <Alert>
            Enter a planting date before generating a cycle.
          </Alert>
        )}

        <button
          className={primary}
          disabled={busy || !c.aiConfigured || !c.sowingDate}
          onClick={() => run()}
        >
          {busy ? 'Generating…' : 'Generate AI Crop Cycle'}
        </button>

      </> : <>

        <p className="text-sm text-muted">
          Generated {new Date(c.cycle.generatedAt).toLocaleDateString()}
          {' '}· Dates are estimates, not a guarantee.
        </p>

        <div className="agri-stage-track" aria-label="Crop cycle stages">{c.stages.map(s => <a key={s.id} href={href(url(c.id,'/cycle/'+s.id))} className={s.status === 'Completed' ? 'done' : ''}><span>{s.position}</span><strong>{s.name}</strong><small>{fmtDate(s.estimatedStart)}</small></a>)}</div>
        <ol className="agri-stage-list space-y-4 border-l-2 border-[#b9d9b7] pl-4">

          {c.stages.map(s => (
            <li key={s.id} className="relative">

              <span className={`absolute -left-[23px] top-4 size-3 rounded-full ${
                s.status === 'Completed'
                  ? 'bg-green'
                  : 'bg-[#b9d9b7]'
              }`}/>

              <details className="rounded-xl border border-line p-3 bg-white">

                <summary className="cursor-pointer">
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <strong>{s.name}</strong>

                    <Badge tone={tone(s.status)}>
                      {s.status}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted">
                    {fmtDate(s.estimatedStart)} – {fmtDate(s.estimatedEnd)}
                  </p>
                </summary>

                <div className="mt-3">
                  <StageContent s={s}/>

                  <div className="flex flex-wrap gap-2 mt-3">
                    {link(
                      url(c.id, '/cycle/' + s.id),
                      'View stage'
                    )}

                    {!s.actualCompleted && link(
                      url(c.id, '/updates/new?stageId=' + s.id),
                      'Update stage',
                      true
                    )}
                  </div>
                </div>

              </details>
            </li>
          ))}

        </ol>

        {!c.stages.some(s => s.actualCompleted) &&
          !c.updates.some(u => u.stageId) && (
            <button
              className={secondary}
              disabled={busy}
              onClick={() => run(true)}
            >
              Remove Unstarted Cycle
            </button>
          )
        }

      </>}
    </Panel>
  </>
}

// Individual Crop Stage

function StagePage({ c, stageId }: {
  c: CropDetails
  stageId: number
}) {
  const s = c.stages.find(s => s.id === stageId)

  return s
    ? <Panel
        title={s.name}
        action={<Badge tone={tone(s.status)}>{s.status}</Badge>}
      >
        <StageContent s={s}/>

        {!s.actualCompleted && link(
          url(c.id, '/updates/new?stageId=' + s.id),
          'Record actual stage progress',
          true
        )}

        {link(url(c.id, '/cycle'), 'Back to timeline')}

      </Panel>
    : <Alert>Stage not found.</Alert>
}

// AI Crop Analysis

const analysisLabels: Record<string, string> = {
  overview: 'Crop Overview',
  conditions: 'Growing Condition Analysis',
  health: 'Crop Health and Growth',
  nutrients: 'Fertilizer and Nutrients',
  irrigation: 'Irrigation Recommendations',
  pests: 'Pest and Disease Prevention',
  nextSteps: 'Recommendations and Next Steps'
}

function Analysis({ c, history = false }: {
  c: CropDetails
  history?: boolean
}) {
  const {
    data: reports,
    error,
    reload
  } = useLoad(
    () => getAnalyses(c.id),
    String(c.id)
  )

  const [busy, setBusy] = useState(false)
  const [actionError, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [compare, setCompare] = useState('')

  const report =
    reports?.find(r => String(r.id) === selected)
    ?? reports?.[0]

  const previous =
    reports?.find(r => String(r.id) === compare)

  async function generate() {
    if (
      busy ||
      !window.confirm(
        'Send recorded crop, soil, water and growth information to the configured AI provider?'
      )
    ) return

    setBusy(true)
    setError('')

    try {
      await api.post(
        endpoint(c.id, '/analyses'),
        { regenerate: !!reports?.length },
        65000
      )

      setSelected('')
      setCompare('')
      reload()

    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <CropHeading crop={c}/>

    {actionError && <Alert>{actionError}</Alert>}

    <Panel
      title={history ? 'Analysis History' : 'AI Crop Analysis'}
      action={link(
        url(c.id, history ? '/analysis' : '/analysis/history'),
        history ? 'Latest analysis' : 'View history'
      )}
    >
      <p className="text-sm text-muted">
        AI suggestions are estimates and are not a diagnosis.
        Confirm recommendations with local agricultural guidance;
        only recorded soil and water data are supplied.
        Reports are stored and are not regenerated on opening.
      </p>

      {!c.aiConfigured && (
        <Alert>
          AI is not configured on the server.
          Saved reports remain available.
        </Alert>
      )}

      <button
        className={primary}
        disabled={!c.aiConfigured || busy}
        onClick={generate}
      >
        {busy
          ? 'Generating Report…'
          : reports?.length
            ? 'Regenerate AI Analysis'
            : 'Generate AI Analysis'
        }
      </button>

      {!reports
        ? <Loading error={error} reload={reload}/>
        : reports.length
          ? <>

            <Field label="Saved Analysis" htmlFor="aiReport">
              <select
                className={inputStyle}
                id="aiReport"
                value={String(report?.id ?? '')}
                onChange={e => setSelected(e.target.value)}
              >
                {reports.map(r => (
                  <option key={r.id} value={r.id}>
                    {new Date(r.generatedAt).toLocaleString()}
                    {' '}· {r.growthStage ?? 'Stage not recorded'}
                  </option>
                ))}
              </select>
            </Field>

            {reports.length > 1 && (
              <Field
                label="Compare with Earlier Report"
                htmlFor="compareReport"
              >
                <select
                  className={inputStyle}
                  id="compareReport"
                  value={compare}
                  onChange={e => setCompare(e.target.value)}
                >
                  <option value="">No comparison</option>

                  {reports
                    .filter(r => r.id !== report?.id)
                    .map(r => (
                      <option key={r.id} value={r.id}>
                        {new Date(r.generatedAt).toLocaleString()}
                      </option>
                    ))
                  }
                </select>
              </Field>
            )}

          </>
          : <p className={empty}>No saved AI analysis.</p>
      }

    </Panel>

    {report && <>
      <Panel title="Estimated Duration & Missing Information">
        <p>{report.report.estimatedDuration}</p>

        <ul className="list-disc pl-5 text-sm">
          {report.report.missingInformation.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      </Panel>

      {Object.entries(analysisLabels).map(([key, label]) => (
        <Panel key={key} title={label}>

          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {report.report[key as keyof AIReport['report']] as string}
          </p>

          {previous && previous.id !== report.id && (
            <div className="rounded-xl bg-[#f1f8ec] p-3">

              <p className="text-xs font-bold text-muted">
                Earlier report · {new Date(previous.generatedAt).toLocaleDateString()}
              </p>

              <p className="whitespace-pre-wrap text-sm">
                {previous.report[key as keyof AIReport['report']] as string}
              </p>

            </div>
          )}

        </Panel>
      ))}
    </>}
  </>
}

// Crop Photos

function Photos({ c, updateId, harvestId, reload }: {
  c: CropDetails
  updateId?: number
  harvestId?: number
  reload: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const list = c.photos.filter(p =>
    updateId
      ? p.updateId === updateId
      : p.harvestId === harvestId
  )

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')

    try {
      await fn()
      reload()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <div className="space-y-2">
    {error && <Alert>{error}</Alert>}

    <div className="grid grid-cols-2 gap-2">
      {list.map(p => (
        <div key={p.id} className="space-y-1">

          <CropImage cropId={c.id} photoId={p.id}/>

          <button
            className={secondary}
            disabled={busy}
            onClick={() => {
              if (window.confirm('Remove this photo?')) {
                void run(() =>
                  api.delete(endpoint(c.id, '/photos/' + p.id))
                )
              }
            }}
          >
            Remove
          </button>

        </div>
      ))}
    </div>

    <label className={`${secondary} cursor-pointer`}>
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={busy}
        onChange={e => {
          const f = e.target.files?.[0]
          e.target.value = ''

          if (f) {
            void run(async () =>
              api.post(endpoint(c.id, '/photos'), {
                updateId,
                harvestId,
                image: await resizeImage(f)
              })
            )
          }
        }}
      />

      <Icon name="camera" size={17}/>

      {busy ? 'Saving…' : 'Add Photo'}
    </label>
  </div>
}

function CropImage({ cropId, photoId }: {
  cropId: number
  photoId: number
}) {
  const { data, error, reload } = useLoad(
    () => api.get<{ image: string }>(
      endpoint(cropId, '/photos/' + photoId)
    ),
    String(photoId)
  )

  return data
    ? <Photo
        src={data.image}
        className="w-full aspect-[4/3] rounded-xl"
        alt="Crop record photograph"
      />
    : <Loading error={error} reload={reload}/>
}

// Growth Update History

function Updates({ c, reload }: {
  c: CropDetails
  reload: () => void
}) {
  return <>
    <CropHeading crop={c}/>

    <Panel
      title="Growth Update History"
      action={link(
        url(c.id, '/updates/new'),
        'Add update',
        true
      )}
    >
      {c.updates.length
        ? c.updates.map(u => (
          <article
            key={u.id}
            className="rounded-xl border border-line p-3 space-y-2"
          >
            <div className="flex flex-wrap gap-2 justify-between">
              <strong>{u.event}</strong>

              <span className="text-xs text-muted">
                {fmtDate(u.observationDate)}
              </span>
            </div>

            {u.stageName && (
              <p className="text-sm">{u.stageName}</p>
            )}

            {u.reportedProgress !== null && (
              <Bar
                label="Reported Progress"
                value={u.reportedProgress}
              />
            )}

            <p className="text-sm">{u.observations}</p>

            {u.problems && (
              <p className="text-sm text-[#8a2f21]">
                Problem: {u.problems}
              </p>
            )}

            {u.notes && (
              <p className="text-sm">{u.notes}</p>
            )}

            {u.revisedHarvestDate && (
              <p className="text-xs text-muted">
                Revised harvest: {fmtDate(u.revisedHarvestDate)}
              </p>
            )}

            <Photos
              c={c}
              updateId={u.id}
              reload={reload}
            />
          </article>
        ))
        : <p className={empty}>
            No farmer growth updates recorded.
          </p>
      }
    </Panel>
  </>
}

// Add Growth Update

function UpdateForm({ c, stageId }: {
  c: CropDetails
  stageId: string
}) {
  const [event, setEvent] = useState(
    stageId ? 'Stage completed' : 'Observation'
  )

  const [stage, setStage] = useState(stageId)
  const [date, setDate] = useState(c.today)
  const [progress, setProgress] = useState('')
  const [obs, setObs] = useState('')
  const [problems, setProblems] = useState('')
  const [notes, setNotes] = useState('')
  const [harvest, setHarvest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()

    setBusy(true)
    setError('')

    try {
      await api.post(
        endpoint(c.id, '/updates'),
        {
          event,
          stageId: stage || null,
          observationDate: date,
          reportedProgress: progress,
          observations: obs,
          problems,
          notes,
          revisedHarvestDate: harvest
        }
      )

      go(url(c.id, '/updates'))

    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <form className="space-y-4" onSubmit={submit}>
    {error && <Alert>{error}</Alert>}

    <fieldset className={group} disabled={busy}>
      <legend className={legend}>Record actual growth</legend>

      <div className={grid}>

        <SelectInput
          id="growthEvent"
          label="Update Type"
          items={events}
          value={event}
          onChange={setEvent}
          required
        />

        <TextInput
          id="growthDate"
          label="Actual Date"
          type="date"
          max={c.today}
          value={date}
          onChange={setDate}
          required
        />

        <Field
          label={
            event === 'Stage completed'
              ? 'Select Completed Stage'
              : 'Stage (Optional)'
          }
          htmlFor="growthStage"
        >
          <select
            className={inputStyle}
            id="growthStage"
            value={stage}
            onChange={e => setStage(e.target.value)}
            required={event === 'Stage completed'}
          >
            <option value="">Choose stage</option>

            {c.stages
              .filter(s =>
                event !== 'Stage completed' || !s.actualCompleted
              )
              .map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))
            }
          </select>
        </Field>

        <TextInput
          id="actualProgress"
          label="Reported Progress (%)"
          type="number"
          min={0}
          max={100}
          step="1"
          value={progress}
          onChange={setProgress}
        />

        <TextInput
          id="revisedHarvest"
          label="Revised Expected Harvest"
          type="date"
          value={harvest}
          onChange={setHarvest}
        />

        <TextAreaInput
          id="observations"
          label="Observations"
          value={obs}
          onChange={setObs}
        />

        <TextAreaInput
          id="problems"
          label="Growth Problems"
          value={problems}
          onChange={setProblems}
        />

        <TextAreaInput
          id="growthNotes"
          label="Notes"
          value={notes}
          onChange={setNotes}
        />

      </div>
    </fieldset>

    <p className="text-sm text-muted">
      Add photos to the saved growth record.
      Completion is recorded only when you submit Stage completed.
    </p>

    <div className="flex gap-2">
      {link(url(c.id, '/updates'), 'Cancel')}

      <button className={primary} disabled={busy}>
        {busy ? 'Saving…' : 'Save Growth Update'}
      </button>
    </div>
  </form>
}

// Actual vs Expected Progress

function Progress({ c }: { c: CropDetails }) {
  return <>
    <CropHeading crop={c}/>

    <Panel title="Actual vs Expected Progress">
      <Bar
        label="Expected Calendar Progress (Estimate)"
        value={c.estimatedProgress}
      />

      <Bar
        label={c.progressSource}
        value={c.reportedProgress}
      />

      <Badge tone={c.attention ? 'orange' : 'grey'}>
        {c.timing}
      </Badge>

      <p className="text-sm text-muted">
        A delay is not a confirmed health problem.
        Review actual observations, weather and local conditions.
      </p>
    </Panel>

    <Panel title="Stage Comparison">
      {c.stages.length
        ? c.stages.map(s => (
          <div
            key={s.id}
            className="rounded-xl border border-line p-3"
          >
            <div className="flex justify-between gap-2">
              <strong>{s.name}</strong>

              <Badge tone={tone(s.status)}>
                {s.status}
              </Badge>
            </div>

            <p className="text-sm">
              Estimated end: {fmtDate(s.estimatedEnd)}
              {' '}· Actual: {fmtDate(s.actualCompleted)}
            </p>

            <p className="text-xs text-muted">
              {s.varianceDays === null
                ? 'Not confirmed'
                : s.varianceDays === 0
                  ? 'On estimated end date'
                  : Math.abs(s.varianceDays) + ' days ' +
                    (s.varianceDays > 0 ? 'later' : 'earlier')
              }
            </p>
          </div>
        ))
        : <p className={empty}>
            No saved estimated crop cycle.
          </p>
      }
    </Panel>

    <Section title="Harvest Comparison">

      <Item
        label="Original Expected Date"
        value={fmtDate(c.expectedHarvestDate)}
      />

      <Item
        label="Current Estimated Date"
        value={fmtDate(c.targetHarvestDate)}
      />

      <Item
        label="Final Actual Date"
        value={fmtDate(c.actualHarvestDate)}
      />

      <Item
        label="Expected Yield"
        value={fmt(c.expectedYield, c.yieldUnit)}
      />

      <Item
        label="Recorded Yield"
        value={
          c.harvests.length
            ? fmt(c.actualYield, c.yieldUnit)
            : 'Not recorded'
        }
      />

      <Item
        label="Difference vs Expected"
        value={fmt(c.yieldDifference, c.yieldUnit)}
      />

    </Section>
  </>
}

// Harvest Records

function Harvests({ c, reload }: {
  c: CropDetails
  reload: () => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return <>
    <CropHeading crop={c}/>

    {error && <Alert>{error}</Alert>}

    <Section title="Harvest Summary">

      <Item
        label="Expected Date"
        value={fmtDate(c.expectedHarvestDate)}
      />

      <Item
        label="Actual Final Date"
        value={fmtDate(c.actualHarvestDate)}
      />

      <Item
        label="Expected Yield"
        value={fmt(c.expectedYield, c.yieldUnit)}
      />

      <Item
        label="Recorded Total"
        value={
          c.harvests.length
            ? fmt(c.actualYield, c.yieldUnit)
            : 'Not recorded'
        }
      />

      <Item
        label="Difference"
        value={fmt(c.yieldDifference, c.yieldUnit)}
      />

    </Section>

    <Panel
      title="Harvest History"
      action={link(
        url(c.id, '/harvests/new'),
        'Add harvest',
        true
      )}
    >
      {c.harvests.length
        ? c.harvests.map(h => (
          <article
            className="rounded-xl border border-line p-3 space-y-2"
            key={h.id}
          >
            <div className="flex justify-between gap-2">
              <strong>
                {fmtDate(h.harvestDate)}
                {' '}· {fmt(h.quantity, h.yieldUnit)}
              </strong>

              {h.finalBatch && <Badge>Final batch</Badge>}
            </div>

            <p className="text-sm">
              {h.grade ?? 'Grade not recorded'}
            </p>

            <p className="text-sm">{h.notes}</p>

            <div className="flex gap-2">
              {link(
                url(c.id, '/harvests/' + h.id + '/edit'),
                'Edit'
              )}

              <button
                disabled={busy}
                className={`${secondary} !text-[#8a2f21]`}
                onClick={async () => {
                  if (!window.confirm(
                    'Delete this harvest batch?'
                  )) return

                  setBusy(true)

                  try {
                    await api.delete(
                      endpoint(c.id, '/harvests/' + h.id)
                    )

                    reload()

                  } catch (e) {
                    setError((e as Error).message)
                    setBusy(false)
                  }
                }}
              >
                Delete
              </button>
            </div>

            <Photos
              c={c}
              harvestId={h.id}
              reload={reload}
            />
          </article>
        ))
        : <p className={empty}>
            No harvests recorded.
          </p>
      }
    </Panel>
  </>
}

// Add and Edit Harvest Record

function HarvestForm({ c, record }: {
  c: CropDetails
  record?: Harvest
}) {
  const [date, setDate] = useState(
    record?.harvestDate ?? c.today
  )

  const [qty, setQty] = useState(
    String(record?.quantity ?? '')
  )

  const [unit, setUnit] = useState(
    record?.yieldUnit ?? c.yieldUnit
  )

  const [grade, setGrade] = useState(record?.grade ?? '')
  const [notes, setNotes] = useState(record?.notes ?? '')
  const [final, setFinal] = useState(record?.finalBatch ?? false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()

    setBusy(true)
    setError('')

    try {
      const b = {
        harvestDate: date,
        quantity: qty,
        yieldUnit: unit,
        grade,
        notes,
        finalBatch: final
      }

      if (record) {
        await api.put(
          endpoint(c.id, '/harvests/' + record.id),
          b
        )
      } else {
        await api.post(
          endpoint(c.id, '/harvests'),
          b
        )
      }

      go(url(c.id, '/harvests'))

    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <form onSubmit={submit} className="space-y-4">
    {error && <Alert>{error}</Alert>}

    <fieldset className={group} disabled={busy}>
      <legend className={legend}>
        Actual harvest batch
      </legend>

      <p className="text-sm text-muted mb-3">
        {c.majorCrop} · {c.landName}
      </p>

      <div className={grid}>

        <TextInput
          id="harvestDate"
          label="Harvest Date"
          value={date}
          onChange={setDate}
          type="date"
          min={c.sowingDate ?? undefined}
          max={c.today}
          required
        />

        <TextInput
          id="harvestQty"
          label="Harvested Quantity"
          value={qty}
          onChange={setQty}
          type="number"
          min="0.001"
          step="0.001"
          required
        />

        <SelectInput
          id="harvestUnit"
          label="Yield Unit"
          value={unit}
          onChange={setUnit}
          items={YIELD_UNITS}
          required
        />

        <TextInput
          id="harvestGrade"
          label="Quality / grade"
          value={grade}
          onChange={setGrade}
        />

        <TextAreaInput
          id="harvestNotes"
          label="Notes"
          value={notes}
          onChange={setNotes}
        />

      </div>

      <label className="flex gap-2 mt-4 items-center text-sm font-bold">
        <input
          type="checkbox"
          checked={final}
          onChange={e => setFinal(e.target.checked)}
        />

        This is the Final Harvest Batch (Mark Crop Harvested)
      </label>
    </fieldset>

    <p className="text-sm text-muted">
      Photos can be added to the saved harvest batch.
    </p>

    <div className="flex gap-2">
      {link(url(c.id, '/harvests'), 'Cancel')}

      <button className={primary} disabled={busy}>
        {busy ? 'Saving…' : 'Save Harvest Record'}
      </button>
    </div>
  </form>
}

// Individual Crop Screen Router

function CropScreen({ id, part, query }: {
  id: number
  part: string
  query: URLSearchParams
}) {
  const {
    data: c,
    error,
    reload
  } = useLoad(
    () => getCrop(id),
    String(id)
  )

  let body: ReactNode = null
  let title = 'Crop Details'

  if (part === '/cycle') {
    title = 'Crop Cycle'
  } else if (part.startsWith('/cycle/')) {
    title = 'Crop Stage Details'
  } else if (part.startsWith('/analysis')) {
    title = part.endsWith('/history')
      ? 'Crop Analysis History'
      : 'AI Crop Analysis'
  } else if (part === '/updates/new') {
    title = 'Update Crop Progress'
  } else if (part === '/updates') {
    title = 'Growth Update History'
  } else if (part === '/progress') {
    title = 'Actual vs Expected Progress'
  } else if (part === '/harvests') {
    title = 'Harvest Records'
  } else if (part.startsWith('/harvests/')) {
    title = part.endsWith('/edit')
      ? 'Edit Harvest Record'
      : 'Add Harvest Record'
  }

  if (c) {
    if (!part) {
      body = <Detail c={c}/>

    } else if (part === '/cycle') {
      body = <Cycle c={c} reload={reload}/>

    } else if (/^\/cycle\/\d+$/.test(part)) {
      body = <StagePage
        c={c}
        stageId={Number(part.split('/')[2])}
      />

    } else if (
      part === '/analysis' ||
      part === '/analysis/history'
    ) {
      body = <Analysis
        c={c}
        history={part.endsWith('/history')}
      />

    } else if (part === '/updates/new') {
      body = <UpdateForm
        c={c}
        stageId={query.get('stageId') ?? ''}
      />

    } else if (part === '/updates') {
      body = <Updates c={c} reload={reload}/>

    } else if (part === '/progress') {
      body = <Progress c={c}/>

    } else if (part === '/harvests') {
      body = <Harvests c={c} reload={reload}/>

    } else if (part === '/harvests/new') {
      body = <HarvestForm c={c}/>

    } else if (/^\/harvests\/\d+\/edit$/.test(part)) {
      const h = c.harvests.find(
        h => h.id === Number(part.split('/')[2])
      )

      body = h
        ? <HarvestForm c={c} record={h}/>
        : <Alert>Harvest record not found.</Alert>

    } else {
      body = <Alert>Page not found.</Alert>
    }
  }

  return <div className={shell}>
    <PageTitle
      title={title}
      eyebrow="My Crops"
      actions={link(
        part ? url(id) : cropRoot,
        part ? 'Crop details' : 'All crops'
      )}
    />

    {!c
      ? <Loading error={error} reload={reload}/>
      : body
    }
  </div>
}

// Main Crop Management Router

export default function CropPages({ path, query }: {
  path: string
  query: URLSearchParams
}) {
  const part = path.slice(cropRoot.length)

  if (part === '') {
    return <Dashboard/>
  }

  if (part === '/new') {
    return <CropForm
      landId={
        query.get('landId')
          ? Number(query.get('landId'))
          : undefined
      }
    />
  }

  const m = part.match(/^\/(\d+)(.*)$/)

  if (m) {
    const id = Number(m[1])

    return m[2] === '/edit'
      ? <CropForm cropId={id}/>
      : <CropScreen
          id={id}
          part={m[2]}
          query={query}
        />
  }

  return <Alert>Crop page not found.</Alert>
}