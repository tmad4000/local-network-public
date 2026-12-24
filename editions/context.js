(() => {
  const dialog=document.createElement('dialog');
  dialog.className='source-context';
  dialog.setAttribute('aria-label','Conversation context');
  dialog.innerHTML='<header><h2>Conversation context</h2><form method="dialog"><button aria-label="Close context">Close</button></form></header><div class="context-turns" aria-live="polite"></div><footer></footer>';
  document.body.append(dialog);
  const turns=dialog.querySelector('.context-turns'),footer=dialog.querySelector('footer');
  let active,trigger,annotation;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  async function show(opener,fields) {
    active?.abort();
    const request=new AbortController();
    active=request;
    if(!dialog.contains(opener)){
      trigger=opener;annotation=opener.closest('article,li.person-finding')?.querySelector('template.source-annotations');
    }
    turns.textContent='Loading messages…';footer.replaceChildren();
    if(!dialog.open)dialog.showModal();
    try {
      const response=await fetch(dialog.dataset.endpoint,{method:'POST',body:new URLSearchParams(fields),signal:request.signal,cache:'no-store'});
      if(!response.ok)throw new Error();
      const data=await response.json();
      if(active!==request)return;
      turns.replaceChildren();
      for(const m of data.messages){
        const article=document.createElement('article');
        if(m.target)article.className='cited';
        article.append(node('strong',m.actor),node('small',[m.target?'Cited message':'',(m.time||'').slice(0,16).replace('T',' ')].filter(Boolean).join(' · ')),node('p',m.body));
        turns.append(article);
      }
      if(annotation?.content.childElementCount){
        const aside=node('section','');aside.className='record-notes';
        aside.append(node('h3','About this entry'),annotation.content.cloneNode(true));turns.append(aside);
      }
      const link=node('a','Open full conversation');link.href=data.href;footer.append(link);
      turns.querySelector('.cited')?.scrollIntoView({block:'nearest'});
    }catch(error){if(!request.signal.aborted)turns.textContent='These messages are unavailable in this view.';}
  }
  dialog.dataset.endpoint=document.querySelector('meta[name="context-endpoint"]').content;
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('close',()=>{active?.abort();active=null;turns.replaceChildren();footer.replaceChildren();trigger?.focus({preventScroll:true});});
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const t=event.target.closest('a,button');if(!t||dialog.contains(t)&&!t.closest('.record-notes'))return;
    let fields;
    if(t.dataset.sourceRef)fields={ref:t.dataset.sourceRef};
    else if(t.tagName==='A'){
      const url=new URL(t.href,location.href);
      const path=/\/chats\/((?:apple|whatsapp)-[a-f0-9]{24})\.html$/.exec(url.pathname);
      const pos=/^#turn-(\d+)$/.exec(url.hash);
      if(url.origin===location.origin&&path&&pos)fields={chat:path[1],position:pos[1]};
    }
    if(fields){event.preventDefault();show(t,fields);}
  });
})();
