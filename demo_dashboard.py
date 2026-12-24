"""Build the offline sample from an explicit fictional dataset and local source files."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'editions'


def model():
    people = {'river':dict(name='River Example',days=0), 'sky':dict(name='Sky Vale',days=3),
              'fern':dict(name='Fern Reed',days=1), 'ash':dict(name='Ash Brook',days=45)}
    def ask(uid, person, title, state, days, side='me', kind='ask', expired=False):
        return dict(id=uid, fid=uid, kind=kind, title=title, state=state, days=days,
                    people=[person], on=[side], channel='Sample conversation', expired=expired)
    rows = [
        ask('a1','river','Reserve the telescope','open',0),
        ask('a2','sky','Confirm the observatory opening hours','waiting',3,'others'),
        ask('a3','fern','Send the trail map to the guides','in_progress',1,kind='task'),
        ask('a4','river','Can the club host a school visit?','not_set',2),
        ask('a5','ash','Find a mentor for the astronomy club','open',45),
        ask('a6','fern','Meet at the west entrance this afternoon','open',4,expired=True),
        ask('a7','sky','Review the equipment checklist','closed',6),
        ask('a8','fern','Lend a pair of binoculars','archived',1,'others','offer'),
        ask('a9','sky','Introduce the park guide to our science teacher','archived',3,'others','introduction')]
    stages=['Interested','Invited','Confirmed']
    cards=[dict(id=k,pid=k,name=people[k]['name'],stage=stages[i],
                detail=dict(channel='Fictional club',hint=hint))
           for i,(k,hint) in enumerate([('river','Coordinates telescope rentals.'),
                                        ('sky','Volunteers at the observatory.'),
                                        ('fern','Leads evening walks.')])]
    people['vale']=dict(name='Vale Lake', days=6, local=True)
    cards.append(dict(id='vale',pid='vale',name='Vale Lake',stage='Interested',
                      detail=dict(channel='Fictional club',hint='Interested in the telescope workshop.')))
    followups=dict(key='followups',label='Follow-ups',stages=['Reconnect','Plans made'],
                   cards=[dict(id='visit',pid='vale',name='Vale Lake',stage='Reconnect',
                               detail=dict(channel='Fictional event',hint='Ask about a return visit.'))])
    return dict(demo=True, people=people, rows=rows, mode='ordinary', perspective='fictional-demo',
                boards=[dict(key='club', label='Astronomy night', cards=cards, stages=stages), followups],
                archive=[], faults=[], links={})


def build():
    def source(name):
        return (ASSETS/name).read_text(encoding='utf-8')
    html=source('network.html').replace("connect-src 'self'", "connect-src 'none'")
    html=html.replace('Local on this Mac','Offline sample').replace('data-local-workspace></small>',
          'data-local-workspace>Fictional demo</small>')
    html=re.sub(r'<select [^>]*id="scope".*?</select>',
        '<select id="scope" hidden aria-label="Visibility"><option value="ordinary">Fictional demo</option></select>',html)
    html=re.sub(r'<div class="foot">.*?</div>',
        '<div class="foot"><span>Local Network 3.5.0 · Fictional sample</span>'
        '<button id="clear-demo">Reset sample edits</button></div>',html)
    html=re.sub(r'<meta name="(?:entry-status|context)-endpoint".*?>','',html)
    scripts=source('demo.js')+'\n;\n'+source('network.js')
    return (html.replace('/*STYLE*/',source('network.css')+source('context.css'))
            .replace('DECISIONS_JSON','{}').replace('MODEL_JSON',json.dumps(model()).replace('<',r'\u003c'))
            .replace('/*SCRIPT*/',scripts))


if __name__=='__main__':
    (ROOT/'Local-Network-Demo.html').write_text(build(),encoding='utf-8')
