(() => {
'use strict';
const $=id=>document.getElementById(id);
const model=JSON.parse($('model').textContent);
const {people,rows,mode,boards,archive}=model;
const store=globalThis.NetworkEntryStatus;
const editKey='my-network-ask-edits-v1:'+model.perspective;
if(model.demo)store.initialize(model);
const stages={not_set:'Review',open:'Open',in_progress:'In progress',waiting:'Waiting on',deferred:'Deferred',closed:'Done',knowledge:'Knowledge',archived:'Archived'};
const activeStages=['open','in_progress','waiting'];
const lanes=[...activeStages,'not_set','deferred','closed'];
const labels={home:'Dashboard',list:'Asks',board:'Board',magnetize:'Magnetize',people:'People',pipelines:'Pipelines',sources:'Sources'};
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=n=>n.toLocaleString();
const opts=(values,current)=>Object.entries(values).map(([k,v])=>'<option value="'+escape(k)+'" '+(current===k?'selected':'')+'>'+escape(v)+'</option>').join('');
const hash=state=>'#'+new URLSearchParams(Object.entries(state).filter(([,v])=>v));
const link=(label,state,attrs='')=>'<a href="'+escape(hash(state))+'" '+attrs+'>'+escape(label)+'</a>';
const itemLink=pid=>link(people[pid].name,{view:'people',pid},'class="person"');
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const workKinds=['ask','task','commitment'];
const sourceCount=rows.length;
const latest=rows.reduce((last,r)=>r.day>last?r.day:last,'');
for(const a of archive){
  rows.push({id:a.id,title:a.title,kind:'ask',day:a.day,channel:'October archive',archive:a,
    on:[],people:a.pid?[a.pid]:[],state:['resolved','superseded','retracted'].includes(a.status)?'closed':'not_set'});
}
rows.sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));
const byId=new Map(rows.map(r=>[r.id,r]));
const members=Object.keys(people);
const personRows=new Map(members.map(id=>[id,[]]));
for(const r of rows){
  for(const id of r.people)personRows.get(id).push(r);
  r.search=[r.title,...r.people.map(id=>people[id].name),r.archive?.person,r.channel,r.day].join(' ').toLowerCase();
}
let state,view,legacy={},timer,drag,limit=40;
function message(text){
  clearTimeout(timer);$('notice').textContent=text;$('notice').hidden=false;
  timer=setTimeout(()=>$('notice').hidden=true,5000);
}
function reconcile(){
  try{legacy=JSON.parse(localStorage.getItem(editKey)||'{}')||{}}catch{message('Browser edits could not be read.')}
  const date=today();
  for(const r of rows){
    const decision=store.get(r.id);
    r.edit=(decision?decision.edit:legacy[r.id])||{};
    r.revision=decision?.revision||0;
    r.status=r.edit.status||r.state;
    const through=r.edit.expiry==='none'?'':r.edit.expiry==='date'?r.edit.date:r.through;
    r.past=!!through&&through<date;
    r.throughLabel=through;
    r.older=!r.edit.status && Date.parse(date)-Date.parse(r.day)>30*86400000;
    r.active=activeStages.includes(r.status)&&!r.past;
    r.work=workKinds.includes(r.kind)||r.state==='open'||r.active||!!r.edit.status;
    r.lane=r.past&&activeStages.includes(r.status)?'past':r.status;
    if(r.lane==='not_set'&&(r.brief||r.history||r.routine||r.past))r.lane='past';
  }
}
function queryMatch(text){return (state.q||'').toLowerCase().split(/\s+/).every(t=>text.includes(t))}
function fits(r){
  if(state.pid&&!r.people.includes(state.pid))return false;
  if(state.side==='unknown'?r.on.length:state.side&&!r.on.includes(state.side))return false;
  if(state.kind!=='all'&&(state.kind?r.kind!==state.kind:!r.work))return false;
  if(state.stage==='active'?!r.active:state.stage&&state.stage!==r.lane)return false;
  if(state.source==='archive'&&!r.archive)return false;
  return queryMatch(r.search);
}
function card(r){
  const names=r.people.map(pid=>itemLink(pid)+(view==='board'?' <button class="text" data-profile="'+escape(pid)+'">Details</button>':'')).join(', ')||escape(r.archive?.person||'No linked person');
  const meta=[r.kind,r.channel,r.day,r.on.map(x=>x==='me'?'On me':'On others').join(' + '),r.replied?'Reply recorded':''].filter(Boolean);
  if(r.throughLabel)meta.push((r.past?'Expired ':'Through ')+r.throughLabel);
  if(r.tagged&&!r.edit.status)meta.push('Source tag');
  if(r.active&&r.older)meta.push('Check current status');
  const evidence=model.demo ? '' : r.archive?'<a rel="noreferrer" href="'+escape(r.archive.url)+'">Archive evidence</a>':
    (r.ref?'<button class="text" data-source-ref="'+escape(r.ref)+'">View source</button>':'')+
    ' <a href="Review.html#search='+encodeURIComponent(r.fid)+'&amp;askTiming=all">Finding</a>';
  return '<article class="card" draggable="'+(view==='board')+'" data-id="'+escape(r.id)+'" data-rev="'+r.revision+'"><div class="body">'+names+
    '<strong>'+escape(r.title)+'</strong><small>'+escape(meta.join(' · '))+'</small>'+
    (r.lane==='past'?'<div class="warn">'+(r.past?'Past date':r.brief?'Brief question':'History or coordination')+'</div>':'')+
    '<div class="tail">'+evidence+'</div></div><select aria-label="Status for '+escape(r.title)+'" class="'+(r.active?'active':'')+'">'+opts(r.lane==='past'?{...stages,[r.status]:'History'}:stages,r.status)+'</select></article>';
}
function list(items,amount=limit){
  if(!items.length)return '<div class="empty">No matching records.</div>';
  return '<div class="list">'+items.slice(0,amount).map(card).join('')+'</div>'+
    (items.length>amount?'<button class="more" data-more>Show more · '+count(items.length-amount)+' left</button>':'');
}
const heading=(title,action='')=>'<div class="heading"><h2>'+escape(title)+'</h2>'+action+'</div>';
function description(title,sub){
  $('intro').innerHTML='<div class="eyebrow">'+escape($('scope').selectedOptions[0].text)+' · Messages through '+escape(latest)+'</div><h1>'+escape(title)+'</h1><p class="hint">'+sub+'</p>';
  document.title=title+' · '+$('scope').selectedOptions[0].text+' · Local Network';
}
function rosterLinks(){
  if(mode==='ordinary'&&model.hasRosters){
    const dest=model.links.all+hash({view:'pipelines',roster:'1'});
    return '<a class="event-link" href="'+escape(dest)+'">Party rosters · Including confidential →</a>';
  }
  return boards.filter(b=>b.event).map(b=>link('Party roster · '+b.label,{view:'pipelines',board:b.key})).join('');
}
function home(){
  const work=rows.filter(r=>r.work), active=work.filter(r=>r.active), review=work.filter(r=>r.lane==='not_set');
  const older=active.filter(r=>r.older),current=active.filter(r=>!r.older);
  const metric=(n,title,params)=>link('',params,'class="metric"').replace('</a>','<b>'+count(n)+'</b>'+title+'</a>');
  const links=[['On me',{side:'me'}],['On others',{side:'others'}],['Unassigned',{side:'unknown'}]];
  const side=links.map(([label,params])=>link(label,{view:'list',stage:'active',...params}).replace('</a>','<b>'+count(active.filter(r=>params.side==='unknown'?!r.on.length:r.on.includes(params.side)).length)+'</b></a>')).join('');
  const outside=mode==='all'?'<div class="aside"><h3>Other sources</h3>'+
    link('October archive · '+archive.length,{view:'list',source:'archive'})+
    link('Social asks · '+(model.social||[]).length+' · Selected drafts · '+model.pins.length,{view:'sources'})+
    link('Combined sample · '+model.preview.length,{view:'sources'})+'</div>':'';
  return '<div class="metrics">'+metric(active.length,'Active work',{view:'list',stage:'active'})+
    metric(review.length,'Needs review',{view:'list',stage:'not_set'})+
    metric(active.filter(r=>r.status==='waiting').length,'Waiting on',{view:'list',stage:'waiting'})+
    metric(members.length,'People',{view:'people'})+'</div><div class="split"><div>'+
    heading('Open work',link('View board →',{view:'board'}))+list(current)+
    (older.length?'<details class="older"><summary>Older open work · '+count(older.length)+'</summary><p class="hint">These sources are over 30 days old. They still count as active. Check each one before changing its status.</p>'+list(older)+'</details>':'')+
    heading('Recent requests to check',link('All reviews →',{view:'list',stage:'not_set'}))+
    '<div class="list">'+review.slice(0,5).map(card).join('')+'</div></div><aside>'+
    heading('Whose move?')+'<div class="aside">'+side+'<p class="hint">Shared requests can appear on both sides. A reply alone does not close an ask.</p></div>'+
    '<div class="aside"><h3>Explore the network</h3>'+link('Offers',{view:'list',kind:'offer'})+link('Introductions',{view:'list',kind:'introduction'})+
    link('Relationship pipelines',{view:'pipelines'})+rosterLinks()+link('Sources & coverage',{view:'sources'})+'</div>'+
    outside+'<div class="aside"><h3>Snapshot</h3><p class="hint">The latest evidence here is from '+escape(latest)+'. This workspace does not monitor new messages. Status changes stay local.</p></div></aside></div>';
}
function board(items){
  const keys=state.stage&&state.stage!=='active'?[state.stage]:state.stage==='active'?activeStages:lanes;
  const grouped=keys.map(k=>[k,items.filter(r=>r.lane===k)]);
  const excluded=items.length-grouped.reduce((a,[,rs])=>a+rs.length,0);
  return '<p class="hint">Review means you still need to decide. Waiting on means the task is active and someone else has the next move. Drag a card or use its status menu.'+(excluded?' '+count(excluded)+' records sit outside these lanes. '+link('See all in Asks',{...state,view:'list'}):'')+'</p><br><div class="lanes">'+
    grouped.map(([k,rs])=>'<section class="lane" data-drop="'+escape(k)+'"><h3>'+escape(stages[k]||'History')+'<span>'+count(rs.length)+'</span></h3>'+
      rs.slice(0,limit).map(card).join('')+(rs.length>limit?'<button data-more>Show more</button>':'')+'</section>').join('')+'</div>';
}
const memberships=new Map();
for(const board of boards)for(const card of board.cards){
  if(!card.pid||!Object.hasOwn(people,card.pid))continue;
  if(!memberships.has(card.pid))memberships.set(card.pid,[]);
  memberships.get(card.pid).push({board,card});
}
function profileBoards(pid){
  const links=memberships.get(pid)||[];
  if(!links.length)return '';
  return '<section class="profile-links"><div class="heading"><h2>Pipelines</h2><small>Each pipeline tracks its own stage.</small></div><div class="list">'+links.map(({board,card})=>
    '<article class="card"><div>'+link(board.label,{view:'pipelines',board:board.key,member:pid})+
    ' · <strong>'+escape(card.stage)+'</strong><p>'+escape(card.detail?.hint||card.next||'')+
    '</p><small>'+escape([card.detail?.channel,card.detail?.last].filter(Boolean).join(' · '))+'</small></div>'+
    '<button data-member="'+escape(card.id)+'" data-pipeline="'+escape(board.key)+'">Details</button></article>').join('')+'</div></section>';
}
function directory(){
  const summary=members.map(pid=>({pid,name:people[pid].name,active:personRows.get(pid).filter(r=>r.active).length,
    total:personRows.get(pid).filter(r=>r.work).length,latest:people[pid].latest}));
  summary.sort((a,b)=>b.active-a.active||b.latest.localeCompare(a.latest));
  return '<div class="list">'+summary.filter(p=>queryMatch(p.name.toLowerCase())).map(p=>'<div class="card"><div>'+itemLink(p.pid)+
    '<br><small>'+[people[p.pid].local?'Pipeline profile':p.total+' work records',...(memberships.get(p.pid)||[]).map(m=>escape(m.board.label)),p.latest?'Latest contact '+escape(p.latest):''].filter(Boolean).join(' · ')+'</small></div>'+
    link(p.active+' active',{view:'list',pid:p.pid,stage:'active'})+'</div>').join('')+'</div>';
}
const panel=$('person-panel');
function openPerson(b,c){
  const d=c.detail||{}, parties=d.parties||[];
  $('person-board').textContent=b.label+' · '+c.stage;
  $('person-name').textContent=c.name;
  const block=(label,text)=>text?'<section><h3>'+escape(label)+'</h3><p>'+escape(text)+'</p></section>':'';
  const external=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+escape(url)+'">'+escape(label)+' ↗</a>';
  const person=people[c.pid];
  const recent=(personRows.get(c.pid)||[]).filter(r=>r.kind==='ask'||r.kind==='task').slice(0,3);
  const facts=[d.channel,d.tag,d.noteDate?'Note dated '+d.noteDate:'',d.last?'Last recorded '+d.last:'',d.lastSource,d.area,d.alias].filter(Boolean);
  let body='<p class="facts">'+escape(facts.join(' · ')||'Source details unavailable')+'</p>';
  if(d.url)body+=external(d.url,b.event?'Partiful profile':'Open source record');
  if(c.note)body+=external(c.note,'Open private note');
  body+=block('Context',d.hint)+block('Next step',[c.next,c.follow].filter(Boolean).join(' · '));
  body+=block('Source',d.source)+block('Notes',d.note)+block('Activity',d.evidence)+block('Superconnector',d.connection);
  if(parties.length){
    body+='<section><h3>Possible Partiful events</h3><p>Times and guest names are clues. An RSVP does not establish attendance.</p>';
    for(const e of parties){
      const title=/^https:\/\/partiful\.com\/e\/[A-Za-z0-9_-]+$/.test(e.url)?external(e.url,e.title):escape(e.title);
      body+='<div class="encounter"><small>'+escape(e.guest?'Guest name + time':'Time only')+'</small><h3>'+title+'</h3>'+
        '<p>'+escape(e.time)+(e.estimated?' · Estimated four-hour window':'')+'</p>'+
        '<p>'+escape(e.signal)+'</p><p>'+escape('Your RSVP · '+e.rsvp+(e.guest?'   /   Same name · '+e.guest:e.coverage==='returned'?'   /   No matching name in visible entries':'   /   Guest list unavailable'))+'</p></div>';
    }
    body+='</section>';
  }else if(b.key==='connection-evidence'||d.connection){
    body+=block('Partiful','No eligible event matched the recorded time. Guest lists can be incomplete.');
  }
  if(d.logs)body+='<details><summary>Source history</summary><p>'+escape(d.logs)+'</p></details>';
  if(person){
    body+='<section><h3>People · '+escape(person.name)+'</h3>'+
      recent.map(r=>'<p><small>'+escape(r.day)+'</small><br>'+escape(r.title)+'</p>').join('')+
      [(view==='people'&&state.pid===c.pid)?'':link('View person',{view:'people',pid:c.pid}),
       model.demo||person.local?'':'<a href="People.html#person='+encodeURIComponent(c.pid)+'">Full profile →</a>'].filter(Boolean).join(' · ')+'</section>';
  }
  if(!model.demo&&mode==='ordinary'&&b.key){
    const dest=model.links.all+hash({view:'pipelines',board:b.key,q:c.name});
    body+='<section><a href="'+escape(dest)+'">Find in Including confidential →</a><p>That view includes additional notes when available.</p></section>';
  }
  $('person-body').innerHTML=body;
  panel.showModal();
  panel.scrollTop=0;
}
panel.addEventListener('click',e=>{
  if(e.target.closest('a[href^="#"]'))panel.close();
  if(e.target===panel){
    const box=panel.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)panel.close();
  }
});
function pipelines(){
  const warning=model.faults.length?'<p class="warn">Unavailable · '+escape(model.faults.join(', '))+'</p>':'';
  const b=state.board?boards.find(b=>b.key===state.board):state.roster?boards.find(b=>b.event):boards[0];
  if(!b&&(state.board||state.roster)){
    return warning+'<p class="warn">This board is unavailable in this view. '+link('See available boards',{view:'pipelines'})+'</p>';
  }
  if(!b)return warning+'<p>No boards selected for this view.</p>';
  if(b.event)$('intro').querySelector('h1').textContent=b.label+' · Party roster';
  document.title=b.label+(b.event?' · Party roster · ':' · Pipelines · ')+$('scope').selectedOptions[0].text+' · Local Network';
  const setting=model.visibility?.[b.key];
  const visibility=setting?'<label><input type="checkbox" id="showOrdinary" data-key="'+escape(b.key)+'" '+(setting.shown?'checked':'')+'> Show names and stages in Ordinary</label>':'';
  const eventsLink=mode==='ordinary'&&model.hasEvents?'<a class="event-link" href="'+escape(model.links.all+hash({view:'pipelines',board:'connection-evidence'}))+'">Superconnector events · Including confidential →</a>':'';
  const choices=Object.fromEntries(b.stages.map(k=>[k,k]));
  const groups=new Map(Object.keys(choices).map(k=>[k,[]]));
  for(const c of b.cards){
    const d=c.detail||{};
    if(state.member&&c.pid!==state.member)continue;
    if(!queryMatch([c.name,c.stage,c.next,c.follow,d.hint,d.alias,d.channel,d.tag,d.noteDate,d.last,...(d.parties||[]).map(e=>e.title)].join(' ').toLowerCase()))continue;
    if(!groups.has(c.stage))groups.set(c.stage,[]);
    groups.get(c.stage).push(c);
  }
  return warning+(state.member?link('Show entire pipeline',{view:'pipelines',board:b.key}):'')+'<div class="tabs">'+boards.map(x=>link(x.label+' · '+count(x.cards.length),{view:'pipelines',board:x.key},b===x?'aria-current="page"':'')).join('')+'</div>'+
    '<div class="inline">'+visibility+(b.launch?'<button data-launch="'+escape(b.key)+'">Open original board ↗</button>':'')+
    (b.event?'<a target="_blank" rel="noopener noreferrer" href="'+escape(b.event)+'">Invitation ↗</a>':'')+
    '<small>'+(b.event?escape(b.summary):b.readOnly?'Superconnector through '+escape(b.asOf)+' · Partiful through '+escape(b.eventsAsOf)+'. Select a name to check possible events. These groups show evidence, not attendance.':'Select a name for details. Stage changes stay local.')+'</small>'+eventsLink+(mode==='ordinary'?rosterLinks():'')+'</div><br>'+
    '<div class="lanes">'+[...groups].map(([label,cards])=>'<section class="lane" data-drop="'+escape(label)+'"><h3>'+escape(label)+'<span>'+cards.length+'</span></h3>'+
      cards.map(c=>'<article class="card" data-board="'+escape(b.key)+'" data-row="'+escape(c.id)+'" draggable="'+(!b.readOnly)+'"><button type="button" class="inspect" data-inspect><span>'+escape(c.name)+'</span><span aria-hidden="true">›</span></button>'+
        '<small class="card-line">'+escape([c.detail?.channel,c.detail?.last||c.detail?.tag].filter(Boolean).join(' · '))+'</small>'+
        (c.detail?.parties?.length?'<div class="lead">'+escape(c.detail.parties[0].title)+'</div>':'')+
        '<small>'+escape([c.next,c.follow].filter(Boolean).join(' · '))+'</small>'+
        (c.note?'<a rel="noreferrer" href="'+escape(c.note)+'">Open private note ↗</a>':'')+
        (c.conflict?'<p class="warn">Source stage changed. Review before moving.</p>':'')+
        (b.readOnly?'':'<select aria-label="Stage for '+escape(c.name)+'">'+opts(choices,c.stage)+'</select>')+
        (c.pid?'<div>'+link('View linked person',{view:'people',pid:c.pid})+'</div>':'')+'</article>').join('')+'</section>').join('')+'</div>';
}
function inclusive(label,target){
  return '<a href="'+escape(model.links.all+hash({view:target}))+'">'+label+' →</a>';
}
function coverage(){
  const total=k=>count(rows.filter(r=>r.kind===k&&!r.archive).length);
  let html='<div class="aside"><h3>People · '+count(sourceCount)+' findings across '+members.length+' people</h3><p>'+
    total('ask')+' asks · '+total('task')+' to-dos · '+total('offer')+' offers · '+total('introduction')+' introductions</p>'+
    '<p>Each finding has one decision ID. Untagged questions, old logistics and expired records stay separate from active work.</p>'+
    link('Past dates and history',{view:'list',stage:'past'})+link('All findings',{view:'list',kind:'all'})+'</div>';
  if(model.demo)return html+'<p>These records are fictional. Changes stay in this browser.</p>';
  if(mode!=='all')return html+'<div class="aside">Additional sources stay outside this scope. '+inclusive('Review private sources','sources')+'</div>';
  if(model.faults.length)html+='<p class="warn">Unavailable · '+escape(model.faults.join(', '))+'</p>';
  html+='<div class="aside"><h3>Network asks · October 20</h3><p>'+archive.length+' curated records. Prior active items need a fresh check. Archive IDs stay separate because a shared message can support several asks.</p>'+
    link('Review curated asks',{view:'list',source:'archive'})+'<a rel="noreferrer" href="http://127.0.0.1:7937/">Original archive and historical extractions ↗</a></div>';
  html+='<div class="aside"><h3>Combined preview · December 7</h3><p>'+model.preview.length+' records from a separate sample. Its browser decisions stay in that preview.</p><a rel="noreferrer" href="http://127.0.0.1:8734/Requests.html">Open sample ↗</a></div>';
  html+='<div class="aside"><h3>Selected Open Asks pins</h3><p>Only explicitly selected personal drafts appear here. Agent approvals stay outside the CRM.</p>'+
    model.pins.map(p=>'<p><strong>'+escape(p.title)+'</strong></p><p>'+escape(p.action)+'</p>').join('')+'</div>';
  html+='<div class="aside"><h3>Social · '+(model.social||[]).length+' explicit asks</h3><p>Open the original to act. These may include personal tasks. Last snapshot '+escape(model.socialDate||'unavailable')+'.</p>'+
    (model.social||[]).map(i=>'<a rel="noreferrer" href="'+escape(i.url)+'">'+escape(i.title)+' <small>'+escape(i.group)+'</small></a>').join('')+'</div>';
  return html;
}
// Only a user action opens a private intention list. No contact, upload or automatic introduction.
let intentions=null, loading=false, draft='', intentError=false;
async function updateIntentions(op,fields={}){
  if(loading)return;
  loading=true;
  try{
    if(model.demo)intentions=store.intentions(op,fields);
    else{
      const endpoint=document.querySelector('meta[name="entry-status-endpoint"]').content;
      const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({intentions:op,...fields})});
      if(!res.ok)throw Error();
      const result=await res.json();
      if(!Array.isArray(result))throw Error();
      intentions=result;
    }
    if(op==='add')draft='';
    intentError=false;
  }catch{
    intentError=true;
    message('Could not verify the local list. Refresh before retrying.');
  }finally{loading=false;if(view==='magnetize')draw()}
}
function magnetize(){
  const feed=rows.filter(r=>r.active&&queryMatch(r.search));
  const groups={help:['I can help',r=>r.on.includes('me')&&r.kind!=='offer'],
    needs:['My requests',r=>r.on.includes('others')&&r.kind==='ask'],
    offers:['Offers',r=>r.kind==='offer'],other:['Other open work',r=>r.kind!=='offer'&&!r.on.includes('me')&&!(r.on.includes('others')&&r.kind==='ask')]};
  const active=Object.hasOwn(groups,state.tab)?state.tab:'help';
  const tabs=Object.entries(groups).map(([id,[label,test]])=>link(label+' · '+feed.filter(test).length,
    {view:'magnetize',tab:id,q:state.q},id===active?'aria-current="page"':'')).join('');
  const panel='<div class="magnet"><section><div class="eyebrow">Only in this view</div><h2>My intentions</h2>'+
    '<p class="hint">Save a wish privately. Select it to see open work with words in common.</p>';
  let body='';
  if(intentError)body='<button data-retry>Reload intentions</button>';
  else if(!intentions){
    body='<p>Loading local intentions…</p>';
    if(!loading)queueMicrotask(()=>updateIntentions('list'));
  }else{
    const item=t=>'<div class="wish"><button class="text" data-match="'+t.id+'" aria-pressed="'+(state.wish===String(t.id))+'">'+escape(t.title)+'</button>'+
        '<button data-toggle="'+t.id+'" data-version="'+t.revision+'">'+(t.done?'Reopen':'Happened')+'</button></div>';
    const done=intentions.filter(t=>t.done);
    body='<label for="wish">What would you like to happen?</label><textarea id="wish" maxlength="240" rows="3" placeholder="Find a place to host a salon">'+escape(draft)+'</textarea>'+
      '<button class="save-wish" data-save>Save privately</button>'+intentions.filter(t=>!t.done).map(item).join('')+
      (done.length?'<details><summary>Happened · '+done.length+'</summary>'+done.map(item).join('')+'</details>':'');
  }
  const selected=intentions?.find(t=>String(t.id)===state.wish&&!t.done);
  let results='<div class="tabs">'+tabs+'</div>'+list(feed.filter(groups[active][1]));
  if(selected){
    const words=text=>new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[]);
    const take=words(selected.title);
    const stop=new Set('this that with from have want help like find would could someone looking about need more into there your some people'.split(' '));
    const matches=feed.map(r=>[r,[...words(r.title)].filter(w=>take.has(w)&&!stop.has(w))])
      .filter(([,terms])=>terms.length).sort((a,b)=>b[1].length-a[1].length);
    results=heading('Possible connections',link('All open work',{view:'magnetize'}))+
      '<p>'+escape(selected.title)+'</p>'+(matches.length?matches.slice(0,limit).map(([r,terms])=>
      '<small>Shared words · '+escape(terms.join(', '))+'</small>'+card(r)).join('')+
      (matches.length>limit?'<button data-more>Show more</button>':''):'<div class="empty">No shared keywords in the current open work.</div>');
  }
  return panel+body+'</section><section>'+results+'</section></div>';
}
$('result').addEventListener('input',e=>{if(e.target.id==='wish')draft=e.target.value});
$('result').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-save')){
    if(!draft.trim()){message('Add an intention first.');return}
    updateIntentions('add',{title:draft.trim()});
  }
  if(b.hasAttribute('data-retry'))updateIntentions('list');
  if(b.dataset.toggle)updateIntentions('toggle',{id:Number(b.dataset.toggle),revision:Number(b.dataset.version)});
  if(b.dataset.match)location.hash=hash({view:'magnetize',wish:b.dataset.match});
});

