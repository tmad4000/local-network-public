(()=>{'use strict';
const $=id=>document.getElementById(id),data=JSON.parse($('profile-page-data').textContent);
const size=50,sourceSize=50,state={query:'',category:'all',asker:'all',page:1,sourceQuery:'',sourcePage:1},sources=new Map(data.sources.map(s=>[s.source_id,s]));
const kinds={all:'All',ask:'Asks',task:'Tasks',resource:'Resources',offer:'Offers',connection:'Introductions',knowledge:'Knowledge',other:'Other'};
const roleNames={asked_by:'Requested by',asked_of:'Requested of',assigned_by:'Assigned by',assigned_to:'Assigned to',accepted_by:'Accepted by',completed_by:'Completed by',beneficiary:'For',intended_recipient:'Intended for',resource_shared_by:'Shared by',resource_shared_with:'Shared with',offer_made_by:'Offered by',offer_to:'Offered to',introduced_by:'Introduced by',introduced_to:'Introduced to',introduced_person:'Person introduced'};
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const search=new Map(data.findings.map(f=>[f.canonical_id,norm([f.title,f.body,f.kind,f.status_summary,...Object.entries(f.roles||{}).flatMap(([key,actors])=>[roleNames[key]||key,...actors.map(r=>r.label||'')])].join(' '))]));
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function link(text,href){const n=el('a',text);n.href=href;return n;}
function actor(a,returnHash=route()){const id=a.actor_id,label=a.label||a.name||(id==='self'?'Demo Owner':'Unspecified person');return id&&data.people?.[id]?link(label,encodeURIComponent(id)+'.html?return='+encodeURIComponent('wiki/'+data.person_id+'.html'+returnHash)):el('span',label);}
function actorsLine(label,actors){const row=el('span',undefined,'recorded-role');row.append(el('span',label+' ','role-label'));actors.forEach((a,i)=>{if(i)row.append(document.createTextNode(', '));row.append(actor(a));});return row;}
function route(page=state.page){const p=new URLSearchParams({q:state.query,page:String(page)});if(state.category!=='all')p.set('category',state.category);if(state.category==='ask'&&state.asker!=='all')p.set('asker',state.asker);return '#findings?'+p;}
function askBucket(f){const ids=(f.roles?.asked_by||[]).map(a=>a.actor_id);const mine=ids.includes('self'),theirs=data.person_id&&ids.includes(data.person_id);return mine&&theirs?'both':mine?'mine':theirs?'theirs':'other';}
function categoryMatch(f,category){return category==='all'||(category==='other'?!Object.keys(kinds).includes(f.kind):f.kind===category);}
function results(){const words=norm(state.query).trim().split(/\s+/).filter(Boolean);return data.findings.filter(f=>words.every(w=>search.get(f.canonical_id).includes(w))&&categoryMatch(f,state.category)&&(state.category!=='ask'||state.asker==='all'||askBucket(f)===state.asker));}
function windowFor(total,page,perPage){const pages=Math.max(1,Math.ceil(total/perPage)),current=Math.min(pages,Math.max(1,Number.isFinite(page)?Math.floor(page):1));return {page:current,pages,start:(current-1)*perPage,end:Math.min(current*perPage,total)};}
function pager(target,total,position,perPage,navigate){
 target.replaceChildren();const w=windowFor(total,position,perPage);target.hidden=w.pages===1;if(target.hidden)return w;target.append(el('span',`${w.start+1}–${w.end} of ${total}`,'paging-range'));
 function button(label,page,disabled=false){const b=el('button',label);b.type='button';b.disabled=disabled;if(page===w.page&&/^\d+$/.test(label))b.setAttribute('aria-current','page');b.addEventListener('click',()=>navigate(page));target.append(b);}
 button('First',1,w.page===1);button('Previous',w.page-1,w.page===1);
 const pages=new Set([1,w.pages]);for(let i=Math.max(1,w.page-2);i<=Math.min(w.pages,w.page+2);i++)pages.add(i);
 let previous=0;for(const page of [...pages].sort((a,b)=>a-b)){if(previous&&page>previous+1)target.append(el('span','…'));button(String(page),page);previous=page;}
 button('Next',w.page+1,w.page===w.pages);button('Last',w.pages,w.page===w.pages);return w;
}
function sourceLabel(sid){const s=sources.get(sid)||{},channel=sid.startsWith('whatsapp:')?'WhatsApp':sid.startsWith('imessage:')?'iMessage':sid.startsWith('sms:')?'SMS':'Source';return channel+' · '+(s.date||'Date unknown').slice(0,10);}
function citations(refs){const details=el('details',undefined,'finding-citations');details.append(el('summary',refs.length+' '+(refs.length===1?'source':'sources')+(refs.length?' · '+sourceLabel(refs[0]):'')));const list=el('ul');for(const [i,sid]of refs.entries()){const row=el('li');row.append(link((i+1)+'. '+sourceLabel(sid),'#source-'+encodeURIComponent(sid)));list.append(row);}details.append(list);return details;}
function findingCard(f){
 const card=el('article',undefined,'card finding-card');card.id=f.canonical_id;
 const top=el('div',undefined,'task-status-row');top.append(el('small',[(f.source_created_at||'Date unknown').slice(0,10),kinds[f.kind]||f.kind].join(' · '),'finding-meta'));
 if(['ask','task','commitment'].includes(f.kind)||(['offer','connection'].includes(f.kind)&&f.roles?.accepted_by?.length)){const slot=el('div',undefined,'task-status-slot');slot.setAttribute('data-task-id',f.canonical_id);slot.setAttribute('data-task-title',f.title);top.append(slot);}
 card.append(top,el('h3',f.title));
 if(['ask','task','commitment'].includes(f.kind))card.append(el('p','Source outcome: '+(f.status_summary||f.evidence_status||'Not recorded').replaceAll('_',' '),'task-source-outcome'));
 const roles=el('div',undefined,'finding-roles');for(const [key,actors]of Object.entries(f.roles||{}))if(actors.length)roles.append(actorsLine(roleNames[key]||key.replaceAll('_',' '),actors));
 const primary={ask:'asked_by',task:'assigned_to',resource:'resource_shared_by',offer:'offer_made_by',connection:'introduced_by'}[f.kind];if(primary&&!f.roles?.[primary]?.length)roles.append(el('span',({ask:'Requester',task:'Assignee',resource:'Sharer',offer:'Offerer',connection:'Introducer'}[f.kind])+' not recorded','muted'));
 if(roles.children.length)card.append(roles);card.append(el('p',f.body,'finding-body'));
 const extra=el('details',undefined,'finding-record');extra.append(el('summary','Evidence details'));const fields=el('dl');
 function field(label,value){if(value!==undefined&&value!==null&&value!=='')fields.append(el('dt',label),el('dd',String(value)));}
 field('Recorded status',f.status_summary?f.status_summary.replaceAll('_',' '):'Status not recorded');if(f.evidence_status!==f.status_summary)field('Evidence assessment',f.evidence_status?.replaceAll('_',' '));field('Current obligation',f.current_obligation_verified===true?'Verified in this snapshot':'Not established by this snapshot');field('Evidence date basis',f.source_date_basis?.replaceAll('_',' '));field('Latest supporting evidence',f.last_evidence_at);field('Finding ID',f.canonical_id);extra.append(fields);if(f.source_author)extra.append(actorsLine('Primary source author',[f.source_author]));
 card.append(citations(f.source_ids),extra);return card;
}
function saveRoute(){try{history.replaceState(history.state,'',route());}catch{}}
function setFilter(category,asker='all'){state.category=category;state.asker=asker;state.page=1;saveRoute();renderFindings();}
function filterButton(label,key,count,current,fn){const b=el('button');b.type='button';b.setAttribute('aria-pressed',String(current));b.setAttribute('data-filter',key);b.append(el('span',label),el('span',String(count),'filter-count'));b.addEventListener('click',fn);return b;}
function renderFilters(){
 const group=$('profile-kind-filters');group.replaceChildren();for(const [key,label]of Object.entries(kinds)){const count=data.findings.filter(f=>categoryMatch(f,key)).length;if(count||key==='all'||key===state.category)group.append(filterButton(label,key,count,key===state.category,()=>setFilter(key)));}
 const asks=$('profile-ask-filters');asks.replaceChildren();asks.hidden=state.category!=='ask';if(asks.hidden)return;
 const labels={all:'All asks',mine:'My asks',theirs:'Their asks',both:'Joint asks',other:'Other / unspecified'};
 for(const [key,label]of Object.entries(labels)){const count=data.findings.filter(f=>f.kind==='ask'&&(key==='all'||askBucket(f)===key)).length;if(key==='both'&&!count)continue;asks.append(filterButton(label,key,count,key===state.asker,()=>setFilter('ask',key)));}
}
function navigate(page){location.hash=route(page);}
function renderFindings(){
 const found=results(),w=windowFor(found.length,state.page,size);state.page=w.page;renderFilters();
 $('profile-findings-results').replaceChildren(...found.slice(w.start,w.end).map(findingCard));
 if(!found.length)$('profile-findings-results').append(el('p','No findings match these filters. Clear the search or choose All.','muted'));
 $('profile-findings-count').textContent=found.length+' of '+data.findings.length+' findings'+(state.category==='all'?'':' · '+kinds[state.category])+(found.length>size?' · '+size+' per page':'');
 $('profile-filter-note').textContent=state.category==='ask'?'My asks are requests from the demo owner. Their asks are requests from '+data.person_name+'. Other or unspecified askers remain separate.':'Roles and status describe the cited evidence; they do not establish a current obligation.';
 for(const id of ['profile-pager-top','profile-pager-bottom'])pager($(id),found.length,state.page,size,navigate);
 $('profile-findings-query').value=state.query;
}
function sourceEntry(source){
 const card=el('article',undefined,'profile-source-card');card.id='source-'+source.source_id;card.tabIndex=-1;
 card.append(el('h3',sourceLabel(source.source_id)),el('p',[source.date,source.direction].filter(Boolean).join(' · ')));
 const authors=data.source_authors?.[source.source_id]||[];if(authors.length)card.append(actorsLine('Source author',authors));
 for(const excerpt of source.reviewed_excerpts||[])card.append(el('p',excerpt.text,'source-excerpt'));
 const detail=el('details',undefined,'source-record');detail.append(el('summary','Source record and location'));
 let locator=source.source_file||'';if(source.line!=null)locator+=' · line '+source.line;if(source.page!=null)locator+=' · page '+source.page;
 if(source.item_on_page!=null)locator+=' · item '+source.item_on_page;
 detail.append(el('p',source.source_id,'source-locator'),el('p',locator,'source-locator'));
 if(source.source_record_id!=null)detail.append(el('p','Record · '+source.source_record_id,'muted'));card.append(detail);
 card.append(link('Back to these findings',route()));return card;
}
function showSource(id,scroll=true){
 const source=sources.get(id),target=$('profile-source-detail');target.replaceChildren();
 if(!source){target.append(el('p','That source is not available in this profile.','muted'));return false;}
 const entry=sourceEntry(source);target.append(entry);if(scroll){entry.focus({preventScroll:true});entry.scrollIntoView({block:'start'});}return true;
}
function renderSourcePicker(){
 const words=norm(state.sourceQuery).trim().split(/\s+/).filter(Boolean);
 const rows=data.sources.filter(s=>words.every(w=>norm([s.source_id,s.date,s.direction,...(data.source_authors?.[s.source_id]||[]).map(a=>a.name||a.label)].join(' ')).includes(w)));
 const w=windowFor(rows.length,state.sourcePage,sourceSize);state.sourcePage=w.page;
 const list=$('profile-source-list');list.replaceChildren();
 for(const source of rows.slice(w.start,w.end)){const row=el('li');row.append(link(sourceLabel(source.source_id),'#source-'+encodeURIComponent(source.source_id)),el('small',' · '+(source.direction||'')));list.append(row);}
 if(!rows.length)list.append(el('li','No citations match this search.'));
 pager($('profile-source-pages'),rows.length,state.sourcePage,sourceSize,page=>{state.sourcePage=page;renderSourcePicker();});
}
function readRoute(scroll=false){
 const fragment=location.hash.slice(1);
 if(!fragment){state.query='';state.category='all';state.asker='all';state.page=1;renderFindings();return;}
 if(fragment.startsWith('relations?')){const p=new URLSearchParams(fragment.slice(10));relationState.category=Object.hasOwn(relationGroups,p.get('category'))?p.get('category'):'people';relationState.view=p.get('view')==='interactions'?'interactions':'connections';relationState.query=(p.get('q')||'').slice(0,1000);relationState.page=Number(p.get('page'))||1;renderRelations();if(scroll)$('relations').scrollIntoView({block:'start'});return;}
 if(fragment==='findings'){$('findings').open=true;return;}
 if(fragment.startsWith('findings?')){$('findings').open=true;const p=new URLSearchParams(fragment.slice(9));state.query=(p.get('q')||'').slice(0,2000);state.category=Object.hasOwn(kinds,p.get('category'))?p.get('category'):'all';state.asker=['mine','theirs','both','other'].includes(p.get('asker'))?p.get('asker'):'all';state.page=Number(p.get('page'))||1;renderFindings();if(scroll)$('findings').scrollIntoView({block:'start'});return;}
 let target;try{target=decodeURIComponent(fragment);}catch{return;}
 if(target.startsWith('source-')){showSource(target.slice(7),scroll);return;}
 const index=data.findings.findIndex(f=>f.canonical_id===target);
 if(index>=0){$('findings').open=true;state.query='';state.category='all';state.asker='all';state.page=Math.floor(index/size)+1;renderFindings();if(scroll)$(target)?.scrollIntoView({block:'start'});}
}
const relationGroups={people:'People',projects:'Projects & ideas',institutions:'Institutions'};
const relationState={category:'people',query:'',page:1,view:'connections'};
function relationRoute(page=relationState.page){return '#relations?'+new URLSearchParams({category:relationState.category,view:relationState.view,q:relationState.query,page:String(page)});}
function connectedEntities(rows){
 const grouped=new Map();
 for(const r of rows){const id=r.from===data.person_id?r.to:r.from;if(id===data.person_id)continue;
 if(!grouped.has(id))grouped.set(id,{id,from:data.person_id,to:id,from_label:data.person_name,to_label:r.from===data.person_id?r.to_label:r.from_label,type:'',date:'',first_date:'',source_ids:[],finding_ids:[],finding_titles:{},types:new Set(),directions:new Set(),count:0});
 const a=grouped.get(id);a.count++;a.types.add(r.type.replaceAll('_',' '));a.directions.add(r.from===data.person_id?'outgoing':'incoming');
 if(r.date){a.date=a.date>r.date?a.date:r.date;a.first_date=!a.first_date||r.date<a.first_date?r.date:a.first_date;}
 a.source_ids=[...new Set([...a.source_ids,...r.source_ids])];a.finding_ids=[...new Set([...a.finding_ids,...r.finding_ids])];Object.assign(a.finding_titles,r.finding_titles);if(r.project_id){a.project_id=r.project_id;a.project_label=r.project_label;}
 }
 return [...grouped.values()].map(a=>({...a,type:[...a.types].join(', ')})).sort((a,b)=>(a.id==='self')-(b.id==='self')||a.to_label.localeCompare(b.to_label));
}
function renderRelations(){
 const groups=data.relations||{people:[],projects:[],institutions:[]},tabs=$('profile-relation-filters');tabs.replaceChildren();const views=el('div',undefined,'relation-view-tabs'),categories=el('div',undefined,'relation-category-tabs');views.setAttribute('role','group');views.setAttribute('aria-label','Connections or interaction history');categories.setAttribute('role','group');categories.setAttribute('aria-label','Entity category');tabs.append(views,categories);
 for(const view of ['connections','interactions'])views.append(filterButton(view==='connections'?'Connections':'Interactions',view,view==='connections'?connectedEntities(groups[relationState.category]||[]).length:(groups[relationState.category]||[]).length,view===relationState.view,()=>{relationState.view=view;relationState.page=1;location.hash=relationRoute();}));
 for(const [key,label]of Object.entries(relationGroups))categories.append(filterButton(label,key,(relationState.view==='connections'?connectedEntities(groups[key]||[]):groups[key]||[]).length,key===relationState.category,()=>{relationState.category=key;relationState.page=1;location.hash=relationRoute();}));
 const words=norm(relationState.query).trim().split(/\s+/).filter(Boolean),all=relationState.view==='connections'?connectedEntities(groups[relationState.category]||[]):groups[relationState.category]||[],rows=all.filter(r=>words.every(w=>norm([r.from_label,r.to_label,r.type,r.date,...Object.values(r.finding_titles||{})].join(' ')).includes(w)));
 const w=windowFor(rows.length,relationState.page,25);relationState.page=w.page;const target=$('profile-relations-results');target.replaceChildren();
 for(const r of rows.slice(w.start,w.end)){
  const card=el('article',undefined,'profile-relation-card'),line=el('p');card.setAttribute('data-relation',r.id);if(relationState.view==='connections'){line.append(actor({actor_id:r.to,label:r.to_label},relationRoute()),el('small',r.id==='self'?' · Shared activity with you':''));card.append(line,el('p',r.type+' · '+[...r.directions].join(' / ')),el('small',r.count+' recorded interactions · '+(r.first_date||'').slice(0,10)+' – '+(r.date||'').slice(0,10)));}else {line.append(actor({actor_id:r.from,label:r.from_label},relationRoute()),el('span',' → '+r.type.replaceAll('_',' ')+' → '),actor({actor_id:r.to,label:r.to_label},relationRoute()));card.append(line,el('small',(r.date||'Date not recorded').slice(0,10)+' · '+r.source_ids.length+' source records'));}
  if(r.project_id)card.append(link('Open project / idea','../Projects.html#'+new URLSearchParams({view:'catalog',q:r.project_label})));
  const details=el('details'),summary=el('summary','Evidence and source records');details.append(summary);const list=el('ul');for(const fid of r.finding_ids){const li=el('li');li.append(link(r.finding_titles?.[fid]||'Supporting finding',data.findings.some(f=>f.canonical_id===fid)?'#'+encodeURIComponent(fid):'../Review.html#'+new URLSearchParams({search:fid})),el('small',fid));list.append(li);}for(const sid of r.source_ids){const li=el('li');li.append(link(sourceLabel(sid),'#source-'+encodeURIComponent(sid)),el('small',sid));list.append(li);}details.append(list);card.append(details);target.append(card);
 }
 if(!rows.length)target.append(el('p',relationState.category==='institutions'?'No reviewed canonical institution links are available. Directory-name matches are not treated as identity evidence.':'No matching reviewed relations in this category.','muted'));
 $('profile-relations-count').textContent=rows.length+' of '+all.length+' '+relationGroups[relationState.category].toLowerCase();$('profile-relation-query').value=relationState.query;for(const id of ['profile-relations-top','profile-relations-bottom'])pager($(id),rows.length,relationState.page,25,page=>{location.hash=relationRoute(page);});
}
$('profile-relation-query').addEventListener('input',event=>{relationState.query=event.target.value;relationState.page=1;renderRelations();try{history.replaceState(history.state,'',relationRoute());}catch{}});
$('profile-findings-query').addEventListener('input',event=>{state.query=event.target.value;state.page=1;saveRoute();renderFindings();});
$('profile-citation-toggle').addEventListener('click',()=>{const picker=$('profile-citation-picker');picker.hidden=!picker.hidden;$('profile-citation-toggle').setAttribute('aria-expanded',String(!picker.hidden));if(!picker.hidden)renderSourcePicker();});
$('profile-source-query').addEventListener('input',event=>{state.sourceQuery=event.target.value;state.sourcePage=1;renderSourcePicker();});
function syncToc(){let key=location.hash.slice(1);try{key=decodeURIComponent(key);}catch{}key=key.startsWith('relations?')?'relations':key.startsWith('findings?')?'findings':key.startsWith('source-')?'sources':key||'profile';for(const a of document.querySelectorAll?.('[data-profile-toc] a')||[]){if(a.getAttribute('href')==='#'+key)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}if(key==='coverage')$('coverage').open=true;}
window.addEventListener('hashchange',()=>{readRoute(true);syncToc();});renderFindings();renderRelations();readRoute(true);const toc=$('profile-toc');if(toc&&window.matchMedia?.('(max-width:720px)')?.matches)toc.open=false;syncToc();
})();
