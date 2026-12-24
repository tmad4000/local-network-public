import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from person_identity import identity_label
class IdentityTests(unittest.TestCase):
 def label(self,name,**kw):return identity_label({'person_id':'hashed-opaque-id','name':name,**kw})
 def test_nonidentifying_labels(self):
  for value in ['',None,'+1 (555) 010-0100','person@example.invalid','Unknown sender','Participant #23']:
   row=self.label(value);self.assertEqual(row['identity'],'unidentified');self.assertTrue(row['name'].startswith('Unidentified person · '));self.assertEqual(row['name'],self.label(value)['name'])
 def test_first_names_short_names_and_hashed_ids_stay_named(self):
  for value in ['Taylor Test','Li','Éva','Q']:
   self.assertEqual(self.label(value)['identity'],'identified')
 def test_only_explicit_metadata_creates_uncertain_named_label(self):
  self.assertEqual(self.label('Taylor Test',identity_status='source_label_only')['identity'],'uncertain');self.assertEqual(self.label('Taylor Test')['identity'],'identified')
if __name__=='__main__':unittest.main()
