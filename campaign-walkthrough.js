// AGNT Campaign walkthrough 2.30.12 — a local-only practice campaign.
import {addDays,appendHistory,applyChecklist,listingGci,normaliseListing,SETTLEMENT_PERIODS,settlementDateFor,transition,validateListing} from './operating-system-data.js';

const DEMO_ADDRESS='18 Example Street';
const DEMO_SUBURB='Toongabbie';
const CASE='Sample campaign';
const LEAD='demo-lead', ASSOCIATE='demo-associate';
const agent=uid=>uid===LEAD?'Avery Chen':'Jordan Singh';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aud=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',maximumFractionDigits:0});
const calendar=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dateLabel=value=>calendar.format(new Date(value+'T12:00:00Z'));
const act=(label,action,extra='')=>`<button type="button" data-tour="${action}" ${extra}>${label}</button>`;
const facts=rows=>`<dl class="os-facts ct-facts">${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
const section=(title,html)=>`<section class="os-section ct-section"><div class="os-section-head"><h3>${title}</h3></div>${html}</section>`;
const steps=[
  ['Campaign walkthrough','Try a sample campaign from open home to exchange. Nothing you do here changes your live workspace.'],
  ['Campaign overview','Use Edit details to link owners, assign a lead and associate, and set key dates. Overview shows the next actions for this property.'],
  ['Buyers','See who inspected, took a contract or made an offer. Log a callback or add a buyer matched by suburb and budget.'],
  ['Imports to review','Check the property, owners and missing details on an imported inspection. Match it to the existing buyer rather than adding a duplicate.'],
  ['Owners & history','Link both owners to their People records. A vendor call or update can be logged to the campaign’s History so the team can see what was agreed.'],
  ['Campaign tasks','Use My tasks to see what’s assigned to you. The Campaign work block in Schedule opens this list.'],
  ['Campaign progression','Use Update stage & dates to record exchange. Choose a settlement period to calculate the expected date in calendar days.'],
  ['Finance & GCI','Finance shows this campaign’s fee and agent allocations. Campaigns → GCI separates forecast, exchanged and settled GCI.'],
  ['Archived campaigns','Archiving keeps the campaign’s history and financial records. Use Archived campaigns to find and restore it.']
];

function fixture(today){
  const listed=addDays(today,-19), launch=addDays(today,-15), inspection=addDays(today,-3);
  const listing=normaliseListing({
    id:'tour-sample',address:DEMO_ADDRESS,suburb:DEMO_SUBURB,vendorName:'Morgan Ellis',contactId:'demo-owner-1',contactOwnerUid:LEAD,
    owners:[{id:'primary',name:'Morgan Ellis',contactId:'demo-owner-1',contactOwnerUid:LEAD},{id:'co-owner',name:'Taylor Ellis',contactId:'demo-owner-2',contactOwnerUid:LEAD}],
    leadUid:LEAD,associateUid:ASSOCIATE,createdBy:LEAD,createdDate:listed,pitchDate:addDays(listed,-5),listedDate:listed,launchDate:launch,auctionDate:addDays(today,9),
    stage:'Live',estimate:1260000,feeRate:2.2,splits:[{uid:LEAD,percent:70},{uid:ASSOCIATE,percent:30}],
    buyers:[
      {id:'demo-buyer-1',name:'Isla Nguyen',status:'Offer received',interestLevel:'High',contractTaken:true,offer:1300000,openHomeVisits:[{date:inspection,time:'10:30'}]},
      {id:'demo-buyer-2',name:'Noah Patel',status:'Contract requested',interestLevel:'Medium',openHomeVisits:[{date:inspection,time:'10:30'}]},
      {id:'demo-buyer-3',name:'Mia Wilson',status:'Inspected',interestLevel:'Medium',openHomeVisits:[{date:addDays(today,-10),time:'11:00'}]}
    ]
  });
  let id=0;
  const makeId=()=>`sample-${++id}`;
  let current=applyChecklist(listing,addDays(today,-2),makeId);
  current=appendHistory(current,LEAD,'Campaign launched. Inspection times confirmed with both owners.',makeId);
  current=appendHistory(current,ASSOCIATE,'Three buyers attended across two open homes. One written offer received.',makeId);
  return {current,makeId};
}

export function showCampaignWalkthrough({today,onClose}){
  const {current:original,makeId}=fixture(today);
  let listing=original,step=0,period='42',reviewed=false,logged=false,called=false,matched=false,onlyMine=false,closed=false;
  const exchange=today;
  const exampleOffer=original.buyers[0].offer;
  const dialog=document.createElement('dialog');
  dialog.id='campaignWalkthrough';
  dialog.setAttribute('aria-labelledby','ct-title');
  dialog.innerHTML=`<div class="ct-shell"><header class="ct-header"><div><span class="ct-brand">Campaigns</span><span class="os-eyebrow ct-count"></span></div>${act('Close','dismiss','aria-label="Close walkthrough"')}</header><div class="ct-content"><h2 id="ct-title" tabindex="-1"></h2><p class="ct-intro"></p><div class="ct-example"></div><p class="ct-status" role="status" aria-live="polite"></p></div><footer class="ct-footer"></footer></div>`;
  document.getElementById('app').append(dialog);
  const find=s=>dialog.querySelector(s);
  const content=find('.ct-content'),title=find('#ct-title'),notice=find('.ct-status');
  const sampleTag=()=>`<div class="ct-context"><span class="os-eyebrow">${CASE}</span>${step>1?`<div class="ct-context-property"><strong>${DEMO_ADDRESS} <small>· ${DEMO_SUBURB}</small></strong><span class="os-record-stage">${currentStage()}</span></div>`:''}</div>`;
  const currentStage=()=>`${listing.archived?'Archived':listing.stage}`;
  const nextLabel=()=>step===0?'Start walkthrough':step===steps.length-1?'Finish walkthrough':'Next';
  const isSold=()=>listing.stage==='Sold';
  const expectedDate=()=>settlementDateFor(exchange,period);
  const feed=()=>listing.history.slice().reverse().map(entry=>`<article class="os-history"><span class="os-history-dot" aria-hidden="true"></span><div><small>${esc(agent(entry.actor))}</small><p>${esc(entry.message)}</p></div></article>`).join('');
  function example(){
    const property=`<header class="os-property-head ct-property"><div class="os-property-kicker"><span class="os-record-stage">${currentStage()}</span><span class="os-team-identity"><span class="os-agent-mark" aria-hidden="true">AC</span>${esc(agent(LEAD))}</span></div><h3>${DEMO_ADDRESS}</h3><p>${DEMO_SUBURB}</p></header>`;
    switch(step){
      case 0: return property+facts([['Owners','Morgan & Taylor Ellis'],['Buyer activity',`${listing.buyers.length} buyers · 2 open homes`],['Lead agent',agent(LEAD)]]);
      case 1: return property+section('Campaign dates & details',facts([['Owners','Morgan & Taylor Ellis'],['Lead agent',agent(LEAD)],['Associate',agent(ASSOCIATE)],['Listed',dateLabel(listing.listedDate)],['Launch',dateLabel(listing.launchDate)],...(!isSold()?[['Auction',dateLabel(listing.auctionDate)]]:[]),['Expected price',aud.format(listing.estimate)]]));
      case 2: {
        const buyers=listing.buyers.map(b=>{
          const visit=b.openHomeVisits?.[0];
          const first=b.id===original.buyers[0].id;
          return `<article class="os-buyer">
            <div class="os-buyer-heading"><strong>${esc(b.name)}</strong>${b.offer?`<b>${aud.format(b.offer)}</b>`:''}</div>
            <small>${esc(b.status)} · ${esc(b.interestLevel)} interest${b.contractTaken?' · Contract taken':''}</small>
            ${visit?`<details class="os-disclosure ct-inspections"><summary>1 open-home visit</summary><p>${dateLabel(visit.date)} · ${esc(visit.time)}</p></details>`:''}
            ${first?`<div class="ct-actions">${act(called?'Callback logged':'Log sample callback','callback',called?'disabled':'')}</div>`:''}
          </article>`;
        }).join('');
        return section(`${listing.buyers.length} campaign buyers`,buyers)+section('From your buyer database',
          `<article class="os-suggestion"><div><strong>Riley Brooks</strong><small>Toongabbie · Within recorded budget · Up to ${aud.format(1450000)}</small></div>${act(matched?'Added':'Add','match',matched?'disabled':'aria-label="Add Riley Brooks to sample campaign"')}</article>`);
      }
      case 3: return section('Inspection match',`<div class="ct-row"><strong>${DEMO_ADDRESS}</strong><small>Sample Homepass inspection · ${esc(listing.buyers[2].name)}</small><small>${reviewed?'Reviewed · matched an existing campaign buyer':'Owner link needs checking'}</small></div><p>Check the linked owners and campaign details before closing review. This sample import already matches Mia’s inspection, so it won’t create a second buyer.</p><div class="ct-actions">${act(reviewed?'Review complete':'Mark review complete','review',reviewed?'disabled':'')}</div>`);
      case 4: return section('Linked owners',facts([['Primary','Morgan Ellis'],['Co-owner','Taylor Ellis']])+`<div class="ct-actions">${act(logged?'Vendor update logged':'Log sample vendor update','vendor',logged?'disabled':'')}</div>`)+section('Team history',`<details class="os-disclosure ct-disclosure" open><summary>Campaign updates (${listing.history.length})</summary>${feed()}</details>`);
      case 5: {
        const tasks=listing.tasks.filter(t=>!onlyMine||t.assignedToUid===LEAD);
        return section('Next actions',`<div class="ct-actions">${act('All tasks','all-tasks',`aria-pressed="${!onlyMine}"`)}${act('My tasks','my-tasks',`aria-pressed="${onlyMine}"`)}</div>${tasks.map(t=>`<article class="os-task-row ct-task"><div><strong>${esc(t.title)}</strong><small>${esc(agent(t.assignedToUid))} · ${t.status==='done'?'Completed':t.dueDate<today?'Overdue':t.dueDate===today?'Due today':dateLabel(t.dueDate)}</small></div>${act(t.status==='done'?'Reopen':'Complete','task',`data-task="${esc(t.id)}" aria-label="${t.status==='done'?'Reopen':'Complete'} ${esc(t.title)}"`)}</article>`).join('')}`);
      }
      case 6: return section('Exchange & settlement',facts([['Stage',currentStage()],['Sale price',aud.format(exampleOffer)],['Exchange',dateLabel(exchange)]])+`<label for="ct-period">Settlement period</label><select id="ct-period">${SETTLEMENT_PERIODS.map(n=>`<option value="${n}"${String(n)===period?' selected':''}>${n} days</option>`).join('')}</select><p class="ct-expected">Expected settlement · <strong>${dateLabel(expectedDate())}</strong></p><div class="ct-actions">${act(isSold()?'Save sample dates':'Mark sample sold','sale')}</div>${isSold()?'<p>The sample is Sold, not Settled. The settlement date is still in the future.</p>':''}`);
      case 7: {
        const total=listingGci(listing);
        return section('Campaign finance',`<div class="os-figure-hero"><span class="os-eyebrow">${isSold()?'Recorded':'Forecast'} GCI · ex GST</span><strong>${aud.format(total)}</strong></div>`+facts([['Fee (incl. GST)','2.2%'],...listing.splits.map(s=>[`${agent(s.uid)} · ${s.percent}%`,aud.format(total*s.percent/100)])])+`<p>${isSold()?'The amount uses the recorded sale price.':'The amount uses the expected sale price. To see recorded GCI, go Back and mark the sample sold.'}</p>`);
      }
      default: return section('Campaign tools',`<p>${listing.archived?'The example is now in Archived campaigns.':'The example is in the active workspace.'}</p><div class="ct-actions">${act(listing.archived?'Restore campaign':'Archive campaign','archive')}</div><p>When you finish, this example is discarded. Your real workspace stays as it was.</p>`);
    }
  }
  function renderExample(announcement='',restoreAction='',taskId=''){
    find('.ct-example').innerHTML=sampleTag()+example();
    notice.textContent=announcement;
    if(restoreAction){
      const replacement=[...dialog.querySelectorAll('[data-tour]')].find(b=>b.dataset.tour===restoreAction&&(!taskId||b.dataset.task===taskId)&&!b.disabled);
      (replacement||find('[data-tour="next"]'))?.focus({preventScroll:true});
    }
  }
  function render(){
    find('.ct-count').textContent=`Step ${step+1} of ${steps.length}`;
    title.textContent=steps[step][0];
    find('.ct-intro').textContent=steps[step][1];
    find('.ct-footer').innerHTML=(step?act('Back','back'):act('Skip walkthrough','skip'))+act(nextLabel(),'next','class="ct-primary"');
    renderExample();
    content.scrollTop=0;
    title.focus({preventScroll:true});
  }
  function close(reason){
    if(closed)return;
    closed=true;
    if(dialog.open)dialog.close();
    dialog.remove();
    onClose(reason);
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close('dismiss');});
  dialog.addEventListener('close',()=>close('dismiss'));
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button[data-tour]');
    if(!button)return;
    const action=button.dataset.tour;
    switch(action){
      case 'dismiss': close('dismiss');return;
      case 'skip': close('skip');return;
      case 'next': if(step===steps.length-1)close('finished');else{step++;render();}return;
      case 'back': if(step>0){step--;render();}return;
      case 'callback':
        if(!called){called=true;listing=appendHistory(listing,LEAD,'Buyer callback · confirmed Isla’s offer terms.',makeId);renderExample('Sample callback logged.',action);}return;
      case 'match':
        if(!matched){matched=true;listing=appendHistory({...listing,buyers:[...listing.buyers,{id:'demo-match',name:'Riley Brooks',status:'Interested',interestLevel:'High'}]},LEAD,'Riley Brooks added from the buyer database.',makeId);renderExample('Riley added to the sample campaign.',action);}return;
      case 'review':
        if(!reviewed){reviewed=true;listing=appendHistory({...listing,reviewCompleted:true},ASSOCIATE,'Inspection import reviewed. Existing buyer kept; no duplicate created.',makeId);renderExample('Sample import reviewed.',action);}return;
      case 'vendor':
        if(!logged){logged=true;listing=appendHistory(listing,LEAD,'Vendor update · discussed feedback and the written offer with both owners.',makeId);renderExample('Sample vendor update added to History.',action);}return;
      case 'all-tasks': case 'my-tasks': onlyMine=action==='my-tasks';renderExample(onlyMine?'Showing the lead agent’s sample tasks.':'Showing all sample tasks.',action);return;
      case 'task': {
        const target=listing.tasks.find(t=>t.id===button.dataset.task);
        if(!target)return;
        const done=target.status!=='done';
        listing={...listing,tasks:listing.tasks.map(t=>t===target?{...t,status:done?'done':'open'}:t)};
        renderExample(done?'Sample task completed.':'Sample task reopened.',action,target.id);return;
      }
      case 'sale': {
        const fields={...listing,salePrice:exampleOffer,exchangeDate:exchange,settlementDate:expectedDate(),auctionDate:''};
        const next=transition(fields,'Sold',today,LEAD,makeId);
        const error=validateListing(next,today);
        if(error){notice.textContent=error;return;}
        listing=next;
        renderExample('Sample sold. Expected settlement '+dateLabel(listing.settlementDate)+'.',action);return;
      }
      case 'archive': listing={...listing,archived:!listing.archived};renderExample(listing.archived?'Sample archived.':'Sample restored.',action);return;
    }
  });
  dialog.addEventListener('change',event=>{
    if(event.target.id!=='ct-period'||!SETTLEMENT_PERIODS.includes(Number(event.target.value)))return;
    period=event.target.value;
    find('.ct-expected strong').textContent=dateLabel(expectedDate());
    notice.textContent='Expected settlement '+dateLabel(expectedDate())+'.';
  });
  try{dialog.showModal();}
  catch(error){dialog.remove();throw error;}
  render();
  return ()=>close('navigation');
}
