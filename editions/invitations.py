"""Offline invitation backtests. Pass only reviewed, dated features and opaque IDs.

Rank before opening the answer file. This module never reads contacts, sends
messages, updates list membership or infers attendance.
"""
import argparse
from collections import defaultdict
from datetime import date
import json
from pathlib import Path


def rank(rows, cutoff, excluded=()):
    """Rank the same eligible people using three strategies. Cutoff is exclusive."""
    freeze = date.fromisoformat(cutoff)
    evidence = defaultdict(dict)
    held = set(excluded)
    for r in rows:
        person = r.get('person')
        if not person:
            continue
        if r.get('visibility') != 'ordinary' or r.get('do_not_invite'):
            held.add(person)
            continue
        if not r.get('date') or not r.get('source') or not r.get('verified'):
            continue
        day = date.fromisoformat(r['date'])
        if day >= freeze or r.get('kind') not in {'direct', 'list'}:
            continue
        # Repeated messages on a single date count as one signal per feature.
        features = evidence[person].setdefault(day, set())
        features.add(r['kind'])
        if r.get('topic') is True:
            features.add('topic')
        if r.get('prior_invitation') is True and r['kind'] == 'direct':
            features.add('prior')
    scores = {}
    for person, days in evidence.items():
        if person in held:
            continue
        contact = [d for d, flags in days.items() if 'direct' in flags]
        age = (freeze - max(contact)).days if contact else 10**6
        activity = min(len(contact), 10)
        topic = min(sum('topic' in f for f in days.values()), 4)
        prior = min(sum('prior' in f for f in days.values()), 3)
        member = int(any('list' in f for f in days.values()))
        combined = (4 * topic + 2 * prior + 3 * member +
                    3 * (age <= 90) + (age <= 365) + min(activity, 5))
        scores[person] = dict(recent=(-age, activity), topic=(topic, -age),
                              combined=(combined, -age))
    return {method: sorted(sorted(scores), key=lambda p: scores[p][method], reverse=True)
            for method in ('recent', 'topic', 'combined')}


def evaluate(rankings, invited, k=20):
    """Compare to distinct historical invitees, including out-of-pool misses."""
    if k < 1:
        raise ValueError('Choose a positive capacity')
    pool = set(rankings['recent'])
    truth = set(invited)
    result = dict(eligible=len(pool), invited=len(truth), covered=len(pool & truth),
                  missing=len(truth - pool), methods={})
    for method, ranked in rankings.items():
        if set(ranked) != pool or len(ranked) != len(pool):
            raise ValueError('All runs must use the same distinct people')
        top = ranked[:k]
        hits = len(truth.intersection(top))
        result['methods'][method] = dict(hits=hits, reviewed=len(top),
            precision=hits / len(top) if top else None,
            recall=hits / len(truth) if truth else None)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('features', type=Path)
    parser.add_argument('answers', type=Path)
    parser.add_argument('--before', required=True)
    parser.add_argument('--capacity', type=int, default=20)
    args = parser.parse_args()
    snapshot = json.loads(args.features.read_text())
    rankings = rank(snapshot['rows'], args.before, snapshot.get('excluded', []))
    answers = json.loads(args.answers.read_text())
    print(json.dumps(evaluate(rankings, answers['invited'], args.capacity), indent=2))


if __name__ == '__main__':
    main()
