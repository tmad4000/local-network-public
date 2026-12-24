"""Validate the portable material without reading local owner records."""
import importlib.util
import json
import re
from pathlib import Path

root=Path(__file__).resolve().parent
portable=root/'docs/feedback/portable'
spec=importlib.util.spec_from_file_location('portable_checks',portable/'check_examples.py')
checks=importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)
cases=json.loads((portable/'examples.json').read_text())
ids=checks.check(cases)
assert len(ids)==219
assert ids==set(re.findall(r'^\| ([A-Z]{2}-[A-Z]\d+(?:-[a-z])?) \|', (portable/'Examples.md').read_text(),re.M))
corrections=json.loads((portable/'ask-examples.json').read_text())
table=(portable/'ask-examples.md').read_text()
assert len(corrections)==len({r['rule'] for r in corrections})==30
for row in corrections:
    assert set(row)=={'rule','input','exclude','include','reason'}
    assert all(value.strip() and value.replace('|',r'\|') in table for value in row.values())
    assert row['include']!=row['exclude']
    assert not re.search(r'(?i)https?://|file://|/Users/|@\w+\.|\d{7,}',str(row))
library=root/'skills/ideaflow-network-workflow/references/prompt-library.md'
assert re.findall(r'^\*\*P(\d+) ', library.read_text(),re.M)==[f'{i:02}' for i in range(1,45)]
readme=root/'README.md'
intro=readme.read_text().split('## Try Local Network 3.3.3',1)[1].split('\n## ',1)[0]
for source, text in ((library, library.read_text()), (readme, intro)):
    for link in re.findall(r'\]\(([^)]+)\)',text):
        if '://' not in link and not link.startswith('#'):
            assert (source.parent/link.split('#')[0]).exists(),link
print('Validated 44 prompts, 30 corrections and 219 fictional scenarios.')
