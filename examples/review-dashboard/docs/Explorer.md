# Network Explorer

Choose **Explorer** beside **Table** and **Hierarchy**. Selecting a network opens its roster. Search within a roster or across the network directory. Select a name for the evidence panel, then return to the same roster. On phones, Back to roster closes the panel. In the fictional combined demo, open Lists and networks first.

## Reading a record

- A **network** is a community or a set of connections. Its roster may include people you have never met. A documented membership requires supporting evidence.
- A **source** is a dataset, class, program or event roster. An invitation, a registration, a decline and attendance are distinct observations. Groups under a network use an exact, unambiguous title prefix for navigation. They do not alter the source or create memberships.
- **My Lists** holds deliberate selections. No one belongs on a dinner list solely because they appear in a network. The Explorer browses existing selections and does not author new lists.
- A source identity can span several records. Matching names alone stay separate. A suggested profile based on a normalized name has a warning.

The classic views retain folder editing, references and organization downloads. Explorer stores a view preference locally and selection in the URL. Avoid sharing a URL containing a private search.

## Developer checks

Run `node tests/test-network-explorer.cjs` and `node tests/test-explorer-browser.cjs` in the dashboard folder. The latter uses Chrome and playwright-core. Set PLAYWRIGHT_CORE to the package directory if it is outside the module search path.

The shared renderer lives in `src/browse/network-explorer.js` with a separate fictional adapter. Its index maps each source identity to roster and row offsets in the same approved generation. The UI never joins by display name. Rebuild the index and roster assets together.
