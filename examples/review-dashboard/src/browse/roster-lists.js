'use strict';
const $=id=>document.getElementById(id), data=JSON.parse($('browse-data').textContent);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
const terms=s=>norm(s).trim().split(/\s+/).filter(Boolean), matches=(s,q)=>terms(q).every(t=>norm(s).includes(t));
const state={view:'table',folder:'',q:'',scope:'all',sort:'name',page:1,collection:'',memberQ:'',memberKind:'all',memberPage:1};
const size=50,cache=new Map(),pending=new Map();
const kinds={network:'Network',personal_list:'Personal list',source_list:'Source list / cohort'};
const identityLabels={exact_source_identity:'Exact source identity',normalized_full_name_match:'Unique normalized full name'};
const relations={MEMBER_OF:'Documented member',LISTED_IN:'Related source listing',ADDED_TO:'Personal intent'};
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function link(text,href){const a=el('a',text);a.href=href;return a;}
function number(v){return Number(v||0).toLocaleString();}
function day(v){return v?String(v).slice(0,10):'Not recorded';}
function kindScope(c){return data.mode==='networks'?c.kind==='network':c.kind!=='network';}
const organizer=window.CollectionFolders?.attach({
 records:data.collections.filter(kindScope),storageKey:'my-network.collection-folders.v1.'+data.mode+'.'+location.pathname.replace(/[^/]+$/,''),
 initialPath(c){
   if(c.kind==='personal_list')return ['Personal lists'];
   const source=c.source_namespace==='atlas'?'Atlas':c.source_namespace||'Other sources';
   const parts=c.name.split(/\s+·\s+/).map(s=>s.trim()).filter(Boolean);
   return [source,...(c.kind==='source_list'&&parts.length>1?parts.slice(0,-1):[])];
 },
 href(c){const p=new URLSearchParams({...state,collection:c.id,memberQ:'',memberPage:'1',memberKind:'all'});return '#'+p;},
 caption:c=>number(c.listing_count)+' listed',
 async preview(c,limit){const payload=await load(c),rows=payload.rows;
   return {rows:rows.slice(0,limit).map(r=>({name:r.name,detail:[r.role,relations[r.relation]].filter(Boolean).join(' · ')})),total:rows.length,
     empty:c.coverage==='source_only'?'Catalog only. No eligible named roster entries are available.':'No eligible roster entries are available.'};},
 onChange(next){Object.assign(state,next,{page:1});save();renderCatalog();}
});
function restore(){const p=new URLSearchParams(location.hash.slice(1));
 state.view=p.get('view')==='folders'?'folders':'table';state.folder=p.get('folder')||'';organizer?.restore(state);
 state.q=(p.get('q')||'').slice(0,1000);state.scope=p.get('scope')||'all';state.sort=p.get('sort')==='count'?'count':'name';
 state.page=Math.max(1,parseInt(p.get('page'))||1);state.memberPage=Math.max(1,parseInt(p.get('memberPage'))||1);
 const chosen=p.get('collection')||p.get('list')||p.get('network')||'';
 state.collection=(data.collections.find(c=>kindScope(c)&&(c.id===chosen||c.source_key===chosen||c.name===chosen))||{}).id||'';
 state.memberQ=(p.get('memberQ')||'').slice(0,1000);state.memberKind=['MEMBER_OF','LISTED_IN'].includes(p.get('memberKind'))?p.get('memberKind'):'all';
 if(!Array.from($('scope').options).some(o=>o.value===state.scope))state.scope='all';
 for(const k of ['q','scope','sort'])$(k).value=state[k];$('member-q').value=state.memberQ;$('member-kind').value=state.memberKind;
}
function save(push=false){const p=new URLSearchParams(state);try{history[push?'pushState':'replaceState'](history.state,'','#'+p);}catch{}}
function pageControls(id,count,current,change){const n=$(id);n.replaceChildren();const pages=Math.max(1,Math.ceil(count/size));
 if(count<=size)return;const start=(current-1)*size+1;n.append(el('span',number(start)+'–'+number(Math.min(count,current*size))+' of '+number(count),'page-range'));
 const button=(label,target,disabled=false,numeric=false)=>{
  const b=el('button',label);b.type='button';b.disabled=disabled;
  if(numeric){b.setAttribute('aria-label','Page '+target+' of '+pages);if(target===current)b.setAttribute('aria-current','page');}
  b.addEventListener('click',()=>change(target));n.append(b);
 };
 n.append(el('span','Page '+current+' of '+pages));
 button('‹ Previous',current-1,current===1);
 const visible=new Set([1,pages]);
 for(let page=Math.max(1,current-2);page<=Math.min(pages,current+2);page++)visible.add(page);
 let previous=0;
 for(const page of [...visible].sort((a,b)=>a-b)){
  if(previous && page>previous+1)n.append(el('span','…'));
  button(String(page),page,false,true);previous=page;
 }
 button('Next ›',current+1,current===pages);
}
function openCollection(c){state.collection=c.id;state.memberQ='';state.memberKind='all';state.memberPage=1;save(true);renderDetail(true);}
function filteredCollections(){return data.collections.filter(c=>kindScope(c)&&(!organizer||organizer.within(c))&&matches(c.name+' '+c.description+' '+(organizer?.pathText(c)||''),state.q)&&
 (state.scope==='all'||state.scope===c.kind||state.scope==='owner'&&c.owner_memberships.length>0||state.scope==='members'&&c.member_count>0))
 .sort((a,b)=>state.sort==='count'?b.listing_count-a.listing_count||a.name.localeCompare(b.name):a.name.localeCompare(b.name));}
