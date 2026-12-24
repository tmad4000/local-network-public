# Fictional acceptance examples

Each scenario has a positive check and a failure condition. These are test specifications. Run them against a build before claiming a pass.

## Network

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-A233 | Harbor Fellows and supper guests | Moving a fellow onto the supper list needs an explicit choice. | All fellows are silently dinner invitees. |
| MF-U16 | New member of Harbor Fellows | Show the documented affiliation alone. | Treat every fellow as a personal connection. |
| MF-U16-b | Harbor Fellows · Class 07 | Find Class 07 under its community, then inspect a row without losing the roster. | All classes appear as unrelated communities or clicking a row replaces the whole page. |
| MF-M64 | North Coast Guild | Selecting the name reveals the roster. | A selection only shows a dataset description. |
| MF-M65 | A guild with 10 records and 7 verified members | Say 10 entries or 7 members with appropriate evidence. | Count 10 members. |
| MF-M66 | Lin occurs on two source lists | Show each supported listing and its source. | Invent an introduction from co-listing. |
| MF-B65 | Two Robin Dale records in different rosters | Both names remain inspectable and distinct until identity is established. | Merge on name alone. |
| MF-B140 | Harbor → Training → Cohort A | A match remains reachable under each ancestor. | Search hides descendants behind a collapsed parent. |
| MF-B144 | Reading group references speakers | Open the original speakers list and keep the parent count unchanged. | Copy speaker rows or silently union them into the reading group. |
| MF-B147 | First visit to a catalog | Top branches are discoverable on first visit. | Force open every branch on every redraw. |
| MF-J14 | One request appears in two goal views | Editing one canonical status updates both views. | Rely on two independent copies. |
| MF-U15 | Directory trial | Switch back and retain the previous view and organization. | Delete the former view while testing. |
| MF-S85 | Two workspaces with different permissions | Both expose the same controls against their own permitted rows. | A separate prototype replaces the real interface or leaks the full data. |
| MF-U14 | A named guild member has ten archived messages outside the current snapshot | Show the distinction between linked and unlinked history. | Report that no conversation ever happened. |
| MF-U13 | Two Alex Lane rosters and a third-party mention | Offer the two source records without claiming an established direct thread. | Use a third-party mention as proof of direct correspondence. |
| MF-U8 | An older member directory and a later event tracker | Separate fit from invitation status and attendee evidence. | Treat a suggested guest or positive RSVP as attendance. |
| MF-U9 | Retrospective review | Display evidence with no side effects. | Create an invitation or contact the guest. |
| MF-K14 | A new cohort table | Pair the example with a regression check. | Rely on an unlinked screenshot. |
| MF-K1 | Class 6 of Harbor Fellows | Compare a class and the full community with distinct counts. | Replace the directory with a class roster. |
| MF-K5 | A catalog record has no named members | Explain that the roster is unavailable. | Say the organization has zero members. |
| MF-A181 | One person has two affiliations | Show evidence for each affiliation. | Overwrite the first role with the second. |
| MF-L48 | Two records provisionally match | Undo restores both without losing sources. | Erase the losing ID permanently. |
| MF-L54 | A shared name with contradictory sources | Explain the conflict and allow keeping records apart. | Silently force a match. |
| MF-L59 | Four pending identity decisions | Open one and see source context and choices. | Show a count without drill-down. |
| MF-R14 | A recommendation for a collaborator | Open the same saved result from either route. | Create independent copies or leave it orphaned. |
| MF-K11 | Two open network views | Filtering the first leaves the second unchanged. | Share volatile filter state across both. |
| MF-A126 | Member opts out of export | Keep the exclusion effective across linked identities. | Export the profile under a second alias. |
| MF-K8 | Proposed external directory import | Keep collection pending until expressly approved. | Launch a background crawl on opening the page. |
| MF-K15 | Historic fellowship spreadsheet | Link normalized entries back to the attachment. | Leave membership available only as a download. |
| MF-K24 | Shared dashboard with restricted contacts | Use aggregate state and access-controlled references. | Publish restricted names in the dashboard. |
| MF-K27 | Membership summary with channel counts | Restrict the view to allowed fields. | Expose a message preview through a tooltip. |
| MF-K30 | Preview shows ten of 90 eligible records | Label the scope and total independently. | Make the preview count look comprehensive. |
| MF-R27 | Study with an unmatched beneficiary | Save the source and flag the unresolved link. | Attach the study to a namesake. |
| MF-S62 | Restricted evaluation set with two chat types | Include both with documented review status. | Expose private conversations in public fixtures. |
| MF-U11 | Profile contains message counts only | State what is retained and recoverable. | Promise source restoration from counts. |
| MF-U19 | Two reviewers report different outcomes | Keep both perspectives with distinct IDs. | Invent endorsement or copy confidential raw text. |

