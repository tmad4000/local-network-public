'use strict';
const $ = id => document.getElementById(id);
const data = JSON.parse($('browse-data').textContent);
const people = new Map(data.people.map(p => [p.person_id,p]));
const findingIndex = data.findings || {entries:{},byPerson:{}};
const sections = {overview:'Overview', asks:'Asks & to-dos', knowledge:'Shared knowledge'};
const kinds = {ask:'Ask',task:'To-do',commitment:'To-do',knowledge:'Knowledge',resource:'Resource'};
const findingLabels = {
  open:'Open', closed:'Closed', deferred:'Deferred', reported_complete:'Reported complete',
  provisional:'Provisional', historical_outcome_unverified:'Not confirmed',
};
const pageSize = 50;
const state = {q:'',sort:'contact',channel:'',relationship:'all',coverage:'all',person:'',section:'overview',page:1};
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,className) { const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n; }
function link(text,href) {const a=el('a',text);a.href=href;return a;}
function route(person=state.person,section='overview') {const p=new URLSearchParams({q:state.q,sort:state.sort,channel:state.channel});if(state.tag==='vip')p.set('tag','vip');if(state.relationship!=='all')p.set('relationship',state.relationship);if(state.coverage!=='all')p.set('coverage',state.coverage);if(person){p.set('person',person);if(section!=='overview')p.set('section',section);}return '#'+p;}
function restore() {const p=new URLSearchParams(location.hash.slice(1));state.tag=p.get('tag')==='vip'?'vip':'';state.q=(p.get('q')||'').slice(0,1000);state.sort=['contact','name','asks','knowledge','offers','introductions','findings','latest'].includes(p.get('sort'))?p.get('sort'):'contact';state.channel=data.channels.includes(p.get('channel'))?p.get('channel'):'';state.relationship=['close','weak','unassessed'].includes(p.get('relationship'))?p.get('relationship'):'all';state.coverage=['with','without','unidentified'].includes(p.get('coverage'))?p.get('coverage'):'all';state.person=people.has(p.get('person'))?p.get('person'):'';state.section=state.person&&Object.hasOwn(sections,p.get('section'))?p.get('section'):'overview';state.page=1;for(const k of ['q','sort','channel','relationship','coverage'])$(k).value=state[k];}
function matchesAssessment(person) {
  if(state.relationship==='all')return true;
  if(state.relationship==='unassessed')return person.person_id!=='self'&&!person.relationship_strength;
  return person.relationship_strength===state.relationship;
}
function findingIds(person,section) {
  const ids=findingIndex.byPerson[person.person_id]?.[section] || [];
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  return ids.filter(id=>!findingIndex.entries[id].likelyThrough||findingIndex.entries[id].likelyThrough>=today);
}
function shownPeople() {
  const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);
  return data.people.filter(p=>terms.every(t=>norm(p.name).includes(t))&&(!state.channel||p.channels.includes(state.channel))).sort((a,b)=>state.sort==='findings'?b.findings-a.findings||a.name.localeCompare(b.name):state.sort==='latest'?b.latest.localeCompare(a.latest)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
}
function actionRecipients(entry) {
  return entry.roles[entry.kind==='ask'?'asked_of':'assigned_to'] || [];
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
function renderFinding(entry) {
  const item=el('li',undefined,'person-finding');
  const status=Object.hasOwn(findingLabels,entry.status)?findingLabels[entry.status]:'';
  const meta=[kinds[entry.kind],entry.date.slice(0,10),entry.channel,status].filter(Boolean);
  const title=el('h4');title.append(link(entry.title,entry.href));
  item.append(el('p',meta.join(' · '),'muted person-finding-meta'),title);
  const roles=el('dl',undefined,'person-finding-roles');
  for (const [label,actors] of findingRoles(entry)) {
    const part=el('div');
    part.append(el('dt',label),el('dd',actors?.map(a=>a.name).join(', ')||'Unrecorded'));
    roles.append(part);
  }
  item.append(roles);
  if(entry.body&&entry.body!==entry.title)item.append(el('p',entry.body,'person-finding-body'));
  const evidence=el('div',undefined,'person-evidence');
  if (!entry.evidence.length) evidence.append(link('Evidence in Findings',entry.href));
  for (const source of entry.evidence) {
    evidence.append(link(['Source turn',source.channel,source.date].filter(Boolean).join(' · '),source.href));
  }
  item.append(evidence);
  return item;
}
function renderFindingList(person, section) {
  const panel=el('section',undefined,'person-findings');
  const entries=findingIds(person,section).map(id=>findingIndex.entries[id]);
  const heading=el('h3',sections[section]);heading.id='person-findings-heading';
  panel.setAttribute('aria-labelledby',heading.id);
  panel.append(heading);
  if(section==='knowledge'&&data.knowledgeScope)panel.append(el('p',data.knowledgeScope,'muted'));
  if(!entries.length) {
    panel.append(el('p',section==='asks'?'No asks or to-dos recorded for this person.':'No shared knowledge recorded for this person.','muted'));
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
  const batchSize=25;
  let shown=[];
  let offset=0;
  function appendBatch() {
    const batch=shown.slice(offset,offset+batchSize).map(renderFinding);
    list.append(...batch);offset+=batch.length;
    count.textContent=shown.length?`${offset.toLocaleString()} of ${shown.length.toLocaleString()} items`:'No items match these filters.';
    more.hidden=offset===shown.length;
    return batch[0];
  }
  function filter() {
    const query=norm(search.value).trim();
    shown=entries.filter(entry=>{
      const recipients=actionRecipients(entry);
      const matchesDirection=!direction.value|| (direction.value==='owner'?recipients.some(a=>a.owner):
        direction.value==='person'?recipients.some(a=>a.id===person.person_id):!recipients.length);
      const names=Object.values(entry.roles).flat().map(a=>a.name);
      return matchesDirection&&norm([entry.title,entry.body,entry.channel,...names].join(' ')).includes(query);
    });
    offset=0;list.replaceChildren();appendBatch();
  }
  search.addEventListener('input',filter);
  direction.addEventListener('change',filter);
  more.addEventListener('click',()=>{
    const next=appendBatch();
    if(next) {next.tabIndex=-1;next.focus();}
  });
  panel.append(controls,count,list,more);filter();
  return panel;
}
function matchesCoverage(p) {
  return state.coverage==='all'||(state.coverage==='with'?p.findings>0:state.coverage==='without'?!p.findings:p.identity!=='identified');
}
function shownPeople() {
  const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);
  const number={asks:p=>findingIds(p,'asks').length,knowledge:p=>findingIds(p,'knowledge').length,
    offers:p=>p.offers||0,introductions:p=>p.introductions||0,findings:p=>p.findings}[state.sort];
  const date={contact:'contact_at',latest:'latest'}[state.sort];
  return data.people.filter(p=>(state.tag!=='vip'||window.MyNetworkVip?.has(p.person_id))&&matchesAssessment(p)&&matchesCoverage(p)&&
    terms.every(t=>norm(p.name).includes(t))&&(!state.channel||p.channels.includes(state.channel)))
    .sort((a,b)=>(number?number(b)-number(a):date?(b[date]||'').localeCompare(a[date]||''):0)||a.name.localeCompare(b.name));
}
function renderDetail() {
  const detail=$('person-detail'),person=people.get(state.person);detail.replaceChildren();detail.hidden=!person;
  document.title=person?[person.name,state.section==='overview'?'People':sections[state.section],'My Network'].join(' · '):
    (data.peopleTitle||'People · My Network');
  if(!person)return;
  detail.append(link('← Back to the people table',route('')),el('h2',person.name));
  const nav=el('nav',undefined,'person-sections');nav.setAttribute('aria-label','Person views');
  for(const [section,label] of Object.entries(sections)) {
    const tab=link(label,route(person.person_id,section));
    if(section!=='overview')tab.append(el('span',findingIds(person,section).length.toLocaleString(),'person-tab-count'));
    if(section===state.section)tab.setAttribute('aria-current','page');
    nav.append(tab);
  }
  detail.append(nav);
  if(state.section!=='overview') {
    detail.append(renderFindingList(person,state.section));
    return;
  }
  const facts=el('dl',undefined,'facts');
  const factsData=[['Channels',person.channels.join(' · ')||'Unrecorded'],['Findings',person.findings.toLocaleString()],['Cited sources',person.sources.toLocaleString()],['Conversations',person.conversations.toLocaleString()],['Latest cited evidence',person.latest||'Unknown']];
  if(person.identityStatus)factsData.unshift(['Identity',person.identityStatus]);
  for(const endpoint of person.endpoints||[]) {
    factsData.unshift([endpoint.label,endpoint.value]);
  }
  for(const [name,value] of factsData) {const d=el('div');d.append(el('dt',name),el('dd',value));facts.append(d);}
  detail.append(facts,el('p','These counts cover recorded roles or authorship in the classic findings snapshot. They do not represent the person’s complete history.','muted'));
  if(person.roles.length)detail.append(el('p','Recorded roles · '+person.roles.join(', '),'muted'));
  const links=el('div',undefined,'detail-links');links.append(link('View this person’s findings','Review.html#person='+encodeURIComponent(person.person_id)));
  if(person.profile_href)links.append(link('Open full profile',person.profile_href));
  detail.append(links);
}
// A preview on hover or keyboard focus. Touch goes straight to the profile.
let previewTimer;
function hidePreview() {clearTimeout(previewTimer);$('person-preview').hidden=true;}
function scheduleHide() {clearTimeout(previewTimer);previewTimer=setTimeout(hidePreview,180);}
function tieLabel(person) {return {close:'Close tie',weak:'Weak tie'}[person.relationship_strength]||'Tie not assessed';}
function showPreview(person,anchor) {
  clearTimeout(previewTimer);
  const card=$('person-preview');
  const facts=el('dl');
  for(const [label,value] of [['Last communication',person.contact_label||'Not recorded'],['Tie',tieLabel(person)],
    ['Asks & to-dos',findingIds(person,'asks').length],['Shared knowledge',findingIds(person,'knowledge').length]]) {
    const row=el('div');row.append(el('dt',label),el('dd',String(value)));facts.append(row);
  }
  card.replaceChildren(el('strong',person.name),facts);
  const newest=findingIndex.entries[findingIds(person,'asks')[0]];
  if(newest)card.append(el('p','Latest ask or to-do: '+newest.title));
  const links=el('p');
  links.append(link('Asks & to-dos',route(person.person_id,'asks')),document.createTextNode(' · '),link('Quick details',route(person.person_id)));
  card.append(links);card.hidden=false;
  const at=anchor.getBoundingClientRect(),size=card.getBoundingClientRect();
  card.style.left=Math.max(8,Math.min(at.left,innerWidth-size.width-8))+'px';
  const below=at.bottom+4;
  card.style.top=Math.max(8,below+size.height>innerHeight&&at.top>size.height?at.top-size.height-4:below)+'px';
}
function nameLink(person) {
  const name=link(person.name,person.profile_href||route(person.person_id));
  name.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){clearTimeout(previewTimer);previewTimer=setTimeout(()=>showPreview(person,name),250);}});
  name.addEventListener('pointerleave',scheduleHide);
  name.addEventListener('focus',()=>showPreview(person,name));
  name.addEventListener('blur',scheduleHide);
  return name;
}
function renderPages(total) {
  const pages=Math.max(1,Math.ceil(total/pageSize)),nav=$('people-pages');
  state.page=Math.min(state.page,pages);nav.replaceChildren();nav.hidden=pages===1;
  if(nav.hidden)return;
  for(const [label,page] of [['Previous',state.page-1],['Next',state.page+1]]) {
    const button=el('button',label);button.type='button';button.disabled=page<1||page>pages;
    button.addEventListener('click',()=>{state.page=page;render();});nav.append(button);
  }
  nav.append(el('span','Page '+state.page+' of '+pages));
}
function render() {
 if(window.MyNetworkVip)window.MyNetworkVip.sync(state.tag);
  const rows=shownPeople(),body=$('people-rows');body.replaceChildren();
  hidePreview();renderPages(rows.length);
  for(const person of rows.slice((state.page-1)*pageSize,state.page*pageSize)) {
    const row=el('tr'),name=el('td');name.append(nameLink(person));
    const n=el('td',person.findings.toLocaleString(),'num');const sources=el('td',person.sources.toLocaleString(),'num optional-column');
    if(window.MyNetworkVip?.has(person.person_id))name.append(el('small','VIP'));if(person.relationship_strength){
      const assessment=el('small',person.relationship_strength==='close'?'Close tie':'Weak tie');
      assessment.title='Owner assessment'+(person.relationship_as_of?' · '+person.relationship_as_of:'');
      name.append(assessment);
    }
    row.append(name,el('td',person.contact_label||'—'));
    for(const section of ['asks','knowledge']) {
      const count=findingIds(person,section).length,cell=el('td',undefined,'num person-count');
      const target=link(count.toLocaleString(),route(person.person_id,section));
      target.setAttribute('aria-label',`${count} ${sections[section].toLowerCase()} for ${person.name}`);
      cell.append(target);row.append(cell);
    }
    for(const category of ['offers','introductions']) {
      const cell=el('td',undefined,'num person-count optional-column'),count=person[category]||0;
      const target=link(count.toLocaleString(),'Review.html#'+new URLSearchParams({person:person.person_id,category}));
      target.setAttribute('aria-label',`${count} ${category} for ${person.name}`);
      cell.append(target);row.append(cell);
    }
    row.append(n,sources,el('td',person.channels.join(' + '),'optional-column'),el('td',person.latest||'Unknown','num'));body.append(row);
  }
  $('count').textContent=rows.length.toLocaleString()+' of '+data.people.length.toLocaleString()+' people';
  $('empty').hidden=Boolean(rows.length);
}
const returnParam=new URLSearchParams(location.search).get('return');
if(returnParam&&/^Review\.html(?:#[^\r\n]*)?$/.test(returnParam)){$('return-review').href=returnParam;$('return-review').hidden=false;}
for(const channel of data.channels){const option=el('option',channel);option.value=channel;$('channel').append(option);}
for(const key of ['q','sort','channel','relationship','coverage'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;state.page=1;try{history.replaceState(history.state,'',route(state.person,state.section));}catch{}render();});
for(const [event,action] of [['pointerenter',()=>clearTimeout(previewTimer)],['pointerleave',scheduleHide],['focusin',()=>clearTimeout(previewTimer)],['focusout',scheduleHide]])$('person-preview').addEventListener(event,action);
window.addEventListener('scroll',hidePreview,{passive:true});
window.addEventListener('keydown',event=>{if(event.key==='Escape')hidePreview();});
$('clear').addEventListener('click',()=>{state.tag='';state.q='';state.sort='contact';state.channel='';state.relationship='all';state.coverage='all';state.page=1;for(const k of ['q','sort','channel','relationship','coverage'])$(k).value=state[k];try{history.replaceState(history.state,'',route());}catch{}render();$('q').focus();});
window.addEventListener('hashchange',()=>{restore();render();renderDetail();if(state.person){$('person-detail').focus({preventScroll:true});$('person-detail').scrollIntoView({block:'start'});}});
restore();render();renderDetail();if(state.person)$('person-detail').scrollIntoView({block:'start'});

window.addEventListener('my-network-vip-updated',()=>render());
window.addEventListener('my-network-vip-filter',event=>{
 state.tag=event.detail;state.page=1;
 try {history.replaceState(history.state,'',route(''));}catch{}
 render();
});
