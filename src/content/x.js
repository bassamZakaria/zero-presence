(() => {
  const Z = globalThis.Zero;
  const { Platform, ItemType, normalizeHandle, parseCount, xItem } = Z;
  const { waitFor, scrollCollect, press, byText, requirePage } = Z.dom;

  const ARTICLE = 'article[data-testid="tweet"]';
  const tid = (root, id) => root.querySelector(`[data-testid="${id}"]`);
  const articles = () => [...document.querySelectorAll(ARTICLE)];

  const statusOf = (article) => {
    const link = [...article.querySelectorAll('a[href*="/status/"]')].find((a) => a.querySelector('time'));
    const m = link && /^\/([^/]+)\/status\/(\d+)/.exec(link.getAttribute('href'));
    return m ? { author: m[1], id: m[2] } : null;
  };

  const countOn = (btn) => {
    const label = btn?.getAttribute('aria-label');
    if (!label) return null;
    return parseCount(label) ?? (/^(Reply|Like|Liked|Unlike)\.?$/i.test(label.trim()) ? 0 : null);
  };

  const interactionsOf = (article) => {
    const reply = countOn(tid(article, 'reply'));
    const like = countOn(tid(article, 'like') ?? tid(article, 'unlike'));
    return reply === null || like === null ? null : reply + like;
  };

  const replyingTo = (article) => byText('div', /^Replying to/, article)?.querySelector('a[href^="/"]')?.getAttribute('href').slice(1) ?? null;

  const collectPage = (me, kind) => () => articles().flatMap((article) => {
    const s = statusOf(article);
    if (!s) return [];
    const label = article.innerText;
    const mine = normalizeHandle(s.author) === me;
    if (kind === ItemType.LIKE) return [xItem(s.id, ItemType.LIKE, s.author, null, label)];
    if (kind === ItemType.REPOST) {
      const reposted = /reposted/i.test(tid(article, 'socialContext')?.textContent ?? '');
      return reposted && !mine ? [xItem(s.id, ItemType.REPOST, s.author, 0, label)] : [];
    }
    return mine ? [xItem(s.id, ItemType.COMMENT, replyingTo(article), interactionsOf(article), label)] : [];
  });

  const pageKind = (me) => {
    const path = location.pathname.toLowerCase().replace(/\/$/, '');
    if (path === `/${me}/likes`) return ItemType.LIKE;
    if (path === `/${me}/with_replies`) return ItemType.COMMENT;
    if (path === `/${me}`) return ItemType.REPOST;
    return null;
  };

  const idOf = (it) => it.url.split('/').pop();
  const locationId = () => /\/status\/(\d+)/.exec(location.pathname)?.[1];
  const findArticle = (id) => articles().find((a) => statusOf(a)?.id === id);
  const targetId = (it) => (it.type === ItemType.REPOST && !findArticle(idOf(it)) ? locationId() : idOf(it));
  const shows = (id, testId) => () => {
    const a = findArticle(id);
    return a && tid(a, testId);
  };

  const adapter = {
    platform: Platform.X,
    probes: { article: ARTICLE, profileLink: '[data-testid="AppTabBar_Profile_Link"]', userCell: '[data-testid="UserCell"]' },

    detectMe: () => {
      const href = document.querySelector('[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href');
      requirePage(href, 'log in to x.com first');
      return href.slice(1);
    },

    captureHandles: async (list, { me }) => {
      requirePage(location.pathname.toLowerCase().replace(/\/$/, '') === `/${normalizeHandle(me)}/${list}`, `open your own ${list} page first`);
      return scrollCollect(() => [...document.querySelectorAll('[data-testid="UserCell"] a[href^="/"]')]
        .map((a) => a.getAttribute('href').slice(1))
        .filter((h) => /^\w+$/.test(h)));
    },

    scan: async ({ me }) => {
      const kind = pageKind(normalizeHandle(me));
      requirePage(kind && (await waitFor(() => document.querySelector(ARTICLE))), 'open your Likes, Replies or Posts tab');
      return scrollCollect(collectPage(normalizeHandle(me), kind), { partialOk: true });
    },

    inspect: async (it, { me, friends }) => {
      const article = await waitFor(() => findArticle(targetId(it)), 12000);
      if (!article) return null;
      if (it.type !== ItemType.COMMENT) return { owner: statusOf(article).author };
      if (normalizeHandle(statusOf(article).author) !== normalizeHandle(me)) return null;
      window.scrollTo(0, 0);
      await Z.dom.sleep(2000);
      const before = (el) => el && Boolean(el.compareDocumentPosition(article) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (before(document.querySelector('[role="progressbar"]')) || before(byText('[role="button"], a, span', /^Show (more|additional) replies/i))) return null;
      const all = articles();
      if (!all.includes(article)) return null;
      const above = all.slice(0, all.indexOf(article)).map((a) => statusOf(a)?.author);
      if (above.some((h) => !h)) return null;
      const keepers = new Set([me, ...friends].map(normalizeHandle));
      const owner = above.length ? (above.find((h) => keepers.has(normalizeHandle(h))) ?? above[0]) : me;
      return { owner, interactions: interactionsOf(article) };
    },

    remove: async (it) => {
      const id = targetId(it);
      const article = findArticle(id);
      if (!article) return false;
      if (it.type === ItemType.LIKE) {
        const btn = tid(article, 'unlike');
        if (!btn) return Boolean(tid(article, 'like'));
        press(btn);
        return Boolean(await waitFor(shows(id, 'like')));
      }
      if (it.type === ItemType.REPOST) {
        const btn = tid(article, 'unretweet');
        if (!btn) return Boolean(tid(article, 'retweet'));
        press(btn);
        const confirm = await waitFor(() => tid(document, 'unretweetConfirm'));
        if (!confirm) return false;
        press(confirm);
        return Boolean(await waitFor(shows(id, 'retweet')));
      }
      const caret = tid(article, 'caret');
      if (!caret) return false;
      press(caret);
      const del = await waitFor(() => byText('[role="menuitem"]', /^Delete$/));
      if (!del) return false;
      press(del);
      const confirm = await waitFor(() => tid(document, 'confirmationSheetConfirm'));
      if (!confirm) return false;
      press(confirm);
      return Boolean(await waitFor(() => !findArticle(id)));
    },
  };

  Z.register(adapter);
})();