## Profile

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-A47 | Chat A starts in May, older export starts in January | Explain dates per source. | Call May the beginning of the relationship. |
| MF-A52 | A user corrects Mail to Chat | Use Chat for the revised query. | Keep answering about Mail. |
| MF-A187 | A person in a task | Follow their name directly to their profile. | Require a second name search in a separate index. |
| MF-A210 | A directory with five highlighted profiles | A sixth person can be found through People. | Limit the index to featured examples. |
| MF-A211 | A six-section biography | Navigate to a section and back to the overview. | Require repeated long scrolling. |
| MF-A219 | A profile with 80 findings | Collapse the stream while retaining access to all findings. | Remove the evidence to make the page compact. |
| MF-A230 | One partner, 20 exchanges, three collaborators | Expose collaborators first and keep all 20 exchanges reachable. | Present 20 duplicates as the primary relationship view. |
| MF-B33 | An unreviewed direct thread with 17 messages | Show 17 messages and dates, with review status separate. | Display zero or no history because no themes exist. |
| MF-B43 | A cited message in a longer archive | Read surrounding permitted records in context. | Force the reader to use only a detached excerpt. |
| MF-B44 | A six-year correspondence | Show start, end and count clearly. | Use a large box for each date or only show the latest date. |
| MF-B47 | Search for River while reviewing projects | Open River directly and navigate back. | Require the People index as an intermediate step. |
| MF-B48 | Open two sections and follow a source | Both sections remain open after Back. | Reset the profile on return. |
| MF-B51 | Director and board member for the same term | One appointment with two source links. | Repeat a single role or combine separate terms. |
| MF-B56 | A channel with no matched direct thread | Describe the check and its limits. | Claim that no communication exists. |
| MF-B57 | A celebration on the weekend | Record a possible anniversary window if useful. | Declare the celebration date to be an exact birthday. |
| MF-B58 | A person with five roles | Switch between densities while retaining citations. | Discard four roles in the underlying record. |
| MF-B59 | A small headshot | Zoom and close without losing focus. | Crop the face or enlarge all profile rows. |
| MF-B62 | Director, Harbor Labs | Read the role and open its source. | Style the main role as a tiny footnote. |
| MF-B66 | An evaluator opens a network page | Open the sample profiles without searching by name. | Hide the samples in developer documentation. |
| MF-B70 | Return to a previously inspected person | Show recent local choices with a way to clear them. | Mix up searches from different users. |
| MF-B88 | Two profiles open | Tab titles identify different names. | Use the same generic title for both. |
| MF-B90 | Two people share a collaborator | Label the evidence connecting each person. | Infer friends from shared group membership. |
| MF-B104 | A host introduced two speakers in 2020 | Distinguish the introducer from the two recipients. | Suggest current residence from an old meeting location. |
| MF-B109 | A recent message about a proposal | Show when, where and what it concerned. | Show only the career chronology. |
| MF-B111 | A prior conversation about a grant | Surface the actual grant question. | Use the heading Relationship as the topic. |
| MF-B114 | A speaker asked for slides | Say the speaker requested slides. | Summarize as They wrote. |
| MF-B118 | A city beside a disclosure triangle | City and label share a baseline. | Let the city drift under the control. |
| MF-B138 | A sample with no eligible summary | Show a meaningful empty state. | Leave a heading with blank space. |
| MF-U7 | Meeting prep and longitudinal review | Quick context and the longer history agree. | Maintain two unsourced competing biographies. |
| MF-B46 | One highlighted job and two prior employers | Allow inspection of all supported roles. | Imply a highlight is the whole career. |
| MF-B50 | A checked channel has no verified match | Explain the check and its outcome. | Omit the channel or equate no match with no correspondence. |
| MF-B60 | Two coworkers share a name | Show their different roles or affiliations. | Make users open both pages to distinguish them. |
| MF-B74 | Two nearby section headings | Preserve hierarchy with balanced spacing. | Shrink the entire interface. |
| MF-B79 | A sparse profile and a fully linked one | Both have intelligible evidence and missing-state treatment. | Count an empty page as a passing sample. |
| MF-A213 | Two people share a name and one photo | Apply the portrait only to the verified profile. | Reuse the same portrait for both. |
| MF-A231 | Owner appears as a member and a sender | Link verified self evidence to an owner record. | Count self as another contact. |
| MF-A235 | Club lead with incoming and outgoing requests | Reach both asks from the person record. | Show only resources and introductions. |
| MF-B28 | Requests extracted before relationship review | Show requests ready and themes pending. | Mark all analysis complete. |
| MF-B32 | Coworkers met in a prior organization | Show the supported year with source. | Infer a first meeting from the earliest import. |
| MF-B37 | Two approved connection categories | Link each record in the correct group. | Generate duplicate identities from narrative mentions. |
| MF-B63 | Compact biography on a dim screen | Make the collapsed state discernible. | Rely on a nearly invisible triangle. |
| MF-B91 | Consultant with ten past roles | Show highlights and an accessible expansion. | Discard older roles when compacting. |
| MF-Y2 | Two concurrent affiliations with dates | Retain each supported value or identify the gap. | Silently overwrite the first affiliation. |

