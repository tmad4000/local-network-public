# Local Network

## Try Local Network 3.5.0

Open **Pipelines** and choose **View linked person** on Vale Lake’s card.
Move the card in Astronomy night and reload. The Follow-ups stage stays independent.
The People tab shows both stages, including profiles without imported conversations.

For an owner workspace, each board can store a private `profiles` map keyed by the original card ID.
A binding has an opaque `id` (32 random lowercase hex digits) and the exact reviewed `endpoint`.
Reuse that ID only for verified memberships of the same person. Keep these maps outside Git.
The server checks the current row before linking. A unique snapshot match takes precedence.
A changed or ambiguous endpoint cannot create a lightweight profile.
Only visible boards supply profile details. Test with `python3 -m unittest editions.test_network`.

Open **Magnetize** from the dashboard or use `Network.html#view=magnetize`.
Save a private intention and select it to find shared words in active work.
The current visibility view limits both the intention list and the results.
Mark an intention **Happened** or reopen it. Ask status changes also appear
in People, Asks and Board. The local server stores intentions in the same
SQLite file as ask decisions. The offline demo uses browser storage.
Nothing sends invitations or publishes intentions. Run `python3 browser_check.py`
with Playwright and Chromium to exercise a temporary fictional workspace.


Download this repository, extract it and open [Local-Network-Demo.html](Local-Network-Demo.html) in a browser.
The sample uses fictional people and works offline. It does not import your contacts.
Move **Reserve the telescope** to **Waiting on**. Check the same ask in **Board**, **People** and **Dashboard**.
Open **Pipelines** to move River between event stages. **Reset sample edits** clears only this demo’s changes.

- [Invitation evaluation](docs/feedback/portable/invitations.md) compares three rankings and explains separate stages for each list.
- [44 sample prompts](skills/ideaflow-network-workflow/references/prompt-library.md) include eight [dashboard and roster exercises](skills/ideaflow-network-workflow/references/prompt-library.md#dashboard-and-roster-exercises).
- [30 fictional corrections](docs/feedback/portable/ask-examples.md) show the original input, a poor result, a better result and the reasoning.
- [219 additional fictional scenarios](docs/feedback/portable/Examples.md) specify expected results and failure conditions. They are test cases, not a pass count.

Rebuild the sample with `python3 demo_dashboard.py`. Run `python3 check_examples.py` to validate the examples and links.
Use `python3 check_examples.py --compare ../other-checkout` to compare shared code and examples across local checkouts.
Run `python3 check_demo.py` with Playwright and Chromium installed to test desktop and mobile layouts.
The standalone sample stores edits in the browser. The full local viewer uses SQLite for decisions.

The [People index](editions/people_findings.py) groups asks and knowledge by stable ID.
The sample runs independently. Rendering a real workspace requires the owner’s external snapshot adapters.

## Existing workspace and setup

A private, offline starter for turning conversations into source-linked profiles, asks, open Gestalts and knowledge. Python 3.8+ and a browser are enough. The demo uses fictional people and works without accounts or API keys.

## Set it up with a friend

[Download the starter ZIP](https://github.com/tmad4000/local-network-public/archive/refs/heads/main.zip), extract it, and open that folder in Codex or Claude Code. Use this prompt:

> Read SKILL.md and show me the fictional My Network demo. Open Remy's profile, find the star-chart to-do, and show me the message that tagged it. Then help me choose which of my conversations to import.

Or run this from the extracted folder:

```sh
python3 scripts/build.py --demo "$HOME/MyNetwork-Demo"
python3 scripts/serve.py "$HOME/MyNetwork-Demo"
```

Open the local URL printed by the second command. Search for **telescope** or **#to-do**, follow **View source**, and try changing the star-chart to-do to **Done**. The **Night sky observing guide** card demonstrates a titled resource with its original link. The server saves decisions on this computer. You can also open the generated `index.html` directly for a fully offline, browser-local version.

## Catch-ups and sample profiles

Open **Catch-ups** in the app header. Triage groups near-term and deferrable follow-ups. The priority matrix labels each item with its full text. Dates set horizontal position, importance sets height, and undated items sit alongside the plot. Timeline shows windows and firm dates. Plan a session lets you assemble a time budget. Your planning choices stay in the browser and can be downloaded as CSV or JSON.

The starter demo has twelve invented people with sourced conversation briefs. Sol Reed’s profile shows who introduced you and an introduction Sol made for you. Mira Quill has a professional base. Open a source on either profile to inspect the fictional conversation.

The [fictional review dashboard](examples/review-dashboard/index.html) is also included in the ZIP. Open its index locally for the findings browser with ask status and directions, goal shortlists, projects, lists, profile evidence and exports.

## Your data

The [skill and import guide](SKILL.md) covers Apple Messages exports, WhatsApp text chats, reviewed people/asks, source privacy labels, and native hashtag replies. Build from an existing workspace with `python3 scripts/build.py /path/to/workspace`. Keep transcripts, generated pages and the status database outside the starter repository.

The public starter is independently runnable. It includes a collapsible directory, directional asks, knowledge and Gestalt views, independent history filters, explicit tags and inline source context. Imports come from files you choose. This distribution has no hosted CRM sync or background message capture.

Open **Remy Vale → All findings** to see one identifying tagline, the date and channel of the latest direct message, and the conversation brief. Expand the full details for career history. The [reusable workflows](skills/ideaflow-network-workflow/references/profile-workflows.md) cover profile review, identity matching, introductions, catch-ups and design checks.

Additional agent skills cover [network setup](skills/network-knowledge-setup/SKILL.md) and [evidence-backed network review](skills/ideaflow-network-workflow/SKILL.md), including the [curated prompt library](skills/ideaflow-network-workflow/references/prompt-library.md).
