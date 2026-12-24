// The original controls own their state and event handlers when moved into these panels.
(() => {
  const one = selector => document.querySelector(selector);
  const el = (tag, text, className) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (className) n.className = className;
    return n;
  };
  const link = (label, url) => Object.assign(el('a',label),{href:url});
  const button = (label, fn) => {
    const b = el('button',label); b.type='button'; b.addEventListener('click',fn); return b;
  };
  const nav=one('.ux-pages'), more=one('.ux-more .visibility-controls');
  const peopleURL=nav.querySelector('a').href, findingsURL=nav.querySelectorAll('a')[1].href;
  const inbox=link('Inbox',findingsURL+'#kinds=ask&askDirection=incoming&askStatus=not_set');
  inbox.title='Review incoming asks';nav.lastElementChild.before(inbox);
  more.append(one('.ux-editions'));
  const panel=(label,cls)=>{
    const d=el('dialog',null,'folio-panel '+cls);
    d.setAttribute('aria-label',label);
    const header=el('header');header.append(el('h2',label),button('Close',()=>d.close()));
    d.append(header);document.body.append(d);
    d.addEventListener('click',e=>{if(e.target===d && !e.detail)return;
      if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}
    });
    return d;
  };
  const jump=panel('Jump to','jump-panel'), query=el('input'), choices=el('div',null,'jump-results');
  query.type='search';query.placeholder='Search pages or people';query.setAttribute('aria-label',query.placeholder);
  const keys=el('p',one('#findings-view')?'↑ ↓ to choose · / to search · J / K through findings · Enter for source':'↑ ↓ to choose · Enter to open','jump-keys');
  jump.append(query,choices,keys);
  const destinations=[...nav.querySelectorAll('a')].map(a=>({name:a.textContent,url:a.href}));
  const roster=typeof data!=='undefined'&&Array.isArray(data.people)?data.people:[];
  for(const p of roster)if(p.person_id && p.person_id!=='self')destinations.push({name:p.name,url:peopleURL+'#person='+encodeURIComponent(p.person_id),person:true});
  function suggestions(){
    const q=query.value.trim().toLocaleLowerCase();
    choices.replaceChildren();
    const matches=destinations.filter(r=>(q||!r.person)&&r.name?.toLocaleLowerCase().includes(q)).slice(0,10);
    for(const r of matches){const a=link(r.name,r.url);a.append(el('small',r.person?'Person':'Page'));
      a.addEventListener('click',()=>jump.close());choices.append(a);}
    if(q&&!roster.length){
      const directory=link('Search people for “'+query.value.trim()+'”',peopleURL+'#q='+encodeURIComponent(query.value.trim()));
      directory.addEventListener('click',()=>jump.close());choices.append(directory);
    }else if(!matches.length)choices.append(el('p','No matches.'));
  }
  const openJump=()=>{query.value='';suggestions();jump.showModal();query.focus();};
  const jumpButton=button('Jump',openJump);jumpButton.className='jump-trigger';jumpButton.append(el('kbd',navigator.platform.includes('Mac')?'⌘K':'Ctrl K'));
  one('.ux-more').before(jumpButton);
  query.addEventListener('input',suggestions);
  jump.addEventListener('keydown',e=>{
    const links=[...choices.querySelectorAll('a')],index=links.indexOf(document.activeElement);
    if(e.key==='Enter'&&e.target===query&&links.length){e.preventDefault();links[0].click();}
    if(['ArrowDown','ArrowUp'].includes(e.key)&&links.length){
      e.preventDefault();if(e.key==='ArrowUp'&&index<=0)query.focus();else links[(index+(e.key==='ArrowDown'?1:-1)+links.length)%links.length].focus();
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey)return;
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!one('dialog[open]')){e.preventDefault();openJump();return;}
    if(e.ctrlKey||e.metaKey||one('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
    const search=one('#search')||one('#q');
    if(e.key==='/'&&search?.getClientRects().length){e.preventDefault();search.focus();search.select();return;}
    if(e.key==='j'||e.key==='k'){
      const rows=[...document.querySelectorAll('#results article.card')].filter(n=>n.getClientRects().length);
      if(!rows.length)return;
      const index=rows.indexOf(e.target.closest('article.card'));
      const row=rows[Math.max(0,Math.min(rows.length-1,index+(e.key==='j'?1:-1)))];
      row.tabIndex=-1;row.focus();e.preventDefault();
    }
    if(e.key==='Enter'&&e.target.matches('#results article.card')){e.preventDefault();e.target.querySelector('[data-source-ref]')?.click();}
  });
  const goals=one('#goals');
  if(goals){
    const tools=one('.goal-tools');if(tools)more.append(tools);
    function progress(){
      for(const form of goals.querySelectorAll('.goal-card > .goal-controls')){
        const edit=el('details',null,'progress-editor'),summary=el('summary','Record progress');
        form.before(edit);edit.append(summary,form);
      }
    }
    progress();new MutationObserver(progress).observe(goals,{childList:true,subtree:true});
  }
  const view=one('#findings-view');
  if(!view)return;
  document.body.classList.add('folio-stream');
  const title=one('.network-header h1'),controls=one('#finding-filters'),toolbar=one('#findings-view .toolbar');
  const filterPanel=panel('Filter findings','filter-panel');
  toolbar.querySelector('.workspace-toggle').remove();
  controls.hidden=false;
  const personFilter=one('.person-filter'),sort=one('.review-view-controls'),chips=one('#active-filters');
  const category=controls.querySelector('[aria-label="Finding category"]');
  filterPanel.append(personFilter,controls,sort);
  const info=one('#profile');
  const originalLayout=one('#layout');filterPanel.append(info);
  originalLayout.classList.add('stream-list');
  const filters=button('Filters',()=>filterPanel.showModal());filters.setAttribute('aria-haspopup','dialog');
  const primary=one('.primary-filters');primary.append(filters);
  const views=el('details',null,'stream-views'),summary=el('summary','Views'),menu=el('div',null,'stream-view-menu');
  views.append(summary,menu);
  const reviewViews=one('nav[aria-label="Review views"]'),shortcuts=one('.ux-tasks');
  const back=shortcuts.querySelector('a[href*="section="]');if(back)one('.network-header').prepend(back);
  menu.append(reviewViews,shortcuts);
  menu.addEventListener('click',e=>{if(e.target.closest('button,a'))views.open=false;});
  document.addEventListener('click',e=>{if(!views.contains(e.target))views.open=false;});
  views.addEventListener('keydown',e=>{if(e.key==='Escape'){views.open=false;summary.focus();}});
  one('.network-title').append(views);
  more.append(one('.snapshot-summary'));
  toolbar.after(category,chips);
  one('#search').placeholder='Search findings…';one('#search').setAttribute('aria-label','Search findings');
  const profile=link('Open profile',peopleURL);title.after(profile);profile.className='stream-profile';
  // Expose search syntax from inside Filters as well.
  filterPanel.append(one('.search-tip'));
  function reflect(){
    const person=maps.people.get(state.person), isInbox=state.kinds==='ask'&&state.askDirection==='incoming'&&state.askStatus==='not_set';
    const related=view.hidden;
    title.textContent=related?'Reconnect & follow up':person?person.name:isInbox?'Inbox':'Findings';
    if(person)profile.href=peopleURL+'#person='+encodeURIComponent(person.person_id);
    profile.hidden=!person||related;
    const findingNav=nav.querySelectorAll('a')[1];
    if(isInbox&&!related){inbox.setAttribute('aria-current','page');findingNav.removeAttribute('aria-current');}
    else{inbox.removeAttribute('aria-current');findingNav.setAttribute('aria-current','page');}
    const extras=chips.childElementCount+state.kinds.split(',').filter(Boolean).length;
    filters.textContent=extras?'Filters · '+extras:'Filters';
    for(const b of category.querySelectorAll('button')){
      const short={all:'All',actions:'To-dos & asks',reference:'Resources & knowledge',offers:'Offers',introductions:'Introductions'}[b.dataset.category];
      const empty=/\(0\)$/.test(b.textContent);b.hidden=empty&&b.getAttribute('aria-pressed')!=='true';
      b.dataset.short=short;
    }
    document.title=[related?'Reconnect & follow up':isInbox?'Inbox':'Findings',!related&&person?.name,one('.ux-switch strong').textContent].filter(Boolean).join(' · ');
  }
  const byId=new Map(data.items.map(row=>[row.canonical_id,row]));
  function ledgerRow(card){
    const row=byId.get(card.dataset.findingId),heading=card.querySelector(':scope > h2');
    if(!row||!heading||card.classList.contains('ledger-row'))return;
    card.classList.add('ledger-row');
    if(row.kind==='resource'&&row.title==='Shared reference concerning a link shared in the conversation'&&!row.resource_urls?.length){
      heading.textContent='Untitled resource';
    }
    const urls=card.querySelectorAll(':scope > .resource-links .resource-link a');
    if(row.kind==='resource'&&urls.length===1&&!heading.querySelector('a')){
      const destination=urls[0].cloneNode(false);destination.textContent=heading.textContent;
      heading.replaceChildren(destination);card.classList.add('linked-resource');
    }
    const meta=el('div',null,'ledger-line');
    const kind=({task:'To-do',ask:'Ask',knowledge:'Knowledge',resource:'Resource'})[row.kind]||row.kind;
    const label=el('span',kind,'ledger-kind'),date=el('time',dateText(row.source_created_at));
    const status=findingStatus(row);
    meta.append(label,date);
    if(['open','in_progress','deferred','closed'].includes(status)){
      meta.append(el('span',askStatusLabels[status],'ledger-status'));
    }
    const author=row.source_author;
    if(author&&author.actor_id!==state.person)meta.append(el('span',author.name||author.label));
    const src=card.querySelector(':scope > [data-source-ref]');
    if(src)meta.append(src);
    const action=button('•••',()=>{
      const expanded=card.classList.toggle('row-expanded');
      action.setAttribute('aria-expanded',String(expanded));
    });
    action.className='ledger-actions';action.title='Finding actions and details';
    action.setAttribute('aria-label','Actions for '+row.title);action.setAttribute('aria-expanded','false');
    meta.append(action);
    card.prepend(meta);
  }
  const results=one('#results');
  function groupUntitled(){
    if(state.search)return;
    let run=[];
    function finish(){
      if(run.length>1){
        const group=el('details',null,'untitled-group'),title=el('summary',run.length+' untitled resources');
        const first=byId.get(run[0].dataset.findingId),last=byId.get(run[run.length-1].dataset.findingId);
        const from=dateText(first.source_created_at),to=dateText(last.source_created_at);
        title.append(el('small',from===to?from:from+' – '+to));
        run[0].before(group);group.append(title,...run);
      }
      run=[];
    }
    for(const node of [...results.children]){
      const r=byId.get(node.dataset.findingId);
      if(r?.kind==='resource'&&r.title==='Shared reference concerning a link shared in the conversation'&&
         !r.resource_urls?.length&&!['open','in_progress'].includes(findingStatus(r)))run.push(node);
      else finish();
    }
    finish();
  }
  results.querySelectorAll('article.card').forEach(ledgerRow);groupUntitled();
  new MutationObserver(records=>{
    for(const record of records)for(const n of record.addedNodes){
      if(n.nodeType!==1)continue;
      if(n.matches('article.card'))ledgerRow(n);
      else n.querySelectorAll('article.card').forEach(ledgerRow);
    }
    if(records.some(r=>r.target===results&&[...r.addedNodes].some(n=>n.matches?.('article.card'))))groupUntitled();
  }).observe(results,{childList:true,subtree:true});
  const observer=new MutationObserver(reflect);
  observer.observe(one('#count'),{childList:true});observer.observe(view,{attributes:true,attributeFilter:['hidden']});
  reflect();
})();