## Findings

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-D1 | A task to check a draft | Render the task type separately from its description. | Prefix each task body with repetitive metadata. |
| MF-D6 | Mira assigns Ezra a call | Ezra is the named assignee. | Interpret the assignment as automatic acceptance. |
| MF-A24 | An ask closes and then reopens | The item returns to the open query exactly once. | A stale completed copy stays behind. |
| MF-A28 | A dictated section name gains an extra word | Apply the speaker’s correction. | Invent a permanent new product label. |
| MF-A45 | A reader offers a report to a colleague | Record the offer direction and wait for delivery evidence. | Mark the report as delivered. |
| MF-A54 | Luz introduced Aki to Pat | All three roles are visible at a glance. | Hide the introducer or repeat a name as a role. |
| MF-A85 | Find Val among 300 names | Type a partial name and select the result. | Force scrolling through all names. |
| MF-A90 | Filter by two words and source | Reset in one action. | Hide reset in a separate page. |
| MF-A103 | 135 findings grouped in pages of 50 | Jump to page three at either end and see 35 rows. | Require 100-row increments at the bottom only. |
| MF-A220 | An unrecognized sender and two known contacts | Toggle the unknown sender without destroying data. | Silently discard the unknown sender. |
| MF-A244 | An unstarted action is completed | The new state is visible and can be reversed. | Render every row as a large checkbox. |
| MF-S54 | A quote identifies the recipient of a ride offer | Resolve the recipient from the quote and expose the basis. | Guess the most active participant. |
| MF-S55 | Six omitted records between excerpts | Display a gap marker between excerpts. | Present the quotes as back-to-back. |
| MF-S89 | Three types in a sample | Toggle individual types and verify counts. | Omit entire classes from the sample viewer. |
| MF-S92 | System alert and a real group | Keep the real group. | Recommend reconnecting with a notification bot. |
| MF-S93 | A person agrees to a venue | Show what was agreed and by whom. | Display accepts the suggestion without context. |
| MF-C1 | A greeting is answered later that day | Link the reply evidence. | Leave the greeting automatically classified as an open task. |
| MF-C4 | A team chat with three participants | Show actor and intended recipient when supported. | Assign every group request to the owner. |
| MF-C5 | Eight records on two channels | Show five after a five-row channel filter. | Leave eight visible as if all matched. |
| MF-C6 | Casey Reed appears twice with one ID, a namesake has a different ID | Present two distinct labeled choices. | Offer three indistinguishable entries or collapse both people. |
| MF-C9 | An omitted file precedes a reply | Retain a marker where permitted. | Leak withheld content or fabricate attachment content. |
| MF-C14 | A sample with unanswered questions outside a selected date range | Explain the current filter and permit widening the search. | Assert the person never asked anything. |
| MF-C19 | An answered request awaits evidence review | Show Answered and Needs review as separate dimensions. | Reopen an answered ask when review is pending. |
| MF-A25 | An unanswered favor request | Track the request with its intended recipient. | Create an accepted obligation automatically. |
| MF-C16 | Two authors in the feed | Filter to the selected person in place. | Navigate away and lose the search. |
| MF-C18 | A compact request with two parties | Identify both parties on a concise row. | Duplicate the actor on several rows. |
| MF-A48 | Gift offered by the club to a member | Group both labeled roles with the title. | Require scrolling to see who offered it. |
| MF-A174 | Five findings actions on a small screen | Keep the buttons legible and reachable. | Pad controls until they displace the findings. |
| MF-S56 | Reply uses a nickname resolved in the prior turn | Retrieve the source context and qualify the match. | Invent an identity from the nickname alone. |

