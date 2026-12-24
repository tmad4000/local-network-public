(() => {
  const items=[], index=new Map();
  function add(id,name,kind,members){
    const rows=[],evidence={},ci=items.length;
    for(const {person_id:key,name:label,source} of members){
      if(!index.has(key))index.set(key,[key,label,[]]);
      const row=rows.length;
      index.get(key)[2].push([ci,row]);
      evidence[row]={dataset:source.name,source_row:source.members.findIndex(x=>x.person_id===key)+1,source_file:'Fictional sample'};
      rows.push({name:label,relation:'LISTED_IN',role:source.name,profile_href:'People.html#person='+encodeURIComponent(key),evidence:[row]});
    }
    items.push({id,name,kind,listing_count:rows.length,detail:{rows,evidence}});
  }
  for(const n of data.networks){
    const members=new Map();
    for(const d of data.datasets.filter(d=>d.networks.includes(n.name)))
      for(const m of d.members)members.set(m.person_id,{...m,source:d});
    add('network:'+n.name,n.name,'network',[...members.values()]);
  }
  for(const d of data.datasets)add(d.id,(d.networks.length===1?d.networks[0]+' · ':'')+d.name,'source_list',d.members.map(m=>({...m,source:d})));
  window.NetworkExplorer.mount({items,people:[...index.values()],read:c=>c.detail,demo:true});
})();
