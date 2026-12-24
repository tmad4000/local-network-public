import copy
import sqlite3
import unittest
import membership_catalog as m


def fixture():
    ev=lambda row,member:dict(dataset='Fictional guild directory',source='fictional/guild.csv',row=row,member=member)
    return [dict(key='guild',name='Example Guild',kind='network',membershipKnown=True,people=[
        dict(id='source:a',name='Alex Example',role='Fellow · 2020',member=True,evidence=[ev(2,True)]),
        dict(id='source:b',name='Alex Example',role='Speaker · 2021',member=False,evidence=[ev(3,False)])]),
        dict(key='source-list',name='Guild source table',kind='list',membershipKnown=True,people=[
        dict(id='source:a',name='Alex Example',role='Fellow · 2020',member=True,evidence=[ev(2,True)])])]


class MembershipTests(unittest.TestCase):
    def test_source_listing_is_not_membership_or_identity(self):
        d=m.project(fixture(),people=[dict(person_id='canonical',name='Alex Example')])
        self.assertEqual(d['counts']['source_people'],2)
        self.assertEqual(d['counts']['canonical_links'],0)
        self.assertEqual(d['counts']['memberships'],1)
        self.assertEqual(sorted(r['relation'] for r in d['memberships']),['LISTED_IN','LISTED_IN','MEMBER_OF'])
        self.assertTrue(all(r['valid_from'] is None and r['confidence'] is None and r['observed_at'] is None for r in d['memberships']))

    def test_exact_crosswalk_and_self_are_evidenced(self):
        people=[dict(person_id='self',name='Example Owner',is_owner=True)]
        ref=m.key('membership-source','atlas','Fictional guild directory','fictional/guild.csv','2')
        link=dict(source_person_id='source:a',person_id='self',basis='exact_source_identity',evidence_ids=[ref])
        d=m.project(fixture(),people=people,identity_links=[link])
        self.assertEqual(d['counts']['canonical_links'],1)
        self.assertEqual(sum(len(c['owner_memberships']) for c in d['collections']),1)
        with self.assertRaises(ValueError):m.project(fixture(),people=people,identity_links=[{**link,'basis':'name_match'}])
        with self.assertRaises(ValueError):m.project(fixture(),people=people,identity_links=[{**link,'evidence_ids':['made-up']}])

    def test_sql_idempotent_query_foreign_keys_and_roundtrip(self):
        people=[dict(person_id='a',name='Alex Example')]
        ref=m.key('membership-source','atlas','Fictional guild directory','fictional/guild.csv','2')
        d=m.project(fixture(),people=people,identity_links=[dict(source_person_id='source:a',person_id='a',basis='exact_source_identity',evidence_ids=[ref])])
        con=sqlite3.connect(':memory:');con.execute('PRAGMA foreign_keys=ON')
        con.execute('CREATE TABLE entities(id TEXT PRIMARY KEY,kind TEXT,payload_json TEXT)')
        con.execute("INSERT INTO entities VALUES ('a','person','{}')")
        m.install(con,d);m.install(con,d)
        self.assertEqual(con.execute('SELECT COUNT(*) FROM mn_memberships').fetchone()[0],3)
        self.assertEqual(con.execute('SELECT canonical_person_id,network FROM mn_person_networks').fetchall(),[('a','Example Guild')])
        self.assertEqual(con.execute('PRAGMA foreign_key_check').fetchall(),[])
        self.assertEqual(m.from_database(con)['counts'],d['counts'])
        self.assertTrue(con.in_transaction) # installer must not commit its caller's generation

    def test_personal_list_is_intent_not_affiliation(self):
        personal=fixture()[1];personal['owner_decision_id']='decision:fictional'
        d=m.project([],personal_lists=[personal])
        self.assertEqual(d['counts']['personal_lists'],1)
        self.assertEqual(d['memberships'][0]['relation'],'ADDED_TO')
        self.assertEqual(d['memberships'][0]['status'],'recorded')
        self.assertEqual(d['counts']['memberships'],0)
        personal.pop('owner_decision_id')
        with self.assertRaises(ValueError):m.project([],personal_lists=[personal])

    def test_shards_expose_only_selected_collection(self):
        d=m.project(fixture());cid=d['collections'][0]['id']
        shard=m.collection_payload(d,cid)
        self.assertTrue(all(r['collection_id']==cid for r in shard['rows']))
        self.assertEqual(set(shard['evidence']),{e['source_id'] for r in shard['rows'] for e in r['evidence']})
        self.assertTrue(all('members' not in c for c in m.summaries(d)['collections']))

    def test_source_namespace_prevents_bare_id_collisions(self):
        a=m.project(fixture(),source_namespace='alpha')
        b=m.project(fixture(),source_namespace='beta')
        for key in ('people','collections','evidence','memberships'):
            self.assertFalse({r['id'] for r in a[key]} & {r['id'] for r in b[key]})


if __name__=='__main__':unittest.main()
