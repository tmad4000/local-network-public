"""Owner-local entry decisions with scoped reads and optimistic writes."""
import json
import sqlite3
from contextlib import closing
from datetime import date

STATES = {'','open','knowledge','in_progress','waiting','closed','deferred','archived','not_set'}



def intentions(db, mode, change):
    """Keep owner intentions in the selected view, outside the shared ask feed."""
    if mode not in ('ordinary', 'dating', 'all'):
        return 404, {}
    op = change.get('intentions')
    if op not in ('list', 'add', 'toggle'):
        return 400, {}
    db.execute('''CREATE TABLE IF NOT EXISTS local_intention (
        id INTEGER PRIMARY KEY, scope TEXT NOT NULL, title TEXT NOT NULL,
        done INTEGER DEFAULT 0, revision INTEGER DEFAULT 0,
        created TEXT DEFAULT CURRENT_TIMESTAMP)''')
    if op == 'add':
        title = change.get('title')
        if not isinstance(title, str) or not 1 <= len(title.strip()) <= 240:
            return 400, {}
        db.execute('INSERT INTO local_intention(scope,title) VALUES (?,?)', (mode, title.strip()))
    if op == 'toggle':
        if any(type(change.get(k)) is not int or not 0 <= change[k] < 2**63 for k in ('id', 'revision')):
            return 400, {}
        cursor = db.execute('''UPDATE local_intention SET done=1-done,revision=revision+1
            WHERE scope=? AND id=? AND revision=?''', (mode, change['id'], change['revision']))
        if not cursor.rowcount:
            return 409, {}
    return 200, [dict(id=i,title=t,done=bool(d),revision=r) for i,t,d,r in db.execute(
        'SELECT id,title,done,revision FROM local_intention WHERE scope=? ORDER BY id DESC', (mode,))]


def status_request(generation, store, mode, change=None):
    allowed=set(json.loads((generation/mode/'entry-ids.json').read_text()))
    if mode == 'all':
        from .network import extra_ids
        allowed |= extra_ids(generation,mode)
    with closing(sqlite3.connect(store)) as db, db:
        db.execute('create table if not exists decision (id text primary key, revision integer, value text)')
        if isinstance(change, dict) and 'intentions' in change:
            return intentions(db, mode, change)
        if change is None:
            return 200,{i:dict(revision=v,edit=json.loads(e)) for i,v,e in db.execute('select * from decision') if i in allowed}
        if not isinstance(change,dict) or not isinstance(change.get('id'),str) or change['id'] not in allowed:
            return 404,{}
        fid=change['id']
        edit=change.get('edit')
        if not isinstance(edit,dict) or set(edit)!={'status','expiry','date'} or not all(isinstance(v,str) for v in edit.values()):
            return 400,{}
        if edit['status'] not in STATES or edit['expiry'] not in ('','none','date') or type(change.get('revision'))!=int:
            return 400,{}
        if edit['expiry']=='date':
            try:
                if date.fromisoformat(edit['date']).isoformat()!=edit['date']:return 400,{}
            except ValueError:return 400,{}
        elif edit['date']:return 400,{}
        db.execute('begin immediate')
        current=db.execute('select revision from decision where id=?',(fid,)).fetchone()
        revision=current[0] if current else 0
        if revision!=change['revision']:return 409,{}
        value=edit if edit['status'] or edit['expiry'] else None
        db.execute('create table if not exists decision_log (id text, revision integer, value text, saved text default current_timestamp, primary key(id,revision))')
        db.execute('insert or ignore into decision_log(id,revision,value) select id,revision,value from decision where id=?',(fid,))
        db.execute('insert into decision_log(id,revision,value) values(?,?,?)',(fid,revision+1,json.dumps(value)))
        db.execute('insert or replace into decision values(?,?,?)',(fid,revision+1,json.dumps(value)))
        return 200,dict(revision=revision+1,edit=value)
