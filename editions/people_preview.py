"""Build a local People concept using only records in the ordinary projection."""
import json
from pathlib import Path
from urllib.parse import quote
from render import pack
from .edition import source_status

ASSETS=Path(__file__).resolve().parent


def build_preview(out, data, selection_path):
    selection=json.loads(selection_path.read_text()) if selection_path.is_file() else []
    people={p['person_id']:p for p in data['people']}
    findings={i['canonical_id']:i for i in data['items']}
    convs={c['conversation_id'] for c in data['conversations']}
    sources={s['source_id']:s for s in data['sources']}
    sample=[]
    for selected in selection:
        p=people.get(selected['person'])
        if not p:continue
        items=[]
        for item in selected['items']:
            if 'finding' in item:
                f=findings.get(item['finding'])
                if not f or f['canonical_id'] not in p['finding_ids']:continue
                kind='ask' if f['kind']=='ask' else 'knowledge'
                fid=f['canonical_id']
                items.append(dict(id=fid,kind=kind,title=f['title'],date=f['source_created_at'][:10],
                              routine=bool(f.get('routine_coordination')),through=(f.get('ask_timing') or {}).get('through'),
                              decision=f.get('decision_id') or fid,status=source_status(f),
                              direction='incoming' if f['source_author']['actor_id']==p['person_id'] else 'outgoing',
                              url='chats/'+f['conversation_id']+'.html#turn-'+str(sources[f['primary_event_source_id']]['chat_position'])))
            else:
                # Every supporting turn must remain visible in the same conversation.
                cid=item['chat']
                if cid not in convs:continue
                chat=out/'chats'/(cid+'.html')
                if not chat.is_file():continue
                html=chat.read_text()
                if not all(f'id="turn-{int(pos)}"' in html for pos in item['positions']):continue
                anchor=int(item['positions'][0])
                items.append(dict(id=f'{cid}-{anchor}',kind='knowledge',title=item['title'],date=item['date'],
                                direction='incoming',url=f'chats/{cid}.html#turn-{anchor}'))
        if items:sample.append(dict(id=p['person_id'],name=p['name'],items=items))
    template=(ASSETS/'people-preview.html').read_text()
    assert template.count('__PAYLOAD__')==1
    (out/'People-preview.html').write_text(template.replace('__PAYLOAD__',pack(sample)))
    (out/'People-integration.html').write_bytes((ASSETS/'integration-plan.html').read_bytes())
