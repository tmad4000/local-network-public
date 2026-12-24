"""Normalized, source-backed collections. Caller supplies already screened rows.

This module does not read archives, resolve names, or decide privacy. A listing is
not a personal contact; LISTED_IN is not MEMBER_OF. Exact identity crosswalks are
optional and require an evidence reference. No writes outside the supplied DB.
"""
import hashlib
import json
from collections import Counter
from urllib.parse import quote


def key(namespace, *parts):
    raw = json.dumps(parts, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return namespace + ':' + hashlib.sha256(raw.encode()).hexdigest()[:24]


def project(rosters, inventory=(), *, people=(), identity_links=(), personal_lists=(),
            observed_at=None, source_namespace='atlas', profile_base='person-profiles/'):
    known = {p['person_id']: p for p in people}
    links = {}
    for link in identity_links:
        # A name match requires explicit opt-in. Keep it labeled and reversible.
        if link.get('basis') not in ('exact_source_identity', 'normalized_full_name_match') or not link.get('evidence_ids'):
            raise ValueError('A canonical link requires exact source identity or opted-in name-match evidence')
        sid, pid = link['source_person_id'], link['person_id']
        if pid not in known or (sid in links and links[sid]['person_id'] != pid):
            raise ValueError('Missing or conflicting canonical identity')
        links[sid] = link
    collections, persons, memberships, evidence = {}, {}, {}, {}

    def add(group, kind):
        source_key = str(group['key'])
        cid = key('collection', source_namespace, source_key)
        if cid in collections:
            raise ValueError('Duplicate collection key')
        collection = dict(id=cid, source_key=source_key, name=group['name'], kind=kind,
                          description=group.get('description', ''), observed_at=observed_at,
                          snapshot_date_basis='Catalog snapshot timestamp; not membership observation or start date',
                          valid_from=None, valid_to=None, source_namespace=source_namespace,
                          membership_known=bool(group.get('membershipKnown')), members=[])
        collections[cid] = collection
        for row in group.get('people', ()):
            sid = str(row['id'])
            if not sid or not row.get('name') or not row.get('evidence'):
                raise ValueError('Listing requires source identity, label and evidence')
            # Namespace every source identity even if a caller reuses a numeric ID.
            listing_id = key('listing-person', source_namespace, sid)
            match = links.get(sid)
            pid = match['person_id'] if match else None
            person = dict(id=listing_id, source_person_id=sid, source_namespace=source_namespace,
                          name=row['name'], canonical_person_id=pid,
                          source_labels=[row['name']],
                          identity_basis=match['basis'] if match else 'source_scoped_only',
                          identity_evidence=match['evidence_ids'] if match else [],
                          profile_href=profile_base + quote(pid, safe='') + '.html' if pid else None)
            if listing_id in persons:
                # The source producer may provide an exact crosswalk between two
                # differently spelled labels. Preserve labels; never join by them.
                prior=persons[listing_id]
                if prior['canonical_person_id']!=pid:raise ValueError('Conflicting exact identity')
                prior['source_labels']=sorted(set(prior['source_labels']+[row['name']]))
            else:persons[listing_id] = person
            role = row.get('role', '')
            member = bool(row.get('member')) and kind == 'network'
            relation = 'MEMBER_OF' if member else 'ADDED_TO' if kind == 'personal_list' else 'LISTED_IN'
            basis = ('owner_decision' if kind == 'personal_list' else
                     'self_reported' if member and role.lower().startswith('self-reported') else
                     'source_asserted_membership' if member else 'source_listing')
            mid = key('membership', cid, listing_id)
            if mid in memberships:
                raise ValueError('Duplicate listing inside one collection')
            refs = []
            for ref in row['evidence']:
                if not all(str(ref.get(k, '')).strip() for k in ('dataset', 'source', 'row')):
                    raise ValueError('Membership evidence needs a source row locator')
                eid = key('membership-source', source_namespace, ref['dataset'], ref['source'], str(ref['row']))
                record = dict(id=eid, source_namespace=source_namespace, dataset=ref['dataset'],
                              source_file=ref['source'], source_row=str(ref['row']), observed_at=ref.get('observed_at'))
                if eid in evidence and evidence[eid] != record:
                    raise ValueError('Conflicting source locator')
                evidence[eid] = record
                refs.append(dict(source_id=eid, role=ref.get('role', role),
                                 asserts_membership=bool(ref.get('member', row.get('member')))))
            record = dict(id=mid, collection_id=cid, listing_person_id=listing_id,
                          canonical_person_id=pid, name=row['name'], profile_href=person['profile_href'],
                          relation=relation, role=role, status='recorded' if kind == 'personal_list' else 'source_observation',
                          basis=basis, observed_at=row.get('observed_at'), snapshot_at=observed_at, valid_from=row.get('valid_from'), valid_to=row.get('valid_to'),
                          confidence=None, evidence=refs, is_owner=bool(match and known[pid].get('is_owner')))
            memberships[mid] = record
            collection['members'].append(mid)

    for group in rosters:
        if group['kind'] not in ('network', 'list'):
            raise ValueError('Unknown source collection kind')
        add(group, 'network' if group['kind'] == 'network' else 'source_list')
    for group in personal_lists:
        if not group.get('owner_decision_id'):
            raise ValueError('A personal list requires an explicit owner decision')
        add(group, 'personal_list')
    for sid, link in links.items():
        lid=key('listing-person',source_namespace,sid)
        cited={e['source_id'] for m in memberships.values() if m['listing_person_id']==lid for e in m['evidence']}
        if not set(link['evidence_ids'])<=cited:
            raise ValueError('Identity link evidence is not attached to that source identity')
    for c in collections.values():
        rows = [memberships[mid] for mid in c['members']]
        c.update(member_count=sum(r['relation'] == 'MEMBER_OF' for r in rows),
                 listing_count=len(rows), linked_people=sum(r['canonical_person_id'] is not None for r in rows),
                 owner_memberships=[r['id'] for r in rows if r['is_owner'] and r['relation'] == 'MEMBER_OF'],
                 coverage='available' if rows else 'source_only',
                 latest_observed_at=max((r['observed_at'] or '' for r in rows), default='') or None)
    counts = dict(collections=len(collections), networks=sum(c['kind'] == 'network' for c in collections.values()),
                  source_lists=sum(c['kind'] == 'source_list' for c in collections.values()),
                  personal_lists=sum(c['kind'] == 'personal_list' for c in collections.values()),
                  source_people=len(persons), memberships=sum(m['relation'] == 'MEMBER_OF' for m in memberships.values()),
                  listings=len(memberships), canonical_links=sum(p['canonical_person_id'] is not None for p in persons.values()),
                  source_rows=len(evidence))
    return dict(schema_version=1, source_namespace=source_namespace, observed_at=observed_at,
                collections=sorted(collections.values(), key=lambda c: (c['name'].casefold(), c['id'])),
                people=list(persons.values()), memberships=list(memberships.values()), evidence=list(evidence.values()),
                inventory=list(inventory), counts=counts,
                limitations=['Source-scoped listings are not deduplicated across unverified identities.',
                             'Recorded membership is dated source evidence, not a claim of current membership.',
                             'Catalog snapshot time is not a source observation or membership date. Unknown dates and confidence stay null.'])


SCHEMA = """
CREATE TABLE IF NOT EXISTS mn_collections(id TEXT PRIMARY KEY, name TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('network','source_list','personal_list')), payload_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mn_listing_people(id TEXT PRIMARY KEY, source_namespace TEXT NOT NULL,
 source_person_id TEXT NOT NULL, name TEXT NOT NULL, canonical_person_id TEXT REFERENCES entities(id),
 payload_json TEXT NOT NULL, UNIQUE(source_namespace,source_person_id));
CREATE TABLE IF NOT EXISTS mn_membership_sources(id TEXT PRIMARY KEY, source_namespace TEXT NOT NULL,
 dataset TEXT NOT NULL, source_file TEXT NOT NULL, source_row TEXT NOT NULL, observed_at TEXT,
 UNIQUE(source_namespace,dataset,source_file,source_row));
CREATE TABLE IF NOT EXISTS mn_memberships(id TEXT PRIMARY KEY, collection_id TEXT NOT NULL REFERENCES mn_collections(id),
 listing_person_id TEXT NOT NULL REFERENCES mn_listing_people(id), relation TEXT NOT NULL
 CHECK(relation IN ('MEMBER_OF','LISTED_IN','ADDED_TO')), role TEXT NOT NULL, status TEXT NOT NULL,
 basis TEXT NOT NULL, observed_at TEXT, valid_from TEXT, valid_to TEXT, confidence REAL,
 payload_json TEXT NOT NULL, UNIQUE(collection_id,listing_person_id));
CREATE TABLE IF NOT EXISTS mn_membership_evidence(membership_id TEXT REFERENCES mn_memberships(id),
 source_id TEXT REFERENCES mn_membership_sources(id), role TEXT NOT NULL, asserts_membership INTEGER NOT NULL,
 PRIMARY KEY(membership_id,source_id,role));
CREATE TABLE IF NOT EXISTS mn_source_inventory(source_id TEXT PRIMARY KEY, payload_json TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS mn_memberships_collection ON mn_memberships(collection_id,relation);
CREATE INDEX IF NOT EXISTS mn_listing_canonical ON mn_listing_people(canonical_person_id);
CREATE VIEW IF NOT EXISTS mn_person_networks AS SELECT p.canonical_person_id,c.id collection_id,c.name network,
 m.role,m.basis,m.observed_at,m.valid_from,m.valid_to,m.confidence,m.id membership_id
 FROM mn_memberships m JOIN mn_collections c ON c.id=m.collection_id
 JOIN mn_listing_people p ON p.id=m.listing_person_id
 WHERE c.kind='network' AND m.relation='MEMBER_OF' AND p.canonical_person_id IS NOT NULL;
"""


def install(connection, catalog):
    """Populate a NEW generation transaction. Idempotent, never commits caller work."""
    # executescript would implicitly commit an active transaction; execute statements individually.
    for statement in SCHEMA.split(';'):
        if statement.strip():
            connection.execute(statement)
    pack = lambda v: json.dumps(v, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    for row in catalog['collections']:
        connection.execute('INSERT OR REPLACE INTO mn_collections VALUES (?,?,?,?)', (row['id'], row['name'], row['kind'], pack(row)))
    for row in catalog['people']:
        connection.execute('INSERT OR REPLACE INTO mn_listing_people VALUES (?,?,?,?,?,?)',
                           (row['id'], row['source_namespace'], row['source_person_id'], row['name'], row['canonical_person_id'], pack(row)))
    for row in catalog['evidence']:
        connection.execute('INSERT OR REPLACE INTO mn_membership_sources VALUES (?,?,?,?,?,?)',
                           tuple(row[k] for k in ('id','source_namespace','dataset','source_file','source_row','observed_at')))
    for row in catalog['memberships']:
        fields = ('id','collection_id','listing_person_id','relation','role','status','basis','observed_at','valid_from','valid_to','confidence')
        connection.execute('INSERT OR REPLACE INTO mn_memberships VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', tuple(row[k] for k in fields)+(pack(row),))
        for ref in row['evidence']:
            connection.execute('INSERT OR REPLACE INTO mn_membership_evidence VALUES (?,?,?,?)',
                               (row['id'],ref['source_id'],ref['role'],int(ref['asserts_membership'])))
    for row in catalog['inventory']:
        connection.execute('INSERT OR REPLACE INTO mn_source_inventory VALUES (?,?)', (str(row['id']),pack(row)))
    return catalog['counts']


def summaries(catalog):
    return {k: catalog[k] for k in ('schema_version','observed_at','inventory','counts','limitations')} | {
        'collections': [{k:v for k,v in row.items() if k != 'members'} for row in catalog['collections']]}


def collection_payload(catalog, collection_id):
    rows = [r for r in catalog['memberships'] if r['collection_id'] == collection_id]
    refs = {ref['source_id'] for row in rows for ref in row['evidence']}
    # The browser receives only one collection at a time, with its exact evidence.
    return dict(rows=rows, evidence={r['id']:r for r in catalog['evidence'] if r['id'] in refs})


def from_database(connection):
    """Read only the normalized store; no roster producer or raw archive access."""
    unpack = lambda sql: [json.loads(r[0]) for r in connection.execute(sql)]
    collections = unpack('SELECT payload_json FROM mn_collections ORDER BY name COLLATE NOCASE,id')
    people = unpack('SELECT payload_json FROM mn_listing_people ORDER BY id')
    memberships = unpack('SELECT payload_json FROM mn_memberships ORDER BY id')
    evidence = [dict(zip(('id','source_namespace','dataset','source_file','source_row','observed_at'),r))
                for r in connection.execute('SELECT * FROM mn_membership_sources ORDER BY id')]
    inventory = unpack('SELECT payload_json FROM mn_source_inventory ORDER BY source_id')
    return dict(schema_version=1, collections=collections, people=people, memberships=memberships,
                evidence=evidence, inventory=inventory,
                observed_at=max((c.get('observed_at') or '' for c in collections), default='') or None,
                counts=dict(collections=len(collections),networks=sum(c['kind']=='network' for c in collections),
                            source_lists=sum(c['kind']=='source_list' for c in collections),
                            personal_lists=sum(c['kind']=='personal_list' for c in collections),
                            source_people=len(people),memberships=sum(r['relation']=='MEMBER_OF' for r in memberships),
                            listings=len(memberships),canonical_links=sum(p['canonical_person_id'] is not None for p in people),
                            source_rows=len(evidence)),
                limitations=['Source listings retain separate identities until exact matches are verified.',
                             'Source observation dates do not establish current membership or membership start dates.'])


def person_collections(connection, canonical_person_id):
    """Fast exact-ID profile lookup; does not load all directory records."""
    rows=[]
    sql='''SELECT c.id,c.name,c.kind,m.payload_json FROM mn_memberships m
           JOIN mn_collections c ON c.id=m.collection_id
           JOIN mn_listing_people p ON p.id=m.listing_person_id
           WHERE p.canonical_person_id=? ORDER BY c.kind,c.name COLLATE NOCASE'''
    for cid,name,kind,payload in connection.execute(sql,(canonical_person_id,)):
        row=json.loads(payload)
        rows.append(dict(collection_id=cid,name=name,kind=kind,relation=row['relation'],role=row['role'],
                         basis=row['basis'],observed_at=row['observed_at'],valid_from=row['valid_from'],valid_to=row['valid_to'],
                         confidence=row['confidence'],evidence=row['evidence'],
                         href=('Networks.html' if kind=='network' else 'Lists.html')+'#collection='+quote(cid,safe='')))
    return rows
