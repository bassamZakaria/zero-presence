(() => {
  const Z = globalThis.Zero;
  const { Platform, ItemType, HandleList } = Z;
  const { waitFor, scrollCollect, findWithScroll, press, byText, requirePage } = Z.dom;

  const ROW_BUTTON = '[aria-label="Action options"]';
  const VERB = /\b(reacted to|likes|liked|commented on|replied to|shared)\b/i;

  const rowOf = (btn) => {
    let node = btn;
    for (let i = 0; i < 8 && node; i++) {
      node = node.parentElement;
      if (!node || node.querySelectorAll(ROW_BUTTON).length > 1) return null;
      if (VERB.test(node.innerText)) return node;
    }
    return null;
  };

  const describe = (row) => row.innerText.split('\n').map((l) => l.trim()).find((l) => VERB.test(l)) ?? '';

  const typeOf = (text) => {
    if (/commented on|replied to/i.test(text)) return ItemType.COMMENT;
    if (/shared/i.test(text)) return ItemType.REPOST;
    if (/reacted to|likes|liked/i.test(text)) return ItemType.LIKE;
    return null;
  };


  const rows = () => [...document.querySelectorAll(ROW_BUTTON)].map((btn) => ({ btn, row: rowOf(btn) })).filter((r) => r.row);

  const keyOf = (row, text) => row.querySelector('a[href*="/posts/"], a[href*="story_fbid"], a[href*="/photo"], a[href*="/videos/"], a[href*="comment_id"], a[href*="/reel/"]')
    ?.getAttribute('href')?.split('&__')[0] ?? text;

  const findRow = (it) => rows().find(({ row }) => keyOf(row, describe(row)) === it.key && describe(row) === it.label);

  const adapter = {
    platform: Platform.FACEBOOK,
    probes: { rowButtons: ROW_BUTTON, main: '[role="main"]', menuItems: '[role="menuitem"]' },


    captureHandles: async (list, { me }) => {
      const heading = document.querySelector('[role="main"] h1')?.textContent.trim().toLowerCase();
      requirePage(list === HandleList.FRIENDS && /friends/.test(location.pathname + location.search) && heading === me.trim().toLowerCase(),
        'open your own Friends list first (and check your name matches your profile exactly)');
      return scrollCollect(() => [...document.querySelectorAll('[role="main"] a[role="link"] span[dir="auto"]')]
        .map((s) => s.textContent.trim())
        .filter((t) => t && t.length < 60 && !/mutual friend|friends?$|^\d/i.test(t)));
    },

    scan: async ({ me }) => {
      requirePage(/allactivity/.test(location.pathname) && (await waitFor(() => rows().length, 10000)), 'open your Activity Log and pick a filter');
      return scrollCollect(() => rows().flatMap(({ row }) => {
        const text = describe(row);
        const type = typeOf(text);
        if (!type) return [];
        const key = keyOf(row, text);
        return [{
          id: `fb-${type}-${key}-${text}`, platform: Platform.FACEBOOK, type, owner: Z.fbOwner(text, me),
          interactions: null, url: key.startsWith('http') ? key : location.href, label: text, key, nav: false,
        }];
      }), { partialOk: true });
    },

    inspect: async (it, { me }) => {
      const found = await findWithScroll(() => findRow(it));
      return found ? { owner: Z.fbOwner(describe(found.row), me) } : null;
    },

    remove: async (it) => {
      const found = findRow(it);
      if (!found) return false;
      press(found.btn);
      const action = await waitFor(() => byText('[role="menuitem"]', /^(Unlike|Remove reaction|Delete|Move to (trash|bin))/i));
      if (!action) return false;
      press(action);
      const confirm = await waitFor(() => byText('[role="dialog"] [role="button"], [role="dialog"] button', /^(Delete|Remove|Move to (trash|bin))$/i), 3000);
      if (confirm) press(confirm);
      await waitFor(() => !findRow(it), 8000);
      await Z.dom.sleep(1500);
      return !findRow(it);
    },
  };

  Z.register(adapter);
})();