function renderCatalog(){const rows=filteredCollections(),body=$('collection-rows');body.replaceChildren();state.page=Math.min(state.page,Math.max(1,Math.ceil(rows.length/size)));
 if(organizer){const folders=state.view==='folders';body.closest('[data-catalog-flat]').hidden=folders;$('collection-pages').hidden=folders;organizer.render(rows,state.q.trim());}
 for(const c of rows.slice((state.page-1)*size,state.page*size)){const r=el('tr'),name=el('td'),a=link(c.name,'#collection='+encodeURIComponent(c.id));a.addEventListener('click',e=>{e.preventDefault();openCollection(c);});name.append(a);
 const lineage=organizer?.lineage(c);if(lineage)name.append(lineage);
 if(c.coverage==='source_only')name.append(el('small','Catalog only · no eligible named rows'));
 r.append(name,el('td',kinds[c.kind]),el('td',c.kind==='network'?(c.member_count?number(c.member_count):'Unknown'):'—','num'),el('td',number(c.listing_count),'num'),el('td',c.owner_memberships.length?'Source-backed · dated':'Not established here'));body.append(r);}
 const total=data.collections.filter(kindScope).length;$('count').textContent=number(rows.length)+' of '+number(total)+(data.mode==='networks'?' networks':' lists and cohorts');$('empty').hidden=rows.length>0;
 $('personal-note').hidden=data.mode!=='lists'||data.collections.some(c=>c.kind==='personal_list');
 pageControls('collection-pages',rows.length,state.page,p=>{state.page=p;save();renderCatalog();$('collection-rows').closest('table').scrollIntoView({block:'start'});});
}
window.NetworkMemberships={register(id,payload){if(!pending.has(id))return;cache.set(id,payload);pending.get(id).resolve(payload);pending.delete(id);while(cache.size>3)cache.delete(cache.keys().next().value);}};
function load(c){if(c.detail)return Promise.resolve(c.detail);if(cache.has(c.id))return Promise.resolve(cache.get(c.id));if(pending.has(c.id))return pending.get(c.id).promise;
 let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});pending.set(c.id,{promise,resolve,reject});
 const s=document.createElement('script');s.src=c.shard;s.async=true;
 const timer=setTimeout(()=>fail(),15000);function fail(){clearTimeout(timer);s.remove();const p=pending.get(c.id);if(p){pending.delete(c.id);p.reject(new Error('Roster unavailable'));}}
 s.onload=()=>{clearTimeout(timer);s.remove();if(pending.has(c.id))fail();};s.onerror=fail;document.head.append(s);return promise;
}
function renderMembers(c,payload){if(state.collection!==c.id)return;const rows=payload.rows.filter(r=>matches(r.name+' '+r.role,state.memberQ)&&(state.memberKind==='all'||r.relation===state.memberKind)).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 state.memberPage=Math.min(state.memberPage,Math.max(1,Math.ceil(rows.length/size)));const body=$('member-rows');body.replaceChildren();
 for(const r of rows.slice((state.memberPage-1)*size,state.memberPage*size)){const tr=el('tr'),person=el('td');
 if(r.profile_href){const href=r.profile_href+'?return='+encodeURIComponent((data.mode==='networks'?'Networks.html':location.pathname.endsWith('/Memberships.html')?'Memberships.html':'Lists.html')+location.hash);person.append(link(r.name,href));if(identityLabels[r.identity_basis])person.append(el('small',identityLabels[r.identity_basis]));}else{person.textContent=r.name;person.append(el('small','Source identity · profile not yet linked'));}
 const source=el('td'),details=el('details'),summary=el('summary',number(r.evidence.length)+' source'+(r.evidence.length===1?'':'s'));details.append(summary);
 for(const eid of r.evidence){const e=payload.evidence[eid];if(!e)continue;const p=el('p',e.dataset+' · row '+e.source_row);p.append(el('small',e.source_file));details.append(p);}
 source.append(details,el('small','Source date: '+day(r.observed_at)));if(r.valid_from||r.valid_to)source.append(el('small','Valid '+day(r.valid_from)+' – '+day(r.valid_to)));else source.append(el('small','Membership period: not separately recorded'));
 const type=el('td',relations[r.relation]);if(r.basis==='self_reported')type.append(el('small','Self-reported'));tr.append(person,el('td',r.role||'Not specified'),type,source);body.append(tr);
 }
 $('member-status').textContent=number(rows.length)+' of '+number(payload.rows.length)+' source-scoped people'+(rows.length?' · '+number(size)+' per page':' · no matches');
 for(const id of ['member-pages-top','member-pages-bottom'])pageControls(id,rows.length,state.memberPage,p=>{state.memberPage=p;save();renderMembers(c,payload);$('member-status').scrollIntoView({block:'nearest'});});
}
function refreshMarkTreeLink(){
 const ref=$('marktree-roster-link'),key=data.marktreeKeys?.[state.collection];if(!ref||!key)return;
 const params=new URLSearchParams({network:key,host:state.collection});
 for(const id of organizer?.includedIds?.(state.collection)||[])params.append('include',id);
 ref.href='Knowledge%20workspace/Atlas.html#'+params;
}
window.addEventListener('collection-references-changed',refreshMarkTreeLink);
function renderDetail(focus=false){const c=data.collections.find(c=>c.id===state.collection),section=$('collection-detail');section.hidden=!c;if(!c)return;
 if(organizer){$('folder-editor').replaceChildren(organizer.editor(c));$('included-collections').replaceChildren(organizer.references(c));}
 const downloads=$('roster-downloads');
 downloads.replaceChildren(el('span','Download this roster '));
 for(const ext of ['csv','json']){
   const path='person-profiles/exports/collections/rosters/'+encodeURIComponent(c.id.replace(':','-'))+'.'+ext;
   const a=link(ext.toUpperCase(),path);a.download='';
   a.setAttribute('aria-label','Download '+c.name+' as '+ext.toUpperCase());
   if(ext==='json')downloads.append(document.createTextNode(' · '));
   downloads.append(a);
 }
 const atlasKey=data.marktreeKeys?.[c.id];
 if(atlasKey){const ref=link('Open in MarkTree','#');ref.id='marktree-roster-link';downloads.append(document.createTextNode(' · '),ref);refreshMarkTreeLink();}
 downloads.hidden=false;
 $('collection-name').textContent=c.name;$('collection-description').textContent=c.description;$('member-q').value=state.memberQ;$('member-kind').value=state.memberKind;
 $('member-kind').closest('label').hidden=c.kind!=='network';$('member-rows').replaceChildren();$('retry-roster').hidden=true;$('member-pages-top').replaceChildren();$('member-pages-bottom').replaceChildren();$('member-status').textContent='Loading this roster…';
 if(focus){section.focus({preventScroll:true});section.scrollIntoView({block:'start'});}
 load(c).then(p=>renderMembers(c,p)).catch(()=>{if(state.collection===c.id){$('member-status').textContent='This roster could not load. Refresh the page or retry; no rows have been guessed.';$('retry-roster').hidden=false;}});
}
function renderInventory(){const n=$('inventory-rows');n.replaceChildren();for(const d of data.inventory){const tr=el('tr'),name=el('td',d.name);name.append(el('small',d.source_file));tr.append(name,el('td',number(d.source_rows),'num'),el('td',d.projection==='eligible_roster'?'Screened roster projection':'Catalog only / review pending'));n.append(tr);}}
for(const k of ['q','scope','sort'])$(k).addEventListener(k==='q'?'input':'change',()=>{state[k]=$(k).value;state.page=1;save();renderCatalog();});
$('clear').addEventListener('click',()=>{state.folder='';organizer?.restore(state);state.q='';state.scope='all';state.sort='name';state.page=1;for(const k of ['q','scope','sort'])$(k).value=state[k];save();renderCatalog();$('q').focus();});
for(const [id,key] of [['member-q','memberQ'],['member-kind','memberKind']])$(id).addEventListener(id==='member-q'?'input':'change',()=>{state[key]=$(id).value;state.memberPage=1;save();renderDetail();});
$('retry-roster').addEventListener('click',()=>renderDetail());$('close-detail').addEventListener('click',e=>{e.preventDefault();state.collection='';save(true);renderDetail();$('q').focus();});
function restored(){const previous=state.collection;restore();renderCatalog();renderDetail(Boolean(state.collection&&state.collection!==previous));}window.addEventListener('hashchange',restored);window.addEventListener('popstate',restored);renderInventory();restored();
