"""Synthetic tests for local source boundaries and revision conflicts."""
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from editions.entry_status import status_request
from editions.network import board_data, connect_profiles, board_visibility, options, single_contact, stage_request, supplements


class NetworkTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.g = root/'generation'
        self.store = root/'status.sqlite'
        for mode, ids in [('ordinary',['public-a']),('all',['public-a','private-b']),('dating',[])]:
            folder = self.g/mode
            folder.mkdir(parents=True)
            (folder/'entry-ids.json').write_text(json.dumps(ids))
        self.board = root/'demo.html'
        self.board.write_text('<script type="application/json" id="seed">'+json.dumps([
            dict(id='a', name='A', stage='Ask'), dict(id='b', name='B', stage='Done')])+'</script>')
        (root/'network-sources.json').write_text(json.dumps(dict(boards=[
            dict(key='demo',label='Demo',path=str(self.board))])))

    def test_visibility_and_revisions(self):
        def update(mode, uid, revision=0):
            return status_request(self.g,self.store,mode,dict(id=uid,revision=revision,
                edit=dict(status='open',expiry='',date='')))[0]
        self.assertEqual(404,update('ordinary','private-b'))
        self.assertEqual(200,update('all','private-b'))
        self.assertEqual(200,update('ordinary','public-a'))
        self.assertEqual(409,update('all','public-a'))
        self.assertEqual(200,update('all','public-a',1))
        self.assertEqual({'public-a'},set(status_request(self.g,self.store,'ordinary')[1]))
        self.assertEqual({},status_request(self.g,self.store,'dating')[1])
        with sqlite3.connect(self.store) as db:
            self.assertEqual(3,db.execute('select count(*) from decision_log').fetchone()[0])

    def test_custom_private_board_never_widens(self):
        path = self.g.parent/'network-sources.json'
        item = dict(key='local-test', label='Private workshop', path=str(self.board))
        for scopes in (['dating'], ['dating','ordinary','all'], ['ordinary','typo'], 'ordinary'):
            path.write_text(json.dumps(dict(boards=[dict(item,scopes=scopes)])))
            self.assertFalse(options(self.g, 'ordinary', self.store))
            self.assertFalse(options(self.g, 'all')['boards'])
            self.assertEqual(bool(options(self.g, 'dating')), scopes == ['dating'])
            bad = dict(board=item['key'], shown=True, revision=0)
            self.assertEqual(board_visibility(self.g, self.store, bad)[0], 400)

    def test_independent_board(self):
        self.assertFalse(options(self.g,'ordinary'))
        self.assertFalse(options(self.g,'dating'))
        config=options(self.g,'all')
        self.assertEqual(2,len(supplements(config,{})['boards'][0]['cards']))
        original=self.board.read_bytes()
        args=dict(board='demo',id='a',stage='Done',base='Ask',revision=0)
        self.assertEqual(200,stage_request(self.g,self.store,args)[0])
        self.assertEqual(409,stage_request(self.g,self.store,args)[0])
        self.assertEqual(400,stage_request(self.g,self.store,dict(args,stage='unknown'))[0])
        self.assertEqual('Done',stage_request(self.g,self.store)[1]['demo']['a']['stage'])
        self.assertEqual(original,self.board.read_bytes())

    def test_scopes_and_shared_identity(self):
        config=self.g.parent/'network-sources.json'
        config.write_text(json.dumps(dict(archive='private',boards=[
            dict(key='demo',label='Demo',path=str(self.board),scopes=['ordinary','all']),
            dict(key='other',label='Other',path=str(self.board),scopes=['dating'],
                 stages=['Wait','Done'],members={'a':dict(stage='Wait',next='private')})])))
        def load(mode):
            return supplements(options(self.g,mode,self.store),{},self.g,mode)['boards']
        self.assertEqual(['demo'],[b['key'] for b in load('all')])
        self.assertNotIn('archive', options(self.g,'ordinary'))
        self.assertNotIn('next',load('ordinary')[0]['cards'][0])
        projected=load('dating')[0]
        self.assertFalse(projected['launch'])
        self.assertEqual(['A'],[c['name'] for c in projected['cards']])
        args=dict(board='other',id='a',stage='Done',base='Wait',revision=0)
        for mode in ['ordinary','all']:
            self.assertEqual(404,stage_request(self.g,self.store,args,mode)[0])
        self.assertEqual(200,stage_request(self.g,self.store,args,'dating')[0])
        self.assertEqual({},stage_request(self.g,self.store,mode='ordinary')[1])
        self.assertEqual(404,stage_request(self.g,self.store,dict(args,id='b'),'dating')[0])
        hide=dict(board='demo',shown=False,revision=0)
        self.assertEqual(400,board_visibility(self.g,self.store,dict(hide,board='other',shown=True))[0])
        self.assertEqual(200,board_visibility(self.g,self.store,hide)[0])
        self.assertEqual(409,board_visibility(self.g,self.store,hide)[0])
        self.assertEqual([],load('ordinary'))
        self.assertEqual(404,stage_request(self.g,self.store,dict(args,board='demo',base='Ask'),'ordinary')[0])
        self.assertEqual(200,board_visibility(self.g,self.store,dict(hide,revision=1,shown=True))[0])
        self.assertEqual(1,len(load('ordinary')))

    def test_private_guest_list_and_owner_addition(self):
        path=self.g.parent/'roster.json'
        path.write_text(json.dumps(dict(event='https://partiful.com/e/demo',summary='Test',
            rows=[dict(id='x',name='Guest',stage='Maybe',url='https://partiful.com/u/demo')])))
        config=self.g.parent/'network-sources.json'
        config.write_text(json.dumps(dict(boards=[
            dict(key='demo',label='Demo',path=str(self.board),scopes=['ordinary','all'],
                 additions=[dict(id='c',name='Host',stage='Ask')]),
            dict(key='event',label='RSVPs',path=str(path),scopes=['all','ordinary','dating'],roster=True)])))
        for mode in ('ordinary','dating'):
            self.assertNotIn('event',[b['key'] for b in options(self.g,mode).get('boards',[])])
        boards=supplements(options(self.g,'all'),{})['boards']
        self.assertEqual(3,len(boards[0]['cards']))
        self.assertTrue(boards[1]['readOnly'])
        self.assertEqual('https://partiful.com/u/demo',boards[1]['cards'][0]['detail']['url'])
        self.assertEqual(404,stage_request(self.g,self.store,dict(board='event',id='x',revision=0,
            base='Maybe',stage='Maybe'))[0])
        self.assertEqual(200,stage_request(self.g,self.store,dict(board='demo',id='c',revision=0,
            base='Ask',stage='Done'),'ordinary')[0])
        self.assertNotIn('Host',self.board.read_text())

    def test_reviewed_identity(self):
        name = 'Example'
        mail = 'fiction@example.org'
        source = dict(key='one', label='One', path=str(self.board),
                      additions=[dict(id='c', name=name, email=mail),
                                 dict(id='d', name=name, email='another@example.org')],
                      profiles={'c':dict(id='a'*32, endpoint=mail)})
        people = {}
        def project(index):
            data = dict(people=people, boards=[board_data(source,index,None,'ordinary')])
            connect_profiles(data)
            return data, data['boards'][0]['cards'][-2:]
        data, (c,d) = project({})
        self.assertFalse(d['pid'])
        self.assertTrue(data['people'][c['pid']]['local'])
        self.assertNotIn(mail,json.dumps(data))
        self.assertEqual({},people)
        key = c['pid']
        source['additions'][0]['name'] = 'Renamed'
        self.assertEqual(key,project({})[1][0]['pid'])
        self.assertFalse(project({mail:{'p1','p2'}})[1][0]['pid'])
        people['p1']=dict(name='Imported',latest='2025-04-02')
        data, cards = project({mail:{'p1'}})
        self.assertEqual({'p1'},set(data['people']))
        self.assertEqual('p1',data['profileAliases'][key])
        self.assertEqual('p1',cards[0]['pid'])
        source['additions'][0]['email']='reassigned@example.org'
        self.assertFalse(project({})[1][0]['pid'])
        self.assertNotIn(key,project({})[0]['people'])

    def test_ambiguous(self):
        index={'+12345678901':{'one','two'},'a@example.org':{'one'}}
        self.assertEqual('',single_contact(['+1 234 567 8901'],index))
        self.assertEqual('',single_contact(['A'],index))
        self.assertEqual('one',single_contact(['Messages · +12345678901'],{'+12345678901':{'one'}}))
        self.assertEqual('',single_contact(['Misc · +12345678901'],{'+12345678901':{'one'}}))
        self.assertEqual('one',single_contact(['A@example.org'],index))


if __name__=='__main__':
    unittest.main()
