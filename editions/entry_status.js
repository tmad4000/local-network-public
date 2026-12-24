// The server sends only decisions for the current visibility scope.
globalThis.NetworkEntryStatus = (() => {
  const endpoint = document.querySelector('meta[name="entry-status-endpoint"]').content;
  const rows = JSON.parse(document.getElementById('entry-decisions').textContent);
  function accept(id,next) {
    if (rows[id] && rows[id].revision >= next.revision) return false;
    rows[id] = next;
    return true;
  }
  async function refresh() {
    const response = await fetch(endpoint,{cache:'no-store'});
    if (!response.ok) throw Error('Status could not be loaded from this Mac.');
    let changed = false;
    for (const [id,next] of Object.entries(await response.json())) {
      if (accept(id,next)) changed = true;
    }
    if (changed) window.dispatchEvent(new Event('entry-status-updated'));
  }
  async function save(id,edit,revision) {
    const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id,edit,revision})});
    if (response.status===409) {
      await refresh();
      throw Error('Another edit was saved. Close and reopen to compare the current status.');
    }
    if (!response.ok) throw Error('Could not save on this Mac. Your changes are still in the form.');
    accept(id,await response.json());
    window.dispatchEvent(new Event('entry-status-updated'));
  }
  for (const event of ['pageshow','focus']) window.addEventListener(event,()=>refresh().catch(()=>{}));
  return {get:id=>rows[id],revision:id=>rows[id]?.revision||0,save};
})();
