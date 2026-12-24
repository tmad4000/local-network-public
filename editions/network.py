"""Build one explicitly scoped view. Never read the unfiltered message database."""
from collections import defaultdict
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import re
from datetime import datetime
import sqlite3
from contextlib import closing

from .edition import ASSETS, embedded, source_status

PAGE = Path('My Network/Network.html')


def endpoint(value):
    raw = str(value).strip().lower()
    if raw.startswith('messages · '):
        raw = raw[len('messages · '):].strip()
    if re.fullmatch(r'[^\s@]+@[^\s@]+', raw):
        return raw
    if re.fullmatch(r'\+[\d() .-]+', raw):
        digits = re.sub(r'\D', '', raw)
        if 10 <= len(digits) <= 15:
            return '+' + digits
    return ''


def single_contact(fields, lookup):
    matches = set()
    for field in fields:
        matches.update(lookup.get(endpoint(field), ()))
    return next(iter(matches)) if len(matches) == 1 else ''


def curated(path):
    return json.loads(Path(path).read_text()) if path else []


def board_visibility(generation, store, change=None):
    """Only previously approved ordinary boards may be toggled from the inclusive view."""
    eligible = {b['key'] for b in options(generation, 'all').get('boards', [])
                if 'ordinary' in b.get('scopes', []) and not b.get('roster')}
    with closing(sqlite3.connect(store)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS pipeline_visibility
                    (board TEXT PRIMARY KEY, shown INTEGER, revision INTEGER)""")
        if change is not None:
            if (not isinstance(change.get('board'), str) or change['board'] not in eligible
                    or type(change.get('shown')) is not bool or type(change.get('revision')) is not int):
                return 400, {}
            db.execute('BEGIN IMMEDIATE')
        saved = {k: dict(shown=bool(v), revision=n) for k,v,n in db.execute(
            'SELECT board,shown,revision FROM pipeline_visibility') if k in eligible}
        if change is None:
            return 200, {k:saved.get(k, dict(shown=True, revision=0)) for k in eligible}
        key = change['board']
        revision = saved.get(key, {}).get('revision', 0)
        if revision != change['revision']:
            return 409, {}
        db.execute('INSERT OR REPLACE INTO pipeline_visibility VALUES(?,?,?)',
                   (key, change['shown'], revision+1))
        return 200, dict(shown=change['shown'], revision=revision+1)


def options(generation, mode, store=None):
    root = generation if (generation/'fixture.json').is_file() and (generation/'network-sources.json').is_file() else generation.parent
    path = root / 'network-sources.json'
    if not path.is_file():
        return {}
    config = json.loads(path.read_text())
    boards = config.get('boards', [])
    if len({b['key'] for b in boards}) != len(boards):
        raise ValueError('Duplicate pipeline key')
    # A restricted pipeline cannot be made public by a stale toggle, an
    # unknown scope, or an accidental combination with a wider audience.
    visible = []
    for board in boards:
        scopes = board.get('scopes', ['all'])
        if not isinstance(scopes, list) or not all(
                s in ('dating', 'ordinary', 'all') for s in scopes):
            continue
        if not board.get('roster') and 'dating' in scopes and scopes != ['dating']:
            continue
        if mode in scopes and (not board.get('roster') or mode == 'all'):
            visible.append(board)
    if mode == 'all':
        return dict(config, boards=visible)
    if mode=='ordinary' and store and visible:
        _, settings = board_visibility(generation, store)
        visible = [b for b in visible if settings.get(b['key'], {}).get('shown', True)]
    return dict(boards=visible) if visible else {}


@lru_cache(maxsize=3)
def exclusions(folder, stamp, mode):
    # Exclude matches to protected people even when a separate board is ordinary.
    labels = curated(folder/'labels.json')
    people = embedded(folder/'all/My Network/People.html','browse-data')['people']
    hidden = [p for p in people if labels.get(p['person_id'])
              and (mode == 'ordinary' or labels[p['person_id']] == 'confidential')]
    return ({p['name'].strip().casefold() for p in hidden},
            {endpoint(e['value']) for p in hidden for e in p.get('endpoints', [])} - {''})


def extra_ids(generation, mode):
    path = options(generation, mode).get('archive')
    if not path or not Path(path).is_file():
        return set()
    try:
        return {'archive:' + str(a['id']) for a in curated(path)}
    except (OSError,KeyError,TypeError,ValueError):
        return set()


def project(data, profiles):
    contacts = {}
    index = defaultdict(set)
    members = defaultdict(set)
    for p in profiles['people']:
        pid = p['person_id']
        contacts[pid] = dict(name=p['name'], latest=p['latest'][:10])
        for item in p.get('endpoints', []):
            value = endpoint(item.get('value'))
            if value:
                index[value].add(pid)
    for p in data['people']:
        if p['person_id'] in contacts:
            for fid in p['finding_ids']:
                members[fid].add(p['person_id'])
    sources = {s['source_id']: s for s in data['sources']}
    entries = profiles['findings']['entries']
    rows = []
    for item in data['items']:
        fid = item['canonical_id']
        status = source_status(item)
        roles = item.get('roles', {})
        holders = roles.get('asked_of') or roles.get('assigned_to') or []
        sides = sorted({'me' if a.get('is_owner') or a.get('actor_id') == 'self'
                        else 'others' for a in holders})
        linked = set(members[fid])
        for group in roles.values():
            linked.update(a['actor_id'] for a in group if a.get('actor_id') in contacts)
        ref = item.get('primary_event_source_id')
        src = sources.get(ref, {})
        entry = entries.get(fid, {})
        timing = item.get('ask_timing') or {}
        rows.append(dict(id=item.get('decision_id') or fid, fid=fid, kind=item['kind'],
                         tagged=bool(item.get('tagged_state')), title=item['title'], day=(item.get('source_created_at') or '')[:10],
                         people=sorted(linked), on=sides, state=status,
                         through=timing.get('through'), channel=src.get('service',''),
                         ref=ref, routine=bool(item.get('routine_coordination')),
                         brief=bool(item.get('brief_question')),
                         history=bool(entry.get('presentation')) and all(
                             entry['presentation'].get(pid) in ('history','archive') for pid in linked),
                         replied=bool(item.get('reply_recorded'))))
    if len({r['id'] for r in rows}) != len(rows):
        raise ValueError('Ambiguous decision IDs in source projection')
    return dict(people=contacts, rows=rows, perspective=data['ask_perspective']), index


@lru_cache(maxsize=3)
def snapshot(path, stamps):
    return project(embedded(path/'Review.html','data'), embedded(path/'People.html','browse-data'))


def card_detail(row, mode, hint=''):
    detail={}
    channel=str(row.get('channel') or '')
    if channel:
        if mode!='ordinary' or channel in {'Apple Contacts','NoteStream','Messages','WhatsApp','Ideaflow','Facebook','Letterspace'}:
            detail['channel']=channel
    url=str(row.get('url',''))
    if re.fullmatch(r'https://(?:vision[.]ideaflow[.]app/n/|ideaflow[.]app/|airtable[.]com/)[^\s<>]+',url):
        detail['url']=url
        detail.setdefault('channel','Airtable' if 'airtable.com/' in url else 'Note')
    if mode=='all' and re.fullmatch(r'https://partiful[.]com/u/[A-Za-z0-9_-]+',url):
        detail['url']=url
    if re.fullmatch(r'\d{4}-\d\d-\d\d',str(row.get('last',''))):
        detail['last']=row['last']
    if channel in ('Ideaflow','NoteStream','Apple Contacts'):
        log=str(row.get('logs',''))
        tag=re.search(r'(?i)#(?:coolperson|potentialfriend|hangoutmore|hangout|reconnect|friends?)\b',log)
        if tag:
            detail['tag']=tag[0]
        date=re.search(r'Note created (\d{4}-\d\d-\d\d)',log)
        if date:
            detail['noteDate']=date[1]
    if hint:
        detail['hint']=hint
    if mode!='ordinary':
        for key in ('source','evidence','note','logs','area','alias','lastSource'):
            value=row.get(key)
            if isinstance(value,str) and value.strip() and value.strip() not in detail.values() and value!='Unknown':
                detail[key]=value.strip()[:1400]
    return detail


def pipeline(path, index, blocked=((), ()), mode='all', hints=None, additions=(), profiles=None):
    # Parse only the embedded JSON. Never execute an imported board.
    raw = Path(path).read_text()
    seed = re.search(r'<script type="application/json" id="(seed|data)">(.*?)</script>', raw, re.S)
    data = json.loads(seed[2])
    if seed[1] == 'data':
        data = data['rows']
    # Owner additions survive regeneration of the original board.
    data = [*data, *additions]
    if len({str(row['id']) for row in data})!=len(data):
        raise ValueError('Duplicate board identity')
    def identity(row):
        # A binding applies only to the reviewed row while its exact endpoint still matches.
        binding = (profiles or {}).get(str(row['id']))
        if not isinstance(binding, dict):
            return {}
        uid = binding.get('id')
        key = endpoint(binding.get('endpoint', ''))
        if not key or not isinstance(uid, str) or not re.fullmatch('[a-f0-9]{32}', uid):
            return {}
        fields = {endpoint(row.get(k,'')) for k in ('phone','email','contact')} - {''}
        candidates = set().union(*(index.get(k, ()) for k in fields))
        if key not in fields or len(candidates)>1 or candidates != set(index.get(key, ())):
            return {}
        return {'profileKey':'local-'+uid}

    return [dict(**identity(row),id=str(row['id']),name=row['name'], stage=row.get('stage') or row.get('mode') or 'Review',
                 next=row.get('next',''), follow=row.get('follow',''),
                 detail=card_detail(row,mode,(hints or {}).get(str(row['id']),'')),
                 pid=single_contact([row.get(k,'') for k in ('phone','email','contact')],index))
            for row in data if row['name'].strip().casefold() not in blocked[0]
            and not any(endpoint(row.get(k,'')) in blocked[1] for k in ('phone','email','contact'))]


CONTACT = re.compile(r'[^\s<>]+@[^\s<>]+[.]\w+|[+]?\d(?:[. ()-]*\d){7,}')


def display_id(mode, value):
    if mode == 'ordinary' and ('@' in value or CONTACT.search(value)):
        return 'card-' + sha256(value.encode()).hexdigest()
    return value


def board_data(item, index, generation, mode):
    blocked = ((), ())
    if mode in ('ordinary','dating') and generation is not None and (generation/'labels.json').is_file():
        stamp = tuple((generation/n).stat().st_mtime_ns for n in ('labels.json','all/My Network/People.html'))
        blocked = exclusions(generation, stamp, mode)
    if item.get('roster'):
        if mode!='all':
            raise ValueError('Private roster')
        data=curated(item['path'])
        if not re.fullmatch(r'https://partiful[.]com/e/[A-Za-z0-9_-]+',data['event']):
            raise ValueError('Expected Partiful event')
        rows=data['rows']
        if len({r['id'] for r in rows})!=len(rows):
            raise ValueError('Duplicate guest ID')
        cards=[dict(id=r['id'],name=r['name'],stage=r['stage'],pid='',detail=card_detail(r,mode)) for r in rows]
        return dict(key=item['key'],label=item['label'],cards=cards,readOnly=True,launch=False,
                    event=data['event'],summary=data['summary'],stages=list(dict.fromkeys(c['stage'] for c in cards)))
    cards = pipeline(item['path'], index, blocked, mode, item.get('hints'), item.get('additions', ()), item.get('profiles'))
    if 'members' in item:
        # A second membership inherits identity only. Its notes and stage belong to this board.
        members = item['members']
        linked = []
        for c in cards:
            if c['id'] not in members:
                continue
            m = members[c['id']]
            note = m.get('note', '')
            if note and not re.fullmatch(r'https://vision[.]ideaflow[.]app/n/[a-f0-9-]{36}', note):
                raise ValueError('Invalid note')
            linked.append(dict(id=c['id'], name=c['name'], stage=m['stage'], next=m.get('next',''),
                               follow='', pid=c['pid'], note=note, detail=dict(channel='Linked membership')))
        if len(linked) != len(members):
            raise ValueError('Missing linked identity')
        cards = linked
    if mode == 'ordinary':
        cards = [dict(id=c['id'], name=CONTACT.sub('', c['name']).strip(' -–()') or 'Unnamed contact',
                      stage=c['stage'], pid=c['pid'], detail=c['detail'], profileKey=c.get('profileKey')) for c in cards]
    stages = list(dict.fromkeys([*item.get('stages', []), *(c['stage'] for c in cards)]))
    return dict(label=item['label'], cards=cards, key=item['key'], stages=stages,
                launch=mode=='all' and item.get('launch', True) and 'members' not in item)


def supplements(config, index, generation=None, mode='all'):
    result = dict(boards=[], archive=[], preview=[], pins=[], faults=[])
    for item in config.get('boards', []):
        try:
            result['boards'].append(board_data(item, index, generation, mode))
        except (OSError, KeyError, ValueError, TypeError, AttributeError):
            result['faults'].append(item['label'])
    if mode=='all' and config.get('connections'):
        try:
            snapshot=curated(config['connections'])
            cards=[]
            for row in snapshot['rows']:
                detail=card_detail(row,mode)
                detail['parties']=row.get('parties',[])
                cards.append(dict(id=row['id'],name=row['name'],stage=row['stage'],pid='',detail=detail))
            for board in result['boards']:
                linked=snapshot.get('linked',{}).get(board['key'],{})
                for card in board['cards']:
                    if card['id'] in linked:
                        extra=linked[card['id']]
                        card['detail'].update(connection=extra['connection'],parties=extra['parties'])
            result['boards'].append(dict(label='Superconnector',key='connection-evidence',cards=cards,
                readOnly=True,launch=False,asOf=snapshot.get('asOf',''),eventsAsOf=snapshot.get('eventsAsOf',''),
                stages=['Guest name + time','Time only','No event match']))
        except (OSError,ValueError,TypeError,KeyError,AttributeError):
            result['faults'].append('Superconnector')
    for key in ('archive','preview','pins'):
        if key not in config:
            continue
        try:
            path = Path(config[key])
            if key == 'archive':
                for item in curated(path):
                    url = item['evidence'][0]['url']
                    if not re.fullmatch('/source/(imessage/[0-9]+|saved/[a-z0-9-]+)', url):
                        url = '/'
                    result[key].append(dict(id='archive:'+str(item['id']), title=item['title'],
                        person=item['requester'], pid=single_contact([item['handle']], index),
                        url='http://127.0.0.1:7937'+url, day=item['source_date'][:10],
                        status=item['status'], recheck=item.get('recheck_after')))
            elif key == 'preview':
                preview = embedded(path, 'browse-data')
                result[key] = [dict(title=r['title'], day=r['date'][:10], kind=r['kind'])
                               for r in preview['rows']]
            else:
                result[key] = [dict(title=r['title'], action=r['action'])
                    for r in json.loads(path.read_text()) if r['id'] in config.get('pin_ids', [])]
        except (OSError, KeyError, ValueError, TypeError, IndexError):
            result['faults'].append(key)
    if config.get('social'):
        try:
            snapshot=json.loads(Path(config['social']).read_text())
            result['socialDate']=datetime.fromtimestamp(snapshot['generatedAt']).date().isoformat()
            result['social']=[dict(title=r['title'],url=r['url'],group=r.get('owner',''))
                for r in snapshot['items'] if r['source']=='Social' and r['lane']=='needs-me'
                and re.fullmatch(r'https://social[.]ideaflow[.]app/dashboard/n/[0-9]+',r['url'])]
        except (OSError,ValueError,KeyError,TypeError):
            result['faults'].append('Social')
    return result


def connect_profiles(payload):
    """Resolve only projected cards. Never mutate the cached directory or expose binding endpoints."""
    people = payload['people'] = dict(payload['people'])
    groups = defaultdict(list)
    for board in payload['boards']:
        for card in board['cards']:
            key = card.pop('profileKey', None)
            if key:
                groups[key].append(card)
    aliases = {}
    for key, cards in groups.items():
        matches = {c['pid'] for c in cards if c['pid']}
        if len(matches)>1 or key in people:
            continue
        pid = next(iter(matches), key)
        if pid != key and pid not in people:
            continue
        dates = [c['detail'].get('last', '') for c in cards]
        record = dict(people.get(pid, {'local':True, 'name':cards[0]['name']}))
        record['latest'] = max([record.get('latest','') or '', *dates])
        # Replace an address-only heading with the approved display name for this view.
        if endpoint(record['name']):
            record['name'] = cards[0]['name']
        people[pid] = record
        if pid != key:
            aliases[key] = pid
        for card in cards:
            card['pid'] = pid
    if aliases:
        payload['profileAliases'] = aliases


def page(generation, mode, decisions, route, edition, store):
    folder = generation/mode/'My Network'
    model, index = snapshot(folder, tuple((folder/n).stat().st_mtime_ns for n in ('Review.html','People.html')))
    payload = dict(model, mode=mode, **supplements(options(generation, mode, store), index, generation, mode))
    connect_profiles(payload)
    if mode=='ordinary':
        full=options(generation,'all')
        payload['hasEvents']=bool(full.get('connections'))
        payload['hasRosters']=any(b.get('roster') for b in full.get('boards', []))
    if mode=='all':
        _,payload['visibility']=board_visibility(generation, store)
    if payload['boards']:
        _,stages=stage_request(generation,store,mode=mode)
        for board in payload['boards']:
            for card in board['cards']:
                if board.get('readOnly'):
                    card['base']=card['stage']
                    card['revision']=0
                    continue
                saved=stages.get(board['key'],{}).get(card['id'])
                card['id']=display_id(mode, card['id'])
                card['base']=card['stage']
                card['revision']=saved['revision'] if saved else 0
                if saved and saved['base']==card['base']:
                    card['stage']=saved['stage']
                elif saved:
                    card['conflict']=True
    def encode(obj):
        return json.dumps(obj, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c')
    links = {scope: route(scope,PAGE,edition) for scope in ('ordinary','dating','all')}
    payload.update(links=links)
    return (ASSETS/'network.html').read_text().replace('/*STYLE*/',(ASSETS/'network.css').read_text()
        + (ASSETS/'context.css').read_text()).replace('/*SCRIPT*/','\n;\n'.join(
        (ASSETS/f).read_text() for f in ['entry_status.js','context.js','network.js'])
        ).replace('STATUS_URL',route(mode,Path('entry-status'))).replace('CONTEXT_URL',
        route(mode,Path('context'),edition)).replace('DECISIONS_JSON',encode(decisions)).replace('MODEL_JSON',encode(payload))


def stage_request(generation, store, change=None, mode='all'):
    """Store independent stage choices. Original files and browser edits stay intact."""
    boards = {b['key']: b for b in options(generation, mode, store).get('boards', [])}
    if change is not None:
        if not isinstance(change,dict) or type(change.get('revision')) is not int:
            return 400,{}
        board = boards.get(change.get('board'))
        if not board or board.get('roster'):
            return 404,{}
        projection=board_data(board, {}, generation, mode)
        cards=projection['cards']
        card=next((r for r in cards if display_id(mode,r['id'])==change.get('id')),None)
        if not card:
            return 404,{}
        if card['stage']!=change.get('base'):
            return 409,{}
        if change.get('stage') not in projection['stages']:
            return 400,{}
    with closing(sqlite3.connect(store)) as db, db:
        db.execute('''CREATE TABLE IF NOT EXISTS pipeline_log
          (board TEXT, id TEXT, revision INTEGER, base TEXT, stage TEXT,
           saved TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(board,id,revision))''')
        if change is None:
            result={}
            for key,uid,rev,base,stage in db.execute('SELECT board,id,revision,base,stage FROM pipeline_log ORDER BY revision'):
                if key not in boards:
                    continue
                result.setdefault(key,{})[uid]=dict(revision=rev,base=base,stage=stage)
            return 200,result
        db.execute('BEGIN IMMEDIATE')
        args=(board['key'],card['id'])
        rev=db.execute('SELECT coalesce(max(revision),0) FROM pipeline_log WHERE board=? AND id=?',args).fetchone()[0]
        if rev!=change['revision']:
            return 409,{}
        db.execute('INSERT INTO pipeline_log(board,id,revision,base,stage) VALUES(?,?,?,?,?)',
                   (*args,rev+1,card['stage'],change['stage']))
        return 200,dict(revision=rev+1)
