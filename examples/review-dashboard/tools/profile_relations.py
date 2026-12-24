"""Project exact reviewed graph edges into profile relations; no name joins."""
PEOPLE_TYPES={'asked','offered_to','shared_resource_with','introduced_to','assigned_to'}

def index_relations(payload,graph,catalog):
    names={p['person_id']:p['name'] for p in payload['people']}
    findings={f['canonical_id']:f for f in payload['items']}
    sources={s['source_id'] for s in payload['sources']}
    nodes={n['id']:n for n in graph['nodes']};evidence={e['id']:e for e in graph['evidence']}
    out={pid:dict(people=[],projects=[],institutions=[]) for pid in names}
    def add(row,group):
        if not row['source_ids'] or not set(row['source_ids'])<=sources or not set(row['finding_ids'])<=set(findings):return
        cited={sid for fid in row['finding_ids'] for sid in findings[fid]['source_ids']}
        if not set(row['source_ids'])<=cited:return
        row['finding_titles']={fid:findings[fid]['title'] for fid in row['finding_ids']}
        for pid in set([row['from'],row['to']])&set(out):out[pid][group].append(row)
    for edge in graph['edges']:
        a=nodes.get(edge['from'],{});b=nodes.get(edge['to'],{})
        if a.get('type')!='person' or b.get('type')!='person' or edge['type'] not in PEOPLE_TYPES:continue
        if not {a['id'],b['id']}<=set(names)|{'self'}:continue
        refs=[evidence[e]['locator'] for e in edge['source_refs'] if e in evidence]
        if len(refs)!=len(edge['source_refs']):continue
        add(dict(id=edge['id'],**{'from':a['id'],'to':b['id']},from_label=a['name'],to_label=b['name'],type=edge['type'],date=edge.get('date',''),source_ids=sorted(set(refs)),finding_ids=[edge['finding_id']]),'people')
    seen=set()
    for entity in catalog.get('rows',[]):
        if entity['type']=='knowledge':continue
        for edge in entity['relations']:
            if edge['id'] in seen:continue
            seen.add(edge['id'])
            add(dict(id=edge['id'],**{'from':edge['left'],'to':edge['right']},from_label=edge['left_label'],to_label=edge['right_label'],type=edge['type'],date=edge.get('date',''),source_ids=edge['source_ids'],finding_ids=edge['finding_ids'],project_id=entity['id'],project_label=entity['label']),'projects')
    # No approved canonical person→institution mapping is supplied here. Atlas
    # display names and directory co-memberships deliberately cannot create one.
    for groups in out.values():
        for rows in groups.values():rows.sort(key=lambda r:(r['date'],r['id']),reverse=True)
    return out


def fictional_graph(data):
    if data.get('synthetic') is not True:raise ValueError('Only fictional fixtures are supported')
    names={'self':'Demo Owner',**{p['person_id']:p['name'] for p in data['people']}}
    graph={'nodes':[{'id':key,'name':name,'type':'person'} for key,name in names.items()],'edges':[],'evidence':[]}
    for finding in data['items']:
        roles=finding.get('roles',{})
        pairs=[('asked_by','asked_of','asked'),('assigned_by','assigned_to','assigned_to'),('offer_made_by','offer_to','offered_to'),('resource_shared_by','resource_shared_with','shared_resource_with')]
        if (finding.get('introduction') or {}).get('delivery') in {'Recorded in evidence','Reported in source','Reported by participant'}:pairs.append(('introduced_person','introduced_to','introduced_to'))
        for left,right,kind in pairs:
            a=roles.get(left,[]);b=roles.get(right,[])
            if len(a)!=1 or len(b)!=1:continue
            x=a[0].get('actor_id');y=b[0].get('actor_id')
            if x not in names or y not in names or x==y:continue
            refs=[]
            for sid in finding['source_ids']:
                ref=finding['canonical_id']+'|'+sid;refs.append(ref);graph['evidence'].append({'id':ref,'locator':sid})
            graph['edges'].append({'id':finding['canonical_id']+'|'+kind,'from':x,'to':y,'type':kind,'date':finding['source_created_at'],'finding_id':finding['canonical_id'],'source_refs':refs})
    return graph

def with_owner(people,items,name):
    """Derived self view from explicit owner actor evidence, never a name join."""
    if any(p['person_id']=='self' for p in people):return list(people)
    ids=[]
    for f in items:
        actors=[a for group in f.get('roles',{}).values() for a in group]+[e.get('author',{}) for e in f.get('evidence_events',[])]
        if any(a.get('actor_id')=='self' and a.get('kind') == 'self' for a in actors):ids.append(f['canonical_id'])
    if not ids:return list(people)
    return list(people)+[dict(person_id='self',name=name,finding_ids=sorted(set(ids)),profile_sections=[],identity_basis='explicit_owner_actor',is_owner=True)]
