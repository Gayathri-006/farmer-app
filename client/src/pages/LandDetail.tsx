import { useEffect, useState } from 'react'
import { api, imgUrl } from '../api'
import { go, href } from '../router'
import {
  area,
  areaEquivalent,
  Badge,
  fmtDate,
  Item,
  leaseStatus,
  PlusCard,
  Section,
  type Crop,
  type Land
} from '../lands'
import { LandFiles } from '../landFiles'
import { Alert, card, Icon, secondary, Spinner } from '../ui'
import { Photo, assets } from '../brand'

function CropCard({ crop, unit, readOnly, onDelete }: {
  crop: Crop
  unit: string
  readOnly: boolean
  onDelete: () => void
}) {
  const tone = crop.cropStatus === 'Harvested'
    ? 'grey'
    : crop.cropStatus === 'Planned'
      ? 'amber'
      : 'green'

  return <article className={`${card} p-5 sm:p-6`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{crop.season} {crop.cropYear}</Badge>
          <Badge tone={tone}>{crop.cropStatus}</Badge>
        </div>

        <h3 className="mt-2 text-xl font-bold tracking-[-.025em]">
          {crop.majorCrop}
          {crop.variety ? (
            <span className="font-medium text-muted">
              {' '}· {crop.variety}
            </span>
          ) : null}
        </h3>
      </div>

      {!readOnly && <div className="flex gap-2">
        <a
          href={href(`/farmer/crops/${crop.id}`)}
          className={`${secondary} !min-h-10 !px-3.5`}
        >
          Details
        </a>

        <a
          href={href(`/farmer/crops/${crop.id}/edit`)}
          className={`${secondary} !min-h-10 !px-3.5`}
        >
          <Icon name="edit" size={16}/>
          Edit
        </a>

        <button
          onClick={onDelete}
          className={`${secondary} !min-h-10 !px-3.5 !text-[#8a2f21]`}
        >
          <Icon name="trash" size={16}/>
          Delete
        </button>
      </div>}
    </div>

    <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
      <Item label="Category" value={crop.cropCategory}/>

      <Item label="Area under crop"
        value={area(crop.areaUnderCrop, unit)}/>

      <Item label="Farming method" value={crop.farmingMethod}/>
      <Item label="Irrigation" value={crop.irrigationMethod}/>
      <Item label="Sowing date" value={fmtDate(crop.sowingDate)}/>
      <Item label="Expected harvest" value={fmtDate(crop.expectedHarvestDate)}/>

      <Item
        label="Expected yield"
        value={
          crop.expectedYield !== null
            ? `${crop.expectedYield} ${crop.yieldUnit}`
            : null
        }
      />

      <Item label="Seed source" value={crop.seedSource}/>

      {crop.notes && <Item label="Notes" value={crop.notes} full/>}
    </dl>

    {crop.subCrops.length > 0 && (
      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">
          Sub crops
        </p>

        <ul className="flex flex-wrap gap-2">
          {crop.subCrops.map(s => <li
            key={s.id}
            className="rounded-full border border-[#cbe8cc] bg-[#e3f4e4] px-3.5 py-1.5 text-sm font-semibold text-pine"
          >
            {s.cropName}

            <span className="font-medium text-muted">
              {[
                s.cropType,
                s.area !== null && s.area !== ''
                  ? `${s.area} ${unit}`
                  : ''
              ].filter(Boolean).map(x => ' · ' + x).join('')}
            </span>
          </li>)}
        </ul>
      </div>
    )}
  </article>
}

export default function LandDetail({ id, readOnly = false }: {
  id: number
  readOnly?: boolean
}) {
  const [land, setLand] = useState<Land | null>(null)
  const [error, setError] = useState('')

  const base = readOnly ? '/lands' : '/my/lands'

  const load = () =>
    api.get<Land>(`${base}/${id}`)
      .then(setLand)
      .catch(e => setError(e.message))

  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function removeLand() {
    if (!window.confirm(
      'Delete this land and all its crop details? This cannot be undone.'
    )) return

    try {
      await api.delete(`/my/lands/${id}`)
      go('/farmer/lands')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function removeCrop(cropId: number) {
    if (!window.confirm('Delete this crop?')) return

    try {
      await api.delete(`/my/crops/${cropId}`)
      load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const lease = land?.ownership === 'Leased'
    ? leaseStatus(land.leaseEnd)
    : null

  return <div className="mx-auto w-full max-w-[1100px] space-y-6">

    {error && <Alert>{error}</Alert>}

    {!land && !error && <Spinner/>}

    {land && <>
      <section className="agri-land-hero">
        {land.photoUrl
          ? <Photo
              src={imgUrl(land.photoUrl)}
              alt={`${land.landName} photo`}
              className="absolute inset-0 -z-20 h-full w-full"
            />
          : <Photo src={assets + 'field.jpg'} alt="" className="absolute inset-0 -z-20 h-full w-full"/>
        }

        <div className="agri-land-shade"/>{!land.photoUrl && <span className="absolute right-3 top-3 rounded-md bg-white/90 px-2 py-1 text-xs text-muted">Illustrative field photo</span>}

        <div className="flex min-h-56 flex-col justify-end gap-4 p-5 sm:min-h-64 sm:p-8">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">

              <Badge tone={land.ownership === 'Owned' ? 'green' : 'amber'}>
                {land.ownership}
              </Badge>

              {lease && lease.tone !== 'green' && (
                <Badge tone={lease.tone}>{lease.short}</Badge>
              )}

              <span className="text-sm text-muted">
                Survey no. {land.surveyNumber}
                {land.subDivision ? `/${land.subDivision}` : ''}
              </span>
            </div>

            <h1 className="mt-2 text-[28px] leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-[36px]">
              {land.landName}
            </h1>

            <p className="mt-1 text-sm text-muted">
              {readOnly && land.farmerName ? <>
                Farmer: <a
                  className="font-bold text-forest underline"
                  href={href(`/farmers/${land.farmerId}`)}
                >
                  {land.farmerName} ({land.farmerId})
                </a> ·
              </> : null}
              {land.village}, {land.district}, {land.state}
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-muted uppercase">
                Total area
              </p>

              <p className="tabular text-2xl font-extrabold">
                {area(land.totalArea, land.areaUnit)}
              </p>
            </div>

            {!readOnly && <div className="flex flex-wrap gap-2">
              <a
                href={href(`/farmer/lands/${land.id}/edit`)}
                className={secondary}
              >
                <Icon name="edit" size={17}/>
                Edit land
              </a>

              <button
                onClick={removeLand}
                className={`${secondary} !text-[#8a2f21]`}
              >
                <Icon name="trash" size={17}/>
                Delete
              </button>
            </div>}
          </div>
        </div>
      </section>

      {lease && lease.tone !== 'green' && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            lease.tone === 'red'
              ? 'border-[#f0b4b0] bg-[#fff0ef] text-[#982125]'
              : 'border-[#f2cf8a] bg-[#fff6e0] text-[#7a4a00]'
          }`}
        >
          {lease.tone === 'red'
            ? 'This lease has expired.'
            : 'This lease is ending soon.'
          } {lease.long}.
        </div>
      )}

      <Section title="Basic land information">
        <Item label="Land name" value={land.landName}/>

        <Item
          label="Lot / survey number"
          value={`${land.surveyNumber}${
            land.subDivision ? `/${land.subDivision}` : ''
          }`}
        />

        <Item label="Land title number" value={land.titleNumber}/>
        <Item label="State / Negeri" value={land.state}/>
        <Item label="District / Daerah" value={land.district}/>
        <Item label="Locality / Mukim" value={land.taluk}/>
        <Item label="Village / Kampung" value={land.village}/>
        <Item label="Pincode" value={land.pincode}/>

        <Item
          label="Coordinates"
          value={land.latitude !== null
            ? `${land.latitude}, ${land.longitude}`
            : null
          }
        />
      </Section>

      <Section title="Land area">
        <Item
          label="Total area"
          value={area(land.totalArea, land.areaUnit)}
        />

        <Item
          label="Equivalent"
          value={areaEquivalent(land.totalArea, land.areaUnit)}
        />

        <Item
          label="Cultivable area"
          value={`${area(land.cultivableArea, land.areaUnit)} ${
            areaEquivalent(land.cultivableArea, land.areaUnit)
          }`}
        />

        <Item label="Land type" value={land.landType}/>
        <Item label="Soil type" value={land.soilType}/>
      </Section>

      <Section title="Ownership information">
        <Item label="Ownership type" value={land.ownership}/>

        {(land.ownership === 'Owned' ||
          land.ownership === 'Family land') && <>
          <Item label="How acquired" value={land.ownershipType}/>
          <Item label="Document" value={land.documentType}/>
          <Item label="Document number" value={land.documentNumber}/>
        </>}

        {land.ownership === 'State land permit' && <>
          <Item label="Permit number" value={land.documentNumber}/>
          <Item label="Issuing authority" value={land.issuingAuthority}/>
        </>}

        {land.ownership === 'Scheme land' && <>
          <Item label="Scheme name" value={land.schemeName}/>
          <Item label="Managing agency" value={land.issuingAuthority}/>
          <Item label="Allotment / reference no." value={land.documentNumber}/>
        </>}
      </Section>

      {(land.ownership === 'Leased' ||
        land.ownership === 'Family land') && (
        <Section title="Landowner details">
          <Item
            label={land.ownership === 'Leased'
              ? 'Land owner'
              : 'Family land holder'
            }
            value={land.ownerName}
          />

          <Item label="Contact number" value={land.ownerMobile}/>
        </Section>
      )}

      {land.ownership === 'Leased' && (
        <Section title="Lease information">
          <Item label="Lease type" value={land.leaseType}/>
          <Item label="Lease start" value={fmtDate(land.leaseStart)}/>
          <Item label="Lease end" value={fmtDate(land.leaseEnd)}/>

          <Item
            label="Time remaining"
            value={lease && (
              <span className="inline-flex flex-wrap items-center gap-2">
                {lease.long.split(' · ')[0]}
                <Badge tone={lease.tone}>{lease.short}</Badge>
              </span>
            )}
          />

          <Item
            label="Rent per year"
            value={land.leaseAmount !== null
              ? `₹ ${land.leaseAmount.toLocaleString()}`
              : null
            }
          />
        </Section>
      )}

      {/* Soil Management integration */}

      {!readOnly && <section className={`${card} flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6`}>
        <div>
          <h2 className="font-extrabold text-forest">
            Soil Information
          </h2>
          <p className="text-sm text-muted">
            View this parcel's soil profile and tests.
          </p>
        </div>

        <a
          className={secondary}
          href={href(`/farmer/soil/lands/${land.id}`)}
        >
          <Icon name="sprout" size={18}/>
          View soil
        </a>
      </section>}

      {/* Water Management integration */}

      {!readOnly && <section className={`${card} flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6`}>
        <div>
          <h2 className="font-extrabold text-forest">
            Water Management
          </h2>
          <p className="text-sm text-muted">
            Manage water sources and irrigation for this field.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            className={secondary}
            href={href(`/farmer/water/sources?landId=${land.id}`)}
          >
            <Icon name="water" size={18}/>
            Sources
          </a>

          <a
            className={secondary}
            href={href(`/farmer/water/records?landId=${land.id}`)}
          >
            Irrigation
          </a>
        </div>
      </section>}

      {!readOnly && (
        <LandFiles landId={land.id} onChanged={load}/>
      )}

      <Section title="Additional land information">
        <Item label="Slope" value={land.slope}/>

        <Item
          label="Elevation"
          value={land.elevationM !== null
            ? `${land.elevationM} m`
            : null
          }
        />

        <Item label="Road access" value={land.roadAccess}/>
        <Item label="Water access" value={land.waterAccess}/>
        <Item label="Flood risk" value={land.floodRisk}/>
        <Item label="Steep-land risk" value={land.steepRisk}/>
      </Section>

      <Section title="Water & facilities">
        <Item label="Irrigation source" value={land.irrigationSource}/>
        <Item label="Water availability" value={land.waterAvailability}/>

        <Item
          label="Electricity"
          value={land.hasElectricity ? 'Available' : 'Not available'}
        />
      </Section>

      {land.notes && <Section title="Notes">
        <Item label="" value={land.notes} full/>
      </Section>}

      {/* Crop Management integration */}

      <section>
        <h2 className="mb-3 text-xl font-extrabold tracking-tight">
          Crop details
        </h2>

        <div className="space-y-4">
          {land.crops?.map(c => (
            <CropCard
              key={c.id}
              crop={c}
              unit={land.areaUnit}
              readOnly={readOnly}
              onDelete={() => removeCrop(c.id)}
            />
          ))}

          {!readOnly && <div className="max-w-[360px]">
            <PlusCard
              to={`/farmer/lands/${land.id}/crops/new`}
              title="Add crop details"
              description={land.crops?.length
                ? 'Add another crop or season'
                : 'Add the major crop and sub crops'
              }
            />
          </div>}

          {readOnly && !land.crops?.length && (
            <div className={`${card} px-6 py-10 text-center text-muted`}>
              No crops added for this land yet.
            </div>
          )}
        </div>
      </section>
    </>}
  </div>
}