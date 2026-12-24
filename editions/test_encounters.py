import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from editions.encounters import stamp, suggestions, ZoneInfo
from editions.network import supplements, card_detail


class EncounterTests(unittest.TestCase):
    def setUp(self):
        self.event=dict(title='Open sky',uid='a',start=stamp('2025-12-06T22:00:00Z'),
            end=stamp('2025-12-07T02:00:00Z'),zone=ZoneInfo('America/Los_Angeles'),
            estimated=False,coverage='returned',rsvp='MAYBE',guests={'sol reed':{'MAYBE'}},
            url='https://partiful.com/e/demo')
        self.signal=dict(at='2025-12-07T00:42:00Z',label='Account created')

    def test_time_and_name_do_not_establish_attendance(self):
        rows=suggestions('Sol  Reed',[self.signal,self.signal],[self.event])
        self.assertEqual(1,len(rows))
        self.assertEqual('MAYBE',rows[0]['guest'])
        self.assertIn('04:42 PM PST',rows[0]['signal'])
        self.assertEqual([],suggestions('Sol Read',[self.signal],[self.event]))
        self.assertEqual([],suggestions('Sol Reed',[dict(self.signal,at='2025-12-07T02:00:00Z')],[self.event]))

    def test_overlapping_events(self):
        separate=dict(self.event,uid='b',guests={},rsvp='GOING')
        rows=suggestions('Sol Reed',[self.signal],[separate,self.event])
        self.assertEqual(['MAYBE',''],[r['guest'] for r in rows])

    def test_scope_and_links(self):
        row=dict(channel='NoteStream',logs='#coolperson · Note created 2021-03-14',
                 url='https://ideaflow.app.evil.invalid/',note='hidden',evidence='private')
        self.assertEqual(dict(channel='NoteStream',tag='#coolperson',noteDate='2021-03-14'),
                         card_detail(row,'ordinary'))
        self.assertEqual('hidden',card_detail(row,'all')['note'])
        with TemporaryDirectory() as directory:
            data=Path(directory)/'events.json'
            data.write_text(json.dumps(dict(rows=[dict(id='1',name='Example',stage='Time only')])))
            for scope in ('ordinary','dating','all'):
                boards=supplements(dict(connections=data),{},mode=scope)['boards']
                self.assertEqual(int(scope=='all'),len(boards))
                if boards:
                    self.assertTrue(boards[0]['readOnly'])
