(() => {
  const Z = globalThis.Zero;
  const { Platform, ItemType, normalizeHandle, parseCount } = Z;
  const { waitFor, scrollCollect, press, byText, requirePage, sleep } = Z.dom;

  const e2e = (id, root = document) => root.querySelector(`[data-e2e="${id}"]`);
  const VIDEO_PATH = /^\/@([\w.]+)\/(?:video|photo)\/(\d+)/;

  const activeTab = () => {
    if (e2e('liked-tab')?.getAttribute('aria-selected') === 'true') return ItemType.LIKE;
    if (e2e('repost-tab')?.getAttribute('aria-selected') === 'true') return ItemType.REPOST;
    return null;
  };

  const videoLinks = () => [...document.querySelectorAll('[data-e2e="user-post-item-list"] a[href*="/video/"], [data-e2e="user-post-item-list"] a[href*="/photo/"]')];

  const likeButton = () => e2e('like-icon')?.closest('button') ?? e2e('browse-like-icon')?.closest('button');

  const COMMENT_TEXT = '[data-e2e="comment-level-1"]';

  const ownContainer = (el) => {
    let node = el;
    for (let i = 0; i < 5 && node.parentElement?.querySelectorAll(COMMENT_TEXT).length === 1; i++) node = node.parentElement;
    return node.querySelector('[data-e2e="nav-profile"]') || node === document.body ? null : node;
  };

  const myComment = (it, me) => [...document.querySelectorAll(COMMENT_TEXT)]
    .filter((el) => el.textContent.trim() === it.text?.trim())
    .map(ownContainer)
    .find((box) => box?.querySelector('a[href^="/@"]')?.getAttribute('href') === `/@${me}`) ?? null;

  const commentInteractions = (box) => {
    const likes = e2e('comment-like-count', box);
    if (!likes || !likes.textContent.trim()) return null;
    const replies = /View (\d[\d,.]*[KkMm]?) repl/i.exec(box.textContent)?.[1];
    return (parseCount(likes.textContent) ?? 0) + (replies ? parseCount(replies) : 0);
  };

  const videoId = (url) => /video\/(\d+)/.exec(url)?.[1];

  const hasRemoveRepost = async (share) => {
    press(share);
    const menu = await waitFor(() => byText('button, [role="button"]', /^(Remove repost|Repost)$/), 5000);
    return menu ? /^Remove repost$/.test(menu.textContent.trim()) : null;
  };

  const closeMenu = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  const adapter = {
    platform: Platform.TIKTOK,
    probes: {
      navProfile: '[data-e2e="nav-profile"]', likedTab: '[data-e2e="liked-tab"]', repostTab: '[data-e2e="repost-tab"]',
      gridItems: '[data-e2e="user-post-item-list"] a', followPopup: '[data-e2e="follow-info-popup"]',
      likeIcon: '[data-e2e="like-icon"],[data-e2e="browse-like-icon"]', comments: '[data-e2e="comment-level-1"]',
    },

    detectMe: () => {
      const href = e2e('nav-profile')?.getAttribute('href') ?? e2e('nav-profile')?.closest('a')?.getAttribute('href');
      const m = href && /\/@([\w.]+)/.exec(href);
      requirePage(m, 'log in to tiktok.com first');
      return m[1];
    },

    captureHandles: async (list, { me }) => {
      const popup = e2e('follow-info-popup');
      const own = location.pathname.toLowerCase().split('/')[1] === `@${normalizeHandle(me)}`;
      const tab = popup && byText('[role="tab"][aria-selected="true"]', new RegExp(`^${list}`, 'i'), popup);
      requirePage(own && tab, `open the ${list} list on your own profile first`);
      const scroller = [...popup.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 20) ?? popup;
      return scrollCollect(() => [...popup.querySelectorAll('a[href^="/@"]')]
        .map((a) => /^\/@([\w.]+)/.exec(a.getAttribute('href'))?.[1])
        .filter(Boolean), { scroller });
    },

    scan: async ({ me }) => {
      const type = activeTab();
      requirePage(location.pathname.toLowerCase().split('/')[1] === `@${normalizeHandle(me)}` && type, 'open the Liked or Reposts tab on your own profile');
      await waitFor(() => videoLinks().length, 8000);
      return scrollCollect(() => videoLinks().map((a) => {
        const [, owner, id] = VIDEO_PATH.exec(a.getAttribute('href').replace(/^https:\/\/www\.tiktok\.com/, '')) ?? [];
        return id && {
          id: `tiktok-${type}-${id}`, platform: Platform.TIKTOK, type, owner,
          interactions: type === ItemType.REPOST ? 0 : null,
          url: `https://www.tiktok.com/@${owner}/video/${id}`, label: a.textContent.trim().slice(0, 140), nav: true,
        };
      }).filter(Boolean), { partialOk: true });
    },

    inspect: async (it, { me }) => {
      const m = await waitFor(() => VIDEO_PATH.exec(location.pathname), 12000);
      if (!m || m[2] !== videoId(it.url)) return null;
      const author = document.querySelector('[data-e2e="browse-username"], [data-e2e="video-author-uniqueid"]')?.textContent.trim().replace(/^@/, '');
      const owner = author || m[1];
      if (it.type !== ItemType.COMMENT) return (await waitFor(likeButton, 10000)) ? { owner } : null;
      const box = await waitFor(() => myComment(it, normalizeHandle(me)), 15000);
      if (!box) return null;
      return { owner, interactions: commentInteractions(box), me: normalizeHandle(me) };
    },

    remove: async (it, facts) => {
      if (it.type === ItemType.LIKE) {
        const btn = likeButton();
        if (!btn) return false;
        if (btn.getAttribute('aria-pressed') !== 'true') return btn.getAttribute('aria-pressed') === 'false';
        press(btn);
        return Boolean(await waitFor(() => likeButton()?.getAttribute('aria-pressed') === 'false'));
      }
      if (it.type === ItemType.REPOST) {
        const share = e2e('share-icon')?.closest('button') ?? e2e('share-icon');
        if (!share) return false;
        if (!(await hasRemoveRepost(share))) return false;
        press(byText('button, [role="button"]', /^Remove repost$/));
        await sleep(2000);
        const still = await hasRemoveRepost(share);
        closeMenu();
        return still === false;
      }
      const el = myComment(it, facts.me);
      return Boolean(el) && deleteComment(el);
    },
  };

  const deleteComment = async (el) => {
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    const more = await waitFor(() => el.querySelector('[data-e2e="comment-more-icon"], [aria-label*="more" i]'), 4000);
    if (!more) return false;
    press(more);
    const del = await waitFor(() => byText('[role="menuitem"], li, button', /^Delete$/));
    if (!del) return false;
    press(del);
    const confirm = await waitFor(() => byText('[role="dialog"] button, [role="alertdialog"] button', /^Delete$/));
    if (!confirm) return false;
    press(confirm);
    return Boolean(await waitFor(() => !document.contains(el)));
  };

  Z.register(adapter);
})();
