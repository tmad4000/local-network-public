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
intro=readme.read_text().split('## Try Local Network 3.5.0',1)[1].split('\n## ',1)[0]
for source, text in ((library, library.read_text()), (readme, intro)):
    for link in re.findall(r'\]\(([^)]+)\)',text):
        if '://' not in link and not link.startswith('#'):
            assert (source.parent/link.split('#')[0]).exists(),link
print('Validated 44 prompts, 30 corrections and 219 fictional scenarios.')


def portable_parts(repo):
    """Compare only reviewed paths. Never scan a private workspace for transfer."""
    import ast
    base = repo/'examples/review-dashboard'
    if not base.is_dir():
        base = repo
    paths = """Local-Network-Demo.html demo_dashboard.py check_demo.py browser_check.py check_examples.py
        docs/feedback/regression/ask_audience.py docs/feedback/regression/test_ask_audience.py
        docs/feedback/portable/invitations.md docs/feedback/portable/invitation-answers.json
        docs/feedback/portable/invitation-features.json docs/feedback/portable/ask-examples.json
        docs/feedback/portable/examples.json""".split()
    paths += ['editions/'+f for f in """__init__.py
        browse.css
        context.css
        context.js
        demo.js
        edition.py
        encounters.py
        entry_status.js
        entry_status.py
        folio.css
        folio_workspace.css
        folio_workspace.js
        identity_labels.py
        invitations.py
        network.css
        network.html
        network.js
        network.py
        people-preview.html
        people.html
        people.js
        people_findings.py
        people_preview.py
        shell.css
        shell.py
        source_policy.py
        test_source_policy.py
        test_dashboard.py
        test_encounters.py
        test_identity_labels.py
        test_invitations.py
        test_network.py
        test_people_findings.py
        workspace_controls.js""".split()]
    pieces = {f: (repo/f).read_bytes() for f in paths}
    for part in ('src/common_networks.py','src/common-networks.js','src/membership_catalog.py',
                 'src/membership_pages.py','src/browse/network-explorer.js',
                 'tools/incremental_network/conversation-brief.css',
                 'tools/incremental_network/professional-history.css',
                 'tools/incremental_network/test_conversation_brief.py'):
        content = (base/part).read_text()
        pieces[part] = ast.dump(ast.parse(content)) if part.endswith('.py') else content
    tree = ast.parse((base/'tools/incremental_network/dossiers.py').read_text())
    for name in ('birthday_label','ordinary_rows','brief_topic','field_details','PING'):
        node, = [n for n in tree.body if getattr(n,'name',None) == name or
                 isinstance(n,ast.Assign) and any(getattr(t,'id',None)==name for t in n.targets)]
        pieces['profile.'+name] = ast.dump(node)
    # Combined viewer controls and regression fixtures share a portable contract.
    for part in 'src/browse/browse.css src/browse/lists.js src/browse/people.html src/browse/people.js src/browse/requests.html src/browse/requests.js src/browse/roster-lists.js src/profiles/directory.js src/profiles/paging.css src/profiles/paging.js tests/browse.cjs tests/directory.cjs tests/person_identity.py tests/profile_relations.py tests/profiles.cjs tests/requests.cjs tests/check_combined.py tools/appearance.py tools/build_browse.py tools/build_profiles.py tools/people_findings.py tools/person_identity.py tools/project_views.py tools/requests_view.py tools/incremental_network/collection_exports.py'.split():
        pieces[part] = (base/part).read_bytes()
    return pieces


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description='Check the fictional examples and compare shared code.')
    parser.add_argument('--compare', type=Path, nargs='+')
    args = parser.parse_args()
    if args.compare:
        expected = portable_parts(root)
        for other in args.compare:
            actual = portable_parts(other)
            mismatches = [p for p in expected if expected[p] != actual[p]]
            if mismatches:
                raise SystemExit('Portable differences in '+str(other)+' — '+', '.join(mismatches))
        print(f'{len(expected)} portable checks match across {1+len(args.compare)} repositories.')
