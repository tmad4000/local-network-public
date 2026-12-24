"""Offline, tentative event matches for owner-scoped connection records."""
from collections import defaultdict
from datetime import datetime, timedelta
import re
import sqlite3
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from contextlib import closing

ELIGIBLE = {'GOING','HOST','APPROVED','MAYBE'}
PARTY = re.compile(r'https://partiful[.]com/e/[A-Za-z0-9_-]+')

def stamp(value):
    t = datetime.fromisoformat(value.replace('Z','+00:00'))
    if t.tzinfo is None:
        raise ValueError('Connection and event dates need a timezone')
    return t

def name_key(name):
    words = str(name or '').casefold().split()
    return ' '.join(words) if len(words)>1 else ''

def event_index(path):
    """Limit reads to published, in-scope events and the available roster labels."""
    result=[]
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        for uid,title,start,end,tz,url,rsvp,coverage in db.execute("""
          SELECT id,title,date,end_date,timezone,url,coalesce(nullif(my_rsvp,''),guest_status),fetch_status
          FROM account_events WHERE event_status='PUBLISHED'
          AND NOT EXISTS(SELECT 1 FROM rope WHERE rope.id=account_events.id)
        """):
            if not title or rsvp not in ELIGIBLE or not PARTY.fullmatch(url or ''):
                continue
            try:
                begin=stamp(start)
                finish=stamp(end) if end else begin+timedelta(hours=4)
                zone=ZoneInfo(tz)
            except (ZoneInfoNotFoundError,ValueError,AttributeError,TypeError):
                continue
            if not begin < finish <= begin+timedelta(days=7):
                continue
            result.append(dict(uid=uid,title=title,start=begin,end=finish,zone=zone,url=url,
                               rsvp=rsvp,estimated=not end,coverage=coverage,guests=defaultdict(set)))
        by_id={e['uid']:e for e in result}
        for uid,name,status in db.execute('SELECT event_id,name,status FROM roster'):
            if uid in by_id and name_key(name) and str(status).upper() in ELIGIBLE:
                by_id[uid]['guests'][name_key(name)].add(status.upper())
    return result

def suggestions(name, signals, events):
    """Never treat a name or time overlap as attendance or a verified identity."""
    key=name_key(name)
    matches={}
    for signal in signals:
        when=stamp(signal['at'])
        for e in events:
            if not e['start']<=when<e['end']:
                continue
            statuses=e['guests'].get(key,())
            # A Maybe alone supplies too little evidence without a roster match.
            if e['rsvp']=='MAYBE' and not statuses:
                continue
            zone=e['zone']
            local=lambda t:t.astimezone(zone).strftime('%b %d, %Y · %I:%M %p %Z')
            row=dict(title=e['title'],url=e['url'],rsvp=e['rsvp'],guest=', '.join(sorted(statuses)),
                     time=local(e['start']),signal=signal['label']+' · '+local(when),
                     estimated=e['estimated'],coverage=e['coverage'])
            matches.setdefault(e['uid'],row)
    return sorted(matches.values(),key=lambda r:(not r['guest'],r['estimated'],r['title']))
