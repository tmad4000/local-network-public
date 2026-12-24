'use strict';
const $ = id => document.getElementById(id);
const data = JSON.parse($('browse-data').textContent);
const people = new Map(data.people.map(p => [p.person_id,p]));
const findingIndex = data.findings || {entries:{},byPerson:{}};
const FOLIO = document.documentElement.classList.contains('folio');
const sections = {overview:'Overview', theirs:'Their asks', open:'Open needs', forthem:'For them', asks:'Asks & to-dos', knowledge:'Shared knowledge'};
const tableSections = ['theirs','open','asks','knowledge'];
const kinds = {ask:'Ask',task:'To-do',commitment:'Commitment',knowledge:'Knowledge',resource:'Resource'};
const findingLabels = {
  open:'Open', closed:'Closed', deferred:'Deferred', reported_complete:'Reported complete',
  provisional:'Provisional', historical_outcome_unverified:'Outcome unverified',
};
const statusLabels = {open:'Open Gestalt',in_progress:'In progress',knowledge:'Knowledge',closed:'Done / closed',deferred:'Deferred',archived:'Archived'};
const sectionHints = {
  theirs:name=>`Asks recorded with ${name} as the requester, in this view.`,
  open:name=>`Open asks from ${name} and open Gestalts linked to this profile.`,
  forthem:name=>`Asks recorded as asked of ${name}, by you or by others.`,
};
const emptyTexts = {
  theirs:name=>`No asks recorded with ${name} as the requester.`,
  open:name=>`No confirmed open needs from ${name}.`,
  forthem:name=>`No asks recorded as asked of ${name}.`,
  asks:()=>'No asks or to-dos recorded for this person.',
  knowledge:()=>'No shared knowledge recorded for this person.',
};
const defaultSort = FOLIO ? 'latest' : 'name';
const state = {q:'',sort:defaultSort,channel:'',person:'',section:'overview'};
const norm = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function el(tag,text,className) { const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n; }
function link(text,href) {const a=el('a',text);a.href=href;return a;}

// Read the same per-owner edits that the Findings editor saves.
const EDITS_KEY = 'my-network-ask-edits-v1:' + (data.perspective || 'You');
const pacific = new Intl.DateTimeFormat('en-CA', {
  year:'numeric', month:'2-digit', day:'2-digit', timeZone:'America/Los_Angeles'
});
let editsRaw;
let editDay;
let edits = {};
const sectionCache = new Map();
function loadEdits() {
  let raw = null;
  try { raw=localStorage.getItem(EDITS_KEY); } catch {}
  const today=pacific.format(new Date());
  if(raw===editsRaw && editDay===today)return false;
  editsRaw=raw;editDay=today;sectionCache.clear();contextCache.clear();
  try { edits=JSON.parse(raw || '{}') || {}; } catch { edits={}; }
  return true;
}
function askState(id,entry) {
  const key=entry.decision_id || id;
  const shared=globalThis.NetworkEntryStatus?.get(key);
  const edit=(shared?shared.edit:edits[key]) || {};
  const effective=edit.status || entry.sourceStatus || 'not_set';
  const status=effective==='not_set' ? null : effective;
  const statusFrom=edit.status ? 'your edit' : status ? 'source record' : null;
  const noExpiry=edit.expiry==='none';
  const explicitDate=edit.expiry==='date';
  const through=noExpiry ? null : explicitDate ? edit.date : entry.timing?.through;
  const confidence=explicitDate ? 'dated' : entry.timing?.confidence;
  const throughFrom=(noExpiry || explicitDate) ? 'your edit' : confidence==='dated' ? 'source date' : 'source estimate';
  const expired=Boolean(through && through<editDay);
  const routine=Boolean(entry.routine && !['open','in_progress','knowledge'].includes(status));
  return {routine,status,statusFrom,through,throughFrom,confidence,noExpiry,expired,openNeed:['open','in_progress'].includes(status)&&!expired&&!routine};
}

