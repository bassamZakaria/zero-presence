# Review log

Reviewers were independent Opus subagents. C = correctness and safety, S = security and privacy, U = conventions, simplicity and UI. In round 2 onwards, S and U were one reviewer (S/U).

## Round 1

| # | Reviewer | Where | Comment | Verdict and fix |
|---|---|---|---|---|
| 1 | C High | content/x.js | Own original posts could be scanned as replies to the post above and deleted | Fixed: owner is worked out again on the post's page from the posts above it; an original post resolves to you |
| 2 | C High | ui/dashboard.js | Resume ran an old snapshot of the queue, ignoring untick and Clear | Fixed: each item is rebuilt from the current list and skipped if unticked; Clear deletes the run |
| 3 | C High | rules.js | A tick overrode a page-confirmed friend's post | Fixed: a tick only overrides "unknown" reasons, with tests |
| 4 | C High | ui/dashboard.js | A tick stayed after the decision changed to Keep | Fixed: the tick remembers what it was made for and resets when that changes |
| 5 | C High | content/core.js | Friend lists were cut off silently | Fixed: capture throws instead of saving at the round or page limit |
| 6 | C High | content/tiktok.js | Inspect didn't check it was on the right video | Fixed: exact video ID required |
| 7 | C Med | x/fb/tiktok | Friend lists weren't checked to be yours | Fixed: exact own-profile path; FB checks the page heading; TikTok checks the selected list tab |
| 8 | C Med | content/facebook.js | Reply lines took the wrong owner | Fixed in round 2 with the tested `fbOwner` |
| 9 | C Med | x.js, parsers.js | X replies used the parent author, not the thread | Fixed: kept if any post above is yours or a friend's |
| 10 | C Med | rules.js | Recheck fell back to old counts when the page had none | Fixed: the page value wins even when empty; archive counts are null when missing |
| 11 | C Med | tiktok.js | Comment count could come from another comment, and ignored replies | Fixed: the comment's own box, likes plus replies |
| 12 | C Med | facebook.js | A row could pair with another row's menu button | Fixed: a row must contain exactly one menu button |
| 13 | C Med | tiktok/fb | Some removals reported success without checking | Fixed: TikTok reopens the menu to verify; FB checks the row is gone |
| 14 | C Low | parsers.js | Non-English number formats were misread | Fixed: pages must be in English |
| 15 | C Low | x.js | X archive reposts were never found | Fixed: falls back to the post ID in the URL |
| 16 | C Low | dashboard.js | Cap and queue writes weren't atomic; two tabs could run | Fixed: serialized writes and a lock (replaced in round 2) |
| 17 | S Med | content/core.js | The problem report leaked handles and post IDs | Fixed: everything except route words is blanked |
| 18 | S Low | ui/*.html | Outbound links could send a referrer | Fixed: `noreferrer` plus a referrer meta tag |
| 19 | S Low | dashboard.js | No way to wipe stored data | Fixed: "Delete all saved data" button |
| 20 | U Med | dashboard/emails | Ticking a box rebuilt the list and lost focus | Fixed: ticks update the row and summary only |
| 21 | U Med | style.css | Input borders had 1.4:1 contrast | Fixed: borders use the muted colour |
| 22 | U Med | emails.js | Lost-update race between quick clicks | Fixed: shared serialized store, account IDs |
| 23 | U Med | background.js | Tab query on its own page was unreliable | Fixed: `runtime.getContexts` |
| 24 | U Low | dashboard.js | Internal codes shown as text | Fixed: label maps |
| 25 | U Low | dashboard.js | Links pointed to a placeholder profile | Fixed: hidden until your name is set |
| 26 | U Low | dashboard.js | Lock reason only in a tooltip | Fixed: visible hint |
| 27 | U Low | dashboard.html | Progress not announced | Fixed: `role=status` |
| 28 | U Low | dashboard.html | Table scroll area couldn't be reached by keyboard | Fixed: focusable region |
| 29 | U Low | dashboard.html | Unclear wording | Fixed: "Copy problem report", "Likes + replies", arrows hidden from screen readers |
| 30 | U Low | store/emails | `.then` chains | Fixed: async/await |
| 31 | U Low | parsers/instagram/css | Raw strings for closed sets | Fixed: `XArchiveFile` enum, ID from `ItemType`, CSS note on the `Action` tie |
| 32 | U Low | x.js | Duplicated item builder | Fixed: reuses `xItem` |

## Round 2

| # | Reviewer | Where | Comment | Verdict and fix |
|---|---|---|---|---|
| 1 | C Med | facebook.js | Owner parser misread "his own comment on John's post", "Chris' post" and similar | Fixed: moved to tested `Zero.fbOwner` (3 new tests, including an Arabic name) |
| 2 | C Med | core.js | A stalled load was saved as the full list; jumping to the bottom skipped rows | Partly fixed: scrolls 0.8 screen at a time, waits 8 idle rounds, asks you to compare with your profile count (see round 3 #4) |
| 3 | C Med | x.js | Thread root not confirmed | Fixed: scrolls to the top, bails if a loader or "Show more replies" is above |
| 4 | C Med | dashboard.js | Lock allowed two runs; advance dropped the wrong ID | Fixed: `navigator.locks`, synchronous running guard, advance removes the processed ID |
| 5 | C Med | core/instagram | Typed name not checked against the logged-in account | Fixed: same-account check before scan, remove and capture (smoke-tested) |
| 6 | C Med | x/tiktok/parsers | Reposts can never be kept for being popular | **Rejected:** X/TikTok reposts have no likes or replies of their own; matches the rule shown to you ("your repost itself got 5+") |
| 7 | C Med | tiktok.js | Comment box could climb to the whole page | Fixed: climb capped, nav bar refused, author link must be the box's first profile link |
| 8 | C Low | tiktok.js | Own-profile check matched by prefix | Fixed: exact match |
| 9 | C Low | x/tiktok | Unreadable count became 0 | Fixed for X: no label means null. TikTok: see round 3 #5 |
| 10 | C Low | dashboard.js | A tick made while setup was incomplete became forced later | Fixed: the tick remembers the reason, not the action |
| 11 | C Low | tiktok.js | Owner taken from the URL | Fixed: author read from the page, URL as fallback |
| 12 | C Low | various | FB search depth, tab choice, storage size, per-row normalising | Tab choice and storage fixed; others left (they fail closed) |
| 13 | S/U Med | manifest | 10 MB storage limit | Fixed: `unlimitedStorage` |
| 14 | S/U Med | dashboard.js | Huge lists froze the page | Fixed: first 500 rows (`shortcut:` comment) |
| 15 | S/U Med | dashboard.js | No bulk tick for "Check yourself" | Fixed: "Tick all" button |
| 16 | S/U Med | dashboard.js | Wrong tab picked | Fixed: most recently used tab |
| 17 | S/U Med | dashboard.js | Focus lost on platform switch | Fixed: buttons built once; capture button refocused |
| 18 | S/U Low | background.js | `'TAB'` literal | Fixed: `chrome.runtime.ContextType.TAB` |
| 19 | S/U Low | dashboard.js | Raw list keys | Fixed: keyed by `HandleList` |
| 20 | S/U Low | dashboard.js | Logic depended on `pages.length` | Fixed: `needsMe` flag |
| 21 | S/U Low | dashboard.js | Lock refresh ignored | Fixed by the `navigator.locks` change |
| 22 | S/U Low | instagram.js | No on-page check | Fixed: reads the owner from the media info call |
| 23 | S/U Low | dashboard.js | Detect can't work on FB | Fixed: hidden there |
| 24 | S/U Low | tiktok.js | Missing null guard | Fixed |
| 25 | S/U Low | parsers.js | TikTok IDs depended on order in the file | Fixed: video ID plus text hash |
| 26 | S/U Low | instagram.js | Internal path in error text | Fixed |
| 27 | S/U Low | UI | spellcheck, confirm before removing, ignored emails, nothing-ticked hint, tabular numbers | All fixed |
| 28 | S/U Low | manifest | No minimum Chrome version | Fixed: 116 (round 3 says it should be 121) |

## Round 3 (not fixed: stopped for reassessment)

| # | Reviewer | Where | Comment | Status |
|---|---|---|---|---|
| 1 | C Med | rules.js:38 | A tick can override an "unknown" that only appeared on the page (for example a popular comment whose count can't be read) | Valid, open |
| 2 | C Med | dashboard.js:422 | Changing your name keeps the old account's friend lists | Valid, open |
| 3 | C Med | core.js:82 | Facebook has no same-account check | Valid, open |
| 4 | C Med | core.js:20 | A list that stops loading is still saved as complete | Valid, open (only partly fixed in round 2) |
| 5 | C Med | tiktok.js:36 | An unreadable TikTok like count becomes 0 | Valid, open |
| 6–9 | C Low | various | Detect timing on fresh pages; TikTok author cross-check; recapture drops hand-added friends; FB search depth | Valid, open |
| 10–17 | S/U Low | various | `lastAccessed` needs Chrome 121; FB unknowns in "Tick all"; like/repost wording; aria-labels on checklist rows; focus after Tick all; duplicate region name; hover states; small lean-ups | Valid, open |
