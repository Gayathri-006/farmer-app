import { useState } from 'react'
import { href } from '../router'
import { Icon } from '../ui'

import {
  reportGroups,
  reportDirectoryRoot,
  moduleReportGroups,
  type ReportGroup,
} from '../reportCatalog'

import './admin-reports.css'
import './report-screens.css'

const totalReports = reportGroups.reduce(
  (n, group) => n + group.reports.length,
  0
)

function reportUrl(
  root: string,
  group: string,
  report = '',
  from = ''
) {
  const path =
    root + '/' + group + (report ? '/' + report : '')

  return href(
    path +
    (
      from
        ? '?' + new URLSearchParams({ from }).toString()
        : ''
    )
  )
}

// INDIVIDUAL REPORT BUTTONS

function ReportList({
  group,
  root,
  from = '',
}: {
  group: ReportGroup
  root: string
  from?: string
}) {
  return (
    <ul className="report-link-list">

      {group.reports.map(report => (
        <li key={report.id}>

          <a
            href={reportUrl(
              root,
              group.id,
              report.id,
              from
            )}
            aria-label={group.title + ': ' + report.title}
          >

            <span className="report-file">
              <Icon name="file" size={17}/>
            </span>

            <span>{report.title}</span>

            <Icon name="forward" size={17}/>

          </a>

        </li>
      ))}

    </ul>
  )
}

// REPORT CATEGORY CARD

function GroupCard({
  group,
  root,
  from = '',
}: {
  group: ReportGroup
  root: string
  from?: string
}) {
  return (
    <section className="mis-card report-group">

      <a
        className="report-group-head"
        href={reportUrl(root, group.id, '', from)}
      >

        <span className="report-group-icon">
          <Icon name={group.icon} size={24}/>
        </span>

        <div>
          <h2>{group.title}</h2>
          <span>
            {group.reports.length} report screens
          </span>
        </div>

        <Icon name="forward" size={18}/>

      </a>

      <ReportList
        group={group}
        root={root}
        from={from}
      />

    </section>
  )
}

// REPORT SHORTCUTS INSIDE EXISTING MODULE PAGES

export function ModuleReportLinks({
  path,
  farmer,
}: {
  path: string
  farmer: boolean
}) {

  const groups = moduleReportGroups(path, farmer)

  if (!groups.length) return null

  const root = reportDirectoryRoot(farmer)

  const count = groups.reduce(
    (n, group) => n + group.reports.length,
    0
  )

  return (
    <section className="mis-shell module-report-shortcuts">

      <details className="mis-card">

        <summary className="module-report-summary">

          <span className="report-group-icon">
            <Icon name="chart" size={22}/>
          </span>

          <span className="module-report-title">

            <strong>
              {groups.length === 1
                ? groups[0].title
                : 'Module Reports'}
            </strong>

            <small>
              {count} report screens available
            </small>

          </span>

          <span className="module-report-open">
            View reports
          </span>

          <span className="module-report-chevron">
            <Icon name="chevron" size={20}/>
          </span>

        </summary>

        <div className="module-report-body">

          {groups.map(group => (

            <section
              key={group.id}
              className="module-report-group"
            >

              <div className="mis-title-row">

                {groups.length > 1 && (
                  <h2>{group.title}</h2>
                )}

                <a
                  className="mis-secondary"
                  href={reportUrl(
                    root,
                    group.id,
                    '',
                    path
                  )}
                >
                  <Icon name="grid" size={17}/>
                  Open category
                </a>

              </div>

              <ReportList
                group={group}
                root={root}
                from={path}
              />

            </section>

          ))}

        </div>

      </details>

    </section>
  )
}

// MAIN REPORTS DIRECTORY

