"""Exercise the portable index without opening a real transcript."""
import unittest
from editions.people_findings import build_people_findings


class PeopleIndex(unittest.TestCase):
    def test_scoped_shared_finding(self):
        data = dict(
            conversations=[dict(conversation_id='c', transcript_href='chats/demo.html')],
            sources=[dict(source_id='s', service='sms', date='2026-01-02', chat_position=7,
                          text='Unneeded source excerpt')],
            items=[dict(canonical_id='a', kind='ask', source_ids=['s'],
                        conversation_id='c', title='Reserve the telescope',
                        roles={'asked_of':[dict(actor_id='self',label='You')]}),
                   dict(canonical_id='b', kind='resource', title='Field guide'),
                   dict(canonical_id='c', kind='task', title='Excluded fixture')])
        result = build_people_findings(data, {'one':['a','a','b','c'], 'two':['a']},
                                       include=lambda r:r['canonical_id']!='c')
        self.assertEqual(set(result['entries']),{'a','b'})
        self.assertEqual(result['byPerson']['one'],dict(asks=['a'],knowledge=['b']))
        self.assertEqual(result['byPerson']['two']['asks'],['a'])
        ask=result['entries']['a']
        self.assertTrue(ask['roles']['asked_of'][0]['owner'])
        self.assertEqual(ask['evidence'][0]['href'],'chats/demo.html#turn-7')
        self.assertNotIn('Unneeded source excerpt',str(result))
        self.assertNotIn('Excluded fixture',str(result))
