# Zero Presence

A Chrome extension that removes your likes, reposts and comments on Instagram, TikTok, Facebook and X. It keeps anything on your own posts or your friends' posts, and comments or reposts of yours that got many likes and replies (5 by default). It also has an email clean-up checklist.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick this `zero-presence` folder.
3. Click the extension's icon to open the dashboard.

The sites must be set to **English** in their language settings; some buttons are found by their English labels.

## Use

For each platform, from the dashboard:

1. **Set up:** log in to the site in a normal tab, press **Detect** (or type your name), then capture your own followers and following. Your friends are the people in both lists; on Facebook, it's your friends list. Removing stays locked until you have a friends list. If a list can't be read to the end, nothing is saved, so a half list never counts as complete.
2. **Scan:** open the page the dashboard links to and press **Scan this page**. Nothing is removed while scanning.
3. **Review:** every item shows **Remove**, **Keep** or **Check yourself**, with the reason. Only "Remove" items are ticked at first. You can untick anything, and tick "Check yourself" items you want gone. If a decision changes later, for example after you add a friend, your tick resets.
4. **Confirm:** removes the ticked items one by one, with a 3–8 second pause between them and a daily limit (X 300, Instagram 150, TikTok 150, Facebook 80; you can change these). Before each removal it checks the item again on the page. It always skips anything that turns out to be on your own or a friend's post, or popular, even if you ticked it. It stops by itself after 3 failures in a row. **Stop** and **Resume** work at any time, even the next day.

### Per platform

| Platform | Likes | Reposts | Comments |
|---|---|---|---|
| X | Likes tab | Your posts tab | Replies tab. For older items, load `data/like.js` and `data/tweets.js` from your X archive. |
| Instagram | Scan from any Instagram page | none on Instagram | **Not automatic.** Use the link: Your activity → Comments → Select → Delete. |
| TikTok | Liked tab on your profile | Reposts tab on your profile | Load the JSON file from Settings → Privacy → Download your data. |
| Facebook | Activity Log → Likes and reactions | Activity Log → Shares | Activity Log → Comments. Facebook doesn't show how many likes a comment got, so these show as "Check yourself": tick the ones to remove. |

## Email clean-up

Open **Email clean-up** from the dashboard and type your emails. Each email gets links to:

- search its inbox for signup emails,
- check it on Have I Been Pwned,
- remove "Sign in with Google" apps,
- run Google's security checkup,
- ask Google to hide results with your contact info,
- find newsletters to unsubscribe from.

Add each site you find to the checklist, delete the account there or send the ready-made deletion request email, then tick it off. Nothing is sent automatically, and your emails never leave this computer. **Delete all saved data** (in the dashboard settings) wipes everything the extension stored.

## Status: test with a dry run first

The keep/remove rules and the file readers have automated tests (`npm test`). The parts that click on each site were written without access to your accounts. These sites change their pages often, so expect some to need fixing:

- Do a **scan** on each platform first. Scanning never removes anything.
- If a scan says "page not recognised", finds nothing, or the run stops after 3 failures, press **Copy problem report** and send the result to whoever maintains this extension. It contains only counts of page elements and the kind of page, with names and IDs blanked out.
- Try **Confirm** with only 2–3 items ticked the first time, and check on the site that they're really gone.

## Risks

- This automates your own account, which is against these sites' terms. Going too fast can get your account rate-limited or temporarily blocked. Keep the pauses and daily limits.
- Removals cannot be undone.
