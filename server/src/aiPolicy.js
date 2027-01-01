// ======================================================
// AGRISEVA - SHARED AI REPORT POLICY
// ======================================================

// Shared report policy and structured output contract.
// No external agricultural knowledge base is included.

// ======================================================
// INTEGRATED FARM INTELLIGENCE SOURCES
// ======================================================

const integrated = [

  'lands',

  'crops',

  'seeds',

  'cycles',

  'stages',

  'growth',

  'soil-analytics',

  'soil-coverage',

  'water',

  'schedule',

  'issues',

  'ops-fertilizer-compliance',

  'harvest'
]

// ======================================================
// ADDITIONAL AGRICULTURAL AND ERP AI TOPICS
// ======================================================

export const additionalTopics = {

  integrated: [

    'Integrated farm intelligence',

    integrated
  ],

  fertilizer: [

    'Fertilizer planning & compliance',

    [
      'ops-fertilizer_plan',
      'ops-fertilizer_application',
      'ops-fertilizer_request',
      'ops-fertilizer-compliance',
      'soil-analytics',
      'crops'
    ]
  ],

  inventory: [

    'Inventory & stores',

    [
      'stock',
      'stock-expiry',
      'stock-ledger',
      'reorder',
      'seed-stock',
      'seed-issues'
    ]
  ],

  labour: [

    'Labour & payments',

    [
      'prod-attendance',
      'prod-payments',
      'wages-due',
      'prod-expenses'
    ]
  ],

  purchase: [

    'Purchase management',

    [
      'ops-purchase_request',
      'ops-purchase_order',
      'ops-goods_receipt',
      'ops-supplier_invoice',
      'ops-open-orders'
    ]
  ],

  assets: [

    'Asset management',

    [
      'ops-asset',
      'ops-booking',
      'ops-warranty'
    ]
  ],

  maintenance: [

    'Maintenance management',

    [
      'ops-fault',
      'ops-work_order',
      'ops-overdue-maintenance'
    ]
  ],

  sales: [

    'Sales management',

    [
      'ops-produce_listing',
      'ops-sale_offer',
      'ops-sales-due',
      'harvest'
    ]
  ],

  supply: [

    'Supply chain',

    [
      'ops-pickup',
      'ops-trip',
      'ops-delivery-tracking',
      'prod-storage'
    ]
  ],

  finance: [

    'Financial accounting & costing',

    [
      'ops-journals',
      'ops-costs',
      'prod-expenses',
      'prod-payments',
      'ops-sales-due',
      'wages-due'
    ]
  ]
}

// ======================================================
// MODULE-SPECIFIC AI INSTRUCTIONS
// ======================================================

