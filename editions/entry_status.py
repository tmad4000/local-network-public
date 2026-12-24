"""Owner-local entry decisions with scoped reads and optimistic writes."""
import json
import sqlite3
from contextlib import closing
from datetime import date

STATES = {'','open','knowledge','in_progress','waiting','closed','deferred','archived','not_set'}


def status_request(generation, store, mode, change=None):
    allowed=set(json.loads((generation/mode/'entry-ids.json').read_text()))
    if mode == 'all':
        from .network import extra_ids
        allowed |= extra_ids(generation,mode)
    with closing(sqlite3.connect(store)) as db, db:
        db.execute('create table if not exists decision (id text primary key, revision integer, value text)')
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
