"""Entirely invented membership examples for the portable demonstration."""
import membership_catalog as model


def fictional_catalog(data):
    assert data['synthetic'] is True
    people=data['people'];names={p['person_id']:p['name'] for p in people}
    rosters=[];networks={};inventory=[];identity_refs={}
    for source in data['rosters']:
        rows=[]
        for index,pid in enumerate(source['members'],1):
            ev=dict(dataset=source['name'],source='fictional/'+source['id']+'.csv',row=index,
                    role='Fictional member',member=True)
            row=dict(id='fictional:'+pid,name=names[pid],role='Fictional member',member=True,evidence=[ev])
            rows.append(row)
            identity_refs.setdefault(pid,[]).append(model.key('membership-source','fictional',ev['dataset'],ev['source'],str(index)))
            for network in source['networks']:
                group=networks.setdefault(network,{})
                if pid not in group:group[pid]=dict(row,evidence=[])
                group[pid]['evidence'].append(ev)
        rosters.append(dict(key=source['id'],name=source['name'],kind='list',membershipKnown=False,
                            description='Invented source roster. It is separate from the owner’s personal intent.',people=rows))
        inventory.append(dict(id='fictional:'+source['id'],name=source['name'],source_file='fictional/'+source['id']+'.csv',
                              source_rows=len(rows),projection='eligible_roster'))
    for name,rows in networks.items():
        rosters.append(dict(key='network:'+name,name=name,kind='network',membershipKnown=True,
                            description='Fictional, explicitly recorded community memberships.',people=list(rows.values())))
    # A same-name source-only listing demonstrates that display-name similarity never links profiles.
    if rosters:
        rosters[-1]['people'].append(dict(id='fictional:unresolved',name=people[0]['name'],role='Fictional guest speaker',
                                        member=False,evidence=[dict(dataset='Invented guest program',source='fictional/guests.csv',row=1,member=False)]))
    first=people[0]
    personal=[dict(key='dinner',name='Dinner invitations',kind='list',owner_decision_id='fictional:decision:1',
                   description='Invented owner decision: considering an invitation. No invitation has been sent.',membershipKnown=False,
                   people=[dict(id='fictional:'+first['person_id'],name=first['name'],role='Considering an invitation',member=False,
                                evidence=[dict(dataset='Fictional owner choices',source='fictional/choices.json',row=1,member=False)])])]
    links=[dict(source_person_id='fictional:'+pid,person_id=pid,basis='exact_source_identity',evidence_ids=sorted(set(refs)))
           for pid,refs in identity_refs.items()]
    return model.project(rosters,inventory,people=people,identity_links=links,personal_lists=personal,
                         observed_at='2025-06-01T12:00:00Z',source_namespace='fictional',profile_base='wiki/')
