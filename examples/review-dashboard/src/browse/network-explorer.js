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
  function route(push=false){
    const p=new URLSearchParams({nx:active});
    if(current)p.set('roster',current.id);
    if(selected)p.set('entry',selected[0]);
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
      if(current){
        p.set('collection',current.id);
        p.set('memberQ',search.value);p.set('memberKind',kind.value||'all');
        p.set('memberPage',Math.floor((page-1)*per/50)+1);
        p.set('resumeExplorer',lastExplorer);
        if((current.kind==='network')===lists){
          location.href=(lists?'Networks.html':'Lists.html')+'#'+p;
          return;
        }
      }else{
        p.delete('collection');p.delete('memberQ');
      }
    }
    goto(p);
  }
  const explorer=button('Explorer',()=>{
    if(!app.hidden)return;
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
  bar.append(explorer,table,hier,node('span','Networks are communities. Sources are records. My Lists are your selections.'));
  function open(c,mode=active){
    active=mode;current=c;selected=null;page=1;kind.value='';search.value='';
    if(c&&!fold(c.name).includes(fold(find.value)))find.value='';
    route(true);render();
    if(matchMedia('(max-width:680px)').matches)center.scrollIntoView({block:'start'});
  }
  function sidebar(){
    const term=fold(find.value),match=c=>fold(c.name).includes(term);
    tabs.replaceChildren();
    for(const [name,key] of [['Networks','networks'],['Sources','sources'],['My Lists','lists']]){
      const b=button(name,()=>{find.value='';open(null,key);});b.setAttribute('aria-pressed',String(active===key||key==='sources'&&active==='standalone'));tabs.append(b);
    }
    tree.replaceChildren();
    if(active==='networks')tree.append(item('All networks','Search across communities',networks.length,!current,()=>open(null)));
    if(active==='sources'||active==='standalone')tree.append(item('All sources','Event lists, classes and datasets',sources.length,!current&&active==='sources',()=>open(null,'sources')));
    const roots=active==='standalone'?sources.filter(c=>!parent.has(c)):active==='sources'?sources:active==='lists'?curated:networks;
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
    if(!visible)tree.append(fine(active==='lists'&&!curated.length?'No saved personal lists. Source rosters are under Sources.':'No matching collections.'));
  }
  function summary(){
    detailSeq++;
    app.classList.remove('picked');center.inert=false;
    right.replaceChildren(node('div','At a glance','label'),node('h2',current?.name||'Explore connections'));
    if(current){
      right.append(node('p',current.description||'Select a roster entry to see its evidence.'));
      if(current.kind==='network'){
        right.append(node('h3','Your membership'),fine(current.owner_memberships?.length?'Documented in the source.':'Not established in these records.'));
        const kids=children.get(current)||[];
        if(kids.length)right.append(node('h3',kids.length+' sources by title'),fine('Grouped by the source title. Choose a class or event on the left. Its roster stays separate.'));
      }
      if(parent.has(current))right.append(fine('Suggested grouping by source title'),button('View '+parent.get(current).name,()=>open(parent.get(current),'networks'),'plain'));
      right.append(node('h3','Original view'),link('Open original roster ↗',oldURL(current)));
    }else{
      right.append(node('p','Choose a name to see where it appears and why.'),node('h3','Membership'),fine('A community can include people you have never met. Appearing on an event list alone does not establish membership.'),node('h3','Identity'),fine('Entries from different sources stay separate unless they share a source identity.'));
    }
  }
  function selectPerson(p,push=true){
    selected=p;if(push)route(true);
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
    right.scrollTop=0;
    if(p[3])right.append(fine('Also listed as '+p[3].join(', ')));
    const other=people.filter(x=>x!==p&&fold(x[1])===fold(p[1]));
    if(other.length){
      right.append(node('h3','Same name · separate records'),fine('Possible matches only. No identities have been merged.'));
      for(const x of other.slice(0,5))right.append(button(items[x[2][0][0]].name,()=>selectPerson(x),'plain'));
    }
    const refs=[...p[2]].sort((a,b)=>Number(items[b[0]]===current)-Number(items[a[0]]===current));
    const targets=refs.map(([ci])=>{
      const c=items[ci],box=node('div',null,'panel');
      box.append(node('div',c.kind==='network'?'Network':c.kind==='personal_list'?'My list':'Source','label'),button(c.name,()=>open(c,c.kind==='network'?'networks':c.kind==='personal_list'?'lists':'sources'),'plain'),fine('Checking evidence…'));
      right.append(box);return box;
    });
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
      if(!profiles.size)profileBox.append(fine(failures?'Profile check incomplete':'No linked profile'));
      for(const [href,exact] of [...profiles].sort((a,b)=>Number(b[1])-Number(a[1])||a[0].localeCompare(b[0]))){
        const a=link(exact?'Open profile ↗':'Possible profile · name match only ↗',href);
        a.target='_blank';a.rel='noopener';profileBox.append(a);
      }
    });
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.key===p[0]));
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
    if(!size&&!(active==='lists'&&!curated.length))list.append(node('p',search.value||kind.value?'No matches. Try another name or clear the filter.':active==='lists'?'Your own selections will appear here. Browse Sources for imported rosters.':'No named entries available for this selection.','fine'));
    for(const {p,r} of filtered.slice(start,start+per)){
      const context=r?r.role:p[2].filter(([i])=>(active!=='standalone'||!parent.has(items[i]))&&items[i].kind===(active==='networks'?'network':active==='lists'?'personal_list':'source_list')).map(([i])=>items[i].name).slice(0,2).join(' · ');
      const b=item(r?.name||p[1],context,null,p===selected,()=>selectPerson(p));b.classList.add('row');b.dataset.key=p[0];
      b.append(node('span',r?(r.relation==='MEMBER_OF'?'Member':r.relation==='ADDED_TO'?'Selected':'Listed'):p[2].length+' record'+(p[2].length===1?'':'s'),'tag'));
      list.append(b);
    }
  }
  async function render(){
    const ticket=++seq;sidebar();summary();center.scrollTop=0;
    const mode=active==='networks'?'All networks':active==='sources'?'All sources':active==='standalone'?'Standalone sources':'My Lists';
    top.replaceChildren(node('div',parent.get(current)?.name||mode,'label'),node('h2',current?label(current):active==='lists'?'Personal selections':'People'));
    if(!current&&active==='lists'&&!curated.length){
      top.append(node('p','No personal lists have been saved. Looking for a class or event?'),button('Browse imported sources',()=>open(null,'sources'),'plain'));
    }
    if(current){
      const links=node('div',null,'slot');
      if(!demo||current.kind!=='network'){
        links.append(fine('Download roster'));
        for(const ext of ['csv','json']){
          const a=link(ext.toUpperCase(),'person-profiles/exports/collections/rosters/'+encodeURIComponent(current.id.replace(':','-'))+'.'+ext);
          a.download='';links.append(a);
        }
      }
      links.append(link('Original roster ↗',oldURL(current)));top.append(links);
    }
    search.placeholder=current?'Search this roster':'Search across '+mode.toLowerCase();
    search.setAttribute('aria-label',search.placeholder);
    kind.hidden=current?.kind!=='network';if(kind.hidden)kind.value='';
    rows=[];list.replaceChildren();status.replaceChildren(fine('Loading entries…'));
    if(current){
      const c=current;
      try{
        const payload=await read(c);if(ticket!==seq)return;
        rows=payload.rows.map((r,i)=>{
          const p=inRoster.get(c)[i];if(!p||p[1]!==r.name&&!p[3]?.includes(r.name))throw Error();
          return {p,r};
        });
      }catch{if(ticket===seq)status.replaceChildren(button('Retry roster',render),fine('Roster unavailable or index out of date.'));return;}
    }else{
      const type=active==='networks'?'network':active==='sources'?'source_list':'personal_list';
      rows=people.filter(p=>p[2].some(([i])=>items[i].kind===type&&(active!=='standalone'||!parent.has(items[i])))).map(p=>({p}));
    }
    rows.sort((a,b)=>order.compare(a.p[1],b.p[1]));draw();if(selected)selectPerson(selected,false);
  }
  function sync(){
    const p=params(),isExplorer=p.has('nx');
    classic.hidden=isExplorer;app.hidden=!isExplorer;
    for(const [b,v] of [[explorer,isExplorer],[table,!isExplorer&&p.get('view')!=='folders'],[hier,!isExplorer&&p.get('view')==='folders']])b.setAttribute('aria-pressed',String(v));
    if(!isExplorer){seq++;detailSeq++;classicRoute=p.toString();return;}
    if(!classicRoute)classicRoute='view=table';
    lastExplorer=p.toString();active=['networks','sources','lists','standalone'].includes(p.get('nx'))?p.get('nx'):'networks';
    current=byId.get(p.get('roster'));selected=byPerson.get(p.get('entry'));
    find.value=p.get('filter')||'';search.value=p.get('person')||'';kind.value=p.get('evidence')||'';
    page=Math.max(1,parseInt(p.get('pg'))||1);render();
  }
  find.oninput=()=>{sidebar();route();};
  search.oninput=kind.onchange=()=>{page=1;selected=null;summary();draw();route();};
  window.addEventListener('hashchange',sync);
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
