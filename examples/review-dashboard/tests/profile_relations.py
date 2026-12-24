import copy,runpy,unittest
from pathlib import Path
index=runpy.run_path(str(Path(__file__).resolve().parents[1]/'tools/profile_relations.py'))['index_relations']
class RelationsTests(unittest.TestCase):
 def setUp(self):
  self.payload={'people':[{'person_id':'p1','name':'Fiction One'},{'person_id':'p2','name':'Fiction Two'}],'items':[{'canonical_id':'f1','title':'An explicit request','source_ids':['s1']}],'sources':[{'source_id':'s1'}]}
  self.graph={'nodes':[{'id':'p1','name':'Fiction One','type':'person'},{'id':'p2','name':'Fiction Two','type':'person'}],'edges':[{'id':'edge1','from':'p1','to':'p2','type':'asked','finding_id':'f1','source_refs':['e1'],'date':'2025-01-01'}],'evidence':[{'id':'e1','locator':'s1'}]}
  self.catalog={'rows':[]}
 def result(self):return index(self.payload,self.graph,self.catalog)
 def test_exact_direction_and_source(self):
  result=self.result();self.assertEqual(len(result['p1']['people']),1);self.assertEqual(result['p2']['people'][0]['from'],'p1');self.assertEqual(result['p1']['people'][0]['source_ids'],['s1'])
 def test_source_retraction(self):
  self.payload['sources']=[];self.assertFalse(self.result()['p1']['people'])
 def test_no_generic_knows(self):
  self.graph['edges'][0]['type']='knows';self.assertFalse(self.result()['p1']['people'])
 def test_matching_atlas_name_is_not_identity(self):
  self.graph['nodes'][1]['id']='atlas:listing:2';self.graph['edges'][0]['to']='atlas:listing:2';self.assertFalse(self.result()['p1']['people']);self.assertFalse(self.result()['p1']['institutions'])
 def test_no_institution_inference(self):
  self.graph['nodes'][1]['type']='organization';self.assertFalse(self.result()['p1']['people']);self.assertFalse(self.result()['p1']['institutions'])
 def test_catalog_relation(self):
  self.catalog={'rows':[{'type':'project','id':'project:1','label':'Invented project','relations':[{'id':'r1','left':'p1','right':'project:1','left_label':'Fiction One','right_label':'Invented project','type':'proposed','source_ids':['s1'],'finding_ids':['f1'],'date':'2025-01-01'}]}]};self.assertEqual(len(self.result()['p1']['projects']),1)

class OwnerTests(unittest.TestCase):
 def test_owner_requires_explicit_identity(self):
  from_path=Path(__file__).parent.parent/'tools/profile_relations.py'
  owner=runpy.run_path(str(from_path))['with_owner']
  f={'canonical_id':'f','roles':{'asked_by':[{'actor_id':'self','kind':'self'}]}}
  self.assertEqual(owner([], [f], 'Demo Owner')[0]['finding_ids'],['f'])
  f['roles']['asked_by'][0]={'actor_id':'other','kind':'other_person','label':'Demo Owner'}
  self.assertEqual(owner([], [f], 'Demo Owner'),[])

if __name__=='__main__':unittest.main()
