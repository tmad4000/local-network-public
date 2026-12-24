"""Exercise dashboard generation and SQLite decisions without an owner workspace."""
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from editions.entry_status import status_request
from editions.network import page
from editions.shell import workspace_label


class Dashboard(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.stage = root / 'generation'
        self.store = root / 'test.sqlite'
        folder = self.stage / 'ordinary' / 'My Network'
        folder.mkdir(parents=True)
        day = date.today().isoformat()
        profiles = dict(people=[dict(person_id='p1', name='River Example', latest=day)],
                        findings=dict(entries={}))
        review = dict(ask_perspective='fiction', sources=[],
                      people=[dict(person_id='p1', finding_ids=['a1'])],
                      items=[dict(canonical_id='a1', kind='ask', title='Reserve the telescope',
                                  source_created_at=day, tagged_state='open',
                                  roles=dict(asked_of=[dict(actor_id='self')]))])
        for name, key, data in [('People','browse-data',profiles), ('Review','data',review)]:
            (folder / (name+'.html')).write_text(
                f'<script id="{key}" type="application/json">{json.dumps(data)}</script>')
        (folder.parent/'entry-ids.json').write_text('["a1"]')
        (root/'network-sources.json').write_text(json.dumps(dict(boards=[
            dict(key='hidden-board',label='Invisible fixture',scopes=['dating'],
                 path=str(root/'unavailable.html'))])))

    def status(self, change=None):
        return status_request(self.stage, self.store, 'ordinary', change)

    def render(self):
        return page(self.stage, 'ordinary', self.status()[1],
                    lambda mode, path, *args: '/' + str(path), 'folio', self.store)

    def test_local_label_is_optional_and_escaped(self):
        html = self.render()
        self.assertIn('Dashboard · Local Network', html)
        self.assertNotIn('data-local-workspace></small>', workspace_label(html, self.stage))
        (self.stage/'workspace-label.txt').write_text('River <studio> · Private')
        labeled = workspace_label(html, self.stage)
        self.assertIn('River &lt;studio&gt; · Private', labeled)
        self.assertNotIn('River <studio>', labeled)
        self.assertNotIn('River &lt;studio&gt;', self.render())

    def test_intention_scope_and_revision(self):
        self.assertEqual(400, self.status(dict(intentions='add', title=' '))[0])
        added = self.status(dict(intentions='add', title='Borrow a telescope'))[1][0]
        self.assertEqual({}, self.status()[1])
        self.assertNotIn('Borrow a telescope', self.render())
        folder = self.stage/'dating'
        folder.mkdir(exist_ok=True)
        (folder/'entry-ids.json').write_text('[]')
        def other(op):
            return status_request(self.stage, self.store, 'dating', op)
        self.assertEqual((200, []), other(dict(intentions='list')))
        toggle = dict(intentions='toggle', id=added['id'], revision=0)
        self.assertEqual(409, other(toggle)[0])
        self.assertTrue(self.status(toggle)[1][0]['done'])
        self.assertEqual(409, self.status(toggle)[0])
        self.assertFalse(self.status(dict(toggle, revision=1))[1][0]['done'])

    def test_render_and_reload(self):
        before = self.render()
        self.assertIn('Reserve the telescope', before)
        self.assertIn('River Example', before)
        self.assertNotIn('Invisible fixture', before)
        self.assertNotIn('hidden-board', before)
        edit = dict(id='a1', revision=0, edit=dict(status='waiting', expiry='', date=''))
        self.assertEqual(self.status(edit)[0], 200)
        self.assertEqual(self.status(edit)[0], 409)
        self.assertIn('"status":"waiting"', self.render())
        self.assertEqual(self.status(dict(edit, id='other'))[0], 404)
