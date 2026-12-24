"""Apply local topic restrictions before rendering or serving original evidence."""
import json


def private_terms(area, mode):
    if mode == 'dating':
        return ()
    path = area / 'local-rules.json'
    if not path.exists():
        return ()
    values = json.loads(path.read_text())['private_terms']
    if not isinstance(values, list) or not all(isinstance(s, str) and s.strip() for s in values):
        raise ValueError('Expected a list of nonempty local terms')
    return tuple(s.strip().casefold() for s in values)


def protected(area, value, mode):
    return any(term in value.casefold() for term in private_terms(area, mode))


def held(folder):
    path = folder / 'source-holds.json'
    return set(json.loads(path.read_text())) if path.exists() else set()


def restrict(stage, mode, data, by_chat):
    """Return the held IDs and a masked copy. Preserve the original archive."""
    terms = private_terms(stage.parent, mode)

    def matches(record):
        if not terms:
            return False
        text = str(record).casefold()
        return any(t in text for t in terms)

    ids = {s['source_id'] for s in data['sources'] if matches(s)}
    for item in data['items']:
        if matches(item):
            ids.update(item['source_ids'])
    changed = set()
    masked = {}
    for cid, rows in by_chat.items():
        masked[cid] = []
        for row in rows:
            if row['id'] in ids or matches(row):
                ids.add(row['id'])
                changed.add(cid)
                row = dict(row, hold=True)
            masked[cid].append(row)
    (stage / mode).mkdir(exist_ok=True)
    (stage / mode / 'source-holds.json').write_text(json.dumps(sorted(ids)))
    return ids, changed, masked
