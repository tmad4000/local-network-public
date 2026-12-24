"""Edition navigation stays inside the selected privacy scope, including deep links."""
import re
from pathlib import Path
import json

from .edition import ASSETS, VERSION
from html import escape


def workspace_label(page, directory):
    """Only the local operator controls this label. It never changes visibility."""
    marker = '<small data-local-workspace></small>'
    if marker not in page:
        return page
    try:
        name = (directory / 'workspace-label.txt').read_text(encoding='utf-8').strip()
    except (OSError, UnicodeError):
        name = ''
    label = f'<small data-local-workspace>{escape(name[:60])}</small>' if name else ''
    return page.replace(marker, label, 1)


def frame(page, *, edition, mode, rel, route, menu, visible):
    if visible and rel.suffix=='.html' and rel.name!='People-integration.html':
        endpoint=route(mode,Path('context'),edition)
        policy="connect-src 'self'"
        page=page.replace("connect-src 'none'",policy)
        if 'connect-src' not in page:
            page=page.replace("default-src &#39;none&#39;", "connect-src &#39;self&#39;; default-src &#39;none&#39;")
        page=page.replace('</head>',f'<meta name="context-endpoint" content="{endpoint}"><style>'+(ASSETS/'context.css').read_text()+'</style></head>',1)
        page=page.replace('</body>','<script>'+(ASSETS/'context.js').read_text()+'</script></body>',1)
        if rel.name in ('People.html','Review.html'):
            endpoint=route(mode,Path('entry-status'),'classic')
            script=(ASSETS/'entry_status.js').read_text()
            page=page.replace('</head>',f'<meta name="entry-status-endpoint" content="{endpoint}"><script>{script}</script></head>',1)
        if rel.name=='Review.html':
            page=page.replace("Hide likely expired","Hide past dates").replace("exactFinding || timing !== 'likely_expired'", "exactFinding || !['expired','likely_expired'].includes(timing)")
            page=page.replace("|| exactFinding || !row.routine_coordination", "|| exactFinding || !row.routine_coordination || (['open','in_progress','knowledge'].includes(findingStatus(row)))")
            page=page.replace("const timingOutcome = isAsk ? askTimingOutcome(row) : '';", "if(isAsk && row.routine_coordination)meta.append(element('span','Scheduling or logistics','tag'));\n  const timingOutcome = isAsk ? askTimingOutcome(row) : '';")
            page=page.replace("if (!refs.length) return;\n  const detail = element('details');","if (!refs.length) return;\n  const ctx=element('button','View source');ctx.type='button';ctx.dataset.sourceRef=refs[0];card.append(ctx);\n  const detail = element('details');",1)
        if rel.name in ('People.html','Review.html'):
            # These static editions predate the shared Waiting on state.
            page=page.replace("in_progress:'In progress'", "in_progress:'In progress',waiting:'Waiting on'")
            page=page.replace("['open','in_progress'", "['open','in_progress','waiting'")
            option='<option value="in_progress">In progress</option>'
            page=page.replace(option,option+'<option value="waiting">Waiting on</option>')
    if visible and rel.name in ('People-preview.html','People-integration.html'):
        return page
    from urllib.parse import urlencode
    titles = {'ordinary': 'Local Network', 'dating': 'Dating CRM', 'all': 'Including confidential'}
    is_folio = edition == 'folio'
    network = Path('My Network')
    scope_title = titles[mode]
    title = 'Local Network' if is_folio else 'Local Network Classic'
    main_page = {'People.html': 'People', 'Review.html': 'Findings', 'Goals.html': 'Goals'}.get(rel.name)
    if is_folio:
        page = re.sub(r'<html\b', '<html class="folio"', page, count=1, flags=re.I)
    # MarkTree uses its own navigation and may generate a header dynamically.
    pages = [('Dashboard','Network.html'), ('People', 'People.html'), ('Findings', 'Review.html'), ('Goals', 'Goals.html')]
    primary = ''.join(
        f'<a href="{route(mode, network/name, edition)}"'
        + (' aria-current="page"' if main_page == label else '') + f'>{label}</a>'
        for label, name in pages
    )
    switch = ''.join(
        f'<a data-edition-link href="{route(mode, rel, key)}"'
        + (' aria-current="true"' if key == edition else '') + f'>{caption}</a>'
        for key, caption in [('classic', 'Classic'), ('folio', 'Standard')]
    )
    tools = (f'<a href="{route(mode, network/"Evidence.html", edition)}">Evidence review</a>'
             f'<a href="{route(mode, Path("MarkTree/Collection.html"), edition)}#graph">Network map</a>')
    tools+=f'<a href="{route(mode,network/"Network.html",edition)}#view=people">People and pipeline profiles</a>'
    tools+=f'<a href="{route(mode,network/"Network.html",edition)}#view=pipelines">Relationship pipelines</a>'
    if mode=='ordinary':
        tools+=f'<a href="{route(mode,network/"People-preview.html",edition)}">People integration preview</a>'
    menu = menu.replace('</div>', '<hr>'+tools+'</div>', 1)
    header = (f'<nav class="ux-switch" aria-label="Workspace"><strong>{scope_title}</strong><small data-local-workspace></small>'
              f'<div class="ux-pages">{primary}</div><div class="ux-editions" aria-label="Edition">{switch}</div>'
              f'<details class="ux-more"><summary>More</summary>{menu}</details></nav>')
    if visible and rel.parent.name == 'person-profiles':
        links = []
        for label, section in [('Profile overview', 'overview'), ('Their asks', 'theirs'), ('Open needs', 'open')]:
            params = urlencode({'person':rel.stem, 'section':section})
            links.append(f'<a href="{route(mode, network/"People.html", edition)}#{params}">{label}</a>')
        header += '<nav class="ux-profile-jumps" aria-label="Person shortcuts">' + ''.join(links) + '</nav>'
    page = re.sub(r'(<body\b[^>]*>)', lambda m: m[0]+header, page, count=1, flags=re.I)
    styles = (ASSETS/'shell.css').read_text()
    if is_folio:
        styles += '\n'+(ASSETS/'folio.css').read_text()
        styles += '\n'+(ASSETS/'folio_workspace.css').read_text()
    page = page.replace('</head>', '<style>'+styles+'</style></head>', 1)
    page = page.replace("form-action 'none'", "form-action 'self'")
    if main_page and mode != 'ordinary':
        page = page.replace(f'<h1>{main_page}</h1>', f'<h1>{scope_title} · {main_page}</h1>', 1)
        page = page.replace('<h1>My Network Home</h1>', f'<h1>{scope_title}</h1>', 1)
    if visible and main_page == 'Findings':
        page=re.sub(r'<h1>[^<]*</h1>','<h1>'+('Findings' if mode=='ordinary' else scope_title+' · Findings')+'</h1>',page,count=1)
        if is_folio:
            card_start = "function findingCard(row) {\n  const card = element('article', undefined, 'card');"
            page = page.replace(card_start, card_start+"\n  card.dataset.findingId=row.canonical_id;", 1)
        review_url = route(mode, rel, edition)
        shortcuts = (f'<nav class="ux-tasks" aria-label="Ask shortcuts">'
                     f'<a href="{review_url}#kinds=ask&amp;askDirection=incoming&amp;askStatus=not_set">Review incoming asks</a>'
                     f'<a href="{review_url}#kinds=ask&amp;askStatus=open">Confirmed open asks</a>'
                     '</nav>')
        page = page.replace('<div class="network-meta">','<div class="network-meta">'+shortcuts,1)
        # Keep palette controls and existing handlers when consolidating navigation.
    # Preserve active filters, selected person, source anchors and return routes when switching edition.
    helper = """<script>
(function(){
  const top = document.querySelector('.ux-switch');
  const oldNav = document.querySelector('nav.site-nav');
  if (top && oldNav) {
    const palette = oldNav.querySelector('.appearance');
    if (palette) top.querySelector('.visibility-controls').append(palette);
    oldNav.hidden = true;
  }
  const links = document.querySelectorAll('a[data-edition-link]');
  function updateEditionLinks(){for(const a of links){a.hash=location.hash;a.search=location.search;}}
  updateEditionLinks();
  addEventListener('hashchange',updateEditionLinks);
  for(const a of links) a.addEventListener('click',updateEditionLinks);
})();
</script>"""
    if visible and main_page == 'Findings':
        helper += """<script>(function(){
          const args=new URLSearchParams(location.search);
          const id=args.get('edit'),person=args.get('person');
          if(!id || !person || !maps.people.has(person))return;
          const finding=data.items.find(item=>item.canonical_id===id);
          if(!finding)return;
          const back=document.createElement('a');
          const section=args.get('section') || 'theirs';
          const params=new URLSearchParams({person,section});
          if(args.get('brief')==='all')params.set('brief','all');
          if(args.get('history')==='1')params.set('history','1');
          back.href='People.html#'+params;
          back.textContent='Return to '+maps.people.get(person).name;
          document.querySelector('.ux-tasks')?.prepend(back);
          editFinding(finding);
        })();</script>"""
    if visible and main_page in ('People','Findings'):
        helper += '<script>'+(ASSETS/'workspace_controls.js').read_text()+'</script>'
    if is_folio and visible and main_page:
        helper += '<script>'+(ASSETS/'folio_workspace.js').read_text()+'</script>'
    if '<footer>' in page:
        page = page.replace('<footer>', f'<footer><span class="ux-version">{title} {VERSION}</span> · ', 1)
    label = ' · '.join(s for s in (scope_title if mode!='ordinary' else '', 'Local Network') if s)
    if label:
        suffix = json.dumps(' · '+label)
        helper += """<script>(function(){
          const suffix=SUFFIX;
          function nameView(){
            const current=document.title;
            if(current.endsWith(suffix))return;
            const base=current.replace(/(?:^| · )(?:My Network|Local Network)$/,'');
            const next=base?base+suffix:suffix.slice(3);
            if(current!==next)document.title=next;
          }
          nameView();new MutationObserver(nameView).observe(document.querySelector('title'),{childList:true,subtree:true,characterData:true});
        })();</script>""".replace('SUFFIX',suffix)
    return page.replace('</body>', helper+'</body>', 1)
