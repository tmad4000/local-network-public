import unittest
from editions.invitations import rank, evaluate


class InvitationTests(unittest.TestCase):
    def test_holdout_and_privacy(self):
        def row(person, **kw):
            return dict(dict(person=person, date='2022-05-01', source='example',
                             kind='direct', visibility='ordinary', verified=True), **kw)
        offers = [row('a', topic=True), row('b', date='2022-05-09'),
                  row('c', kind='list'), row('d', date='2022-05-10'),
                  row('e', kind='group'), row('f', verified=False), row('g', source=''),
                  row('h'), row('h', visibility='restricted'), row('i', visibility=None),
                  row('j', do_not_invite=True), row('k'), row('l', date='')]
        ranks = rank(offers, '2022-05-10', ['k'])
        self.assertEqual(ranks['recent'], ['b','a','c'])
        self.assertEqual(ranks['combined'][0], 'a')
        self.assertEqual(ranks, rank(offers + [row('b', topic=True, date='2022-05-11'),
                                               row('a',topic=True)] * 50,'2022-05-10',['k']))
        report = evaluate(ranks, ['a','a','outside'], 1)
        self.assertEqual((report['invited'],report['covered'],report['missing']), (2,1,1))
        self.assertEqual(report['methods']['recent']['hits'], 0)
        self.assertEqual(report['methods']['combined']['recall'], .5)

    def test_pool_mismatch_and_empty(self):
        self.assertIsNone(evaluate(rank([], '2022-05-10'),[])['methods']['topic']['precision'])
        with self.assertRaises(ValueError):
            evaluate({'recent':['a'], 'combined':['a','a']},['a'])
