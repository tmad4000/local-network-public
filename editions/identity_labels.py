"""Resolve display labels without merging contacts or changing evidence identities."""
import re

PLACEHOLDER = re.compile(r'^Unresolved contact \d+$', re.I)


def contact_label(person, contacts, observed):
    if not PLACEHOLDER.fullmatch(person['name']):
        return person['name']
    endpoints = person.get('endpoints', [])
    cards = {card for ep in endpoints for card in contacts.endpoints.get(ep, ())}
    if cards and not cards.intersection(contacts.owners) and not contacts.stats['stores_unreadable']:
        names = {name.strip() for card in cards for name in contacts.cards.get(card, ()) if name.strip()}
        if all(contacts.cards.get(card) for card in cards) and len({n.casefold() for n in names}) == 1:
            return sorted(names)[0]
    for ep in endpoints:
        kind, _, value = ep.partition(':')
        if kind in ('phone', 'email') and value:
            return observed.get(ep) or value
    return person['person_id']


def apply_labels(people, chats, data, overrides):
    from sources import Contacts, endpoint
    contacts = Contacts()
    observed = {}
    for chat in chats.values():
        raw = chat['native'].rpartition(';-;')[2]
        if raw and endpoint(raw) == chat.get('endpoint'):
            observed[chat['endpoint']] = raw
    names = {pid: overrides.get(pid) or contact_label(p, contacts, observed) for pid, p in people.items()}
    changed = {pid for pid, p in people.items() if names[pid] != p['name']}
    for pid in changed:
        people[pid]['name'] = names[pid]
    for c in chats.values():
        for pid in changed.intersection(c['speakers']):
            c['speakers'][pid] = names[pid]
        if c['direct_peer'] in changed:
            c['title'] = names[c['direct_peer']]
    for c in data['conversations']:
        chat = chats[c['conversation_id']]
        if chat['direct_peer'] in changed:
            c['title'] = chat['title']

    def visit(obj):
        if isinstance(obj, list):
            for item in obj: visit(item)
        elif isinstance(obj, dict):
            pid = obj.get('actor_id') or obj.get('person_id')
            if pid in changed:
                for k in ('name', 'label'):
                    if k in obj: obj[k] = names[pid]
            for value in obj.values():
                if isinstance(value,(list,dict)): visit(value)
    visit(data)
    return changed
