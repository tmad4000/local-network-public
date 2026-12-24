"""Validate the registry and optional local source pairings. No network access."""
from pathlib import Path
import argparse
import json
import re

FOLDER = Path(__file__).resolve().parent


def check(examples, originals=None):
    """Return the set of unique fixture IDs or raise on malformed entries."""
    ids = set()
    fields = {'id', 'area', 'scenario', 'include', 'exclude'}
    if not isinstance(examples, list) or not examples:
        raise ValueError('Expected a nonempty example list')
    for row in examples:
        if set(row) != fields or not all(isinstance(v, str) and v.strip() for v in row.values()):
            raise ValueError('Missing or unexpected portable field')
        key = row['id']
        if key in ids or not re.fullmatch(r'[A-Z]{2}-[A-Z][0-9]+(?:-[a-z])?', key):
            raise ValueError('Duplicate or invalid fixture ID')
        if row['include'].strip().lower() == row['exclude'].strip().lower():
            raise ValueError('Identical positive and negative expectations')
        if re.search(r'(?i)https?://|codex://|file://|/Users/|@\w+\.|\b[0-9a-f]{8}-[0-9a-f]{4}-|\d{7,}', ' '.join(row.values())):
            raise ValueError('Check fixture for source locator or personal identifier')
        ids.add(key)
    if originals is not None:
        pairs = {r['id']: r['area'] for r in originals}
        if len(pairs) != len(originals) or pairs != {e['id']: e['area'] for e in examples}:
            raise ValueError('Source pairing mismatch')
        for case in originals:
            if not all(case.get(k) for k in ('author', 'excerpt', 'original_context', 'expected_correction', 'evidence')):
                raise ValueError('Incomplete local evidence')
    return ids


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--examples', type=Path, default=FOLDER / 'examples.json')
    parser.add_argument('--originals', type=Path)
    opts = parser.parse_args()
    cases = json.loads(opts.examples.read_text())
    originals = json.loads(opts.originals.read_text()) if opts.originals else None
    print(f'{len(check(cases, originals))} valid fixture definitions')
