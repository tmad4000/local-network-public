"""Project indexed findings into the People table without copying source excerpts."""
from urllib.parse import quote


GROUPS = {
    'ask': 'asks', 'task': 'asks', 'commitment': 'asks',
    'knowledge': 'knowledge', 'resource': 'knowledge',
}
CHANNELS = {
    'apple': 'Apple Messages', 'imessage': 'iMessage', 'sms': 'SMS',
    'rcs': 'RCS', 'whatsapp': 'WhatsApp',
}
ROLE_FIELDS = {
    'ask': ('asked_by', 'asked_of'),
    'task': ('assigned_by', 'task_assigned_by', 'assigned_to', 'completed_by'),
    'commitment': ('assigned_by', 'task_assigned_by', 'assigned_to', 'completed_by'),
    'knowledge': ('reported_by',),
    'resource': ('resource_shared_by', 'resource_shared_with'),
}


def actor_label(actor):
    return str(actor.get('label') or actor.get('name') or '').strip()


def build_people_findings(data, people_findings, *, include=None):
    """Build a shared finding index and per-person lists of stable IDs."""
    sources = {source['source_id']: source for source in data['sources']}
    chats = {chat['conversation_id']: chat for chat in data['conversations']}
    findings = {}
    for row in data['items']:
        kind = row['kind']
        if row.get('routine_coordination'):
            continue
        if kind not in GROUPS or (include is not None and not include(row)):
            continue
        fid = row['canonical_id']
        refs = row.get('source_ids', [])
        primary = sources.get(row.get('primary_event_source_id')) or (sources.get(refs[0], {}) if refs else {})
        events = {event['source_id']: event for event in row.get('evidence_events', [])}
        role_map = row.get('roles') or {}
        roles = {
            field: [dict(id=actor.get('actor_id') or '', name=actor_label(actor),
                         owner=bool(actor.get('is_owner') or actor.get('actor_id') == 'self'))
                    for actor in role_map[field] if actor_label(actor)]
            for field in ROLE_FIELDS[kind] if role_map.get(field)
        }
        if kind in ('knowledge', 'resource'):
            author = row.get('source_author') or {}
            provider_role = ROLE_FIELDS[kind][0]
            if not roles.get(provider_role) and actor_label(author):
                roles[provider_role] = [dict(id=author.get('actor_id') or '', name=actor_label(author))]
        evidence = []
        for ref in dict.fromkeys(refs):
            source = sources.get(ref) or {}
            chat = chats.get(events.get(ref, {}).get('conversation_id') or row.get('conversation_id')) or {}
            if chat.get('transcript_href') and isinstance(source.get('chat_position'), int):
                evidence.append(dict(href=f"{chat['transcript_href']}#turn-{source['chat_position']}",
                                     date=(source.get('date') or '')[:10],
                                     channel=CHANNELS.get(source.get('service'), source.get('service') or '')))
        service = primary.get('service')
        findings[fid] = dict(kind=kind, title=row['title'], body=row.get('body') or '',
                             date=row.get('source_created_at') or primary.get('date') or '',
                             channel=CHANNELS.get(service, service or ''), roles=roles, evidence=evidence,
                             likelyThrough=((row.get('ask_timing') or {}).get('through') or ''
                                            if (row.get('ask_timing') or {}).get('confidence') != 'dated' else ''),
                             status=row.get('ask_status') or row.get('status_summary') or '',
                             href='Review.html#search=' + quote(fid, safe='') + '&askTiming=all')

    groups = {}
    for pid, ids in people_findings.items():
        lists = {'asks': [], 'knowledge': []}
        for fid in sorted((fid for fid in dict.fromkeys(ids) if fid in findings),
                          key=lambda fid: (findings[fid]['date'], fid), reverse=True):
            lists[GROUPS[findings[fid]['kind']]].append(fid)
        groups[pid] = lists
    used = {fid for lists in groups.values() for ids in lists.values() for fid in ids}
    return {'entries': {fid: entry for fid, entry in findings.items() if fid in used}, 'byPerson': groups}