## Planning

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-J7 | Learn a language and organize a group | Label goal scope independently. | Treat both as relationship follow-ups. |
| MF-B34 | Two founders may benefit from an introduction | Track interest separately for each party. | Send an introduction based on a match score. |
| MF-A245 | A goal with a long rationale | Keep the full rationale within reach. | Repeat the rationale on every row. |
| MF-B87 | A low-urgency high-value conversation this quarter | Preserve both dimensions and the flexible window. | Assign an invented exact deadline. |
| MF-B106 | Four tasks with different priorities | Display separate points or cards in context. | Label an ordinary list a matrix. |
| MF-B108 | A task to review a proposal | Show the action label. | Use a number as the sole identifier. |
| MF-B89 | An issue has been seen but work has not begun | Mark acknowledged without implying work is underway. | Treat seen as done. |
| MF-B117 | An old contact was messaged yesterday | Sort by interaction timestamp. | Sort by the profile build date. |
| MF-B126 | Improve education versus test a weekday tutoring pilot | Classify the pilot as a concrete idea. | Treat a broad aspiration as a scoped project. |
| MF-B134 | Learn to ski versus a pilot for lending ski equipment | Show the equipment pilot with its rationale. | Promote every aspiration into the idea base. |
| MF-B130 | A shared notebook with two contributors | Filter to one author without changing ownership. | Assign all ideas to the notebook owner. |
| MF-B131 | Three ideas and six authors | Hide the authors and retain all three ideas. | Delete concepts when their author layer is hidden. |
| MF-A42 | Harbor contact last seen 14 months ago | Identify the date and any coverage gap. | Claim verified silence across unavailable channels. |
| MF-A39 | Workshop minutes with two assigned tasks | Surface two tasks and link the notes. | Turn all notes into tasks. |
| MF-B105 | Two contacts due on different days | Distinguish due today from upcoming. | Mark both as overdue. |
| MF-M39 | Regional roster missing a chapter | Link its open task from the global queue. | Treat missing members as a complete import. |
| MF-J9 | Neighbor proposed for a supper | Mark as a dinner candidate. | Infer an invitation or a meeting happened. |
| MF-B127 | Three notes blur ambition and project | Allow unresolved label choices in review. | Force each note into an untested category. |

## Navigation

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-A89 | A source note opened from a profile | Return to the correct index. | Force browser-history guessing. |
| MF-A97 | An article with eight sections | Jump to section seven and collapse the sidebar. | Use a static non-clickable list. |
| MF-A226 | Open a graph from filtered search | The original filters survive. | Replace the filtered search page. |
| MF-A229 | A user looking for a profile | Reach it from People. | Require knowledge of an internal project nickname. |
| MF-B68 | A 125-row roster with 50 displayed | Download the complete permitted roster. | Export the first page or include withheld rows. |
| MF-B139 | A nested map opened directly | Navigate home without history. | Depend entirely on browser Back. |
| MF-A254 | A newer build appears during an edit | Defer, preserve state and provide refresh. | Discard pending input. |
| MF-B31 | Design iteration | Verify the earlier version remains recoverable. | Call an unverified copy a rollback plan. |
| MF-B73 | Two alternatives for a detail panel | Both remain reachable by a stable link. | Leave them discoverable only in open tabs. |
| MF-A161 | A palette switch and a filter bar | Labels stay legible in both themes. | Wash out secondary text. |
| MF-B93 | A set of career facts | Readable data region in light and dark themes. | Use identical low-contrast surfaces. |
| MF-B61 | Compact role list | Primary roles remain legible and controls are secondary. | Use a bold heading for every detail. |
| MF-B76 | A short profile header | No empty toolbar line. | Reserve an entire blank band. |
| MF-B86 | A two-line name beside an avatar | Avatar and name align as a unit. | Avatar drifts into another section. |
| MF-C17 | A heading, a sender and message text | Consistent size per role. | Use a different size for each metadata item. |
| MF-A98 | A launch page with dozens of artifacts | Top destinations are easy to scan. | Give every raw file equal visual weight. |
| MF-A175 | Two dashboard links | Identify the hosted service and the offline experiment. | Use the same ambiguous title for both. |
| MF-A92 | Open a design file from an index | Recover the original index after viewing. | Trap the viewer in an unsupported format. |
| MF-A225 | Two designs for the same article | Place the switch away from core data. | Give the alternate view more weight than the title. |
| MF-A232 | Reader switching between overview and directory | Keep both destinations side by side. | Hide the directory under an unrelated menu. |
| MF-M21 | Select row 480 in a long roster | Display details immediately while keeping the selected row visible. | Place details above the visible area. |
| MF-M37 | Stable hub with a prototype page | Retain the main shortcuts with distinct styling. | Promote every prototype to primary navigation. |
| MF-M63 | An open tab has an older build | Provide a timestamp and refresh action. | Silently discard edits during reload. |
| MF-J12 | Two projects with separate source locations | Provide distinct repository and launch links. | Point both to the same unrelated home page. |
| MF-J16 | Outline with a dozen references | Offer a collapsed group near the start. | Bury links beneath every task. |

