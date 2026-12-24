"""Offline collection views with bounded DOM and lazy, source-backed roster shards."""
import hashlib
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
import tempfile
import membership_catalog as model


def packed(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')


def atom(path,text):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',dir=path.parent,encoding='utf-8',delete=False) as f:f.write(text)
    os.chmod(f.name,0o600);os.replace(f.name,path)


def emit_assets(destination,catalog):
    """Only current shards are exposed. Caller holds publication locks."""
    folder=Path(destination)/'membership-data'
    folder.mkdir(exist_ok=True)
    members={c['id']:[] for c in catalog['collections']}
    for row in catalog['memberships']:members[row['collection_id']].append(row)
    evidence={e['id']:e for e in catalog['evidence']}
    identities={p['id']:p.get('identity_basis') for p in catalog['people']}
    manifest=model.summaries(catalog);kept=set()
    manifest['limitations'] = [
        'Profile links use documented source identity or a unique normalized full-name match. Unlinked rows keep their source identity.',
        'Source observation dates do not establish current membership or a membership start date.'
    ]
    for collection in manifest['collections']:
        cid=collection['id'];rows=[];refs=set()
        for row in members[cid]:
            fields=('id','name','canonical_person_id','profile_href','relation','role','basis','status','observed_at','valid_from','valid_to','confidence','is_owner')
            item={k:row[k] for k in fields};item['evidence']=[e['source_id'] for e in row['evidence']]
            item['identity_basis']=identities.get(row['listing_person_id'])
            refs.update(item['evidence']);rows.append(item)
        # Just one collection is loaded per interaction; names never become guessed links.
        payload=dict(rows=rows,evidence={eid:evidence[eid] for eid in sorted(refs)})
        content='window.NetworkMemberships.register('+packed(cid)+','+packed(payload)+');\n'
        filename=cid.replace(':','-')+'.js';kept.add(filename)
        atom(folder/filename,content)
        collection['shard']='membership-data/'+filename+'?v='+hashlib.sha256(content.encode()).hexdigest()[:16]
    for old in folder.glob('collection-*.js'):
        if old.name not in kept:old.unlink()
    return manifest


def body(mode):
    intro=('Personal intent lists are separate from community membership. Source rosters remain available below.' if mode=='lists'
           else 'Explore evidenced affiliations and related source listings. A listed person is not automatically a member or a personal contact.')
    return '''<p class="scope-note muted">'''+intro+'''</p>
<div class="browse-controls"><label>Search '''+('lists' if mode=='lists' else 'networks')+'''<input id="q" type="search" placeholder="Name, description, or folder" autocomplete="off"></label>
<label>Show<select id="scope">'''+('''<option value="all">All lists</option><option value="personal_list">Personal lists</option><option value="source_list">Source lists and cohorts</option>''' if mode=='lists' else '''<option value="all">All networks</option><option value="owner">My evidenced memberships</option><option value="members">With documented members</option>''')+'''</select></label>
<label>Sort<select id="sort"><option value="name">Name A–Z</option><option value="count">Most listed people</option></select></label><label>View<select id="collection-view"><option value="table">Table</option><option value="folders">Hierarchy</option></select></label><label>Folder<select id="collection-folder"><option value="">All folders</option></select></label><button id="clear" type="button">Clear</button></div>
<p id="count" class="muted" aria-live="polite"></p>
<p id="personal-note" class="muted" hidden>No personal intent lists have been recorded in this projection yet. Dinner and reconnect suggestions do not become chosen invitees until you decide. <a href="Goals.html">Review your goals and candidate suggestions →</a></p>
<p class="muted">Open a collection to organize it under a parent or move it to a folder. Use Hierarchy to browse nested collections.</p>
<div id="folder-tree" class="folder-tree" aria-label="Collection folders" hidden></div><details id="folder-exports" class="folder-exports"><summary>Download or restore organization</summary><p>Includes every collection on this page and its folder. <a download="collection-folders.csv" data-format="csv">CSV</a><a download="collection-folders.json" data-format="json">JSON</a></p></details>
<nav id="collection-pages" class="people-pager" aria-label="Collection pages"></nav>
<div class="table-scroll" data-catalog-flat><table><caption id="catalog-caption">Available collections and source coverage</caption><thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Documented members</th><th scope="col">Listed</th><th scope="col">My membership</th></tr></thead><tbody id="collection-rows"></tbody></table></div>
<p id="empty" class="empty" hidden>No collections match. Clear the search or choose another scope.</p>
<section id="collection-detail" class="person-detail" tabindex="-1" hidden><a id="close-detail" href="#">← All collections</a><h2 id="collection-name"></h2><p id="collection-description" class="muted"></p>
<div id="folder-editor"></div><div id="included-collections"></div>
<div class="browse-controls"><label>Search this roster<input id="member-q" type="search" placeholder="Name or recorded role" autocomplete="off"></label><label>Evidence<select id="member-kind"><option value="all">All listings</option><option value="MEMBER_OF">Documented members</option><option value="LISTED_IN">Related source listings</option></select></label></div>
<p id="roster-downloads" hidden></p>
<p id="member-status" class="muted" aria-live="polite"></p><button id="retry-roster" type="button" hidden>Retry loading</button>
<nav id="member-pages-top" class="people-pager" aria-label="Roster pages"></nav>
<div class="table-scroll"><table><thead><tr><th scope="col">Person</th><th scope="col">Recorded role</th><th scope="col">Evidence type</th><th scope="col">Source and dates</th></tr></thead><tbody id="member-rows"></tbody></table></div>
<nav id="member-pages-bottom" class="people-pager" aria-label="Roster pages"></nav></section>
<details id="source-catalog"><summary>All extracted source datasets</summary><p class="muted">Saved source rows can overlap. Catalog-only sources remain queued for source or privacy review.</p><div class="table-scroll"><table><thead><tr><th>Source</th><th>Saved rows</th><th>Projection</th></tr></thead><tbody id="inventory-rows"></tbody></table></div></details>
<details><summary>How these records work</summary><p>Personal lists record your intent. Network memberships record a source-backed affiliation and its historical role. Other listings preserve related people without asserting membership. Each profile link shows its basis: documented source identity or a unique match after normalizing the full name. An unlinked row keeps its source identity. A capture date records when the source was saved.</p><p><a href="Integration.html">Integration status</a> · <a href="People.html">People</a></p></details>'''


def render_pages(shell,catalog,destination,observed_label=''):
    manifest=emit_assets(destination,catalog)
    # In a staging build the incremental-network directory points at the release being rendered.
    kb=Path(destination)/'Knowledge workspace'
    if not kb.is_dir() and (Path(destination)/'incremental-network').is_symlink():
        kb=(Path(destination)/'incremental-network').resolve().parent/'Knowledge workspace'
    atlas_keys={}
    if (kb/'Atlas.html').is_file() and (kb/'Networks.sqlite').is_file():
        try:
            with closing(sqlite3.connect((kb/'Networks.sqlite').resolve().as_uri()+'?mode=ro',uri=True)) as conn:
                present=dict(conn.execute('SELECT collection_key,kind FROM collections'))
            atlas_keys={c['id']:c['source_key'] for c in manifest['collections']
                       if c.get('source_namespace')=='atlas' and present.get(c['source_key'])==('network' if c['kind']=='network' else 'list')}
        except sqlite3.Error:
            pass
    pages={}
    for mode,title,file in [('lists','My Lists','Lists.html'),('networks','My Networks','Networks.html')]:
        intro='<p class="muted">'+('Source snapshot '+observed_label if observed_label else 'Dated source observations · profile links show how the person was matched')+'</p>'
        assets=Path(__file__).with_name('browse')
        additions='<style>'+(assets/'collection-folders.css').read_text()+'</style><script>'+(assets/'collection-folders.js').read_text()+'</script>'
        page=shell(title,intro,additions+body(mode),dict(manifest,mode=mode,marktreeKeys=atlas_keys),'roster-lists.js')
        # Required for lazy local-file roster shards; no network fetches are enabled.
        page=page.replace("script-src 'unsafe-inline';", "script-src 'unsafe-inline' 'self';")
        pages[file]=with_explorer(page,mode,catalog,manifest['collections'])
    return pages

def explorer_index(catalog, collections):
    """Join only within a source identity. Row offsets follow emit_assets order."""
    offsets = {c['id']: i for i, c in enumerate(collections)}
    sizes = [0] * len(collections)
    index = {}
    for row in catalog['memberships']:
        key = row['listing_person_id']
        pos = offsets[row['collection_id']]
        entry = index.setdefault(key, [key, row['name'], []])
        if entry[1] != row['name']:
            if len(entry) == 3:
                entry.append([])
            if row['name'] not in entry[3]:
                entry[3].append(row['name'])
        entry[2].append((pos, sizes[pos]))
        sizes[pos] += 1
    if sizes != [c['listing_count'] for c in collections]:
        raise ValueError('Roster index size mismatch')
    return list(index.values())


def with_explorer(page, mode, catalog, collections):
    assets = Path(__file__).with_name('browse')
    index = packed(explorer_index(catalog, collections))
    block = ('<!-- network-explorer:start --><style>' + (assets/'network-explorer.css').read_text()
             + '</style><script>' + (assets/'network-explorer.js').read_text()
             + '\nwindow.NetworkExplorer.mount({items:data.collections,read:load,lists:'
             + packed(mode == 'lists') + ',people:' + index + '});</script><!-- network-explorer:end -->')
    return page.replace('</body>', block + '</body>', 1)
