from profile_relations import with_owner
"""Build full fictional profiles without access to external archives or configuration."""
import html,json,re
from urllib.parse import quote
from profile_relations import index_relations,fictional_graph
from project_catalog import project

def build_profiles(root,data,briefs=None,brief_script=''):
    from demo_project_workflow import sample_catalog
    assert data.get('synthetic') is True
    data={**data,'people':with_owner(data['people'],data['items'],'Demo Owner')}
    out=root/'site/wiki';out.mkdir(parents=True,exist_ok=True)
    esc=html.escape
    items={x['canonical_id']:x for x in data['items']}
    sources={x['source_id']:x for x in data['sources']}
    css=(root/'src/documents.css').read_text()+(root/'src/profiles/paging.css').read_text()+'''
:root{color-scheme:light dark;--text:var(--ui-text);--muted:var(--ui-secondary);--accent:var(--ui-accent);--line:var(--ui-border);--panel:var(--ui-surface)}.person-page{--text:var(--ui-text);--muted:var(--ui-secondary);--accent:var(--ui-accent);--line:var(--ui-border);--panel:var(--ui-surface);--bg:var(--ui-bg)}.person-page .portrait{color:var(--text)}.hero{display:flex;align-items:center}.portrait{border-radius:50%;display:grid;place-items:center;background:var(--panel)}.list{list-style:none;padding:0}.list li{padding:10px 0;border-bottom:1px solid var(--line)}body{color:var(--text)}input{font:inherit;padding:7px 10px;max-width:100%;width:32em;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:5px}.muted{color:var(--muted)}.card{padding:12px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent}.card h3{margin:5px 0}.sources{font-size:12px;overflow-wrap:anywhere}.profile-evidence{margin:10px 0}noscript{display:block;padding:12px;border:1px solid var(--line)}@media(prefers-color-scheme:dark){body{background:#202b24}a{color:var(--accent)}.wiki-sidebar{background:var(--panel);border-color:var(--line)}.wiki-sidebar a:hover,.wiki-sidebar a:focus-visible{background:#35483c}.wiki-layout :target{background:#344439;outline-color:var(--line)}}
'''
    script=(root/'src/profiles/paging.js').read_text()
    catalog,_=project(data,sample_catalog(data),lambda value:False)
    relation_index=index_relations(data,fictional_graph(data),catalog)
    for person in data['people']:
        pid=person['person_id'];assert pid=='self' or re.fullmatch(r'demo-person-\d+',pid)
        relations=relation_index[pid]
        rows=sorted((items[x] for x in person['finding_ids']),key=lambda x:(x['source_created_at'],x['canonical_id']),reverse=True)
        refs={s for x in rows for s in x['source_ids']}|{s for x in person['profile_sections'] for s in x['source_ids']}|{sid for rows in relations.values() for relation in rows for sid in relation['source_ids']}
        selected=[sources[s] for s in sorted(refs)]
        authors={}
        for finding in rows:
            for event in finding.get('evidence_events',[]):
                author=event.get('author') or {}
                if author.get('actor_id'):authors.setdefault(event['source_id'],[]).append(author)
        packed=json.dumps(dict(person_id=pid,person_name=person['name'],people={p['person_id']:p['name'] for p in data['people']},findings=rows,sources=selected,source_authors=authors,relations=relations),ensure_ascii=False).replace('<',r'\u003c').replace('\u2028',r'\u2028').replace('\u2029',r'\u2029')
        identity,brief=(briefs or {}).get(pid,('',''))
        sections=[];md=[f'# {person["name"]}','','Entirely fictional demonstration profile. No real person is represented.','','[All people](index.html) · [Findings](../Review.html) · [Project index](../index.html)','','## Profile','']
        for i,section in enumerate(person['profile_sections']):
            title=section.get('title') or section.get('heading') or 'Collaboration preferences'
            links=' · '.join(f'<a href="#source-{quote(s,safe="")}">{esc(s)}</a>' for s in section['source_ids'])
            sections.append(f'<h3 id="theme-{i}">{esc(title)}</h3><p>{esc(section["body"])}</p><details class="profile-evidence"><summary>Evidence</summary><p class="sources">{links}</p></details>')
            md.extend([f'### {title}',section['body'],'','Sources: '+', '.join(section['source_ids']),''])
        md+=['## Findings','']
        for row in rows:md.extend([f'### {row["title"]}',f'{row["source_created_at"]} · {row["kind"]}',row['body'],'Sources: '+', '.join(row['source_ids']),''])
        md+=['## Relations','']
        for group,records in relations.items():
            md+=['### '+group.title(),'']
            for relation in records:md+=[relation['from_label']+' → '+relation['type'].replace('_',' ')+' → '+relation['to_label'],relation['date'],'Findings: '+', '.join(relation['finding_ids']),'Sources: '+', '.join(relation['source_ids']),'']
        md+=['## Sources','']
        for source in selected:
            md.extend([f'### {source["source_id"]}',f'{source.get("date","")} · {source.get("direction","")}',f'Locator: {source.get("source_file","")} · {source.get("line","")}',*[x['text'] for x in source.get('reviewed_excerpts',[])],''])
        (out/(pid+'.md')).write_text('\n'.join(md))
        nav='<nav aria-label="Project navigation"><a href="../index.html">Project index</a><a href="../Review.html">Findings</a><a id="profile-back-people" href="../People.html">People table</a><a href="../Lists.html">Lists</a><a href="../Goals.html">Goals</a><a href="../Integration.html">Integration</a></nav>'
        toc=''.join('<a class="toc-topic" href="#theme-'+str(i)+'">'+esc(section.get('title') or section.get('heading') or 'Collaboration preferences')+'</a>' for i,section in enumerate(person['profile_sections']))
        relation_markup='<section id="relations"><h2>Relations</h2><p class="profile-scope">Recorded interactions and typed project links, with direction and dated evidence. These do not imply general acquaintance or current collaboration.</p><div id="profile-relation-filters" class="profile-filters" role="group" aria-label="Relation category"></div><label class="profile-finding-search">Search relations<input id="profile-relation-query" type="search" placeholder="Person, project or interaction"></label><p id="profile-relations-count" class="profile-count" aria-live="polite"></p><nav id="profile-relations-top" class="profile-paging" aria-label="Relation pages, top"></nav><div id="profile-relations-results"></div><nav id="profile-relations-bottom" class="profile-paging" aria-label="Relation pages, bottom"></nav></section>'
        body=f'''<header>{nav}</header><main class="person-page" id="main"><a class="profile-back" id="back-to-results" href="../People.html">← Back to people</a><header class="hero"><span class="portrait" aria-label="Illustrative initials">{esc(person['name'][:1])}</span><div><h1>{esc(person['name'])}</h1>{identity}<p class="profile-meta">{len(rows)} fictional findings · {len(selected)} source events</p></div></header><p class="profile-scope">Entirely invented demonstration. No real person, photo or conversation is represented.</p><div class="profile-actions"><a href="{pid}.md">Full Markdown</a><a href="../Review.html#person={quote(pid)}">Findings stream</a><a href="../Projects.html#person={quote(pid)}&amp;view=catalog">Projects &amp; ideas</a></div><div class="profile-layout"><details id="profile-toc" class="profile-toc" open><summary>On this page</summary><nav data-profile-toc aria-label="Article headings"><a href="#profile">Overview</a>{toc}<a href="#relations">Relations</a><a href="#findings">Findings</a><a href="#sources">Evidence</a><a href="#coverage">Coverage</a></nav><div class="toc-destinations"><a href="../People.html">All people</a><a href="index.html">Profile directory and themes</a></div></details><div class="profile-reading"><section id="profile" class="profile-prose"><h2>Overview</h2>{brief}{''.join(sections)}</section>{relation_markup}<details id="findings" class="profile-findings-disclosure"><summary><strong>Findings</strong><span>{len(rows)} fictional records</span></summary><div class="findings-content"><div id="profile-kind-filters" class="profile-filters" role="group" aria-label="Finding type"></div><div id="profile-ask-filters" class="profile-filters ask-filters" role="group" aria-label="Requester" hidden></div><p id="profile-filter-note" class="profile-filter-note"></p><label class="profile-finding-search">Search this person’s findings<input id="profile-findings-query" type="search" placeholder="Words, roles or topics" autocomplete="off"></label><p id="profile-findings-count" class="profile-count" aria-live="polite"></p><nav id="profile-pager-top" class="profile-paging" aria-label="Finding pages, top"></nav><div id="profile-findings-results"></div><nav id="profile-pager-bottom" class="profile-paging" aria-label="Finding pages, bottom"></nav></div></details><section id="sources"><h2>Evidence</h2><p class="profile-scope">Select a citation for its source date, author, direction and excerpt.</p><button id="profile-citation-toggle" type="button" aria-expanded="false" aria-controls="profile-citation-picker">Browse citations</button><div id="profile-citation-picker" class="profile-source-picker" hidden><label>Search citations<input id="profile-source-query" type="search"></label><ul id="profile-source-list"></ul><nav id="profile-source-pages" class="profile-paging" aria-label="Citation pages"></nav></div><div id="profile-source-detail" aria-live="polite"></div></section><details id="coverage" class="profile-record-details"><summary>Coverage and record details</summary><p>Everything is fictional. Source references demonstrate provenance. Historical requests are not automatically current obligations.</p></details><noscript><a href="{pid}.md">Read the complete Markdown and sources</a>.</noscript></div></div></main>'''

        shortcuts='<nav class="profile-quick-findings" aria-label="Findings shortcuts">'+''.join('<a href="#findings?category='+kind+'&amp;page=1">'+str(sum(f['kind']==kind for f in rows))+' '+label+'</a>' for kind,label in [('ask','asks'),('task','to-dos')])+'<a href="#findings?category=all&amp;page=1">All findings</a><a href="../Requests.html#person='+quote(pid)+'">Asks &amp; to-dos</a></nav>'
        body=body.replace('<div class="profile-layout">',shortcuts+'<div class="profile-layout">',1)
        page=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>{esc(person['name'])} · Fictional profile</title><style>{css}</style></head><body><a class="skip" href="#main">Skip to content</a>{body}<script id="profile-page-data" type="application/json">{packed}</script><script>{script}</script></body></html>'''
        back=r'''<script>(()=>{const value=new URLSearchParams(location.search).get('return');if(value&&/^(?:(?:Review|People|Projects|Requests|Lists|Memberships|Networks)\.html|wiki\/(?:index|self|demo-person-\d+)\.html)(?:#[^<>]*)?$/.test(value)){const back=document.getElementById('back-to-results');back.href='../'+value;back.textContent='← Back to results';}})();</script>'''
        if pid=='self':page=page.replace('../Requests.html#person=self','../Requests.html').replace('../Review.html#person=self','#findings').replace('../Projects.html#person=self&amp;view=catalog','../Projects.html')
        if brief:back+='<script>'+brief_script+'</script>'
        (out/(pid+'.html')).write_text(page.replace('</body>',back+'</body>'))

    # A full searchable directory, with return state and a visible desktop contents panel.
    rows=[]
    for person in data['people']:
        search=' '.join([person['name']]+[s['body'] for s in person['profile_sections']]+[items[f]['title'] for f in person['finding_ids']])
        rows.append('<li data-search="'+esc(search)+'"><a href="'+person['person_id']+'.html">'+esc(person['name'])+'</a></li>')
    index=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fictional people and themes</title><style>{css}</style></head><body><main class="person-page profile-index"><h1>Profile directory</h1><p><a href="../People.html">← People table</a></p><p class="muted">Entirely fictional people and the demonstration owner. Search names, profile text and finding titles.</p><div class="profile-layout"><details id="index-toc" class="profile-toc" open><summary>On this page</summary><nav><a href="#people">All people</a><a href="#themes">Themes and articles</a><a href="../People.html">People table</a></nav></details><div class="profile-reading"><section id="people"><h2>People</h2><label>Find a person or topic<input id="search" type="search" autocomplete="off"></label><p id="count" tabindex="-1" aria-live="polite"></p><nav id="directory-pages-top" class="profile-paging" aria-label="Directory pages, top"></nav><ul class="list" id="directory-page"></ul><nav id="directory-pages-bottom" class="profile-paging" aria-label="Directory pages, bottom"></nav><template id="directory-records" data-return-path="wiki/index.html"><ul class="list">{''.join(rows)}</ul></template><noscript><ul class="list">{''.join(rows)}</ul></noscript></section><section id="themes"><h2>Themes and articles</h2><ul><li><a href="../Projects.html">Fictional projects and ideas</a></li><li><a href="../design.html">Design and data boundaries</a></li></ul></section></div></div></main>'''
    directory_script=(root/'src/profiles/directory.js').read_text()+"\nif(window.matchMedia?.('(max-width:720px)')?.matches)document.getElementById('index-toc').open=false;"
    (out/'index.html').write_text(index+'<script>'+directory_script+'</script></body></html>')
