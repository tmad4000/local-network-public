"""km-bkm shadow experiment. One already identified ask per input.
Only supply resolved targets of the request, never every name mentioned.
This module does not read messages, assign tasks or write to the live feed.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Evidence:
    source: str
    sender: str
    thread: str
    member_at_send: bool | None = None
    targets: tuple[str, ...] = ()
    broadcast: bool = False
    ambiguous: bool = False
    forwarded_only: bool = False
    visibility: str = 'ordinary'
    model_only: bool = False


def classify(e, owner):
    if e.visibility != 'ordinary':
        return None
    if not owner or not e.sender or not e.source:
        return 'unclear', 'missing sender, owner or evidence'
    if e.sender == owner:
        return 'outgoing', 'owner authored the request'
    if e.thread not in ('direct', 'group') or e.ambiguous or e.forwarded_only or e.model_only:
        return 'unclear', 'review wording and participants'
    if e.broadcast and e.targets:
        return 'unclear', 'conflicting targets'
    if e.thread == 'group' and e.member_at_send is not True:
        return 'unclear', 'membership unverified at send time'
    if e.targets:
        if not all(e.targets):
            return 'unclear', 'unresolved target'
        if owner in e.targets:
            return 'direct', 'resolved request recipient'
        return 'other', 'resolved recipient excludes owner'
    if e.broadcast:
        if e.thread == 'group':
            return 'group', 'open call to verified group'
        return 'unclear', 'broadcast in direct thread'
    if e.thread == 'direct':
        return 'direct', 'verified incoming one-to-one request'
    return 'unclear', 'group membership alone is insufficient'