## Graph

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-M14 | A single local dataset supports several views | Open the same content in a roster and an outline. | Require editing raw spreadsheet cells to explore the knowledge base. |
| MF-M17 | A long research note | See a concise opening and expand on demand. | Truncate without access to the rest. |
| MF-M24 | Parent with a child and grandchild | Each level is legible in dark mode. | A white tile obscures the parent boundary. |
| MF-M44 | A person connected to two ideas | Expand the neighborhood from the person. | Provide only a static overview. |
| MF-M46 | Two people and a project | Show what each connection represents. | Rely on unexplained colors alone. |
| MF-M56 | Reveal five adjacent nodes | The active node stays visible. | Jump to an unrelated area. |
| MF-M57 | Reveal the next six twice | A second click or keypress works at the same target. | Make the user hunt for the control. |
| MF-M59 | A node with 10 neighbors and a much larger graph | Inspect the one-hop area. | Render the entire graph for a local query. |
| MF-M60 | A long category list | The selected row remains visible after toggling. | Scroll the sidebar back to the top. |
| MF-M61 | A dense cluster of nodes | Adjust spacing without changing the evidence. | Treat proximity as an inferred relationship. |
| MF-M62 | Explore A then B then C | Return to B with its original context. | Return only to the global root. |
| MF-M67 | User asks for a feature in one viewer | Apply the local change independently. | Treat the older suggestion as permission for an ecosystem-wide rewrite. |
| MF-M68 | A roster of 8,000 entries | Show a range, total and controls. | Render thousands of rows at once. |
| MF-M47 | A cluster crosses two zoom levels | Keep neighbors reachable through zoom. | Snap back to the entire graph. |
| MF-M55 | Open a node twice during exploration | Keep focus until an explicit focus action. | Replace the neighborhood on double-click. |
| MF-M31 | Deep outline with three branches | Zoom into one branch and navigate back. | Lose siblings permanently on focus. |
| MF-M36 | Reference spreadsheet with a project note | Keep a linked annotation without editing the source. | Require converting the spreadsheet to edit a note. |
| MF-M40 | Prototype referenced by an encyclopedia | Label the cross-link as a reference. | Show a false containment relationship. |
| MF-M27 | Roster workbook with three sheets | Expose tabs and allow rearranging a view. | Require a dropdown for every sheet change. |
| MF-M19 | Web reference from an offline outline | Show the external destination and retain the outline. | Replace the application with a stalled web page. |
| MF-M30 | Activity feed with adjoining cards | Keep one clear boundary. | Draw two stacked rules. |
| MF-M6 | Notes added under three headings | Link from recent activity to each note. | Create independent copies in the stream. |
| MF-R30 | Question stored under a project | Show its project context in the outline. | Flatten all questions at the root. |

