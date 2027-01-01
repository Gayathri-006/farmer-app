import type { IconName } from './ui'

export type ReportGroup = {
  id: string
  title: string
  icon: IconName
  reports: {
    id: string
    title: string
  }[]
}

function group(
  id: string,
  title: string,
  icon: IconName,
  titles: string[]
): ReportGroup {
  return {
    id,
    title,
    icon,
    reports: titles.map(title => ({
      id: title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
      title,
    })),
  }
}

export const reportGroups: ReportGroup[] = [

  // 1. FARMER-BASED REPORTS

  group('farmer', 'Farmer-based Reports', 'users', [
    'Total Farmers Registered',
    'Month-wise',
    'Crop-wise',
    'Land Area-wise',
    'District-wise',
    'Value-wise',
    'Yield Period-wise',
    'Category-wise',
    'Loan-wise',
    'Subsidy-wise',
    'Grant-wise',
    'Moratorium-wise',
  ]),

  // 2. LAND-BASED REPORTS

  group('land', 'Land-based Reports', 'land', [
    'Crop-wise',
    'Soil-wise',
    'Category-wise',
    'Farmer-wise',
    'Type-wise',
    'Greenhouse',
    'Polyhouse',
    'Field-wise',
    'Irrigation-wise',
  ]),

  // 3. CROP-BASED REPORTS

  group('crop', 'Crop-based Reports', 'sprout', [
    'Season-wise',
    'Type-wise',
    'Yield-wise',
    'Soil-wise',
    'Farmer-wise',
    'Area-wise',
    'Month-wise',
    'Acre-wise',
    'Land-wise',
    'Cost-wise',
    'Grant-wise',
    'Subsidy-wise',
    'Water-based',
    'Irrigation-wise',
    'Seed-based',
  ]),

  // 4. IRRIGATION-BASED REPORTS

  group('irrigation', 'Irrigation-based Reports', 'water', [
    'Water-based Reports',
    'Consumption-based',
    'Irrigation Type-wise',
    'Land-based',
    'Cost-based',
    'Crop-based',
    'Soil-based',
  ]),

  // 5. STORES ACCOUNTING

  group('stores', 'Stores Accounting', 'grid', [
    'Raw Materials',
    'Seed-based',
    'Fertilizer-based',
    'Pesticide-based',
    'Equipment',
    'Gadgets',
    'Devices',
    'Closing Stock',
    'Work in Process',
    'Work in Progress',
    'Perishable Goods',
    'Non-perishable Goods',
    'Finished Goods',
    'Products',
    'Packaging Materials',
    'Preservatives',
    'Capital Goods',
  ]),

  // 6. FINANCIAL ACCOUNTING

  group('finance', 'Financial Accounting', 'chart', [
    'General Ledger',
    'Sundry Creditors',
    'Sundry Debtors',
    'Trial Balance',
    'Purchase Register',
    'Sales Day Book',
    'Profit and Loss Account',
    'Balance Sheet',
    'Outstanding Statement - Debtors',
    'Outstanding Statement - Creditors',
    'Outstanding Statement - Government',
    'Taxation Statement',
    'MIS Reports',
  ]),

  // 7. PURCHASE SYSTEM

  group('purchase', 'Purchase System', 'file', [
    'Purchase Order',
    'Supplier-based Reports',
    'Credit Purchases',
    'Cash Purchases',
    'Seed Purchases',
    'Purchase Subsidy Register',
    'Creditors Ledger',
    'Supplier Ledger',
    'Purchase Trial Balance',
    'MIS Reports',
  ]),

  // 8. HR SYSTEM

  group('hr', 'HR System-based Reports', 'users', [
    'Total Labourers',
    'Contract Labourers',
    'Total Employees',
    'Payroll',
    'Daily Attendance',
    'Monthly Attendance',
    'Bank Statement',
    'Land-wise Labour Statement',
    'Farmer-wise',
    'Crop-wise',
    'Category-wise',
    'Cost-wise',
    'Yield per Employee Contribution',
    'MIS Reports',
  ]),
]

// Separate report directory for farmer and admin accounts.

export const reportDirectoryRoot = (farmer: boolean) =>
  farmer ? '/farmer/reports' : '/reports/directory'

export function isReportDirectoryPath(path: string) {
  return [
    reportDirectoryRoot(true),
    reportDirectoryRoot(false),
  ].some(root =>
    path === root || path.startsWith(root + '/')
  )
}

// Connect report groups with existing application modules.

export function moduleReportGroups(
  path: string,
  farmer: boolean
): ReportGroup[] {

  if (isReportDirectoryPath(path)) return []

  if (
    farmer !== (
      path === '/farmer' ||
      path.startsWith('/farmer/')
    )
  ) return []

  const clean = farmer
    ? path.slice('/farmer'.length)
    : path

  const [section = '', part = '', ...rest] =
    clean.split('/').filter(Boolean)

  const bits = [part, ...rest]

  let ids: string[] = []

  // Do not change existing record-entry forms.

  if (
    bits.some(p => ['new', 'edit', 'add'].includes(p))
  ) return []

  if (
    clean === '' ||
    clean === '/dashboard' ||
    section === 'farmers' ||
    section === 'profile'
  ) {
    ids = ['farmer']
  }

  else if (section === 'lands') {
    ids = ['land']
  }

  else if (section === 'crops') {
    ids = ['crop']
  }

  else if (section === 'soil') {
    ids = ['land', 'crop']
  }

  else if (section === 'water') {
    ids = ['irrigation']
  }

  else if (section === 'production') {
    ids = ['inventory', 'stores'].includes(part)
      ? ['stores']
      : part === 'harvest'
        ? ['hr', 'crop']
        : part === 'yield'
          ? ['crop']
          : ['stores', 'hr', 'crop']
  }

  else if (section === 'operations') {

    const byModule: Record<string, string[]> = {
      warehouse: ['stores'],
      finance: ['finance'],
      costing: ['finance'],
      purchase: ['purchase'],
      payroll: ['hr'],
    }

    ids = part
      ? (byModule[part] || [])
      : ['stores', 'finance', 'purchase', 'hr']
  }

  // Integration with existing admin reporting modules.

  else if (section === 'reports' && !farmer) {

    if (/^(farmers|registration)/.test(part)) {
      ids = ['farmer']
    }

    else if (/^(lands|soil)/.test(part)) {
      ids = ['land']
    }

    else if (
      /^(stock|reorder|seed-stock|seed-issues|prod-storage)/
        .test(part)
    ) {
      ids = ['stores']
    }

    else if (
      /^(crops?|seeds?|cycles|stages|growth|harvest|prod-yield|prod-harvest|production-variance)/
        .test(part)
    ) {
      ids = ['crop']
    }

    else if (/^(water|schedule)/.test(part)) {
      ids = ['irrigation']
    }

    else if (
      /^(ops-journal|ops-cost|ops-sales-due|prod-expenses)/
        .test(part)
    ) {
      ids = ['finance']
    }

    else if (
      /^(ops-purchase|ops-open-orders|ops-supplier|ops-goods)/
        .test(part)
    ) {
      ids = ['purchase']
    }

    else if (
      /^(prod-attendance|prod-payments|wages)/
        .test(part)
    ) {
      ids = ['hr']
    }
  }

  return ids.flatMap(id =>
    reportGroups.filter(group => group.id === id)
  )
}