"""Build both People experiences from each visibility scope's own projections."""
import json
import re
from pathlib import Path

ASSETS = Path(__file__).resolve().parent
VERSION = '3.5.0'
PEOPLE = Path('My Network')


def embedded(path, element):
    markup = path.read_text()
    match = re.search(fr'<script id="{element}" type="application/json">(.*?)</script>', markup, re.S)
    if match is None:
        raise ValueError(f'Missing {element} in {path.name}')
    return json.loads(match[1])


def source_status(row):
    if row.get('tagged_state'):
        return row['tagged_state']
    status = row.get('status_summary')
    if row.get('evidence_status') == 'owner-reviewed follow-up' and row.get('reviewed_ask_status') == 'open':
        return 'open'
    if status in {'completed', 'reported_complete', 'resolved', 'fulfilled', 'cancelled', 'canceled', 'declined', 'withdrawn', 'closed'}:
        return 'closed'
    if status in {'deferred', 'postponed', 'snoozed', 'on_hold'}:
        return 'deferred'
    if row.get('current_obligation_verified') and status in {'open', 'pending', 'in_progress', 'awaiting_response'}:
        return 'open'
    if status == 'archived' or row['kind'] in {'resource', 'knowledge', 'reference', 'profile'}:
        return 'archived'
    return 'not_set'


def build_people(target, source_page, review, names, history):
    from render import doc
    payload = embedded(source_page, 'browse-data')
    for person in payload['people']:
        person['name'] = names.get(person['person_id'], person['name'])
    # Recompute the index in every scope, including the inclusive snapshot.
    from .people_findings import build_people_findings
    previous = payload['findings']['entries']
    profile_items = []
    for row in review['items']:
        if row.get('hashtags') and row['kind'] not in ('ask','resource','knowledge','task','commitment'):
            row = dict(row,kind='knowledge')
        if row['canonical_id'] in previous or row.get('hashtags'):
            profile_items.append(row)
    payload['findings'] = build_people_findings(dict(review,items=profile_items),
        {p['person_id']:p['finding_ids'] for p in review['people'] if p['person_id']!='self'})
    entries = payload['findings']['entries']
    for item in review['items']:
        entry = entries.get(item['canonical_id'])
        if entry is not None:
            entry.update(resources=item.get('resource_urls',[]) if item['kind']=='resource' else [],resourceTitles=item.get('resource_titles',{}),contextLine=item.get('context_line',''),title=item['title'],body=item.get('body',''),presentation=item.get('profile_presentation',{}),decision_id=item.get('decision_id') or item['canonical_id'],
                         answered=bool(item.get('reply_recorded')),sourceStatus=source_status(item), timing=item.get('ask_timing'),
                         brief=bool(item.get('brief_question')),hashtags=item.get('hashtags',[]),specific=bool(item.get('specific_action')), routine=bool(item.get('routine_coordination')),
                         sourceRef=item.get('primary_event_source_id') if item['kind']=='ask' else None)
    sources = {r['canonical_id']: r['primary_event_source_id'] for r in review['items']}
    for pid, archived in history.items():
        groups=payload['findings']['byPerson'].get(pid,{})
        for ids in groups.values():
            for fid in ids:
                if fid in archived and archived[fid]==sources[fid]:
                    entries[fid].setdefault('presentation',{})[pid]='archive'
    # Classic links, browser status edits and Folio all refer to the same stable finding.
    payload['perspective'] = review.get('ask_perspective')
    body = (ASSETS/'people.html').read_text().split('<p class="muted scope-note">', 1)[0]
    body = body.replace('People in the fictional snapshot. Latest dates are UTC calendar dates.',
                        'Contact directory. Dates use local Pacific time.').replace('Latest cited evidence', 'Latest contact').replace('Latest evidence', 'Latest contact')
    page = doc('People', body, data=payload, script=(ASSETS/'people.js').read_text(),
               styles=(ASSETS/'browse.css').read_text(), version='014b93f · People '+VERSION)
    target.write_text(page)


def build_editions(stage, full, data, names):
    path=full.parent/'private/visibility/profile-history.json'
    history=json.loads(path.read_text()) if path.exists() else {}
    for mode in ('ordinary', 'dating', 'all'):
        output = stage/mode/PEOPLE
        source = output/'People.html'
        review = embedded(output/'Review.html', 'data')
        (output.parent/'actor-names.json').write_text(json.dumps({r['person_id']:r['name'] for r in review['people']}))
        (output.parent/'entry-ids.json').write_text(json.dumps([r.get('decision_id') or r['canonical_id'] for r in review['items']]))
        build_people(output/'People.html', source, review, names, history)
        if mode == 'ordinary':
            from .people_preview import build_preview
            build_preview(output, review, full.parent/'private/visibility/people-preview.json')
