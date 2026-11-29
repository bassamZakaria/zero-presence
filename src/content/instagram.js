(() => {
  const Z = globalThis.Zero;
  const { Platform, ItemType, HandleList } = Z;
  const { sleep, requirePage } = Z.dom;

  const IG_APP_ID = '936619743392459';
  const cookie = (name) => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.split('=')[1];

  const api = async (path, method = 'GET') => {
    const res = await fetch(`https://www.instagram.com/api/v1/${path}`, {
      method,
      credentials: 'include',
      headers: { 'x-ig-app-id': IG_APP_ID, 'x-csrftoken': cookie('csrftoken') ?? '', 'x-requested-with': 'XMLHttpRequest' },
    });
    if (!res.ok) throw new Error(`Instagram refused the request (${res.status}). Wait a while before trying again.`);
    return res.json();
  };

  const userId = () => {
    const id = cookie('ds_user_id');
    requirePage(id, 'log in to instagram.com first');
    return id;
  };

  const pages = async (path, pick, { maxPages = 400, partialOk = false } = {}) => {
    const out = [];
    let cursor = '';
    for (let i = 0; i < maxPages; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const data = await api(`${path}${cursor ? `${sep}max_id=${encodeURIComponent(cursor)}` : ''}`);
      out.push(...pick(data));
      cursor = data.next_max_id;
      if (!cursor) return out;
      await sleep(1500 + Math.random() * 1500);
    }
    if (partialOk) return out;
    throw new Error(`Stopped after ${out.length} without reaching the end of the list. Nothing was saved.`);
  };

  const adapter = {
    platform: Platform.INSTAGRAM,
    probes: { main: 'main', articles: 'article' },

    detectMe: async () => (await api(`users/${userId()}/info/`)).user.username,

    captureHandles: async (list) => {
      requirePage(list === HandleList.FOLLOWERS || list === HandleList.FOLLOWING, 'Instagram uses followers and following');
      return pages(`friendships/${userId()}/${list}/?count=100`, (d) => (d.users ?? []).map((u) => u.username));
    },

    scan: async () => pages('feed/liked/', (d) => (d.items ?? []).map((m) => ({
      id: `ig-${ItemType.LIKE}-${m.pk}`, platform: Platform.INSTAGRAM, type: ItemType.LIKE,
      owner: m.user?.username ?? null, interactions: m.like_count ?? null,
      url: `https://www.instagram.com/p/${m.code}/`, label: (m.caption?.text ?? '').slice(0, 140),
      pk: String(m.pk), nav: false,
    })), { partialOk: true }),

    inspect: async (it) => {
      const media = (await api(`media/${it.pk}/info/`)).items?.[0];
      return media?.user?.username ? { owner: media.user.username } : null;
    },

    remove: async (it) => (await api(`web/likes/${it.pk}/unlike/`, 'POST')).status === 'ok',
  };

  Z.register(adapter);
})();
