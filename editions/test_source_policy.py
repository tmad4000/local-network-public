import json
from pathlib import Path
import tempfile
import unittest

from editions.source_policy import held, protected, restrict


class LocalTerms(unittest.TestCase):
    def test_held_topic_never_changes_the_originals(self):
        with tempfile.TemporaryDirectory() as folder:
            area = Path(folder)
            stage = area / 'preview'
            stage.mkdir()
            (area/'local-rules.json').write_text(json.dumps({'private_terms':['Orchid']}))
            data = dict(items=[dict(source_ids=['one'],title='Orchid')],
                        sources=[dict(source_id='two',body='ORCHID')])
            threads = {'chat':[dict(id=k,hold=False) for k in ('one','two','three')]}
            for mode in ('ordinary','all','dating'):
                ids, _, masked = restrict(stage, mode, data, threads)
                self.assertEqual(ids, held(stage/mode))
                self.assertEqual(ids, set() if mode=='dating' else {'one','two'})
                self.assertEqual({x['id'] for x in masked['chat'] if x['hold']}, ids)
                self.assertEqual(protected(area, 'an orchid', mode), mode!='dating')
            self.assertFalse(any(r['hold'] for r in threads['chat']))
