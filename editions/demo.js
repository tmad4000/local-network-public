// Browser-only store for the fictional sample. Never opens an owner workspace.
globalThis.NetworkEntryStatus = (() => {
  const key='local-network-fictional-demo-v1';
  function read(){
    try {return JSON.parse(localStorage.getItem(key))||{asks:{},cards:{}}}
    catch {return {asks:{},cards:{}}}
  }
  let data=read();
  function persist(next) {
    try {localStorage.setItem(key, JSON.stringify(next))}
    catch {throw Error('This browser does not allow local storage. Changes could not be saved.')}
    data=next;
  }
  function initialize(model) {
    const day=offset=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now()-86400000*offset);
    for(const p of Object.values(model.people))p.latest=day(p.days);
    for(const r of model.rows){
      r.day=day(r.days);
      if(r.expired)r.through=day(2);
    }
    for(const b of model.boards)for(const c of b.cards){
      const stage=data.cards[b.key+'/'+c.id];
      if(b.stages.includes(stage))c.stage=stage;
    }
    document.getElementById('clear-demo').onclick=()=>{
      localStorage.removeItem(key);
      location.reload();
    };
  }
  function save(id,edit,revision) {
    const next=read();
    if((next.asks[id]?.revision||0)!==revision){
      data=next;
      window.dispatchEvent(new Event('entry-status-updated'));
      throw Error('This ask changed. Review the latest status and try again.');
    }
    next.asks[id]={edit,revision:revision+1};
    persist(next);
    window.dispatchEvent(new Event('entry-status-updated'));
  }
  function move(board,id,stage){
    const next=read();
    next.cards[board+'/'+id]=stage;
    persist(next);
  }
  function intentions(op,fields){
    const next=read();
    const items=next.intentions||[];
    if(op==='add')items.unshift({id:items.length+1,title:fields.title,done:false,revision:0});
    if(op==='toggle'){
      const item=items.find(t=>t.id===fields.id);
      if(!item||item.revision!==fields.revision)throw Error('Refresh first');
      item.revision++;item.done=!item.done;
    }
    if(op!=='list')persist({...next,intentions:items});
    return items;
  }
  return {initialize,intentions,get:id=>data.asks[id],save,move};
})();