const guidance = {

  // ----------------------------------------------------
  // FARM OVERVIEW AND EXECUTIVE MIS
  // ----------------------------------------------------

  overview: `
Produce an executive MIS covering:

- Record coverage.
- Operational exceptions.
- Operational bottlenecks.
- Field priorities.
- Data completeness.

Distinguish transaction registers from aggregate metrics.
`,

  // ----------------------------------------------------
  // INTEGRATED FARM INTELLIGENCE
  // ----------------------------------------------------

  integrated: `
Connect crop stage, soil measurements, irrigation history,
seed establishment, protection observations, nutrient
plans and harvest evidence.

Identify compatible and contradictory signals.

Never assume causal relationships from overlapping
registers.
`,

  // ----------------------------------------------------
  // LAND MANAGEMENT
  // ----------------------------------------------------

  land: `
Compare registered and cultivable area using normalized
acres, ownership, soil coverage and water availability.

Propose field-specific monitoring and identify record gaps.

Do not infer land boundaries or land suitability
from missing evidence.
`,

  // ----------------------------------------------------
  // SEED MANAGEMENT
  // ----------------------------------------------------

  seed: `
Review crop and season, seed type, stock and issue
records separately.

Check establishment evidence and seed traceability.

Do not infer germination or seed quality from stock
records alone.
`,

  // ----------------------------------------------------
  // CROP MANAGEMENT AND CROP CYCLE
  // ----------------------------------------------------

  crop: `
Separate confirmed growth stages, farmer-reported
progress and estimated dates.

Provide stage-specific checks for:

- Establishment.
- Vegetative growth.
- Reproductive development.
- Maturity.
- Harvest.

Include only stages relevant to the selected crop.

Address:

- Moisture management.
- Crop scouting.
- Nutrient review.
- Crop stress signs.
- Harvest readiness.

Do not claim a growth stage is confirmed based
on estimated dates alone.
`,

  // ----------------------------------------------------
  // SOIL MANAGEMENT
  // ----------------------------------------------------

  soil: `
Review recorded:

- Soil pH.
- Salinity and electrical conductivity.
- Organic matter.
- Nutrient measurements.

Analyse only parameters that are actually reported.

Keep parameter units and laboratory reference
ranges distinct.

Flag recorded out-of-range readings, missing values
and stale soil tests.

Explain conditional implications for the registered
crop and its growth stage.

Recommend appropriate sampling and expert review
where necessary.

Do not provide universal thresholds, unsupported
fertilizer rates or soil remediation recipes.
`,

  // ----------------------------------------------------
  // WATER MANAGEMENT
  // ----------------------------------------------------

  water: `
Review actual and planned water quantities separately.

Consider recorded:

- Irrigation methods.
- Irrigation duration.
- Water source availability.
- Irrigation schedule exceptions.
- Crop requirements as documented.
- Soil context.

Explain missing weather and soil moisture information.

Identify waterlogging or drought observations only
when they are actually recorded.

Recommend checks for:

- Leaks.
- Drainage.
- Irrigation timing.

Do not calculate crop water demand without the
necessary measured inputs.
`,

  // ----------------------------------------------------
  // CROP PROTECTION
  // ----------------------------------------------------

  protection: `
Summarize recorded issue types, severity, follow-up
activities and safety flags.

Separate suspected identification from confirmed evidence.

Recommend scouting, sanitation and qualified agricultural
confirmation.

Do not suggest pesticide products or declare
automatic safety clearance.
`,

  // ----------------------------------------------------
  // PRODUCTION AND HARVEST
  // ----------------------------------------------------

  production: `
Separate expected production from actual recorded harvest.

Consider:

- Harvest quantities and units.
- Storage records.
- Production expenses.
- Recorded production variance.

Flag missing final harvest records, inventory gaps
and recorded differences.

Do not forecast yield or profitability.
`,

  // ----------------------------------------------------
  // OPERATIONS AND FINANCIAL MIS
  // ----------------------------------------------------

  operations: `
Produce an operational MIS covering:

- Approval queues.
- Overdue work.
- Stock exceptions.
- Delivery exceptions.
- Accounting reconciliation priorities.

Avoid double-counting and invented financial totals.
`,

  // ----------------------------------------------------
  // FERTILIZER MANAGEMENT
  // ----------------------------------------------------

  fertilizer: `
Review fertilizer plans, recorded applications,
approvals and soil test context.

Distinguish approved activities from activities
that were actually performed.

Do not provide chemical application rates or
unsupported nutrient prescriptions.
`,

  // ----------------------------------------------------
  // INVENTORY MANAGEMENT
  // ----------------------------------------------------

  inventory: `
Review recorded:

- Stock expiry.
- Reorder requirements.
- Stock movement.
- Issue and return reconciliation.
- Seed traceability.

Distinguish snapshot inventory balances from
stock movement records.
`,

  // ----------------------------------------------------
  // LABOUR MANAGEMENT
  // ----------------------------------------------------

  labour: `
Review attendance, recorded payments and outstanding
wages separately.

Identify missing approvals or records requiring
reconciliation.

Do not present legal findings.
`,

  // ----------------------------------------------------
  // PURCHASE MANAGEMENT
  // ----------------------------------------------------

  purchase: `
Review:

- Purchase requests.
- Purchase orders.
- Goods receipts.
- Supplier invoices.

Flag open or unmatched records.

Do not treat purchase order values as paid cash.
`,

  // ----------------------------------------------------
  // ASSET MANAGEMENT
  // ----------------------------------------------------

  assets: `
Review recorded asset availability, bookings and
warranty information.

Identify missing warranty information and other
record gaps.

Do not infer real-time equipment condition.
`,

  // ----------------------------------------------------
  // MAINTENANCE MANAGEMENT
  // ----------------------------------------------------

  maintenance: `
Review recorded faults, work orders and overdue
maintenance exceptions.

Suggest inspection and qualified service where
appropriate.

Do not provide equipment repair instructions.
`,

  // ----------------------------------------------------
  // SALES MANAGEMENT
  // ----------------------------------------------------

  sales: `
Review produce listings, sale offers, delivery
and receipt status.

Do not predict market prices or assume income
that has not been recorded.
`,

  // ----------------------------------------------------
  // SUPPLY CHAIN MANAGEMENT
  // ----------------------------------------------------

  supply: `
Review:

- Pickup records.
- Transport records.
- Delivery exceptions.
- Storage exceptions.

Do not infer GPS locations or live tracking information.
`,

  // ----------------------------------------------------
  // FINANCIAL ACCOUNTING AND COSTING
  // ----------------------------------------------------

  finance: `
Review recorded financial postings, costs, payroll
and receivables separately.

Avoid:

- Double-counting.
- Unsupported profitability claims.
- Tax advice.

Recommend qualified accountant review.
`
}

