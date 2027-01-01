// Each record type has its own fields and permitted workflow. Amounts are INR,
// quantities retain the item unit; they are never summed across incompatible units.
const field=(key,label,type='text',required=true,extra={})=>({key,label,type,required,...extra})
const t=(k,l,r=true)=>field(k,l,'text',r)
const n=(k,l,r=true)=>field(k,l,'number',r)
const d=(k,l,r=true)=>field(k,l,'date',r)
const ref=(k,l,source,r=true)=>field(k,l,'ref',r,{source})
const select=(k,l,options)=>field(k,l,'select',true,{options})
const notes=t('notes','Notes',false)
export const roles=['administrator','manager','procurement','storekeeper','warehouse','production','finance','hr','maintenance','pending']
export const modules={
 fertilizer:{title:'Fertilizer management',image:'fertilizer-operation.png',layout:'calendar',roles:['production','storekeeper'],description:'Nutrient plans, input requests and application tracking'},
 purchase:{title:'Purchase management',image:'warehouse-operation.png',layout:'queue',roles:['procurement','storekeeper','finance','warehouse'],description:'Requisitions, supplier quotes, purchasing and receipts'},
 assets:{title:'Asset management',image:'tractor.jpg',layout:'cards',roles:['maintenance','production'],description:'Asset register and equipment bookings'},
 maintenance:{title:'Maintenance management',image:'tractor.jpg',layout:'calendar',roles:['maintenance'],description:'Fault reporting and scheduled repair work'},
 sales:{title:'Sales management',image:'production-harvest.jpg',layout:'queue',roles:['production','warehouse','finance'],description:'Produce offers, dispatch and settlements'},
 finance:{title:'Financial accounting',image:'',layout:'ledger',roles:['finance'],description:'Posted journals and verified transactions'},
 costing:{title:'Costing management',image:'',layout:'ledger',roles:['finance','production'],description:'Actual costs and revenue from posted transactions'},
 warehouse:{title:'Warehouse management',image:'warehouse-operation.png',layout:'cards',roles:['warehouse','storekeeper'],description:'Storage and stock movement monitoring'},
 payroll:{title:'Payroll and wages',image:'',layout:'ledger',roles:['hr','finance'],description:'Verified attendance, wage payments and outstanding wages'},
 supply:{title:'Supply chain management',image:'production-harvest.jpg',layout:'timeline',roles:['warehouse','production'],description:'Pickup requests, assigned trips and delivery confirmation'}
}
export const kinds={
 fertilizer_plan:{module:'fertilizer',title:'Nutrient plan',crop:true,farmerRead:true,fields:[ref('item','Fertilizer stock item','items'),t('npk','NPK grade'),ref('soilTest','Soil test','soilTests',false),t('stage','Crop stage'),d('due','Application due'),t('instructions','Staff recommendation'),notes],quantity:'Planned quantity (kg)',states:['draft','approved','closed']},
 fertilizer_request:{module:'fertilizer',title:'Fertilizer request',crop:true,farmerCreate:true,farmerRead:true,parent:'fertilizer_plan',fields:[ref('store','Issuing store','stores'),notes],quantity:'Requested quantity (kg)',states:['submitted','approved','issued','acknowledged']},
 fertilizer_application:{module:'fertilizer',title:'Fertilizer application',crop:true,farmerCreate:true,farmerRead:true,parent:'fertilizer_request',fields:[select('method','Application method',['Broadcast','Side dressing','Fertigation','Other']),notes],quantity:'Applied quantity (kg)',states:['recorded']},
 supplier:{module:'purchase',title:'Supplier register',fields:[t('contact','Contact'),t('tax','Tax registration reference',false),notes],states:['active']},
 purchase_request:{module:'purchase',title:'Purchase requisition',farmerCreate:true,farmerRead:true,fields:[ref('item','Inventory item','items'),ref('store','Receiving store','stores'),notes],quantity:'Required quantity',states:['submitted','approved','ordered']},
 quotation:{module:'purchase',title:'Supplier quotation',parent:'purchase_request',fields:[ref('supplier','Supplier','supplier'),n('unitPrice','Quoted unit price (INR)'),d('validUntil','Valid until'),notes],states:['submitted','selected','rejected']},
 purchase_order:{module:'purchase',title:'Purchase order',parent:'quotation',fields:[d('delivery','Expected delivery'),notes],states:['ordered','received','invoiced','paid']},
 goods_receipt:{module:'purchase',title:'Goods receipt',parent:'purchase_order',fields:[t('batch','Batch number'),d('expiry','Expiry date',false),t('serial','Serial number',false),t('inspection','Quality inspection result'),notes],states:['posted']},
 supplier_invoice:{module:'purchase',title:'Supplier invoice',parent:'purchase_order',fields:[t('invoice','Invoice reference'),notes],amount:'Invoice total (INR)',states:['posted','paid']},
 asset:{module:'assets',title:'Asset register',farmerRead:true,fields:[t('serial','Asset tag / serial'),d('purchaseDate','Purchase date'),d('warranty','Warranty expiry',false),t('location','Location'),notes],amount:'Purchase cost (INR)',states:['available','retired']},
 booking:{module:'assets',title:'Equipment booking',farmerCreate:true,farmerRead:true,parent:'asset',fields:[d('start','Booking start'),d('end','Booking end'),notes],states:['submitted','approved','checked_out','returned']},
 fault:{module:'maintenance',title:'Fault report',farmerCreate:true,farmerRead:true,parent:'asset',fields:[t('symptoms','Fault description'),notes],states:['submitted','assigned','completed']},
 work_order:{module:'maintenance',title:'Repair work order',parent:'fault',fields:[t('technician','Assigned technician'),d('due','Scheduled completion'),t('work','Work instructions'),notes],amount:'Actual repair cost (INR)',states:['assigned','ongoing','completed']},
 buyer:{module:'sales',title:'Buyer register',fields:[t('contact','Contact'),select('category','Buyer type',['Collector','Wholesaler','Mill','Processor','Exporter','Retailer','Agency']),notes],states:['active']},
 produce_listing:{module:'sales',title:'Produce listing',crop:true,farmerCreate:true,farmerRead:true,fields:[ref('item','Finished goods stock item','items'),ref('store','Dispatch store','stores'),t('grade','Grade'),d('available','Available from'),notes],quantity:'Quantity offered',states:['listed','accepted','dispatched','delivered','paid']},
 sale_offer:{module:'sales',title:'Buyer offer',farmerRead:true,parent:'produce_listing',fields:[ref('buyer','Buyer','buyer'),n('unitPrice','Offer price per unit (INR)'),notes],states:['offered','accepted','rejected']},
 pickup:{module:'supply',title:'Pickup request',farmerCreate:true,farmerRead:true,crop:true,fields:[t('location','Pickup location'),d('due','Requested pickup date'),notes],quantity:'Load (kg)',states:['submitted','scheduled','collected','delivered']},
 trip:{module:'supply',title:'Transport trip',farmerRead:true,parent:'pickup',fields:[t('driver','Driver'),t('vehicle','Vehicle'),t('destination','Destination'),d('due','Scheduled date'),notes],states:['scheduled','in_transit','delivered']},
 expense:{module:'finance',title:'Operating expense',crop:true,fields:[select('category','Expense category',['Water','Energy','Labour','Transport','Maintenance','Other']),t('reference','Payment reference'),notes],amount:'Paid amount (INR)',states:['draft','posted']},
}
// Role and stage restrictions are additionally enforced by operations.js.
