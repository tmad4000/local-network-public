"""Asks and to-dos, grouped by whose move it is. Never infers that an old ask is still open."""
CLOSED = {'completed','reported_complete','resolved','fulfilled','cancelled','canceled','declined','withdrawn','closed'}
DEFERRED = {'deferred','postponed','snoozed','on_hold'}
OPEN = {'open','pending','in_progress','awaiting_response'}
CHANNELS = {'whatsapp':'WhatsApp','imessage':'iMessage','sms':'SMS','rcs':'RCS'}


def source_status(row):
    """Match the Findings page so the two views cannot disagree."""
    value = row.get('status_summary')
    if value in CLOSED:
        return 'closed'
    if value in DEFERRED:
        return 'deferred'
    if row.get('current_obligation_verified') and value in OPEN:
        return 'open'
    return 'archived' if value == 'archived' else 'not_set'


def is_owner(actor):
    return actor.get('actor_id') == 'self' or actor.get('is_owner') is True


def label(actors):
    return ', '.join(a.get('label') or a.get('name') or 'Someone' for a in actors)


def build(data):
    names = {p['person_id']: p['name'] for p in data['people']}
    sources = {s['source_id']: s for s in data['sources']}
    rows = []
    for item in data['items']:
        if item['kind'] not in ('ask', 'task', 'commitment'):
            continue
        roles = item.get('roles') or {}
        ask = item['kind'] == 'ask'
        giver = roles.get('asked_by' if ask else 'assigned_by') or []
        holder = roles.get('asked_of' if ask else 'assigned_to') or roles.get('completed_by') or []
        on = (['me'] if any(is_owner(a) for a in holder) else []) + (['others'] if any(not is_owner(a) for a in holder) else [])
        timing = item.get('ask_timing') or {}
        if ask:
            who = f"{label(giver) or 'Someone'} asked {label(holder) or 'an unrecorded person'}"
        else:
            who = f"Responsible: {label(holder) or 'not recorded'}" + (f" · assigned by {label(giver)}" if giver else '')
        actors = {a.get('actor_id') for group in roles.values() for a in group}
        people = [pid for pid in names if pid in actors]
        evidence = []
        for sid in item['source_ids']:
            for excerpt in sources[sid].get('reviewed_excerpts', [])[:1]:
                evidence.append(dict(date=sources[sid].get('date', ''), text=excerpt['text'],
                                     channel=CHANNELS.get(sources[sid].get('service'), sources[sid].get('service', ''))))
        rows.append(dict(id=item.get('decision_id') or item['canonical_id'], kind='ask' if ask else 'task', title=item['title'],
                         body=item.get('body', ''), date=item.get('source_created_at') or '', status=source_status(item),
                         routine=bool(item.get('routine_coordination')), through=timing.get('through') or '',
                         on=on, who=who, people=people, sources=evidence))
    rows.sort(key=lambda r: (r['date'], r['id']), reverse=True)
    scope = 'fictional' if data.get('synthetic') else data['ask_perspective']
    return dict(rows=rows, people=names, editsKey='my-network-ask-edits-v1:' + scope)
