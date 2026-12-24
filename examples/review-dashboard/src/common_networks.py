"""Derive a display index from the approved, versioned roster export only."""
import hashlib
import json
from pathlib import Path
import re

START = '// Shared roster links v1'

def build(site):
    page=(Path(site)/'Networks.html').read_text()
    groups=json.loads(re.search(r'id="browse-data"[^>]*>(.*?)</script>',page,re.S)[1])['collections']
    people=json.loads(re.search(r'lists:false,people:(\[.*?\])\}\);</script>',page,re.S)[1])
    offsets={(i,j):pid for pid,_,refs,*_ in people for i,j in refs}
    links={}
    for i,g in enumerate(groups):
        if g['kind']!='network' or not g.get('owner_memberships'):
            continue
        shard,version=g['shard'].split('?v=')
        file=(Path(site)/shard).resolve()
        if file.parent!=(Path(site)/'membership-data').resolve():
            raise ValueError('Unexpected roster path')
        content=file.read_bytes()
        if not version or not hashlib.sha256(content).hexdigest().startswith(version):
            raise ValueError('Stale roster shard')
        data=json.loads(content.decode().split(',',1)[1].strip()[:-2])
        def supported(row):
            return row['relation']=='MEMBER_OF' and row['evidence'] and all(k in data['evidence'] for k in row['evidence'])
        def exact(row):
            return row.get('identity_basis')=='exact_source_identity'
        owners=[(j,r) for j,r in enumerate(data['rows']) if r['id'] in g['owner_memberships'] and r['is_owner'] and supported(r)]
        if not owners:
            continue
        for j,r in enumerate(data['rows']):
            pid=r.get('canonical_person_id')
            if not pid or pid=='self' or r['is_owner'] or not supported(r):
                continue
            group=links.setdefault(pid,{}).setdefault(g['id'],dict(name=g['name'],size=g['listing_count'],mine=[],theirs=[]))
            group['mine']=[[offsets[i,k],exact(o)] for k,o in owners]
            group['theirs'].append([offsets[i,j],exact(r)])
    return {key:list(groups.values()) for key,groups in links.items()}

def append_links(script,site,allowed):
    base=script.split(START)[0].rstrip()+'\n'
    if not (Path(site)/'Networks.html').exists():
        return base
    links=build(site)
    subset={pid:links[pid] for pid in allowed if pid in links}
    code=Path(__file__).with_name('common-networks.js').read_text()
    payload=json.dumps(subset,separators=(',',':'),sort_keys=True).replace('<','\\u003c')
    return base+START+'\n;(()=>{\n'+code+'''
const name=document.querySelector('main.person-page h1');
if(name){
  const id=decodeURIComponent(location.pathname.split('/').pop()).replace(/\\.html$/,'');
  const index='''+payload+''';
  if(Object.hasOwn(index,id))name.after(commonNetworks(index[id],'../'));
}
})();\n'''