function draw(){
  reconcile();
  state=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  view=Object.hasOwn(labels,state.view)?state.view:'home';
  if(view==='magnetize')for(const k of ['kind','stage','side','source'])delete state[k];
  if(view==='pipelines'&&state.roster&&!state.board){
    const roster=boards.find(b=>b.event);
    if(roster){
      state.board=roster.key;
      delete state.roster;
      history.replaceState(null,'',hash(state));
    }
  }
  if(model.profileAliases&&Object.hasOwn(model.profileAliases,state.pid))state.pid=model.profileAliases[state.pid];
  if(!Object.hasOwn(people,state.pid)||!['people','board','list'].includes(view))delete state.pid;
  const person=state.pid?people[state.pid]:null;
  const directoryMode=view==='people'&&!person;
  $('nav').innerHTML=Object.entries(labels).map(([key,name])=>link(name,{view:key},view===key?'aria-current="page"':'')).join('');
  $('tools').hidden=['home','sources'].includes(view);
  for(const key of ['stage','kind','side','q']){
    $(key).value=state[key]||'';
    $(key).hidden=key!=='q'&&(directoryMode||view==='pipelines'||view==='magnetize');
  }
  $('q').placeholder=view==='pipelines'?'Search people, sources or events…':directoryMode?'Search people…':'Search asks or people…';
  const details={magnetize:'Private intentions and open work · No messages are sent. Results use the current workspace and filters.',home:'Review open asks and track progress across pipelines. Message history ends on '+escape(latest)+'. Newer replies may change what is open. '+link('See coverage',{view:'sources'}),sources:'What this snapshot includes and where edits live.',pipelines:'Use the visibility menu to switch boards. '+(mode==='ordinary'?'Ordinary shows names and stages. Change visibility in Including confidential.':'Each board appears only in its configured views.'),people:'Select a person to review their asks and to-dos.'};
  if(model.demo){
    details.home='Try moving “Reserve the telescope” to Waiting on. Find the same ask in People and Board.';
    details.pipelines='Select a name for details. Moving a person changes only this pipeline.';
  }
  const items=(person?personRows.get(state.pid):rows).filter(fits);
  const sub=person?(model.demo||person.local?'':'<a href="People.html#person='+encodeURIComponent(state.pid)+'&amp;section=asks&amp;history=1">Open profile</a> · ')+
    link('List',{...state,view:'list'})+' · '+link('Board',{...state,view:'board'})+' · '+link('All people',{view:'people'})+' · '+count(items.length)+' records':
    details[view]||count(items.length)+' matches'+(state.source==='archive'?' · October archive':'');
  description(person?person.name:labels[view],sub);
  const before=$('result').querySelector('.lanes')?.scrollLeft||0;
  $('result').innerHTML=view==='magnetize'?magnetize():view==='home'?home():view==='sources'?coverage():view==='pipelines'?pipelines():directoryMode?directory():view==='board'?board(items):list(items);
  if(person&&view==='people'){
    const result=$('result');
    if(person.local&&!personRows.get(state.pid).length)result.innerHTML='<p class="hint">This profile comes from your pipelines. The current snapshot has no linked work records.</p>';
    result.insertAdjacentHTML('afterbegin',profileBoards(state.pid));
  }
  if(before&&$('result').querySelector('.lanes'))$('result').querySelector('.lanes').scrollLeft=before;
}
async function change(id,status,revision){
  const r=byId.get(id);
  if(!r||!Object.hasOwn(stages,status))return;
  if(revision!==r.revision){draw();message('This card changed. Review its new state.');return}
  const edit={status,expiry:r.edit.expiry||'',date:r.edit.date||''};
  if(r.past&&activeStages.includes(status)){
    if(!confirm('The date has passed. Reopen this record without an expiry date?')){draw();return}
    edit.expiry='none';edit.date='';
  }
  try{await store.save(id,edit,revision);message('Saved locally · '+stages[status])}
  catch(e){draw();message(e.message)}
}
async function stageChange(board,id,stage){
  const card=boards.find(b=>b.key===board)?.cards.find(c=>c.id===id);
  if(!card||stage===card.stage)return;
  const {base,revision}=card;
  try{
    if(model.demo){
      store.move(board,id,stage);
      card.stage=stage;message('Stage saved in this browser');draw();return;
    }
    const res=await fetch('../pipeline-stage',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({board,id,stage,base,revision})});
    if(!res.ok)throw Error();
    card.revision=(await res.json()).revision;
    card.stage=stage;card.conflict=false;message('Stage saved in Local Network');
  }catch{message('Stage not saved. Reload to check for another edit.')}
  draw();
}
function filters(){
  const next={...state,view};
  for(const id of ['stage','kind','q','side'])next[id]=$(id).value;
  history.replaceState(null,'',hash(next));limit=40;draw();
}
$('stage').innerHTML=opts({'':'All statuses',active:'Active work',...stages,past:'History'},'');
$('scope').value=mode;
$('scope').onchange=()=>location.assign(model.links[$('scope').value]+hash({view}));
// Search already updates on input. Repainting on blur discards a pending card click.
$('tools').onchange=e=>{if(e.target!==$('q'))filters()};
$('q').oninput=filters;
$('reset').onclick=()=>{location.hash=hash({view,pid:state.pid,board:view==='pipelines'&&state.board,roster:view==='pipelines'&&state.roster});};
$('result').onchange=async e=>{
  if(e.target.id==='showOrdinary'){
    const board=e.target.dataset.key, shown=e.target.checked;
    e.target.disabled=true;
    try{
      const res=await fetch('../pipeline-visibility',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({board,shown,revision:model.visibility[board].revision})});
      if(!res.ok)throw Error();
      model.visibility[board]=await res.json();
      message('Visibility saved. Reload other open tabs to apply it.');
    }catch{message('Visibility not saved. Reload and try again.')}
    draw();return;
  }
  if(e.target.tagName!=='SELECT')return;
  const c=e.target.closest('article');
  if(c.dataset.board)return stageChange(c.dataset.board,c.dataset.row,e.target.value);
  change(c.dataset.id,e.target.value,Number(c.dataset.rev));
};
$('result').onclick=async e=>{
  if(e.target.closest('[data-inspect]')){
    const {board,row}=e.target.closest('article').dataset;
    const b=boards.find(x=>x.key===board);
    return openPerson(b,b.cards.find(c=>c.id===row));
  }
  if(e.target.hasAttribute('data-member')){
    const b=boards.find(b=>b.key===e.target.dataset.pipeline);
    return openPerson(b,b.cards.find(c=>c.id===e.target.dataset.member));
  }
  if(e.target.dataset.profile){
    const pid=e.target.dataset.profile;
    return openPerson({label:'People'},{pid,name:people[pid].name,stage:'Person',detail:{channel:'Latest contact',last:people[pid].latest}});
  }
  if(e.target.hasAttribute('data-more')){limit+=40;draw()}
  if(e.target.dataset.launch){
    try{
      const res=await fetch('../launch-board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({board:e.target.dataset.launch})});
      if(!res.ok)throw Error();
    }catch{message('Original file unavailable on this Mac.')}
  }
};
$('result').ondragstart=e=>{
  const c=e.target.closest('article[draggable=true]');
  if(!c||e.target.closest('a,select')){e.preventDefault();return}
  drag={...c.dataset};e.dataTransfer.setData('text/plain','Network card');
};
$('result').ondragover=e=>{
  const lane=e.target.closest('[data-drop]');
  if(drag&&lane&&(drag.board||Object.hasOwn(stages,lane.dataset.drop))){e.preventDefault();lane.classList.add('over')}
};
$('result').ondragleave=e=>e.target.closest('[data-drop]')?.classList.remove('over');
$('result').ondragend=()=>{drag=null;document.querySelectorAll('.over').forEach(n=>n.classList.remove('over'))};
$('result').ondrop=e=>{
  e.preventDefault();const lane=e.target.closest('[data-drop]');
  if(lane&&drag?.board)stageChange(drag.board,drag.row,lane.dataset.drop);
  else if(lane&&drag)change(drag.id,lane.dataset.drop,Number(drag.rev));
  drag=null;
};
const preference=matchMedia('(prefers-color-scheme: dark)');
function theme(){document.documentElement.classList.toggle('dark',$('theme').value==='Dark'||($('theme').value==='System'&&preference.matches))}
try{$('theme').value=localStorage.getItem('network-theme')||'System'}catch{}
$('theme').onchange=()=>{theme();try{localStorage.setItem('network-theme',$('theme').value)}catch{}};
preference.onchange=theme;theme();
window.addEventListener('hashchange',()=>{
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  limit=40;draw();window.scrollTo(0,0)});
window.addEventListener('entry-status-updated',draw);
window.addEventListener('storage',e=>{if(e.key===editKey)draw()});
draw();
})();