// ======================================================
// STRUCTURED JSON SCHEMA UTILITIES
// ======================================================

const str = {

  type: 'string'
}

const priority = {

  type: 'string',

  enum: [
    'High',
    'Medium',
    'Low'
  ]
}

// Object schema helper

const obj = properties => ({

  type: 'object',

  properties,

  required: Object.keys(properties)
})

// Array schema helper

const arr = items => ({

  type: 'array',

  items
})

// ======================================================
// SIMPLIFIED AI REPORT RESPONSE SCHEMA
//
// The source property is deliberately defined as a
// string instead of repeating a large enum of source
// names throughout the Gemini response schema.
//
// Valid source references are still checked by the
// existing backend validation in aiReports.js.
// ======================================================

export function reportSchema(keys) {

  const source = {

    type: 'string'
  }

  const sources = arr(source)

  return obj({

    // --------------------------------------------------
    // Executive report summary
    // --------------------------------------------------

    summary: str,

    // --------------------------------------------------
    // Recorded findings
    // --------------------------------------------------

    findings: arr(

      obj({

        source,

        observation: str
      })
    ),

    // --------------------------------------------------
    // Prioritized recommendations
    // --------------------------------------------------

    recommendations: arr(

      obj({

        priority,

        source,

        action: str,

        reason: str
      })
    ),

    // --------------------------------------------------
    // Missing information and analysis limitations
    // --------------------------------------------------

    limitations: arr(str),

    // --------------------------------------------------
    // Agricultural or operational risks
    // --------------------------------------------------

    risks: arr(

      obj({

        priority,

        sources,

        risk: str,

        precaution: str
      })
    ),

    // --------------------------------------------------
    // Cross-module relationships
    // --------------------------------------------------

    connections: arr(

      obj({

        sources,

        relationship: str,

        implication: str
      })
    ),

    // --------------------------------------------------
    // Recommended action plan
    // --------------------------------------------------

    actionPlan: arr(

      obj({

        priority,

        source,

        window: {

          type: 'string',

          enum: [

            'Now',

            'Next review',

            'Before next operation'
          ]
        },

        action: str,

        check: str
      })
    ),

    // --------------------------------------------------
    // Crop-stage or activity-specific precautions
    // --------------------------------------------------

    precautions: arr(

      obj({

        source,

        stage: str,

        action: str
      })
    ),

    // --------------------------------------------------
    // Detailed analysis and MIS sections
    // --------------------------------------------------

    detailSections: arr(

      obj({

        heading: str,

        sources,

        analysis: str
      })
    )
  })
}

// ======================================================
// ANALYSIS DEPTH INSTRUCTIONS
// ======================================================

export function topicInstructions(
  topic,
  mode
) {

  const topicGuidance =

    guidance[topic] ||

    guidance.overview

  const depthGuidance = {

    quick: `
Prioritize the most urgent recorded facts.

Provide up to three items per section.
`,

    detailed: `
Provide detailed module-specific analysis,
practical review checks and missing information.
`,

    advanced: `
Provide a management-level MIS covering:

- Prioritized exceptions.
- Cross-register relationships.
- Like-for-like previous-period comparisons,
  when supplied.
- Evidence-based action planning.

Compare only like units and comparable periods.
`
  }

  const outputRules = `
Return all schema fields.

Each of the following lists may contain up to
eight items:

- findings
- recommendations
- risks
- connections
- actionPlan
- precautions
- detailSections

The limitations list must contain one to eight items.

Connections require at least two distinct populated
sources.

Risks and detailed analysis sections require at
least one source.

Cite only the provided source keys.

Use empty arrays when evidence is insufficient.

Never invent findings solely to populate a section.

Stage-specific precautions must remain conditional
unless the actual growth stage is explicitly reported.

Action windows are review suggestions, not
automatic reminders.
`

  return [

    topicGuidance,

    depthGuidance[mode] || '',

    outputRules

  ].join('\n')
}

// ======================================================
// AUTOMATIC MODEL ROUTING POLICY
// ======================================================

// Select the appropriate analysis depth automatically
// unless the user explicitly selects another depth.
//
// Advanced analysis uses the model configured under
// GEMINI_REPORT_MODEL in server/.env.
//
// No Pro Preview model is hardcoded here.

export const automaticMode = (
  topic,
  admin
) =>

  admin ||

  [
    'overview',
    'integrated',
    'finance',
    'operations'
  ].includes(topic)

    ? 'advanced'

    : 'detailed'