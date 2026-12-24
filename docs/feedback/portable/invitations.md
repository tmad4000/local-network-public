# Who would you invite?

An invitation can advance a relationship on one list. Keep a separate record for each event and person. A person can belong to many lists. An invitation to a workshop leaves that person’s place on a mentor list unchanged unless the owner explicitly connects the two.

## Run the fictional example

From the repository root, run the offline test with Python 3.10 or later.

```sh
python3 -m editions.invitations docs/feedback/portable/invitation-features.json docs/feedback/portable/invitation-answers.json --before 2024-03-01 --capacity 2
python3 -m unittest editions.test_invitations editions.test_network
```

Three people qualify for ranking. Two of the three historical recipients appear in this pool. The recent-contact method finds one in its first two places. Topic and combined ranking each find two. The only evidence for the third recipient arrived after the cutoff. Keep this person in the coverage denominator.

## Run a private comparison

1. Write the event brief, capacity, exclusions, invitation window and topic rules before looking at the answers. Use an earlier event for tuning. Reserve a different event for the final check.
2. Keep both input files outside Git. Remove people and sources outside the chosen scope, unresolved identities, and all contact holds before computing counts. Map verified addresses to stable person IDs locally. Exclude the organizers, the event chat, proposals, invitation text and later replies. Never use an undated profile as historical evidence.
3. Give each row an opaque person ID, an evidence reference, a local ISO date and a verified direct contact or relevant list membership. Set visibility explicitly. Evidence from the cutoff day or later cannot improve a rank. Current privacy restrictions always take precedence. The ranker counts one signal per day for each feature.
4. Freeze three rankings before opening answers. Use the same people and capacity for each. Recent uses direct contact dates. Topic counts relevant days. Combined rewards topic days, previous outreach, a relevant membership and recent activity. These are transparent baselines. Each run prints aggregates only.
5. Use distinct, eligible recipients with evidence of an invitation for the answer file. Report missing candidates separately. A sent link is a weaker proxy. Label it as such and repeat with explicit invitations. Exclude unknowns from negative labels. Keep collaborative proposals, invitations, replies, RSVP and attendance separate.
6. Review a blind mix of suggestions and misses. Record whether the owner would invite each person today, why, and the evidence date. Compare that judgment with historical overlap. Never send invitations or change stages during an evaluation.

## Example prompts

**Build an initial list.** “We have twelve places for a telescope workshop. Using the frozen snapshot only, suggest six past participants, three people I want to get to know and three potential facilitators. Deduplicate across lists, cite the dated reason for each choice, and leave unfilled places open. Hold back ambiguous matches.”

**Check progression.** “For each approved guest, show their current stage on each relevant list. Propose a next action on the workshop list only. Keep a declined invitation distinct from a request to stop receiving invitations. Save nothing until I approve.”

## How the board and directory fit together

People, the board, lists and the dashboard use the same ask ID and revision when editing a finding. List membership has its own stage, keyed by board and card. For a projection of the same person on another board, reuse the person ID and supply the new membership separately. Record proposals, approvals, sends, replies, attendance and follow-ups with their own timestamps and source references. A stage alone cannot establish attendance.

Keep real board names, stages, source paths and private criteria in the local workspace’s `network-sources.json`. An ordinary board can opt into `["ordinary","all"]`. A dating-only board uses `["dating"]`. Mixed dating scopes and unknown scopes are hidden. The ordinary visibility toggle cannot widen a restricted board. Generate views only from authorized sources. These display rules do not encrypt files on disk.

## Local source rules

A workspace adapter can call `editions.source_policy.restrict` before rendering. It reads the optional `private_terms` list in the workspace's local `local-rules.json`. Keep matched findings and related source IDs out of ordinary and inclusive views. Rebuild affected chat pages, and check source holds when serving messages and nearby context. A dating view must still enforce its own participant and source permissions. A keyword match alone never moves someone into that view. The fictional test uses a flower name. Keep real terms outside all repositories.
