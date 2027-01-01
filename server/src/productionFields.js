const f = (key, label, type = 'text', required = true, extra = {}) =>
  ({ key, label, type, required, ...extra })

const t = (key, label, required = true) =>
  f(key, label, 'text', required)

const n = (key, label, required = true, min = 0) =>
  f(key, label, 'number', required, { min })

const d = (key, label, required = true) =>
  f(key, label, 'date', required)

const o = (key, label, options, required = true) =>
  f(key, label, 'select', required, { options })

const r = (key, label, ref, required = true) =>
  f(key, label, 'ref', required, { ref })

const b = (key, label) =>
  f(key, label, 'checkbox', false)

const note = () =>
  f('notes', 'Notes', 'textarea', false)

const status = [
  'Planned',
  'Ongoing',
  'Completed'
]

export const categories = [
  'Seed',
  'Pesticides',
  'Raw Materials',
  'Process Materials',
  'Finished Goods',
  'Packing Materials',
  'Equipments',
  'Gadgets',
  'Devices',
  'Vehicles',
  'Electricals',
  'Farm Equipments'
]

export const assets = categories.slice(6)

export const definitions = {

  harvests: {
    title: 'Harvesting activities',
    screen: 1,
    crop: true,
    edit: true,
    photo: true,
    fields: [
      t('activity', 'Harvesting activity'),
      d('start', 'Expected start'),
      d('end', 'Expected completion'),
      n('area', 'Harvested area', true, .001),
      n('expected', 'Expected quantity (kg)'),
      n('actual', 'Actual quantity (kg)'),
      n('damaged', 'Damaged or rejected (kg)'),
      o('method', 'Harvesting method', [
        'Manual',
        'Mechanical',
        'Mixed'
      ]),
      o('status', 'Status', status),
      r(
        'existingHarvest',
        'Link existing Crop Cycle harvest (if already recorded)',
        'cropHarvests',
        false
      ),
      note()
    ]
  },

  workers: {
    title: 'Workers',
    screen: 1,
    edit: true,
    fields: [
      t('name', 'Worker name'),
      t('contact', 'Contact number', false),
      o('category', 'Worker category', [
        'Family',
        'Hired',
        'Contract',
        'Foreign'
      ]),
      t('nationality', 'Nationality', false),
      t(
        'identityRef',
        'Masked government ID / passport reference',
        false
      ),
      t('permitRef', 'Work permit reference', false),
      d('permitExpiry', 'Work permit expiry', false),
      t('skills', 'Agricultural skills', false),
      n('rate', 'Wage rate (INR)'),
      o('wageType', 'Wage type', [
        'Daily',
        'Hourly',
        'Piece-rate'
      ]),
      t('paymentRef', 'Masked bank / wallet reference', false),
      o('status', 'Status', [
        'Active',
        'Inactive'
      ])
    ]
  },

  gangs: {
    title: 'Work gangs',
    screen: 1,
    edit: true,
    fields: [
      t('name', 'Gang name'),
      f('members', 'Workers', 'multi', true, {
        ref: 'workers'
      }),
      t('supervisor', 'Supervisor', false),
      note()
    ]
  },

  assignments: {
    title: 'Labour assignments',
    screen: 1,
    crop: true,
    edit: true,
    fields: [
      r('worker', 'Individual worker', 'workers', false),
      r('gang', 'Work gang', 'gangs', false),
      r('harvest', 'Harvesting activity', 'harvests', false),
      t('activity', 'Assigned task'),
      n('expectedHours', 'Expected hours'),
      n('expectedDays', 'Expected working days', false),
      n('rate', 'Wage rate (INR)'),
      o('wageType', 'Wage type', [
        'Daily',
        'Hourly',
        'Piece-rate'
      ]),
      o('status', 'Status', status),
      t('supervisor', 'Supervisor', false)
    ]
  },

  attendance: {
    title: 'Attendance and piece-rate output',
    screen: 1,
    crop: true,
    photo: true,
    fields: [
      r('assignment', 'Assignment', 'assignments'),
      r('worker', 'Worker', 'workers'),
      o('status', 'Attendance', [
        'Present',
        'Absent',
        'Half-day',
        'Leave'
      ]),
      f('checkIn', 'Check-in', 'time', false),
      f('checkOut', 'Check-out', 'time', false),
      n('hours', 'Regular working hours'),
      n('overtime', 'Overtime hours'),
      n('overtimeRate', 'Overtime rate (INR/hour)'),
      n('output', 'Output quantity', false),
      t('outputUnit', 'Output unit', false),
      b('verified', 'Supervisor verified output and attendance'),
      n('deduction', 'Deductions (INR)'),
      note()
    ]
  },

  payments: {
    title: 'Wages and payments',
    screen: 1,
    fields: [
      r('attendance', 'Verified attendance', 'attendance'),
      n('amount', 'Amount paid (INR)', true, .01),
      o('method', 'Payment method', [
        'Cash',
        'Bank',
        'Wallet',
        'Other'
      ]),
      o('type', 'Payment type', [
        'Wage',
        'Advance'
      ]),
      t('reference', 'Payment reference', false),
      note()
    ]
  },

  yields: {
    title: 'Yield and batch records',
    screen: 2,
    crop: true,
    edit: true,
    photo: true,
    fields: [
      r('harvest', 'Completed harvest', 'harvests'),
      t('batch', 'Production batch number'),
      n('accepted', 'Accepted quantity (kg)'),
      n('rejected', 'Rejected quantity (kg)'),
      n('damaged', 'Damaged quantity (kg)'),
      n('waste', 'Wastage (kg)'),
      t('grade', 'Quality grade', false),
      n('moisture', 'Moisture %', false),
      o('status', 'Status', [
        'Draft',
        'Completed'
      ]),
      note()
    ]
  },

  facilities: {
    title: 'Storage facilities',
    screen: 2,
    edit: true,
    fields: [
      t('name', 'Facility name'),
      t('type', 'Storage type'),
      t('location', 'Location'),
      n('capacity', 'Capacity (kg)', true, .001),
      t('responsible', 'Responsible person')
    ]
  },

  storage: {
    title: 'Receive yield into storage',
    screen: 2,
    fields: [
      r('yield', 'Accepted yield batch', 'yields'),
      r('facility', 'Facility', 'facilities'),
      n('quantity', 'Quantity received (kg)', true, .001),
      t('product', 'Product name'),
      t('batch', 'Storage batch'),
      t('grade', 'Grade', false),
      n('moisture', 'Moisture %', false),
      d('expiry', 'Expiry / recommended storage date', false),
      t('conditions', 'Storage conditions', false),
      note()
    ]
  },

  storage_moves: {
    title: 'Storage release and losses',
    screen: 2,
    fields: [
      r('storage', 'Storage batch', 'storage'),
      o('type', 'Movement', [
        'Release',
        'Loss'
      ]),
      n('quantity', 'Quantity (kg)', true, .001),
      note()
    ]
  },

  items: {
    title: 'Inventory item master',
    screen: 3,
    edit: true,
    photo: true,
    fields: [
      t('name', 'Item name'),
      o('category', 'Category', categories),
      t('subcategory', 'Subcategory', false),
      note(),
      t('brand', 'Brand / model', false),
      t('supplier', 'Supplier', false),
      t('unit', 'Measurement unit'),
      n('price', 'Reference purchase price (INR)'),
      n('minimum', 'Minimum stock'),
      n('reorder', 'Reorder level'),
      t('location', 'Default storage location', false),
      t('certification', 'Certification reference', false),
      t('assetReference', 'Asset register reference', false),
      t('condition', 'Condition', false),
      o('status', 'Status', [
        'Active',
        'Inactive'
      ]),
      o('valuation', 'Valuation', [
        'FIFO',
        'FEFO'
      ])
    ]
  },

  maintenance: {
    title: 'Equipment maintenance',
    screen: 3,
    fields: [
      r('item', 'Asset item', 'items'),
      t('serial', 'Serial number'),
      t('work', 'Maintenance / repair'),
      n('cost', 'Cost (INR)'),
      t('assignedTo', 'Assigned farmer / department', false),
      t('condition', 'Condition', false),
      note()
    ]
  },

  requisitions: {
    title: 'Purchase requisition drafts',
    screen: 3,
    fields: [
      r('item', 'Item', 'items'),
      n('quantity', 'Requested quantity', true, .001),
      note()
    ]
  },

  stores: {
    title: 'Store locations',
    screen: 4,
    edit: true,
    fields: [
      t('name', 'Store name'),
      t('location', 'Location'),
      t('responsible', 'Responsible person')
    ]
  },

  receipts: {
    title: 'Goods receipts',
    screen: 4,
    photo: true,
    fields: [
      r('item', 'Inventory item', 'items'),
      r('store', 'Store', 'stores'),
      t('supplier', 'Supplier / source'),
      t('purchaseOrder', 'Purchase order reference', false),
      n('received', 'Quantity received', true, .001),
      n('accepted', 'Accepted quantity'),
      n('rejected', 'Rejected quantity'),
      n('price', 'Unit price (INR)'),
      t('batch', 'Batch number'),
      t('serial', 'Serial number', false),
      d('expiry', 'Expiry date', false),
      t('inspection', 'Quality inspection'),
      t('receiver', 'Received by'),
      b('approved', 'Confirm inspection and post receipt'),
      note()
    ]
  },

  issues: {
    title: 'Store issues',
    screen: 4,
    crop: true,
    fields: [
      r('item', 'Inventory item', 'items'),
      r('store', 'Store', 'stores'),
      n('quantity', 'Quantity issued', true, .001),
      r('harvest', 'Production activity', 'harvests', false),
      o('purpose', 'Purpose', [
        'Farm use',
        'Processing',
        'Equipment loan'
      ]),
      t('issuedBy', 'Issued by'),
      t('ack', 'Recipient acknowledgement reference'),
      b('returnable', 'Returnable'),
      b('approved', 'Approve and post issue'),
      note()
    ]
  },

  returns: {
    title: 'Returns to stores',
    screen: 4,
    fields: [
      r('issue', 'Original issue', 'issues'),
      n('quantity', 'Quantity returned', true, .001),
      t('receiver', 'Received by'),
      note()
    ]
  },

  transfers: {
    title: 'Store transfers',
    screen: 4,
    fields: [
      r('item', 'Item', 'items'),
      r('source', 'Source store', 'stores'),
      r('destination', 'Destination store', 'stores'),
      n(
        'quantity',
        'Quantity transferred and received',
        true,
        .001
      ),
      t('dispatchedBy', 'Dispatched by'),
      t('receivedBy', 'Received by'),
      b('approved', 'Confirm receipt and approve transfer'),
      note()
    ]
  },

  reservations: {
    title: 'Reserve and release stock',
    screen: 4,
    fields: [
      r('item', 'Item', 'items'),
      r('store', 'Store', 'stores'),
      o('type', 'Operation', [
        'Reserve',
        'Release'
      ]),
      n('quantity', 'Quantity', true, .001),
      note()
    ]
  },

  process: {
    title: 'Stock in process / conversion',
    screen: 4,
    fields: [
      r('issue', 'Processing issue', 'issues'),
      r('packingIssue', 'Packing material issue', 'issues', false),
      n('consumed', 'Input consumed', true, .001),
      n('waste', 'Input wasted'),
      n('packing', 'Packing consumed', false),
      r('output', 'Finished goods item', 'items'),
      r('store', 'Output store', 'stores'),
      n('produced', 'Finished quantity', true, .001),
      t('batch', 'Finished batch'),
      t('grade', 'Grade', false),
      d('start', 'Start date'),
      d('expiry', 'Output expiry', false),
      note()
    ]
  },

  adjustments: {
    title: 'Stock adjustments',
    screen: 4,
    fields: [
      r('item', 'Item', 'items'),
      r('store', 'Store', 'stores'),
      r('lot', 'Specific inventory batch', 'lots'),
      o('type', 'Adjustment', [
        'Damage',
        'Expiry',
        'Correction increase',
        'Correction decrease'
      ]),
      n('quantity', 'Quantity', true, .001),
      t('reason', 'Reason'),
      b('approved', 'Confirm and post adjustment')
    ]
  },

  counts: {
    title: 'Closing stock / physical count',
    screen: 4,
    fields: [
      r('item', 'Item', 'items'),
      r('store', 'Store', 'stores'),
      r('lot', 'Specific inventory batch', 'lots'),
      n('physical', 'Physical quantity'),
      t('countedBy', 'Counted by'),
      t('verifiedBy', 'Verified by'),
      b('approved', 'Approve and post variance')
    ]
  },

  expenses: {
    title: 'Production expenses',
    screen: 0,
    crop: true,
    fields: [
      t('name', 'Expense description'),
      n('amount', 'Amount (INR)', true, .01),
      r('harvest', 'Harvesting activity', 'harvests', false),
      note()
    ]
  }
}