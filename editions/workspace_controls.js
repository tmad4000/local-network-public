(() => {
  const narrow=matchMedia('(max-width: 820px)');
  function toggle(target,key,caption,initial,setVisible){
    const button=document.createElement('button');
    button.type='button';button.className='workspace-toggle';
    button.setAttribute('aria-controls',target.id);
    const store='my-network-layout-v1:'+key+(narrow.matches?':compact':':wide');
    let saved;try{saved=localStorage.getItem(store);}catch{}
    let open=saved===null||saved===undefined?initial:saved==='open';
    function paint(){
      button.textContent=(open?'Hide ':'Show ')+caption;
      button.setAttribute('aria-expanded',String(open));
      setVisible(open);
    }
    button.addEventListener('click',()=>{
      open=!open;try{localStorage.setItem(store,open?'open':'closed');}catch{}paint();
    });
    paint();return button;
  }
  const layout=document.querySelector('.folio-layout');
  if(layout){
    const list=layout.querySelector('.folio-directory');
    list.id='people-directory';
    const button=toggle(list,'people','people list',!narrow.matches || !location.hash.includes('person=p-'),open=>{
      layout.dataset.directory=open?'open':'closed';
    });
    layout.before(button);
    function alignCompactProfile(){
      if(!narrow.matches || !document.body.classList.contains('person-selected'))return;
      const target=layout.dataset.directory==='closed'?button:document.getElementById('person-detail');
      const header=document.querySelector('.ux-switch');
      const inset=header && getComputedStyle(header).position==='sticky'?header.getBoundingClientRect().height:0;
      target.style.scrollMarginTop=(inset+8)+'px';
      target.scrollIntoView({block:'start'});
    }
    alignCompactProfile();
    window.addEventListener('hashchange',alignCompactProfile);
    document.addEventListener('click',e=>{
      const a=e.target.closest('.folio-directory a, #person-detail > a:first-child');
      if(!a || !narrow.matches)return;
      const returning=!a.closest('.folio-directory');
      if((button.getAttribute('aria-expanded')==='true')!==returning)button.click();
    });
  }
  const toolbar=document.querySelector('#findings-view .toolbar');
  if(toolbar){
    const primary=toolbar.querySelector('.primary-filters');
    const panel=document.createElement('div');panel.id='finding-filters';
    while(primary.nextElementSibling)panel.append(primary.nextElementSibling);
    const button=toggle(panel,'filters','filters',!narrow.matches,open=>{panel.hidden=!open;});
    primary.after(button,panel);
    const chips=document.getElementById('active-filters');
    function reflectFilters(){
      const collapsed=button.getAttribute('aria-expanded')==='false';
      const count=chips.children.length;
      button.textContent=(collapsed?'Show':'Hide')+' filters'+(collapsed && count?' ('+count+' active)':'');
    }
    new MutationObserver(reflectFilters).observe(chips,{childList:true});
    button.addEventListener('click',reflectFilters);reflectFilters();
    const split=document.getElementById('review-split'),chats=document.getElementById('chat-list');
    if(split&&chats){
      const chatToggle=toggle(chats,'chats','chat list',!narrow.matches,open=>{split.dataset.chatList=open?'open':'closed';});
      chatToggle.classList.add('chat-list-toggle');split.before(chatToggle);
      const reflect=()=>{chatToggle.hidden=split.classList.contains('without-chat-list');};
      new MutationObserver(reflect).observe(split,{attributes:true,attributeFilter:['class']});reflect();
    }
  }
})();
