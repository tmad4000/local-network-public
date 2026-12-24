/* The index uses source identities. A shared name never combines records. */
(function () {
'use strict';
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const order = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
function grouped(items) {
  const networks = items.filter(x=>x.kind==='network');
  const children = new Map(networks.map(n=>[n,[]])), parent=new Map();
  for(const s of items.filter(x=>x.kind==='source_list')){
    const hits=networks.filter(n=>s.name.startsWith(n.name+' · '));
    if(hits.length===1){children.get(hits[0]).push(s);parent.set(s,hits[0]);}
  }
  return {networks,children,parent};
}
if(typeof module!=='undefined' && module.exports){module.exports={grouped,fold};return;}
function node(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function button(text,action,cls){
  const b=node('button',text,cls); b.type='button'; b.onclick=action; return b;
}
function item(title,detail,count,active,action){
  const b=button(null,action,'item'), span=node('span',title);
  if(detail)span.append(node('small',detail));
  b.append(span); if(count!=null)b.append(node('small',String(count)));
  b.setAttribute('aria-pressed',String(active));return b;
}
function input(label){
  const n=node('input');n.type='search';n.autocomplete='off';n.placeholder=label;n.setAttribute('aria-label',label);return n;
}
function link(title,url){const a=node('a',title);a.href=url;return a;}
const fine=text=>node('small',text);
const count=n=>n.toLocaleString();
function mount({items,people,read,demo=false,lists=false}) {
  const main=document.getElementById('main');
  const classic=node('div');classic.id='nx-classic';
  while(main.firstChild)classic.append(main.firstChild);
  const bar=node('div'); bar.id='nx-bar';
  const app=node('div',null,'nx'),left=node('aside'),center=node('section'),right=node('aside');
  left.setAttribute('aria-label','Browse networks and sources');
  right.setAttribute('aria-label','Roster details');right.tabIndex=-1;
  app.append(left,center,right);app.hidden=true;main.append(bar,app,classic);
  const {networks,children,parent}=grouped(items);
  const byId=new Map(items.map(c=>[c.id,c]));
  const byPerson=new Map(people.map(p=>[p[0],p]));
  const inRoster=new Map(items.map(c=>[c,[]]));
  for(const p of people)for(const [ci,ri] of p[2])inRoster.get(items[ci])[ri]=p;
  const sources=items.filter(x=>x.kind==='source_list');
  const curated=items.filter(x=>x.kind==='personal_list');
  const savedKey='network-rosters.selections.v1.'+location.pathname.replace(/[^/]*$/,'');
  const drafts=new Map();
  const eventPattern=/\b(rsvp|invited?|invitations?|registrants?|registrations?|attend(?:ed|ees?|ance)|summit|salon|dinner|conference|gathering|retreat|symposium|reunion|meetup|workshop|luncheon|reception|party|afterparty|events?|bbq)\b/i;
  const events=sources.filter(c=>eventPattern.test(c.name));
  function decode(text){
    const saved=JSON.parse(text);
    if(!Array.isArray(saved)||saved.some(d=>!d||!/^local-[\w-]+$/.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>100||!Array.isArray(d.ids)||d.ids.some(i=>typeof i!=='string')||new Set(d.ids).size!==d.ids.length)||new Set(saved.map(d=>d.id)).size!==saved.length)throw Error();
    return saved;
  }
  function refreshDrafts(saved){
    for(const id of drafts.keys())byId.delete(id);
    drafts.clear();
    for(const {id,name,ids} of saved){
      const c={id,name,ids,local:true,kind:'personal_list',listing_count:ids.length,
        description:'Personal selection on this device. Adding a name does not send an invitation.'};
      drafts.set(id,c);byId.set(id,c);
    }
  }
  function readDrafts(){return decode(localStorage.getItem(savedKey)||'[]');}
  let storageError=false;
  try{refreshDrafts(readDrafts());}catch{storageError=true;}
  const notice=node('div',null,'fine');notice.setAttribute('role','status');
  function storeDrafts(change){
    try{
      const saved=readDrafts();
      change(saved);
      const value=JSON.stringify(saved);decode(value);
      localStorage.setItem(savedKey,value);
      if(localStorage.getItem(savedKey)!==value)throw Error();
      refreshDrafts(saved);storageError=false;
      if(current?.local)current=byId.get(current.id);
      notice.textContent='Saved in this browser. Keep a backup when changing devices.';
      return true;
    }catch{notice.textContent='Could not save. Check storage, list name or backup format.';return false;}
  }
  function newList(p){
    const name=prompt('Personal list name, for example Dinner candidates')?.trim();
    if(!name)return;
    const id='local-'+crypto.randomUUID();
    if(storeDrafts(all=>{
      if(all.some(d=>fold(d.name)===fold(name)))throw Error();
      all.push({id,name,ids:p?[p[0]]:[]});
    })){find.value='';open(byId.get(id),'lists');}
  }
  function chooser(p){
    const tools=node('div',null,'slot'),select=node('select');
    select.setAttribute('aria-label','Choose a personal list');
    for(const c of drafts.values())select.add(new Option(c.name,c.id));
    if(current?.local)select.value=current.id;
    const action=button('',()=>{
      const id=select.value,remove=drafts.get(id).ids.includes(p[0]);
      if(storeDrafts(all=>{
        const d=all.find(x=>x.id===id);
        if(remove)d.ids=d.ids.filter(i=>i!==p[0]);
        else if(!d.ids.includes(p[0]))d.ids.push(p[0]);
      })){
        if(current?.local&&current.id===id&&remove){selected=null;route();render();}
        else {sidebar();update();}
      }
    });
    function update(){action.textContent=drafts.get(select.value)?.ids.includes(p[0])?'Remove from list':'Add to list';}
    select.onchange=update;update();
    if(select.length)tools.append(select,action);
    tools.append(button('New list with this person',()=>newList(p),'plain'));
    return tools;
  }
  function personalTools(){
    const box=node('div',null,'slot');
    box.append(button('+ New list',()=>newList(null)));
    if(drafts.size){
      const a=link('Backup','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify([...drafts.values()].map(({id,name,ids})=>({id,name,ids})))));
      a.download='my-lists.json';box.append(a);
    }
    const file=node('input');file.type='file';file.accept='.json';file.hidden=true;
    file.onchange=async()=>{
      if(!file.files.length)return;
      try{
        const incoming=decode(await file.files[0].text());
        if(storeDrafts(all=>{
          for(const d of incoming){
            const existing=all.find(x=>x.id===d.id);
            if(existing){if(existing.name!==d.name)throw Error();existing.ids=[...new Set([...existing.ids,...d.ids])];}
            else all.push(d);
          }
        }))render();
      }catch{notice.textContent='Invalid backup. Nothing was imported.';}
    };
    box.append(button('Restore',()=>file.click(),'plain'),file);
    return box;
  }
  function includesItem(c){
    if(active==='networks')return c.kind==='network';
    if(active==='events')return events.includes(c);
    if(active==='personal')return c.kind==='personal_list';
    if(active==='standalone')return c.kind==='source_list'&&!parent.has(c);
    return c.kind==='source_list'||(active==='lists'&&c.kind==='personal_list');
  }
  const params=()=>new URLSearchParams(location.hash.slice(1));
  const modeKey='network-explorer.view.'+location.pathname;
  let classicRoute='',lastExplorer='',seq=0,detailSeq=0;
  let current=null,rows=[],selected=null,active='networks',page=1;
  const per=40;
  const find=input('Find a network or source'),tree=node('div');
  const search=input('Search people'),kind=node('select');
  kind.setAttribute('aria-label','Filter roster evidence');
  for(const [label,k] of [['All entries',''],['Members','MEMBER_OF'],['Listings','LISTED_IN']])kind.add(new Option(label,k));
  const top=node('div'), options=node('div',null,'slot'),list=node('div'),status=node('div',null,'slot');
  options.append(search,kind);center.append(top,options,status,list);
  const tabs=node('div',null,'slot');
  left.append(tabs,find,tree);
  const label=c=>parent.has(c)?c.name.slice(parent.get(c).name.length+3):c.name;
  const oldURL=c=>demo?'Lists.html#'+new URLSearchParams(c.kind==='network'?{network:c.name}:{list:c.id}):
    (c.kind==='network'?'Networks':'Lists')+'.html#collection='+encodeURIComponent(c.id);
  function remember(val){try{localStorage.setItem(modeKey,val);}catch{}}
  function goto(p,push=true){
    const hash='#'+p.toString();
    history[push?'pushState':'replaceState'](history.state,'',hash);
    window.dispatchEvent(new Event('hashchange'));
  }
  const originalTitle=document.title;
  let full=false;
  function focusProfile(value){
    full=value;
    app.classList.toggle('nx-full',full);
    collapse.hidden=full||app.hidden;
    document.title=full?selected[1]+' · Roster profile':originalTitle;
  }
  function route(push=false){
    const p=new URLSearchParams({nx:active});
    if(current)p.set('roster',current.id);
    if(selected)p.set('entry',selected[0]);
    if(full&&selected)p.set('profile','1');
    if(search.value)p.set('person',search.value);
    if(find.value)p.set('filter',find.value);
    if(kind.value)p.set('evidence',kind.value);
    if(page>1)p.set('pg',page);
    lastExplorer=p.toString();
    history[push?'pushState':'replaceState'](history.state,'','#'+lastExplorer);
  }
  function classicView(view){
    remember(view);
    const p=new URLSearchParams(classicRoute);
    p.set('view',view);
    if(!app.hidden&&!demo){
      if(current&&!current.local){
        p.set('collection',current.id);
        p.set('memberQ',search.value);p.set('memberKind',kind.value||'all');
        p.set('memberPage',Math.floor((page-1)*per/50)+1);
        p.set('resumeExplorer',lastExplorer);
        if((current.kind==='network')===lists){
          location.href=(lists?'Networks.html':'Lists.html')+'#'+p;
          return;
        }
      }else{
        p.delete('collection');p.delete('memberQ');p.set('resumeExplorer',lastExplorer);
      }
    }
    goto(p);
  }
  const explorer=button('Explorer',()=>{
    if(!app.hidden){if(full){focusProfile(false);route(true);render();}else if(app.classList.contains('compact'))setNav(false,true);return;}
    remember('explorer');classicRoute=params().toString();
    const p=new URLSearchParams(params().get('resumeExplorer')||lastExplorer||(lists?'nx=lists':'nx=networks'));
    const old=byId.get(params().get('collection'));
    if(old){
      const same=old.id===p.get('roster');
      if(!same){
        p.set('nx',old.kind==='network'?'networks':old.kind==='personal_list'?'lists':'sources');
        p.delete('filter');
      }
      p.set('roster',old.id);
      if(!same||params().has('memberQ')&&params().get('memberQ')!==(p.get('person')||'')){
        p.delete('entry');p.delete('pg');
      }
      if(params().has('memberQ'))p.set('person',params().get('memberQ'));
    }
    goto(p);
  });
  const table=button('Table',()=>classicView('table')),hier=button('Hierarchy',()=>classicView('folders'));
  const collapse=button('Hide sidebar',()=>setNav(!app.classList.contains('compact'),true));
  function setNav(hide,save){
    app.classList.toggle('compact',hide);
    collapse.textContent=hide?'Show sidebar':'Hide sidebar';
    collapse.setAttribute('aria-expanded',String(!hide));
    if(save)try{localStorage.setItem(modeKey+'.compact',String(hide));}catch{}
  }
  try{setNav(localStorage.getItem(modeKey+'.compact')==='true');}catch{setNav(false);}
  bar.append(explorer,table,hier,collapse,notice);
  if(storageError)notice.textContent='Personal lists unavailable. Check browser storage.';
  const legacy=document.getElementById('collection-view');
  if(legacy) (legacy.closest('label')||legacy).hidden=true;
  if(!demo){
    const body=document.getElementById('member-rows');
    if(body)new MutationObserver(()=>{
      const c=byId.get(params().get('collection'));
      if(!c)return;
      const names=new Map();
      for(const p of inRoster.get(c))names.set(p[1],names.has(p[1])?null:p);
      for(const td of body.querySelectorAll('tr td:first-child')){
        const name=td.firstChild;
        if(name?.nodeType!==3)continue;
        const p=names.get(name.data);
        const dest=new URLSearchParams({nx:c.kind==='network'?'networks':'lists',roster:c.id,person:name.data});
        if(p){dest.set('entry',p[0]);dest.set('profile','1');}
        name.replaceWith(link(name.data,'#'+dest));
      }
    }).observe(body,{childList:true});
  }
  function open(c,mode=active){
    active=mode;current=c;selected=null;page=1;kind.value='';search.value='';
    if(c&&!fold(c.name).includes(fold(find.value)))find.value='';
    route(true);render();
    if(matchMedia('(max-width:680px)').matches)center.scrollIntoView({block:'start'});
  }
  function sidebar(){
    const term=fold(find.value),match=c=>fold(c.name).includes(term);
    tabs.replaceChildren();
    for(const [name,key] of [['Networks','networks'],['My Lists','lists'],['Events','events'],['Sources','sources']]){
      const b=button(name,()=>{find.value='';open(null,key);});b.setAttribute('aria-pressed',String(active===key||key==='sources'&&active==='standalone'));tabs.append(b);
    }
    tree.replaceChildren();
    if(active==='networks')tree.append(item('All networks','Search across communities',networks.length,!current,()=>open(null)));
    if(active==='sources'||active==='standalone')tree.append(item('All sources','Event lists, classes and datasets',sources.length,!current&&active==='sources',()=>open(null,'sources')));
    if(active==='lists'||active==='events'){
      if(active==='lists'){
        if(!demo)tree.append(personalTools());
        tree.append(node('div','Personal lists','label'));
        for(const c of [...drafts.values(),...curated].filter(match))tree.append(item(c.name,'Your selection',c.listing_count,c===current,()=>open(c)));
        if(!demo&&!drafts.size&&!curated.length)tree.append(fine('Select a person to start a list. Nothing is sent.'));
      }
      const event=active==='events';
      tree.append(item(event?'Event lists':'All imports',event?'Suggested by title · check the source':'Original rosters and guest lists',event?events.length:sources.length,!current,()=>open(null)));
    }
    const roots=active==='standalone'?sources.filter(c=>!parent.has(c)):active==='sources'?sources:active==='lists'?sources:active==='events'?events:networks;
    const sorted=a=>[...a].sort((x,y)=>order.compare(x.name,y.name));
    const picked=parent.get(current)||current;
    if(active==='sources'||active==='standalone'){
      const unplaced=sources.filter(c=>!parent.has(c));
      tree.append(item('Standalone sources','No matching network title',unplaced.length,active==='standalone',()=>open(null,'standalone')));
    }
    let visible=0;
    for(const c of sorted(roots)){
      const kids=active==='networks'?children.get(c)||[]:[];
      const filtered=match(c)?kids:kids.filter(match);
      if(!match(c)&&!filtered.length)continue;
      visible++;
      const b=item(c.name,kids.length?kids.length+' sources by title':null,count(c.listing_count),c===current,()=>{
        open(c);
        const chosen=tree.querySelector('button[aria-pressed=true]');
        if(chosen&&kids.length)left.scrollTop+=chosen.getBoundingClientRect().top-left.getBoundingClientRect().top-135;
      });
      tree.append(b);
      if(filtered.length&&(picked===c||term)){
        const group=node('div',null,'tree');group.append(fine('Suggested by title'));
        const subgroups=new Map();
        for(const child of sorted(filtered)){
          const parts=label(child).split(' · ');
          let holder=group;
          if(parts.length>1){
            const key=parts.shift();
            if(!subgroups.has(key)){
              const section=node('details');section.append(node('summary',key));
              subgroups.set(key,section);group.append(section);
            }
            holder=subgroups.get(key);
            if(term||child===current)holder.open=true;
          }
          holder.append(item(parts.join(' · '),null,count(child.listing_count),child===current,()=>open(child)));
        }
        tree.append(group);
      }
    }
    if(!visible&&term)tree.append(fine('No matching imported collections.'));
  }
  function summary(){
    detailSeq++;
    focusProfile(false);app.classList.remove('picked');center.inert=false;
    right.replaceChildren(node('div','At a glance','label'),node('h2',current?.name||'Explore connections'));
    if(current){
      right.append(node('p',current.description||'Select a roster entry to see its evidence.'));
      if(current.kind==='network'){
        right.append(node('h3','Your membership'),fine(current.owner_memberships?.length?'Documented in the source.':'Not established in these records.'));
        const kids=children.get(current)||[];
        if(kids.length)right.append(node('h3',kids.length+' sources by title'),fine('Grouped by the source title. Choose a class or event on the left. Its roster stays separate.'));
      }
      if(parent.has(current))right.append(fine('Suggested grouping by source title'),button('View '+parent.get(current).name,()=>open(parent.get(current),'networks'),'plain'));
      if(!current.local)right.append(node('h3','Original view'),link('Open original roster ↗',oldURL(current)));
    }else{
      right.append(node('p','Choose a name to see where it appears and why.'),node('h3','Membership'),fine('A community can include people you have never met. Appearing on an event list alone does not establish membership.'),node('h3','Identity'),fine('Entries from different sources stay separate unless they share a source identity.'));
    }
  }
function commonNetworks(groups,base){
  const make=(tag,text)=>{
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    return el;
  };
  const area=make('div');
  area.className='common-networks';
  area.style.cssText='margin:8px 0 12px;font-size:14px;line-height:1.5;overflow-wrap:anywhere';
  const definite=refs=>refs.some(([,exact])=>exact);
  const confirmed=g=>definite(g.mine)&&definite(g.theirs);
  groups.sort((a,b)=>Number(confirmed(b))-Number(confirmed(a))||a.size-b.size||a.name.localeCompare(b.name));
  for(const isConfirmed of [true,false]){
    const part=groups.filter(g=>confirmed(g)===isConfirmed);
    if(!part.length)continue;
    const names=part.slice(0,3).map(g=>g.name).join(', ')+(part.length>3?' +'+(part.length-3):'');
    const details=make('details'),summary=make('summary');
    summary.style.cssText='cursor:pointer;padding:3px 0;font-size:14px';
    summary.append(make('strong',isConfirmed?'Networks in common':'Possible shared networks'),document.createTextNode(' · '+names));
    details.append(summary);
    for(const g of part){
      const row=make('div');
      row.style.cssText='padding:7px 0 7px 14px';
      const reason=confirmed(g)?'Both memberships documented':!definite(g.mine)&&!definite(g.theirs)?'Both identities matched by name only':!definite(g.mine)?'Your identity matched by name only':'Their identity matched by name only';
      row.append(make('strong',g.name),document.createTextNode(' · '+reason),make('br'));
      for(const [label,refs] of [['Your record',g.mine],['Their record',g.theirs]]){
        refs.forEach(([entry,exact],i)=>{
          const link=make('a',label+(refs.length>1?' '+(i+1):'')+(exact?'':' (name match)'));
          link.href=base+'Networks.html#'+new URLSearchParams({nx:'networks',entry,profile:'1',proof:'1'});
          link.style.marginRight='14px';
          row.append(link);
        });
      }
      details.append(row);
    }
    area.append(details);
  }
  return area;
}

  function compactProfile({right,profileBox,targets,refs,items,failures,p,other}){
    const kids=[...right.children],back=kids[0];
    const heading=right.querySelector(':scope > h2'),cards=right.querySelector(':scope > .nx-cards');
    if(!heading||!cards)return;
    const focused=document.activeElement;
    const label=right.querySelector(':scope > .label'),recordsTitle=cards.previousElementSibling;
    const sameAt=kids.findIndex(n=>n.tagName==='H3'&&n.textContent.startsWith('Same name'));
    const same=sameAt<0?[]:kids.slice(sameAt,kids.indexOf(recordsTitle));
    const aliases=kids.filter(n=>n.tagName==='SMALL'&&n.textContent.startsWith('Also listed as'));
    const known=new Set([back,heading,label,cards,recordsTitle,profileBox,...same,...aliases]);
    const extras=kids.filter(n=>!known.has(n));
    const article=node('article',null,'cp'),head=node('div',null,'cp-head'),actions=node('div',null,'cp-actions'),foot=node('div',null,'cp-foot');
    article.setAttribute('aria-label',p[1]);
    if(label)label.hidden=true;
    head.append(heading,...aliases);
    const notes=[...profileBox.querySelectorAll(':scope > small')];
    if(failures){
      head.append(...notes);
      head.append(fine(failures+' of '+refs.length+' records could not be checked.'));
    }else foot.append(...notes);
    actions.append(...profileBox.querySelectorAll(':scope > a'));
    for(const extra of extras){
      if(['DETAILS','BUTTON','A'].includes(extra.tagName))actions.append(extra);
      else{
        const box=node('details',null,'cp-list');
        box.append(node('summary','Add to a list'),extra);actions.append(box);
      }
    }
    const files=[...profileBox.querySelectorAll('a[download]')];
    if(files.length){
      const group=node('span',null,'cp-files');group.append(node('span','Download'));
      for(const a of files){
        const title=a.textContent;
        a.setAttribute('aria-label',title);a.textContent=title.replace('Download ','');group.append(a);
      }
      actions.append(group);
    }
    profileBox.remove();
    article.append(head);


    // Shared titles are displayed together; every record and its status stays separate below.
    const groups=new Map();
    targets.forEach((box,i)=>{
      const c=items[refs[i][0]];
      if(c.kind==='personal_list')return;
      const checked=!!box.querySelector(':scope > details');
      const tag=box.querySelector(':scope > .tag')?.textContent;
      const role=checked?box.querySelector(':scope > .tag + p')?.textContent||'':'';
      const [root,...rest]=c.name.split(' · ');
      if(c.kind==='source_list' && !rest.length && targets.some((otherBox,j)=>
        j!==i && items[refs[j][0]].kind==='network' && role && otherBox.querySelector(':scope > .tag + p')?.textContent===role))return;
      const parts=[],keys=[];
      for(const text of [...rest,...role.split(' · ')]){
        const value=text.trim().replace(/^(\d{4}) (Fall|Spring|Summer|Winter)$/,'$2 $1'),key=fold(value);
        if(/^(public alumni listing|organizer roster)$/i.test(value))continue;
        if(!value||key===fold(root)||keys.includes(key)||key==='no role recorded'||/roster observation/i.test(value))continue;
        parts.push(value);keys.push(key);
      }
      const rank=!checked?0:tag==='Documented member'?2:1;
      const id=fold(root);
      if(!groups.has(id))groups.set(id,{root,lines:[]});
      groups.get(id).lines.push({parts,keys,rank});
    });
    if(groups.size){
      const section=node('section',null,'cp-places');
      section.setAttribute('aria-label','Affiliations and listings');
      const status=['Unverified','Listed','Member'];
      for(const {root,lines} of groups.values()){
        const shown=lines.filter((a,i)=>!lines.some((b,j)=>j!==i&&b.rank>=a.rank&&a.keys.every(k=>b.keys.includes(k))&&(b.rank>a.rank||b.keys.length>a.keys.length||j<i)));
        const place=node('div',null,'cp-place'),title=node('div',null,'cp-line');
        title.append(node('strong',root));
        const bare=shown.find(x=>!x.parts.length);
        if(bare)title.append(fine(status[bare.rank]));
        place.append(title);
        for(const x of shown){
          if(!x.parts.length)continue;
          const line=node('div',null,'cp-line');
          line.append(node('span',x.parts.join(' · ')),fine(status[x.rank]));place.append(line);
        }
        section.append(place);
      }
      article.append(section);
    }

    if(actions.childElementCount)article.append(actions);
    if(same.length){
      const section=node('section',null,'cp-match'),[title,note,...links]=same;
      title.textContent=other.length===1?'Possible match':'Possible matches';
      note.textContent=other.length===1?'Another record has this name. It has not been merged.':other.length+' other records have this name. None have been merged.';
      section.append(title,note);
      if(links.length>3){
        const more=node('details');more.append(node('summary','Show '+links.length+' records'),...links);section.append(more);
      }else section.append(...links);
      article.append(section);
    }

    const records=node('details',null,'cp-support');
    records.append(node('summary','Supporting records · '+refs.length));
    records.open=!!failures;
    let undated=0;
    for(const box of targets){
      const kind=box.querySelector(':scope > .label');if(kind)kind.hidden=true;
      for(const small of box.querySelectorAll(':scope > small')){
        if(small.textContent==='Source date not recorded'){small.hidden=true;undated++;}
      }
      const evidence=box.querySelector(':scope > details');
      if(evidence)evidence.open=evidence.querySelectorAll('p').length<=3;
    }
    if(undated)records.append(fine(undated===refs.length?'No source dates are recorded.':undated+' of '+refs.length+' records have no source date.'));
    recordsTitle.remove();
    cards.className='cp-records';
    records.append(cards);article.append(records);
    if(foot.childElementCount){
      foot.replaceChildren(fine('Based on rosters only. Direct contact and message history are unverified.'));
      article.append(foot);
    }
    heading.setAttribute('role','heading');heading.setAttribute('aria-level','1');
    right.append(article);
    if(focused&&focused!==document.activeElement&&right.contains(focused))focused.focus({preventScroll:true});
  }
  function selectPerson(p,push=true){
    selected=p;
    focusProfile(push?full:params().get('profile')==='1');
    if(push)route(true);
    const ticket=++detailSeq;
    app.classList.add('picked');
    center.inert=matchMedia('(max-width:1000px)').matches;
    const close=button('← Back to roster',()=>{
      selected=null;route();summary();
      const prior=list.querySelector('[aria-pressed=true]');
      prior?.setAttribute('aria-pressed','false');
      (prior||list.querySelector('button'))?.focus({preventScroll:true});
    },'plain');
    right.replaceChildren(close,node('div','Source identity','label'),node('h2',p[1]));
    function toggleProfile(){
      focusProfile(!full);route(true);selectPerson(p,false);right.focus();
    }
    if(full){
      close.textContent='← Back to roster';
      close.onclick=toggleProfile;
      right.querySelector('.label').textContent='Roster profile';
    }else{
      const a=link('View roster profile →','#'+new URLSearchParams({...Object.fromEntries(params()),entry:p[0],profile:'1'}));
      a.className='nx-open';
      a.onclick=e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();toggleProfile();}};
      right.append(a);
    }
    right.scrollTop=0;
    if(!demo)right.append(chooser(p));
    if(p[3])right.append(fine('Also listed as '+p[3].join(', ')));
    const other=people.filter(x=>x!==p&&fold(x[1])===fold(p[1]));
    if(other.length){
      right.append(node('h3','Same name · separate records'),fine('Possible matches only. No identities have been merged.'));
      for(const x of other){
        const source=x[2].map(([i])=>items[i]).find(c=>c.kind==='source_list');
        right.append(button((source||items[x[2][0][0]]).name+' · '+x[2].length+' records →',()=>selectPerson(x),'plain'));
      }
    }
    const refs=[...p[2]].sort((a,b)=>full?Number(items[b[0]].kind==='network')-Number(items[a[0]].kind==='network'):Number(items[b[0]]===current)-Number(items[a[0]]===current));
    if(full)right.append(node('h3','Memberships and source records · '+refs.length));
    const cards=full?node('div',null,'nx-cards'):right;
    if(full)right.append(cards);
    const targets=refs.map(([ci])=>{
      const c=items[ci],box=node('div',null,'panel');
      box.append(node('div',c.kind==='network'?'Network':c.kind==='personal_list'?'My list':'Source','label'),button(c.name,()=>open(c,c.kind==='network'?'networks':c.kind==='personal_list'?'lists':'sources'),'plain'),fine('Checking evidence…'));
      cards.append(box);return box;
    });
    const shared=[];
    const profiles=new Map();
    let failures=0,next=0;
    const profileBox=node('div');profileBox.append(fine('Checking profile…'));right.querySelector('h2').after(profileBox);
    async function worker(){
      while(ticket===detailSeq&&next<refs.length){
        const i=next++,[ci,ri]=refs[i],c=items[ci],box=targets[i];
        try{
          const data=await read(c);if(ticket!==detailSeq)return;
          const row=data.rows[ri];if(row.name!==p[1]&&!p[3]?.includes(row.name))throw Error();
          box.lastChild.remove();
          if(full && c.kind==='network' && !row.is_owner && row.relation==='MEMBER_OF' && row.evidence.length && row.evidence.every(id=>data.evidence[id]) && c.owner_memberships?.length){
            const mine=[];
            data.rows.forEach((owner,j)=>{
              if(owner.is_owner && c.owner_memberships.includes(owner.id) && owner.relation==='MEMBER_OF' && owner.evidence.length && owner.evidence.every(id=>data.evidence[id])){
                mine.push([inRoster.get(c)[j][0],owner.identity_basis==='exact_source_identity']);
              }
            });
            if(mine.length)shared.push({name:c.name,size:c.listing_count,mine,theirs:[[p[0],true]]});
          }
          const title=row.relation==='MEMBER_OF'?'Documented member':row.relation==='ADDED_TO'?'Personal selection':'Source listing';
          box.append(node('p',title,'tag'),node('p',row.role||'No role recorded'),fine(row.observed_at?'Observed '+row.observed_at.slice(0,10):'Source date not recorded'));
          if(row.profile_href){
            const exact=demo||row.identity_basis==='exact_source_identity';
            profiles.set(row.profile_href,exact||profiles.get(row.profile_href)||false);
          }
          const details=node('details');details.append(node('summary','Evidence · '+row.evidence.length));
          for(const id of row.evidence){
            const e=data.evidence[id];if(e)details.append(node('p',e.dataset+' · row '+e.source_row),fine(e.source_file));
          }
          box.append(details);
        }catch{failures++;box.lastChild.textContent='Evidence unavailable. Open the original roster to retry.';}
      }
    }
    Promise.all([worker(),worker()]).then(()=>{
      if(ticket!==detailSeq)return;
      profileBox.replaceChildren();
      if(!profiles.size)profileBox.append(fine(failures?'Profile check incomplete':'No linked profile in People'));
      if(!profiles.size&&!failures){
        profileBox.append(fine('Roster evidence only. Historical message archives and current Mac coverage have not been reconciled here. A listing does not establish direct contact.'));
      }
      if(full&&!failures){
        const entries=targets.map((box,i)=>({
          collection:items[refs[i][0]].name,
          details:[...box.querySelectorAll(':scope > p, :scope > small')].map(e=>e.textContent).join(' · '),
          evidence:[...box.querySelectorAll('details p')].map(e=>e.textContent+' · '+e.nextElementSibling.textContent).join(' / ')
        }));
        const downloads=node('div',null,'slot');
        const quote=v=>'"'+String(v).replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"';
        const csv=['Name,Collection,Details,Evidence',...entries.map(r=>[p[1],r.collection,r.details,r.evidence].map(quote).join(','))].join('\r\n');
        for(const [ext,content] of [['json',JSON.stringify({name:p[1],entries},null,2)],['csv',csv]]){
          const a=link('Download '+ext.toUpperCase(),'data:text/'+ext+';charset=utf-8,'+encodeURIComponent(content));
          a.download='roster-profile.'+ext;downloads.append(a);
        }
        if(!failures)profileBox.append(downloads);
      }
      for(const [href,exact] of [...profiles].sort((a,b)=>Number(b[1])-Number(a[1])||a[0].localeCompare(b[0]))){
        const a=link(exact?'Open profile ↗':'Possible profile · name match only ↗',href);
        a.target='_blank';a.rel='noopener';profileBox.append(a);
      }
      if(full){
        compactProfile({right,profileBox,targets,refs,items,failures,p,other});
        if(shared.length){
          right.querySelector('.cp-head').append(commonNetworks(shared,''));
          const place=right.querySelector('.cp-place:only-child');
          if(shared.length===1 && place?.querySelector('strong')?.textContent===shared[0].name && place.children.length>1){
            place.firstElementChild.remove();
          }
        }
        if(params().get('proof')==='1'){
          const proof=right.querySelector('.cp-support');
          proof.open=true;
          proof.scrollIntoView({block:'nearest'});
        }
      }
    });
    for(const b of list.querySelectorAll('button.row'))b.setAttribute('aria-pressed',String(b.dataset.key===p[0]));
    if(push&&matchMedia('(max-width:1000px)').matches){right.focus();right.scrollIntoView({block:'nearest'});}
  }
  function draw(){
    const terms=fold(search.value).split(/\s+/);
    const filtered=rows.filter(({p,r})=>(!kind.value||r?.relation===kind.value)&&terms.every(t=>fold([p[1],...(p[3]||[]),r?.role].join(' ')).includes(t)));
    const size=filtered.length,pages=Math.max(1,Math.ceil(size/per));
    page=Math.min(page,pages);
    const start=(page-1)*per;
    status.replaceChildren(fine(size?count(start+1)+'–'+count(Math.min(size,start+per))+' of '+count(size)+' entries':'0 entries'));
    if(pages>1)for(const [name,step] of [['Previous',-1],['Next',1]]){
      const b=button(name,()=>{page+=step;selected=null;summary();draw();route();center.scrollTop=0;});
      b.disabled=page+step<1||page+step>pages;status.append(b);
    }
    list.replaceChildren();
    if(!size)list.append(node('p',search.value||kind.value?'No matches. Try another name or clear the filter.':current?.local?'Choose people from another roster to add them here.':'No named entries available for this selection.','fine'));
    for(const {p,r} of filtered.slice(start,start+per)){
      const context=r?r.role:p[2].filter(([i])=>includesItem(items[i])).map(([i])=>items[i].name).slice(0,2).join(' · ');
      const b=item(r?.name||p[1],context,null,p===selected,()=>selectPerson(p));b.classList.add('row');b.dataset.key=p[0];
      b.append(node('span',r?(r.relation==='MEMBER_OF'?'Member':r.relation==='ADDED_TO'?'Selected':'Listed'):p[2].length+' record'+(p[2].length===1?'':'s'),'tag'));
      const wrap=node('div',null,'nx-entry');
      const details=new URLSearchParams({nx:active});
      if(current)details.set('roster',current.id);
      if(page>1)details.set('pg',page);
      if(search.value)details.set('person',search.value);
      if(find.value)details.set('filter',find.value);
      if(kind.value)details.set('evidence',kind.value);
      details.set('nx',active);details.set('entry',p[0]);details.set('profile','1');
      const a=link('Profile','#'+details);
      a.setAttribute('aria-label','Roster profile for '+(r?.name||p[1]));
      a.onclick=e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey)return;
        e.preventDefault();selected=p;focusProfile(true);selectPerson(p);
        right.focus();
      };
      wrap.append(b,a);list.append(wrap);
    }
  }
  async function render(){
    const ticket=++seq;sidebar();summary();center.scrollTop=0;
    const mode=active==='networks'?'All networks':active==='sources'?'All sources':active==='standalone'?'Standalone sources':active==='events'?'Event lists':'All imports';
    top.replaceChildren(node('div',parent.get(current)?.name||mode,'label'),node('h2',current?label(current):'People'));
    if(!current&&active==='lists')top.append(fine(count(sources.length)+' imported lists · Your own selections stay separate.'));
    if(active==='events')top.append(fine('Suggested by title. A registration or invitation does not establish attendance.'));
    if(current){
      const links=node('div',null,'slot');
      if(current.local){
        const people=current.ids.map(id=>[id,byPerson.get(id)?.[1]||'Unavailable']);
        const missing=people.filter(([id])=>!byPerson.has(id)).length;
        if(missing)top.append(fine(missing+' unavailable records retained by ID.'));
        const quote=v=>'"'+v.replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"';
        for(const ext of ['csv','json']){
          const content=ext==='csv'?['ID,Name',...people.map(r=>r.map(quote).join(','))].join('\r\n'):JSON.stringify({list:current.name,people});
          const a=link('Download '+ext.toUpperCase(),'data:text/plain;charset=utf-8,'+encodeURIComponent(content));
          a.download='selection.'+ext;links.append(a);
        }
      }else if(!demo||current.kind!=='network'){
        links.append(fine('Download roster'));
        for(const ext of ['csv','json']){
          const a=link(ext.toUpperCase(),'person-profiles/exports/collections/rosters/'+encodeURIComponent(current.id.replace(':','-'))+'.'+ext);
          a.download='';links.append(a);
        }
      }
      if(!current.local)links.append(link('Original roster ↗',oldURL(current)));top.append(links);
    }
    search.placeholder=current?'Search this roster':'Search across '+mode.toLowerCase();
    search.setAttribute('aria-label',search.placeholder);
    kind.hidden=current?.kind!=='network';if(kind.hidden)kind.value='';
    rows=[];list.replaceChildren();status.replaceChildren(fine('Loading entries…'));
    if(current?.local){rows=current.ids.filter(id=>byPerson.has(id)).map(id=>({p:byPerson.get(id)}));}
    else if(current){
      const c=current;
      try{
        const payload=await read(c);if(ticket!==seq)return;
        rows=payload.rows.map((r,i)=>{
          const p=inRoster.get(c)[i];if(!p||p[1]!==r.name&&!p[3]?.includes(r.name))throw Error();
          return {p,r};
        });
      }catch{if(ticket===seq)status.replaceChildren(button('Retry roster',render),fine('Roster unavailable or index out of date.'));return;}
    }else{
      rows=people.filter(p=>p[2].some(([i])=>includesItem(items[i]))).map(p=>({p}));
    }
    rows.sort((a,b)=>order.compare(a.p[1],b.p[1]));draw();if(selected)selectPerson(selected,false);
  }
  function sync(){
    const p=params(),isExplorer=p.has('nx');
    collapse.hidden=!isExplorer;classic.hidden=isExplorer;app.hidden=!isExplorer;
    for(const [b,v] of [[explorer,isExplorer],[table,!isExplorer&&p.get('view')!=='folders'],[hier,!isExplorer&&p.get('view')==='folders']])b.setAttribute('aria-pressed',String(v));
    if(!isExplorer){focusProfile(false);seq++;detailSeq++;classicRoute=p.toString();return;}
    if(!classicRoute)classicRoute='view=table';
    lastExplorer=p.toString();active=['networks','sources','lists','standalone','events'].includes(p.get('nx'))?p.get('nx'):'networks';
    current=byId.get(p.get('roster'));selected=byPerson.get(p.get('entry'));
    find.value=p.get('filter')||'';search.value=p.get('person')||'';kind.value=p.get('evidence')||'';
    page=Math.max(1,parseInt(p.get('pg'))||1);render();
  }
  find.oninput=()=>{sidebar();route();};
  search.oninput=kind.onchange=()=>{page=1;selected=null;summary();draw();route();};
  window.addEventListener('hashchange',sync);
  window.addEventListener('storage',e=>{
    if(e.key!==savedKey&&e.key!==null)return;
    try{refreshDrafts(readDrafts());sync();notice.textContent='Personal lists updated in another tab.';}
    catch{notice.textContent='Could not reload personal lists.';}
  });
  window.addEventListener('resize',()=>{center.inert=!!selected&&matchMedia('(max-width:1000px)').matches;});
  window.addEventListener('app:before-refresh',e=>{if(!app.hidden){route();for(const n of [find,search,kind])e.detail?.preserve?.(n);}});
  document.getElementById('collection-view')?.addEventListener('change',sync);
  if(!location.hash){
    let preferred=demo?'table':'explorer';
    try{preferred=localStorage.getItem(modeKey)||preferred;}catch{}
    if(preferred==='explorer')history.replaceState(history.state,'','#nx='+(lists?'lists':'networks'));
    else if(preferred==='folders'){goto(new URLSearchParams('view=folders'),false);return;}
  }
  sync();
}
window.NetworkExplorer={mount};
})();
