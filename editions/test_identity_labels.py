from collections import Counter
from types import SimpleNamespace
import unittest
from editions.identity_labels import contact_label


class Labels(unittest.TestCase):
    def setUp(self):
        self.p=dict(person_id='person-abc',name='Unresolved contact 7',endpoints=['phone:15550100123'])
        self.c=SimpleNamespace(endpoints={'phone:15550100123':{'a','b'}},cards={'a':{'River Vale'},'b':{'River Vale'}},owners=set(),stats=Counter())
        self.handles={'phone:15550100123':'+1 (555) 010-0123'}

    def test_matching_names_across_distinct_cards(self):
        self.assertEqual(contact_label(self.p,self.c,self.handles),'River Vale')
        self.assertEqual(len(self.c.endpoints['phone:15550100123']),2)

    def test_conflicting_or_incomplete_evidence_uses_observed_identifier(self):
        for names in ({'Reed Vale'}, set()):
            self.c.cards['b']=names
            self.assertEqual(contact_label(self.p,self.c,self.handles),self.handles['phone:15550100123'])
        self.p.update(endpoints=['email:river@example.test'])
        self.assertEqual(contact_label(self.p,self.c,{}),'river@example.test')

    def test_existing_label_and_owner_boundary(self):
        self.c.owners.add('b')
        self.assertEqual(contact_label(self.p,self.c,{}),'15550100123')
        self.p['name']='Owner-chosen label'
        self.assertEqual(contact_label(self.p,self.c,{}),'Owner-chosen label')


if __name__=='__main__':
    unittest.main()
