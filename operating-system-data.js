// AGNT Campaign data 2.30.14 — pure listing, action and commission rules.
export const STAGES=['Pitched','Pending','Listed','Live','Under Offer','Sold','Settled','Lost','Withdrawn'];
export const CLOSED=new Set(['Settled','Lost','Withdrawn']);
export const text=(v,max=240)=>String(v??'').trim().slice(0,max);
export const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function addDays(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export const SETTLEMENT_PERIODS=Object.freeze([28,35,42,72,90]);
export function settlementDateFor(exchange,period){
  const days=Number(period);
  if(!validDate(exchange)||!SETTLEMENT_PERIODS.includes(days))return '';
  const date=addDays(exchange,days);
  return validDate(date)?date:'';
}
// The shared record still stores dates, not an additional period field.
export function settlementPeriodFor(exchange,settlement){
  return validDate(settlement)?SETTLEMENT_PERIODS.find(days=>settlementDateFor(exchange,days)===settlement)||0:0;
}
export const money=v=>Math.round((Number(v)||0)*100)/100;
export const newId=()=>crypto.randomUUID().replaceAll('-','');
export function normaliseListing(raw={}){
  const buyers=Array.isArray(raw.buyers)?[...raw.buyers]:[];
  const known=new Set(buyers.map(b=>b.id));
  for(const b of (Array.isArray(raw.importBuyers)?raw.importBuyers:[])){
    if(!known.has(b.id)){buyers.push(b);known.add(b.id);}
  }
  return {reviewCompleted:raw.reviewCompleted===true,reviewCompletedAt:Number(raw.reviewCompletedAt)||0,reviewCompletedBy:text(raw.reviewCompletedBy,128),archived:raw.archived===true,archivedAt:Number(raw.archivedAt)||0,archivedBy:text(raw.archivedBy,128),owners:Array.isArray(raw.owners)?raw.owners.map(o=>({id:text(o?.id,80),name:text(o?.name,160),phone:text(o?.phone,40),contactId:text(o?.contactId,100),contactOwnerUid:text(o?.contactOwnerUid,128)})):[],importDraft:raw.importDraft===true,importBuyers:[],lastOperationId:text(raw.lastOperationId,80),updatedAt:Number(raw.updatedAt)||0,updatedBy:text(raw.updatedBy,128),id:text(raw.id,80),schemaVersion:1,revision:Math.max(0,Number(raw.revision)||0),stage:STAGES.includes(raw.stage)?raw.stage:'Pitched',address:text(raw.address),suburb:text(raw.suburb,100),vendorName:text(raw.vendorName,160),vendorPhone:text(raw.vendorPhone,40),contactId:text(raw.contactId,100),contactOwnerUid:text(raw.contactOwnerUid,128),leadUid:text(raw.leadUid,128),associateUid:text(raw.associateUid,128),createdBy:text(raw.createdBy,128),createdDate:validDate(raw.createdDate)?raw.createdDate:'',pitchDate:validDate(raw.pitchDate)?raw.pitchDate:'',listedDate:validDate(raw.listedDate)?raw.listedDate:'',launchDate:validDate(raw.launchDate)?raw.launchDate:'',auctionDate:validDate(raw.auctionDate)?raw.auctionDate:'',exchangeDate:validDate(raw.exchangeDate)?raw.exchangeDate:'',settlementDate:validDate(raw.settlementDate)?raw.settlementDate:'',estimate:Math.max(0,money(raw.estimate)),salePrice:Math.max(0,money(raw.salePrice)),feeType:raw.feeType==='fixed'?'fixed':'percent',feeRate:Math.max(0,Math.min(100,Number(raw.feeRate)||0)),fixedFee:Math.max(0,money(raw.fixedFee)),splits:Array.isArray(raw.splits)?raw.splits.map(s=>({uid:text(s.uid,128),percent:Math.max(0,Math.min(100,Number(s.percent)||0))})):[],tasks:Array.isArray(raw.tasks)?raw.tasks:[],buyers,links:Array.isArray(raw.links)?raw.links:[],history:Array.isArray(raw.history)?raw.history:[],notes:text(raw.notes,12000)};
}
export function validateListing(l,today){
  if([l.estimate,l.salePrice,l.feeRate,l.fixedFee].some(v=>!Number.isFinite(v)||v<0))return 'Enter valid non-negative prices and commission amounts.';
  if(!l.id||!l.address||!l.vendorName||!l.leadUid)return 'Add the property address, vendor and lead agent.';
  if(l.owners.length>20||l.owners.some(o=>!o.name))return 'Each campaign owner needs a name, with a maximum of 20 owners.';
  if(!STAGES.includes(l.stage))return 'Choose a campaign stage.';
  if(!l.splits.length||new Set(l.splits.map(s=>s.uid)).size!==l.splits.length||l.splits.some(s=>!s.uid||!Number.isFinite(s.percent))||Math.abs(l.splits.reduce((n,s)=>n+s.percent,0)-100)>.001)return 'Agent GCI splits must total 100%, with each agent listed once.';
  if(['Sold','Settled'].includes(l.stage)&&(!l.salePrice||!validDate(l.exchangeDate)||l.exchangeDate>today))return 'Sold campaigns need a sale price and an exchange date on or before today.';
  if(l.stage==='Settled'&&(!validDate(l.settlementDate)||l.settlementDate>today))return 'Settled campaigns need a settlement date on or before today.';
  if(l.exchangeDate&&l.settlementDate&&l.settlementDate<l.exchangeDate)return 'Settlement cannot be before exchange.';
  if(l.listedDate&&l.launchDate&&l.launchDate<l.listedDate)return 'Launch cannot be before the listing date.';
  if(l.tasks.length>150||l.buyers.length+(l.importBuyers?.length||0)>100||l.links.length>30||l.history.length>500)return 'This workspace has reached its supported capacity. Export its history before adding more records.';
  if(l.tasks.some(t=>!t.id||!t.title||!t.assignedToUid||!validDate(t.dueDate)))return 'Every action needs a title, assignee and due date.';
  return '';
}
const CHECKLISTS={
  Pitched:[['pitch-followup','Follow up the proposal','lead',1],['decision','Confirm the vendor’s decision date','lead',2]],
  Pending:[['agreement','Chase the signed agency agreement','lead',1],['preparation','Confirm property preparation and launch timing','associate',1]],
  Listed:[['contract','Chase the contract for sale','associate',1],['photography','Book photography and floor plan','associate',1],['marketing','Approve marketing with the vendor','lead',2]],
  Live:[['buyers','Call matched buyers','lead',0],['feedback','Collect inspection feedback','associate',1],['vendor-report','Deliver the vendor report','lead',2]],
  'Under Offer':[['offer','Confirm offer terms and conditions','lead',0],['contracts','Chase contracts and solicitor updates','associate',1]],
  Sold:[['sale-advice','Send sale advice and confirm settlement date','associate',0],['sold-calls','Complete just sold calls','lead',1],['handover','Plan the settlement handover','associate',2]],
  Settled:[['keys','Confirm keys and settlement handover','associate',0],['review','Request a client review','lead',2]]
};
export function applyChecklist(l,today,makeId=newId){
  const existing=new Set(l.tasks.map(t=>t.templateKey));
  const tasks=(CHECKLISTS[l.stage]||[]).filter(([key])=>!existing.has(l.stage+':'+key)).map(([key,title,role,offset])=>({id:makeId(),templateKey:l.stage+':'+key,title,assignedToUid:role==='associate'?(l.associateUid||l.leadUid):l.leadUid,dueDate:addDays(today,offset),kind:'Campaign',status:'open',note:'',completedAt:0,completedBy:''}));
  return {...l,tasks:[...l.tasks,...tasks]};
}
export function transition(l,stage,today,actor,makeId=newId){
  if(stage===l.stage)return l;
  let next={...l,stage};if(stage==='Listed'&&!l.listedDate)next.listedDate=today;if(stage==='Live'&&!l.launchDate)next.launchDate=today;
  next=applyChecklist(next,today,makeId);return appendHistory(next,actor,`Stage changed: ${l.stage} → ${stage}`,makeId);
}
export function appendHistory(l,actor,message,makeId=newId){if(l.history.length>=500)throw Error('Workspace history is full. Export the record before continuing.');return {...l,history:[...l.history,{id:makeId(),at:Date.now(),actor,message:text(message,2000)}]}}
export function actionQueue(listings,{uid='',mine=true,date='',includeClosed=false}={}){
  return listings.filter(l=>!l.archived&&(includeClosed||!['Lost','Withdrawn'].includes(l.stage))).flatMap(l=>l.tasks.filter(t=>t.status!=='done'&&(!mine||t.assignedToUid===uid)&&(!date||t.dueDate<=date)).map(task=>({listing:l,task}))).sort((a,b)=>a.task.dueDate.localeCompare(b.task.dueDate)||a.listing.address.localeCompare(b.listing.address));
}
export function listingGci(l){const price=['Sold','Settled'].includes(l.stage)?l.salePrice:l.estimate;return money((l.feeType==='fixed'?l.fixedFee:price*l.feeRate/100)/1.1)}
export function gciBucket(l){return ['Lost','Withdrawn'].includes(l.stage)?'excluded':l.stage==='Settled'?'settled':l.stage==='Sold'?'exchanged':l.stage==='Under Offer'?'conditional':'forecast'}
export function periodBounds(period,today){const y=Number(today.slice(0,4)),m=Number(today.slice(5,7));return period==='fy'?{start:`${m<7?y-1:y}-07-01`,end:`${m<7?y:y+1}-06-30`}:period==='year'?{start:`${y}-01-01`,end:`${y}-12-31`}:{start:'',end:''}}
export function gciSummary(listings,{uid='',mine=false,period='all',today}={}){
  const result={forecast:0,conditional:0,exchanged:0,settled:0,rows:[]},bounds=periodBounds(period,today);
  for(const listing of listings){if(listing.importDraft)continue;const bucket=gciBucket(listing);if(bucket==='excluded')continue;const date=bucket==='settled'?listing.settlementDate:bucket==='exchanged'?listing.exchangeDate:listing.createdDate;if(bounds.start&&(!date||date<bounds.start||date>bounds.end))continue;const allocation=mine?(listing.splits.find(s=>s.uid===uid)?.percent||0)/100:1;const amount=money(listingGci(listing)*allocation);if(mine&&!allocation)continue;result[bucket]=money(result[bucket]+amount);result.rows.push({listing,bucket,date,amount})}return result;
}
export function prepareOperation(base,next,{scope,uid,today,makeId=newId}){
  const operationId=makeId();const listing=normaliseListing({...next,lastOperationId:operationId,updatedBy:uid,updatedAt:Date.now(),revision:(base?.revision||0)+1});const error=validateListing(listing,today);if(error)throw Error(error);
  return {id:operationId,listingId:listing.id,scope,ownerUid:uid,expectedRevision:base?.revision||0,record:listing,state:'pending'};
}
export function mergeVisible(records,outbox){const map=new Map(records.map(l=>[l.id,l]));for(const op of outbox)map.set(op.listingId,op.record);return [...map.values()]}
export function assertRevision(actual,expected){if(actual!==expected){const error=Error('This workspace changed on another device. Review the latest version before saving.');error.code='os/conflict';throw error}}

// Local suggestions use explicit location and budget criteria only. No contact is shared automatically.
export function suggestedCampaignBuyers(listing,contacts,{uid='',excludedIds=new Set()}={}){
  const suburb=text(listing.suburb,100).toLocaleLowerCase('en-AU'),price=Number(listing.estimate)||0;
  if(!suburb||!price||CLOSED.has(listing.stage)||listing.stage==='Sold')return [];
  const linked=new Set((listing.buyers||[]).filter(b=>b.contactOwnerUid===uid).map(b=>b.contactId));
  return contacts.filter(p=>p&&p.id&&!p.archived&&!p.buyerProfileArchived&&p.buyerStage!=='Purchased'&&(p.buyerProfileActive||p.recordType==='buyer')&&!linked.has(p.id)&&!excludedIds.has(p.id)).flatMap(p=>{
    const suburbs=Array.isArray(p.buyerSuburbs)?p.buyerSuburbs:[],min=Number(p.buyerBudgetMin)||0,max=Number(p.buyerBudgetMax)||0;
    if(!suburbs.some(s=>text(s,100).toLocaleLowerCase('en-AU')===suburb)||!max||price>max||price<min)return [];
    return [{contact:p,reasons:[listing.suburb,'Within recorded budget'],rank:p.temperature==='Hot'?0:p.temperature==='Warm'?1:2}];
  }).sort((a,b)=>a.rank-b.rank||text(a.contact.name).localeCompare(text(b.contact.name),'en-AU'));
}
export function nextCampaignStage(stage){const stages=STAGES.slice(0,7),index=stages.indexOf(stage);return index>=0&&index<stages.length-1?stages[index+1]:''}
export function campaignNextDate(listing,today){
  return [['Launch',listing.launchDate],['Auction',listing.auctionDate],['Exchange',listing.exchangeDate],['Settlement',listing.settlementDate]].filter(([,date])=>validDate(date)&&date>=today).sort((a,b)=>a[1].localeCompare(b[1]))[0]||null;
}

// Use only information explicitly recorded on this campaign.
export function buyerCallBrief(listing){
  const nextTask = new Map();
  for(const task of listing.tasks){
    if(!task.relatedBuyerId || task.status==='done') continue;
    const prior = nextTask.get(task.relatedBuyerId);
    if(!prior || task.dueDate < prior.dueDate) nextTask.set(task.relatedBuyerId, task);
  }
  const rows = listing.buyers.map(buyer=>{
    const active = !['Not proceeding','Successful buyer'].includes(buyer.status);
    const amount = Number(buyer.offer);
    const offer = Number.isFinite(amount) && amount>0 ? amount : 0;
    const engaged = !!offer || ['Contract requested','Offer received','Negotiating'].includes(buyer.status);
    return {buyer,active,offer,engaged,followup:nextTask.get(buyer.id)};
  });
  rows.sort((a,b)=>Number(b.active)-Number(a.active) || Number(b.engaged)-Number(a.engaged)
    || b.offer-a.offer || (a.followup?.dueDate||'9999').localeCompare(b.followup?.dueDate||'9999')
    || a.buyer.name.localeCompare(b.buyer.name));
  const active = rows.filter(row=>row.active);
  return {rows, activeCount:active.length, highestOffer:Math.max(0,...active.map(row=>row.offer)),
    missingFollowups:active.filter(row=>row.engaged && !row.followup)};
}

// Next Move reads campaign evidence only. A suggestion never creates a task.
const campaignDayFormat=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'});
function campaignDay(at){
  if(!Number.isFinite(at)||at<=0||at>8.64e15)return '';
  const parts=Object.fromEntries(campaignDayFormat.formatToParts(at).map(({type,value})=>[type,value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
export function campaignNextMove(listing,{uid,today,excludedIds=new Set()}={}){
  if(!uid||!validDate(today)||listing.archived||listing.importDraft||!['Listed','Live','Under Offer'].includes(listing.stage))return null;
  const buyers=new Map(listing.buyers.filter(b=>b.id&&b.name&&!['Not proceeding','Successful buyer'].includes(b.status)&&!(b.contactOwnerUid===uid&&excludedIds.has(b.contactId))).map(b=>[b.id,b]));
  if(!buyers.size)return null;
  const open=new Set(),completed=new Map();
  let task=null;
  for(const t of listing.tasks){
    if(!buyers.has(t.relatedBuyerId))continue;
    if(t.status==='done'){
      const date=campaignDay(t.completedAt);
      if(date>(completed.get(t.relatedBuyerId)||''))completed.set(t.relatedBuyerId,date);
    }else{
      open.add(t.relatedBuyerId); // Respect an existing commitment even when it belongs to someone else.
      if(t.kind==='Buyer'&&t.assignedToUid===uid&&t.id&&validDate(t.dueDate)&&(!task||t.dueDate<task.dueDate||t.dueDate===task.dueDate&&t.id<task.id))task=t;
    }
  }
  const taskMove=task?{buyer:buyers.get(task.relatedBuyerId),task}:null;
  if(task&&task.dueDate<=today)return taskMove;
  // Unassigned opportunities go to the lead only. Associates see their assigned buyer follow-ups.
  if(listing.leadUid!==uid)return taskMove;
  const cutoff=addDays(today,-14);
  let suggestion=null;
  for(const buyer of buyers.values()){
    if(open.has(buyer.id)||!/\d{6,}/.test(String(buyer.phone||'').replace(/\D/g,'')))continue;
    let date=validDate(buyer.inspectedDate)&&buyer.inspectedDate<=today?buyer.inspectedDate:'';
    for(const v of buyer.openHomeVisits||[])if(validDate(v.date)&&v.date<=today&&v.date>date)date=v.date;
    if(date<cutoff||campaignDay(buyer.callbackAt)>=date||(completed.get(buyer.id)||'')>=date)continue;
    const evidence=Number(buyer.offer)>0||buyer.madeOffer||buyer.status==='Offer received'?'Offer recorded':buyer.contractTaken?'Contract taken':buyer.status==='Contract requested'?'Contract requested':'';
    const rank=evidence==='Offer recorded'?3:evidence==='Contract taken'?2:evidence?1:0;
    if(!suggestion||rank>suggestion.rank||rank===suggestion.rank&&(date>suggestion.date||date===suggestion.date&&buyer.id<suggestion.buyer.id))suggestion={buyer,date,evidence,rank};
  }
  return suggestion||taskMove;
}
