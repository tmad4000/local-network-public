'use strict';
const $=id=>document.getElementById(id);
const data=JSON.parse($('browse-data').textContent);
const labels={open:'Open',closed:'Closed',deferred:'Deferred',archived:'Archived',not_set:'Not confirmed'};
const defaults={tab:'me',q:'',person:'',kind:'',status:'active',hidden:''};
const state={...defaults};
const batch=50;
let limit=batch,edits=readEdits();
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function link(text,href){const node=el('a',text);node.href=href;return node;}
function readEdits(){try{const saved=JSON.parse(localStorage.getItem(data.editsKey)||'{}');return saved&&typeof saved==='object'?saved:{};}catch{return {};}}
function status(row){const edit=edits[row.id];return edit&&Object.hasOwn(labels,edit.status)?edit.status:row.status;}
function likelyExpired(row,today){
  const edit=edits[row.id]||{};
  if(edit.expiry==='none')return false;
  if(edit.expiry==='date')return Boolean(edit.date)&&edit.date<today;
  return Boolean(row.through)&&row.through<today;
}
function today(){const now=new Date();return new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function results(){
  const terms=norm(state.q).split(/\s+/).filter(Boolean),day=today();
  return data.rows.filter(row=>(state.tab==='all'||row.on.includes(state.tab))&&(!state.person||row.people.includes(state.person))&&
    (!state.kind||row.kind===state.kind)&&(state.status==='active'?!['closed','archived'].includes(status(row)):!state.status||status(row)===state.status)&&
    (state.hidden||!row.routine&&!likelyExpired(row,day))&&
    terms.every(term=>norm([row.title,row.body,row.who,...row.people.map(id=>data.people[id])].join(' ')).includes(term)));
}
function saveStatus(row,value){
  const latest=readEdits(),next={...latest[row.id],status:value};
  if(!value)delete next.status;
  if(next.status||next.expiry)latest[row.id]=next;else delete latest[row.id];
  try{localStorage.setItem(data.editsKey,JSON.stringify(latest));edits=latest;}
  catch{$('count').textContent='Browser storage is unavailable, so the status was not saved.';return;}
  render();
}
function card(row){
  const item=el('li',undefined,'ask-card'),top=el('div',undefined,'ask-top'),select=el('select');
  select.setAttribute('aria-label','Status of '+row.title);
  for(const [value,label] of [['','From source · '+labels[row.status]],...Object.entries(labels)]){const option=el('option',label);option.value=value;select.append(option);}
  select.value=Object.hasOwn(labels,edits[row.id]?.status||'')?edits[row.id].status:'';
  select.addEventListener('change',()=>saveStatus(row,select.value));
  const flags=[row.kind==='ask'?'Ask':'To-do',row.date.slice(0,10),labels[status(row)],row.routine?'Routine coordination':'',likelyExpired(row,today())?'Likely expired':''];
  top.append(el('span',flags.filter(Boolean).join(' · '),'muted'),select);
  const who=el('p',row.who,'muted'),title=el('h2');
  title.append(link(row.title,'Review.html#search='+encodeURIComponent(row.id)+'&askTiming=all'));
  item.append(top,title,who);
  if(row.body&&row.body!==row.title)item.append(el('p',row.body));
  if(row.sources.length){
    const details=el('details');details.append(el('summary',row.sources.length===1?'View source':'View '+row.sources.length+' sources'));
    for(const source of row.sources)details.append(el('p',source.date.slice(0,10)+' · '+source.channel,'muted'),el('blockquote',source.text));
    item.append(details);
  }
  const names=el('p');
  row.people.forEach((id,index)=>{if(index)names.append(document.createTextNode(' · '));names.append(link(data.people[id],'wiki/'+encodeURIComponent(id)+'.html'));});
  item.append(names);
  return item;
}
function route(){const changed=Object.entries(state).filter(([key,value])=>value!==defaults[key]);return '#'+new URLSearchParams(changed);}
function render(){
  const rows=results();
  $('asks').replaceChildren(...rows.slice(0,limit).map(card));
  $('count').textContent=Math.min(limit,rows.length)+' of '+rows.length+' shown';
  $('more').hidden=limit>=rows.length;$('empty').hidden=Boolean(rows.length);
  for(const button of document.querySelectorAll('[data-tab]'))button.setAttribute('aria-pressed',String(button.dataset.tab===state.tab));
}
function restore(){
  const params=new URLSearchParams(location.hash.slice(1));
  for(const key of Object.keys(defaults))state[key]=params.has(key)?params.get(key):defaults[key];
  if(!['me','others','all'].includes(state.tab))state.tab='me';
  // A person link from elsewhere means everything for that person.
  if(params.has('person')&&!params.has('tab'))state.tab='all';
  if(!data.people[state.person])state.person='';
  for(const key of ['q','person','kind','status'])$(key).value=state[key];
  $('hidden').checked=Boolean(state.hidden);limit=batch;
}
function changed(){limit=batch;try{history.replaceState(history.state,'',route());}catch{}render();}
for(const [id,name] of Object.entries(data.people).sort((a,b)=>a[1].localeCompare(b[1]))){const option=el('option',name);option.value=id;$('person').append(option);}
for(const key of ['q','person','kind','status'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;changed();});
$('hidden').addEventListener('change',()=>{state.hidden=$('hidden').checked?'1':'';changed();});
for(const button of document.querySelectorAll('[data-tab]'))button.addEventListener('click',()=>{state.tab=button.dataset.tab;changed();});
$('more').addEventListener('click',()=>{limit+=batch;render();});
$('clear').addEventListener('click',()=>{Object.assign(state,defaults);location.hash='';restore();render();});
window.addEventListener('hashchange',()=>{restore();render();});
window.addEventListener('storage',event=>{if(event.key===data.editsKey){edits=readEdits();render();}});
restore();render();