function route(person=state.person,section='overview',historyView=state.historyView) {
  const p=new URLSearchParams({q:state.q,sort:state.sort,channel:state.channel});
  if(historyView)p.set('history','1');
  if(state.brief)p.set('brief','all');
  if (person) {
    p.set('person',person);
    if (section!=='overview') p.set('section',section);
  }
  return '#'+p;
}
function restore() {
  const p=new URLSearchParams(location.hash.slice(1));
  state.brief=p.get('brief')==='all';
  state.historyView=p.get('history')==='1';sectionCache.clear();contextCache.clear();
  state.q=(p.get('q')||'').slice(0,1000);
  state.sort=['name','open','findings','latest'].includes(p.get('sort'))?p.get('sort'):defaultSort;
  state.channel=data.channels.includes(p.get('channel'))?p.get('channel'):'';
  state.person=people.has(p.get('person'))?p.get('person'):'';
  state.section=state.person&&Object.hasOwn(sections,p.get('section'))?p.get('section'):'overview';
  for(const k of ['q','sort','channel'])$(k).value=state[k];
}
function findingIds(person,section) {
  return findingIndex.byPerson[person.person_id]?.[section] || [];
}
function sectionIds(person,section) {
  const key=person.person_id+'|'+section;
  if(sectionCache.has(key))return sectionCache.get(key);
  const pid=person.person_id, asks=findingIds(person,'asks'), knowledge=findingIds(person,'knowledge');
  let ids=[...new Set([...asks,...knowledge])].filter(id=>{
    const entry=findingIndex.entries[id];
    if(!entry)return false;
    const review=askState(id,entry);
    const active=['open','in_progress'].includes(review.status);
    const retained=active || review.status==='knowledge';
    const archived=entry.presentation?.[pid]==='archive';
    const ownerKept=review.statusFrom==='your edit' && retained;
    if(archived && !ownerKept && (!state.historyView || section==='open') && !(entry.brief && state.brief && section!=='open'))return false;
    if(entry.brief && !state.brief && !retained)return false;
    if(!state.historyView && !retained && !(entry.brief && state.brief) &&
       (entry.presentation?.[pid]==='history' || review.routine || review.expired))return false;
    const author=(entry.roles.asked_by||[]).some(a=>a.id===pid);
    if(section==='knowledge')return review.status==='knowledge'||(!active&&knowledge.includes(id));
    if(section==='open')return review.openNeed&&(entry.kind==='ask'?author:true);
    if(section==='asks')return review.status!=='knowledge'&&(asks.includes(id)||active);
    if(section==='forthem')return review.status!=='knowledge'&&(entry.roles.asked_of||[]).some(a=>a.id===pid);
    return review.status!=='knowledge'&&entry.kind==='ask'&&author;
  }).sort((a,b)=>findingIndex.entries[b].date.localeCompare(findingIndex.entries[a].date));
  if(section==='open')ids=ids.slice().sort((a,b)=>{
    const sa=askState(a,findingIndex.entries[a]),sb=askState(b,findingIndex.entries[b]);
    return (sa.through||'9999-99-99').localeCompare(sb.through||'9999-99-99')
      ||(findingIndex.entries[b].date||'').localeCompare(findingIndex.entries[a].date||'');
  });
  sectionCache.set(key,ids);
  return ids;
}
function shownPeople() {
  const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);
  return data.people.filter(p=>terms.every(t=>norm([p.name,...(p.endpoints||[]).map(e=>e.value)].join(' ')).includes(t))&&(!state.channel||p.channels.includes(state.channel))).sort((a,b)=>
    state.sort==='findings'?b.findings-a.findings||a.name.localeCompare(b.name):
    state.sort==='latest'?b.latest.localeCompare(a.latest)||a.name.localeCompare(b.name):
    state.sort==='open'?sectionIds(b,'open').length-sectionIds(a,'open').length||sectionIds(b,'theirs').length-sectionIds(a,'theirs').length||a.name.localeCompare(b.name):
    a.name.localeCompare(b.name));
}
function actionRecipients(entry) {
  return entry.roles[entry.kind==='ask'?'asked_of':'assigned_to'] || [];
}
function ownerAssignment(entry) {
  return entry.kind==='task'&&actionRecipients(entry).some(actor=>actor.owner)?'Assigned to you':'';
}
function resourceLinks(entry) {
  return (entry.resources||[]).filter(url=>{
    try {const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}
    catch {return false;}
  });
}
function externalLink(text,url) {
  const a=link(text,url);a.target='_blank';a.rel='noopener noreferrer';return a;
}
function findingRoles(entry) {
  const pairs = {
    ask:[['Requested by',entry.roles.asked_by],['Asked of',actionRecipients(entry)]],
    task:[['Assigned by',entry.roles.assigned_by?.length?entry.roles.assigned_by:entry.roles.task_assigned_by],['Assigned to',actionRecipients(entry)]],
    commitment:[['Assigned to',actionRecipients(entry)]],
    resource:[['Shared by',entry.roles.resource_shared_by]],
    knowledge:[['Shared by',entry.roles.reported_by]],
  }[entry.kind];
  if (entry.roles.resource_shared_with?.length) pairs.push(['Shared with',entry.roles.resource_shared_with]);
  if (entry.roles.completed_by?.length) pairs.push(['Completed by',entry.roles.completed_by]);
  return pairs;
}
function statusLabel(status) {
  return statusLabels[status]||findingLabels[status]||(status?status.charAt(0).toUpperCase()+status.slice(1):'');
}
function renderFinding(id,entry) {
  const item=el('li',undefined,'person-finding');
  const reviewed=askState(id,entry);
  const meta=el('p',undefined,'muted person-finding-meta');
  meta.textContent=[kinds[entry.kind],entry.date.slice(0,10),entry.channel].filter(Boolean).join(' · ');
  for(const tag of entry.hashtags||[])meta.append(' · #'+tag);
  if(ownerAssignment(entry))meta.append(' · ',ownerAssignment(entry));
  if(entry.brief)meta.append(' · Brief check-in');
  if(reviewed.routine)meta.append(' · Scheduling or logistics');
  if(reviewed.expired)meta.append(reviewed.confidence==='dated'?' · Past end date':' · Past estimated date');
  if(reviewed.status && !(entry.presentation?.[state.person] && ['resource','knowledge'].includes(entry.kind) && reviewed.status==='archived')) {
    const chip=el('span',statusLabel(reviewed.status)+(reviewed.expired&&reviewed.status==='open'?' · expired':''),
      'ask-status '+(reviewed.openNeed?'ask-status-open':reviewed.expired?'ask-status-expired':'ask-status-settled'));
    chip.title='Status from '+reviewed.statusFrom;
    meta.append(' · ',chip,el('span',' '+reviewed.statusFrom,'ask-status-from'));
  } else if(Object.hasOwn(findingLabels,entry.status)) {
    meta.append(' · '+findingLabels[entry.status]);
  }
  if(reviewed.through||reviewed.noExpiry) {
    const timing=reviewed.noExpiry?'No expiry ('+reviewed.throughFrom+')':
      'Through '+reviewed.through+' ('+reviewed.throughFrom+(reviewed.confidence?', '+reviewed.confidence:'')+')';
    meta.append(' · ',el('span',timing,'ask-timing'));
  }
  const title=el('h4');title.append(link(entry.title,entry.href));
  item.append(title,meta);
  for(const url of resourceLinks(entry))item.append(externalLink(entry.resourceTitles?.[url]||url,url));
  const roles=el('dl',undefined,'person-finding-roles');
  for (const [label,actors] of findingRoles(entry)) {
    if(!actors?.length)continue;
    const part=el('div');
    part.append(el('dt',label),el('dd',actors.map(a=>a.name).join(', ')));
    roles.append(part);
  }
  const extra=el('template');extra.className='source-annotations';
  extra.content.append(el('p',meta.textContent));
  if(roles.children.length)extra.content.append(roles);
  if(entry.body)extra.content.append(el('p',entry.body));
  if(entry.contextLine)item.insertBefore(el('p','From the conversation · '+entry.contextLine,'editorial-context'),meta);
  const evidence=el('span',undefined,'record-source');
  if(entry.evidence.length){
    if(entry.evidence.length>1)meta.append(' · '+entry.evidence.length+' messages');
    if(entry.sourceRef){
      const button=el('button','View source','source-link');button.type='button';
      button.dataset.sourceRef=entry.sourceRef;evidence.append(button);
    }else evidence.append(link('View source',entry.evidence[0].href));
    for(const [i,source] of entry.evidence.entries()){
      extra.content.append(link((i?'Supporting message':'Cited message')+' · '+source.date,source.href),' ');
    }
  }else evidence.append(link('Evidence in Findings',entry.href));
  meta.append(' · ',evidence);item.append(extra);
  {
    const editor=new URL(entry.href,location.href);
    editor.searchParams.set('edit',id);
    editor.searchParams.set('person',state.person);
    editor.searchParams.set('section',state.section);
    if(state.brief)editor.searchParams.set('brief','all');
    if(state.historyView)editor.searchParams.set('history','1');
    meta.append(' · ',link('Review status',editor.href));
  }
  return item;
}
function renderFindingList(person, section) {
  const panel=el('section',undefined,'person-findings');
  const items=sectionIds(person,section).map(id=>({id,entry:findingIndex.entries[id]})).filter(x=>x.entry);
  const heading=el('h3',sections[section]);heading.id='person-findings-heading';
  panel.setAttribute('aria-labelledby',heading.id);
  panel.append(heading);
  if(sectionHints[section])panel.append(el('p',sectionHints[section](person.name),'muted list-hint'));
  if(section==='knowledge'&&data.knowledgeScope)panel.append(el('p',data.knowledgeScope,'muted'));
  if(!items.length) {
    panel.append(el('p',emptyTexts[section](person.name),'muted'));
    if(section==='open' && sectionIds(person,'theirs').length)panel.append(link('Review their asks',route(person.person_id,'theirs')));
    return panel;
  }

  const controls=el('div',undefined,'person-finding-tools');
  const searchLabel=el('label','Search this list'),search=el('input');search.type='search';
  searchLabel.append(search);controls.append(searchLabel);
  const direction=el('select');
  if(section==='asks') {
    const label=el('label','Who was asked or assigned?');
    for(const [value,name] of [['','Everyone'],['owner','You'],['person',person.name],['unknown','Unrecorded']]) {
      const option=el('option',name);option.value=value;direction.append(option);
    }
    label.append(direction);controls.append(label);
  }
  const count=el('p',undefined,'muted');count.setAttribute('aria-live','polite');
  const list=el('ol',undefined,'person-finding-list');
  const more=el('button','Show more');more.type='button';
  const unlabeled=el('button');unlabeled.type='button';unlabeled.hidden=true;
  let includeUnlabeled=false;
  unlabeled.addEventListener('click',()=>{includeUnlabeled=!includeUnlabeled;filter();});
  const batchSize=25;
  let shown=[];
  let offset=0;
  function appendBatch() {
    const batch=shown.slice(offset,offset+batchSize).map(x=>renderFinding(x.id,x.entry));
    list.append(...batch);offset+=batch.length;
    count.textContent=shown.length?`${offset.toLocaleString()} of ${shown.length.toLocaleString()} items`:'No items match these filters.';
    more.hidden=offset===shown.length;
    return batch[0];
  }
  function filter() {
    const query=norm(search.value).trim();
    shown=items.filter(({entry})=>{
      const recipients=actionRecipients(entry);
      const matchesDirection=section!=='asks'||!direction.value|| (direction.value==='owner'?recipients.some(a=>a.owner):
        direction.value==='person'?recipients.some(a=>a.id===person.person_id):!recipients.length);
      const names=Object.values(entry.roles).flat().map(a=>a.name);
      return matchesDirection&&norm([entry.title,entry.body,entry.channel,...names].join(' ')).includes(query);
    });
    const generic=({entry})=>entry.presentation?.[person.person_id]==='archive' &&
      /^(?:Request concerning|Shared reference concerning|Offer concerning)\b/i.test(entry.title);
    const n=shown.filter(generic).length;
    unlabeled.hidden=!n;
    unlabeled.textContent=(includeUnlabeled?'Hide':'Show')+' '+n.toLocaleString()+' unlabeled records';
    unlabeled.setAttribute('aria-expanded',String(includeUnlabeled));
    if(!includeUnlabeled)shown=shown.filter(row=>!generic(row));
    offset=0;list.replaceChildren();appendBatch();
  }
  search.addEventListener('input',filter);
  direction.addEventListener('change',filter);
  more.addEventListener('click',()=>{
    const next=appendBatch();
    if(next) {next.tabIndex=-1;next.focus();}
  });
  panel.append(controls,count,list,more,unlabeled);filter();
  return panel;
}
function renderOverview(person,detail) {
  const panel=el('section',undefined,'person-overview');
  const heading=el('h3','Open needs');heading.id='person-overview-heading';
  panel.setAttribute('aria-labelledby',heading.id);
  panel.append(heading);
  const openIds=sectionIds(person,'open');
  if(!openIds.length) {
    panel.append(el('p','No confirmed open needs.','muted'));
  } else {
    const preview=el('ol',undefined,'overview-open');
    for(const id of openIds.slice(0,5)) {
      const entry=findingIndex.entries[id],reviewed=askState(id,entry);
      const li=el('li');
      li.append(link(entry.title,entry.href));
      const bits=[ownerAssignment(entry)||reviewed.statusFrom,reviewed.through?'through '+reviewed.through:reviewed.noExpiry?'no expiry':null].filter(Boolean);
      if(bits.length)li.append(el('span',' · '+bits.join(' · '),'muted'));
      preview.append(li);
    }
    panel.append(preview);
    if(openIds.length>5)panel.append(link(`See all ${openIds.length.toLocaleString()} open needs`,route(person.person_id,'open')));
  }
  const theirIds=sectionIds(person,'theirs');
  if(theirIds.length) {
    let decided=0;
    for(const id of theirIds)if(askState(id,findingIndex.entries[id]).status)decided++;
    const pending=theirIds.length-decided;
    if(pending && !theirIds.some(id=>findingIndex.entries[id].presentation?.[person.person_id]))panel.append(link(`Review their asks · ${pending.toLocaleString()} awaiting review`,route(person.person_id,'theirs')));
  }
  detail.append(panel);
  if(FOLIO) {
    const duo=el('div',undefined,'folio-duo');
    duo.append(folioPreview(person,'theirs','From them'),folioPreview(person,'forthem','For them'));
    detail.append(duo,folioTimeline(person));
  }
}
function folioPreview(person,section,label) {
  const box=el('section',undefined,'folio-preview');
  const ids=sectionIds(person,section);
  box.append(el('h4',`${label} · ${ids.length.toLocaleString()}`));
  if(!ids.length) {
    box.append(el('p',emptyTexts[section](person.name),'muted'));
    return box;
  }
  const list=el('ol');
  for(const id of ids.slice(0,4)) {
    const entry=findingIndex.entries[id];
    const li=el('li');
    li.append(link(entry.title,entry.href),el('span',' · '+entry.date.slice(0,10),'muted'));
    list.append(li);
  }
  box.append(list,link(`All ${ids.length.toLocaleString()} — ${sections[section]}`,route(person.person_id,section)));
  return box;
}
function folioTimeline(person) {
  const box=el('section',undefined,'folio-timeline');
  box.append(el('h4','Timeline of cited findings'));
  const ids=[...new Set([...sectionIds(person,'asks'),...sectionIds(person,'knowledge')])];
  const dated=ids.map(id=>findingIndex.entries[id]).filter(Boolean).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(!dated.length) {
    box.append(el('p','No dated findings recorded for this person.','muted'));
    return box;
  }
  const list=el('ol',undefined,'folio-timeline-list');
  for(const entry of dated.slice(0,12)) {
    const li=el('li');
    const status=askState(entry.decision_id,entry).status;
    const kind=entry.kind==='task'&&status==='open'?'Open to-do':kinds[entry.kind]||entry.kind;
    li.append(el('span',entry.date.slice(0,10),'folio-time'),el('span',kind,'folio-kind'));
    const content=el('span'),urls=resourceLinks(entry);
    content.append(urls.length===1?externalLink(entry.title,urls[0]):link(entry.title,entry.href));
    if(ownerAssignment(entry))content.append(el('small',' · '+ownerAssignment(entry),'muted'));
    if(urls.length===1&&entry.evidence.length)content.append(' · ',link('View source',entry.evidence[0].href));
    li.append(content);
    list.append(li);
  }
  box.append(list);
  if(dated.length>12)box.append(el('p',`Showing the 12 most recent of ${dated.length.toLocaleString()} dated findings. The full lists above cover everything.`,'muted'));
  return box;
}
function renderDetail() {
  const detail=$('person-detail'),person=people.get(state.person);detail.replaceChildren();detail.hidden=!person;
  document.title=person?[person.name,state.section==='overview'?'People':sections[state.section],'My Network'].join(' · '):
    (data.peopleTitle||'People · My Network');
  if(!person)return;
  detail.append(link('← All people',route('')),el('h2',person.name));
  const nav=el('nav',undefined,'person-sections');nav.setAttribute('aria-label','Person views');
  for(const [section,label] of Object.entries(sections)) {
    const tab=link(label,route(person.person_id,section));
    if(section!=='overview')tab.append(el('span',sectionIds(person,section).length.toLocaleString(),'person-tab-count'));
    if(section===state.section)tab.setAttribute('aria-current','page');
    nav.append(tab);
  }
  if(person.profile_href)nav.append(link('Full profile & chronology',person.profile_href));
  detail.append(nav,historyLink(person));
  if(state.section!=='overview') {
    detail.append(renderFindingList(person,state.section));
    return;
  }
  const facts=el('dl',undefined,'facts');
  const factsData=[['Channels',person.channels.join(' · ')||'Unrecorded'],['Findings',person.findings.toLocaleString()],['Cited sources',person.sources.toLocaleString()],['Conversations',person.conversations.toLocaleString()],['Latest contact',person.latest||'Unknown']];
  if(person.identityStatus)factsData.unshift(['Identity',person.identityStatus]);
  for(const endpoint of person.endpoints||[]) {
    factsData.unshift([endpoint.label,endpoint.value]);
  }
  for(const [name,value] of factsData) {const d=el('div');d.append(el('dt',name),el('dd',value));facts.append(d);}
  const identity=el('details',undefined,'profile-metadata');
  identity.append(el('summary','Contact & source details'),facts);
  detail.append(identity);
  if(person.roles.length)identity.append(el('p','Recorded roles · '+person.roles.join(', '),'muted'));
  const highlights=[...sectionIds(person,'knowledge'),...sectionIds(person,'asks')].map(id=>findingIndex.entries[id])
    .filter(e=>e.presentation?.[person.person_id]==='highlight').sort((a,b)=>b.date.localeCompare(a.date));
  if(highlights.length){
    const box=el('section',undefined,'profile-highlights');box.append(el('h3','Conversation highlights'));
    for(const entry of highlights){
      const article=el('article');article.append(el('h4',entry.title));
      if(entry.contextLine)article.append(el('p','From the conversation · '+entry.contextLine,'editorial-context'));
      const extra=el('template');extra.className='source-annotations';
      if(entry.body)extra.content.append(el('p',entry.body));
      extra.content.append(el('p',[entry.date.slice(0,10),entry.channel,statusLabel(askState(entry.decision_id,entry).status)].filter(Boolean).join(' · ')));
      for(const source of entry.evidence.slice(1))extra.content.append(link('Supporting message · '+source.date,source.href),' ');
      article.append(extra,el('time',[entry.date.slice(0,10),entry.channel,entry.evidence.length+' message'+(entry.evidence.length===1?'':'s')].filter(Boolean).join(' · ')));
      if(entry.evidence.length)article.append(' · ',link('View source',entry.evidence[0].href));
      box.append(article);
    }
    detail.append(box);
  }
  renderOverview(person,detail);
  const links=el('div',undefined,'detail-links');links.append(link('View this person’s findings','Review.html#person='+encodeURIComponent(person.person_id)));

  detail.append(links);
}
const contextCache = new Map();
function recentContext(person) {
  if(contextCache.has(person.person_id))return contextCache.get(person.person_id);
  const ids=[...sectionIds(person,'asks').slice(0,4),...sectionIds(person,'knowledge').slice(0,4)];
  const entries=ids.map(id=>findingIndex.entries[id]).filter(entry=>entry && entry.title &&
    !/^(?:request concerning|shared reference concerning|offer concerning|loading(?:\.|$)|https?:|[\w.-]+\.(?:com|org|net|ai|app)(?:$|\/))/i.test(entry.title));
  entries.sort((a,b)=>b.date.localeCompare(a.date));
  const result=entries[0] || null;
  contextCache.set(person.person_id,result);
  return result;
}
function addContext(container,person) {
  const entry=recentContext(person);
  if(!entry)return;
  const text=el('small',entry.title,'directory-context');
  text.title=entry.date.slice(0,10)+' · '+entry.title;
  container.append(text);
}
function personCard(person) {
  const card=el('article',undefined,'folio-card');
  const name=el('h3',undefined,'folio-card-name');name.append(link(person.name,route(person.person_id)));
  card.append(name);
  addContext(name,person);
  if(person.person_id===state.person)card.setAttribute('aria-current','true');
  const actions=el('div',undefined,'folio-row-actions');
  const asks=sectionIds(person,'theirs').length, open=sectionIds(person,'open').length;
  if(asks)actions.append(link(asks+' '+(asks===1?'ask':'asks'),route(person.person_id,'theirs')));
  if(open)actions.append(link(open+' open',route(person.person_id,'open')));
  if(person.latest)actions.append(el('time',person.latest));
  card.append(actions);
  return card;
}
function initializeFolio() {
  const main=$('main'),layout=el('div',undefined,'folio-layout');
  const directory=el('section',undefined,'folio-directory');
  directory.setAttribute('aria-label','Contact directory');
  directory.append(document.querySelector('.browse-controls'),$('count'),$('people-cards'),$('empty'));
  const workspace=el('div',undefined,'folio-workspace'),desk=el('section',undefined,'folio-desk');
  desk.id='folio-desk';workspace.append(desk,$('person-detail'));
  layout.append(directory,workspace);main.append(layout);
}
function renderDesk(rows) {
  const desk=$('folio-desk');desk.replaceChildren();desk.hidden=Boolean(state.person);
  if(desk.hidden)return;
  const buckets={open:[],pending:[]}, seen=new Set();
  for(const p of rows) {
    for(const id of new Set([...sectionIds(p,'open'),...sectionIds(p,'theirs')])) {
      if(seen.has(id))continue;
      seen.add(id);
      const e=findingIndex.entries[id],status=askState(id,e);
      if(status.openNeed)buckets.open.push({p,id,e});
      else if(!status.status && !status.expired && !status.routine && !(e.presentation?.[p.person_id] && e.answered))buckets.pending.push({p,id,e});
    }
  }
  for(const [key,title] of [['open','Open needs'],['pending','Asks to review']]) {
    const group=el('section',undefined,'folio-queue'),items=buckets[key].sort((a,b)=>(key==='pending' ? Number(b.e.specific)-Number(a.e.specific) : 0) || b.e.date.localeCompare(a.e.date));
    const head=el('h2',title);head.append(el('small',String(items.length)));group.append(head);
    if(!items.length)group.append(el('p',key==='open'?'No confirmed open needs for these people.':'No unreviewed asks for these people.','muted'));
    for(const {p,id,e} of items.slice(0,5)) {
      const row=el('article'),meta=el('div',undefined,'folio-queue-meta');
      const personLink=link(p.name,route(p.person_id,key==='open'?'open':'theirs'));
      if(key==='open' && e.kind!=='ask')personLink.prepend('Linked to ');
      meta.append(personLink,el('time',e.date.slice(0,10)));
      row.append(meta,link(e.title,e.href));
      if(e.evidence?.length)row.append(link('View source',e.evidence[0].href));
      group.append(row);
    }
    if(key==='open' && items.length)group.append(el('p',(items.length>5?'Showing five. ':'')+'Newest source messages first. Tagged to-dos stay open until updated.','muted'));
    else if(items.length>5)group.append(el('p','Showing five. Specific requests appear first.','muted'));
    desk.append(group);
  }
}
function historyLink(person){
  const group=el('div',undefined,'ask-history-toggle');
  group.setAttribute('role','group');group.setAttribute('aria-label','History visibility');
  const curated=person && ['asks','knowledge'].some(k=>findingIds(person,k).some(id=>
    ['history','archive'].includes(findingIndex.entries[id]?.presentation?.[person.person_id])));
  function checkbox(text,checked,change){
    const label=el('label'),input=el('input');input.type='checkbox';input.checked=Boolean(checked);
    input.addEventListener('change',()=>change(input.checked));
    label.append(input,el('span',text));group.append(label);
  }
  checkbox(curated?'Show full history':'Include coordination and past dates',state.historyView,
    checked=>{location.hash=route(state.person,state.section,checked);});
  checkbox('Include brief check-ins',state.brief,
    checked=>{state.brief=checked;location.hash=route(state.person,state.section);});
  return group;
}
function render() {
  const controls=document.querySelector('.browse-controls');
  controls.querySelector('.ask-history-toggle')?.remove();
  if(!state.person)controls.append(historyLink());
  document.body.classList.toggle('person-selected',Boolean(state.person));
  const rows=shownPeople(),body=$('people-rows');body.replaceChildren();
  const cards=$('people-cards');
  if(cards)cards.replaceChildren();
  for(const person of rows) {
    if(FOLIO) {
      if(cards)cards.append(personCard(person));
      continue;
    }
    const row=el('tr'),name=el('td');name.append(link(person.name,route(person.person_id)));
    addContext(name,person);
    if(person.endpoints?.length)name.append(el('small',person.channels.join(' · ')));
    row.append(name);
    for (const section of tableSections) {
      const count=sectionIds(person,section).length;
      const cell=el('td',undefined,'num person-count'+(section==='asks'||section==='knowledge'?' narrow-column':''));
      const target=link(count.toLocaleString(),route(person.person_id,section));
      target.setAttribute('aria-label',`${count} — ${sections[section].toLowerCase()} for ${person.name}`);
      if(section==='open'&&!count)target.className='zero-count';
      cell.append(target);row.append(cell);
    }
    const n=el('td',person.findings.toLocaleString(),'num optional-column');const sources=el('td',person.sources.toLocaleString(),'num optional-column');
    row.append(n,sources,el('td',person.channels.join(' + '),'optional-column'),el('td',person.latest||'Unknown','num narrow-column'));body.append(row);
  }
  if(cards)cards.hidden=!FOLIO||!rows.length;
  if(FOLIO)renderDesk(rows);
  $('count').textContent=rows.length.toLocaleString()+' of '+data.people.length.toLocaleString()+' people';
  $('empty').hidden=Boolean(rows.length);renderDetail();
}
const returnParam=new URLSearchParams(location.search).get('return');
if(returnParam&&/^Review\.html(?:#[^\r\n]*)?$/.test(returnParam)){$('return-review').href=returnParam;$('return-review').hidden=false;}
for(const channel of data.channels){const option=el('option',channel);option.value=channel;$('channel').append(option);}
for(const key of ['q','sort','channel'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;try{history.replaceState(history.state,'',route(state.person,state.section));}catch{}render();});
$('clear').addEventListener('click',()=>{state.q='';state.sort=defaultSort;state.channel='';for(const k of ['q','sort','channel'])$(k).value=state[k];try{history.replaceState(history.state,'',route(state.person,state.section));}catch{}render();$('q').focus();});
window.addEventListener('hashchange',()=>{restore();render();if(state.person){$('person-detail').focus({preventScroll:true});$('person-detail').scrollIntoView({block:'start'});}});
window.addEventListener('storage',e=>{if(!e.key||e.key===EDITS_KEY){if(loadEdits())render();}});
window.addEventListener('pageshow',()=>{if(loadEdits())render();});
window.addEventListener('focus',()=>{if(loadEdits())render();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&loadEdits())render();});
if(FOLIO){initializeFolio();const scroll=document.querySelector('.table-scroll');if(scroll)scroll.hidden=true;}
window.addEventListener('entry-status-updated',()=>{sectionCache.clear();contextCache.clear();render();});
loadEdits();restore();render();if(state.person)$('person-detail').scrollIntoView({block:'start'});