function Directory({
  root,
  farmer,
}: {
  root: string
  farmer: boolean
}) {

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const q = search.trim().toLowerCase()

  const groups = reportGroups
    .filter(group =>
      !category || group.id === category
    )
    .map(group => ({
      ...group,
      reports: group.reports.filter(report =>
        !q ||
        (
          group.title + ' ' + report.title
        ).toLowerCase().includes(q)
      ),
    }))
    .filter(group => group.reports.length > 0)

  const count = groups.reduce(
    (n, group) => n + group.reports.length,
    0
  )

  return (
    <div className="mis-shell report-directory">

      <section className="mis-hero report-hero">

        <div>

          <h1>Reports</h1>

          <p>
            Browse farmer, land, crop, irrigation,
            stores, finance, purchase and HR report screens.
          </p>

        </div>

        {!farmer && (
          <a
            className="mis-secondary"
            href={href('/reports')}
          >
            <Icon name="chart" size={18}/>
            Existing Reports &amp; MIS
          </a>
        )}

      </section>

      <section
        className="mis-card mis-panel report-directory-filter"
      >

        <div className="mis-title-row">

          <h2>Report directory</h2>

          <span className="mis-muted">
            {count} of {totalReports} screens
          </span>

        </div>

        <div className="mis-filter-grid">

          <label>

            Search reports

            <input
              type="search"
              placeholder="Search report title or category"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

          </label>

          <label>

            Report category

            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
            >

              <option value="">
                All categories
              </option>

              {reportGroups.map(group => (
                <option
                  key={group.id}
                  value={group.id}
                >
                  {group.title}
                </option>
              ))}

            </select>

          </label>

          <button
            type="button"
            className="mis-secondary"
            onClick={() => {
              setSearch('')
              setCategory('')
            }}
          >
            Clear filters
          </button>

        </div>

      </section>

      {groups.length ? (

        <div className="report-directory-grid">

          {groups.map(group => (
            <GroupCard
              key={group.id}
              group={group}
              root={root}
            />
          ))}

        </div>

      ) : (

        <section className="mis-card mis-panel report-empty">

          <Icon name="search" size={30}/>

          <h2>No matching report screens</h2>

          <p>Try another title or category.</p>

        </section>

      )}

    </div>
  )
}

// CATEGORY AND INDIVIDUAL REPORT SCREENS

export default function ReportScreens({
  path,
  query,
  farmer,
}: {
  path: string
  query: URLSearchParams
  farmer: boolean
}) {

  const root = reportDirectoryRoot(farmer)

  const [groupId, reportId, ...extra] =
    path
      .slice(root.length)
      .split('/')
      .filter(Boolean)

  const group = reportGroups.find(
    group => group.id === groupId
  )

  const report = group?.reports.find(
    report => report.id === reportId
  )

  const requestedFrom = query.get('from') || ''

  const from =
    group &&
    moduleReportGroups(requestedFrom, farmer)
      .some(g => g.id === group.id)
      ? requestedFrom
      : ''

  // Main reports directory.

  if (!groupId) {
    return (
      <Directory
        root={root}
        farmer={farmer}
      />
    )
  }

  // Invalid report route.

  if (
    !group ||
    extra.length ||
    (reportId && !report)
  ) {
    return (

      <div className="mis-shell report-directory">

        <section
          className="mis-card mis-panel report-empty"
        >

          <Icon name="file" size={36}/>

          <h1>Report screen not found</h1>

          <a
            className="mis-secondary"
            href={href(root)}
          >
            All reports
          </a>

        </section>

      </div>
    )
  }

  return (

    <div className="mis-shell report-directory">

      <nav
        className="report-breadcrumb"
        aria-label="Report navigation"
      >

        <a href={href(root)}>
          Reports
        </a>

        <span>/</span>

        {report ? (

          <a
            href={reportUrl(root, group.id, '', from)}
          >
            {group.title}
          </a>

        ) : (

          <span aria-current="page">
            {group.title}
          </span>

        )}

        {report && (
          <>
            <span>/</span>
            <span aria-current="page">
              {report.title}
            </span>
          </>
        )}

      </nav>

      <section className="mis-hero report-hero">

        <div>

          {report && <p>{group.title}</p>}

          <h1>
            {report?.title || group.title}
          </h1>

          {!report && (
            <p>
              Choose a report to open its individual screen.
            </p>
          )}

        </div>

        <div className="mis-actions">

          {from && (

            <a
              className="mis-secondary"
              href={href(from)}
            >
              <Icon name="back" size={17}/>
              Back to module
            </a>

          )}

          <a
            className="mis-secondary"
            href={
              report
                ? reportUrl(root, group.id, '', from)
                : href(root)
            }
          >

            <Icon name="grid" size={17}/>

            {report
              ? 'All category reports'
              : 'All reports'}

          </a>

        </div>

      </section>

      {report ? (

        <section
          className="mis-card mis-panel report-empty report-detail"
        >

          <span className="report-empty-icon">
            <Icon name="file" size={36}/>
          </span>

          <h2>Report data is not connected yet.</h2>

          <p>
            This screen is available for future report
            integration.
          </p>

        </section>

      ) : (

        <section className="mis-card">

          <ReportList
            group={group}
            root={root}
            from={from}
          />

        </section>

      )}

    </div>
  )
}