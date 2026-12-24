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