## Progress

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-A138 | An index is partially built | View saved results while jobs are paused. | Require completion to see any result. |
| MF-A142 | A user is working in another window | Progress remains available without changing tabs. | Force repeated manual navigation. |
| MF-A149 | Two queued and one running item | Show three items and one active worker. | Count the backlog as activity. |
| MF-A152 | A compact progress pane | Key counters remain visible and details expand. | Hide the counters to reduce height. |
| MF-A154 | One refresh adds 12 records | Show +12 with its interval. | Show only a lifetime total. |
| MF-A171 | A new poll adds zero rows after a two-day pause | Show the two-day gap separately from the recent poll. | Imply records were added seconds ago. |
| MF-A185 | No recent completed calls | Indicate ETA unavailable. | Show a countdown from a stale rate. |
| MF-A215 | One stream is paused, one active | Report both independently. | Combine them into a single green status. |
| MF-A216 | An interrupted batch | Resume from saved IDs and distinguish unresolved work. | Restart blindly and count repeats as new coverage. |
| MF-A240 | Six available workers with one active | Show the active count above expandable details. | Hide all worker information or force full expansion. |
| MF-A274 | Two management windows | Both native windows are visible. | Substitute the network requests page. |
| MF-A279 | A stale worker has no verified heartbeat | Keep the worker unconfirmed. | Count the worker as actively processing. |
| MF-P1 | A contact has 30 of 50 known messages reviewed | Report the per-person gap and stage. | Use a global percentage to assert complete profiles. |
| MF-P2 | A contact with a partial archive | Mark the summary as partial until reconciled. | Claim lifetime completeness after one processing pass. |
| MF-A144 | A scheduled job has no live sender | Distinguish scheduled from active work. | Label queued work as running. |
| MF-A159 | An alert appears in dark mode | The state is visible without a glaring accent. | Retain hard-coded neon colors. |
| MF-A167 | The staging database changes after publication | Show different timestamps for staging and the published view. | Imply all processed data is already visible. |
| MF-A276 | A long error on a narrow pane | The full message remains readable. | Clip the last line with no way to inspect it. |
| MF-A282 | An initial launch and a later manual collapse | The first view is informative and a deliberate collapse stays accessible. | Reopen the pane on every poll. |
| MF-L25 | Ten messages from one contact in a minute | Each rate names its unit. | Display ten contacts per minute. |
| MF-L35 | A user closes the expanded panel | A reachable tab remains. | Quit the whole app unexpectedly. |
| MF-L37 | A collapsed floating pane | Show a reachable tab at the right edge. | Leave a wide control covering content. |
| MF-L45 | A saved count is read by an accessibility client | Value, unit and state agree with the UI. | Only a pixel bar is available. |
| MF-L46 | A new batch is reviewed but unpublished | Report the previous published total separately. | Count staged names as newly available people. |
| MF-L47 | A stale runner is detected | Report the last saved checkpoint and recovery owner. | Repeat unconfirmed work without checking. |
| MF-A148 | One live worker and one paused worker | Identify the active worker with an accessible cue. | Animate the paused worker as active. |
| MF-A150 | First launch on a small screen | Offer a compact default and resizable expansion. | Cover the active work area by default. |
| MF-A151 | Collapsed progress pane | Reach full details in one action. | Hide every exit from compact mode. |
| MF-A153 | Toggle details in the small pane | Recompute height after each toggle. | Reserve a blank expanded area indefinitely. |
| MF-A190 | A scheduled job loses connectivity | Resume eligible work from a valid checkpoint. | Continue through a manual pause. |
| MF-A249 | One provider is capped while another runs | Distinguish blocked and running workers. | Report a healthy total without a warning. |
| MF-A283 | Two completed reviews and one pending publication | Show exactly which updates reached the directory. | Treat local processing as successful publication. |

## Companion

| ID | Scenario | Include | Exclude |
|---|---|---|---|
| MF-H3 | An older request spans two threads | Search brings up both relevant conversations. | Confuse a chat question with a network relationship. |
| MF-H4 | Mac changes to dark mode | The panel adapts without relaunch. | Use fixed white sections. |
| MF-H5 | A pending question | Identify and open its source conversation. | Require several nested clicks. |
| MF-H6 | A later response resolves a question | Show the evidence that it was answered. | Close it solely because the thread is idle. |
| MF-H7 | A paraphrase loses an important qualifier | Inspect the original request. | Present only the paraphrase as evidence. |
| MF-H8 | An action appears on hover or focus | Text does not jump and keyboard controls remain accessible. | Permanent controls displace all content. |
| MF-M42 | A single action in a long list | Reveal controls when needed. | Show large checkboxes on every line. |
| MF-A277 | A closed question suggests a possible goal | Identify the inference and preserve the question state. | Present the inference as an explicit instruction. |
| MF-K21 | Two days of project questions | Preserve dates and canonical links. | Merge the sessions into an undated summary. |
| MF-H2 | Companion pane in light mode | Maintain a consistent type system. | Mix unrelated fonts and oversaturated status colors. |
| MF-M26 | Two companion apps running together | Identify each by its dock icon. | Use indistinguishable placeholders. |
| MF-S45 | Two right-edge widgets | Keep both visible and independently reachable. | Cover one with the other. |
| MF-S47 | Guest screen session and directory-limited shell | Show each permission separately. | Suggest unrestricted machine access. |
