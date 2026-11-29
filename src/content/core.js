(() => {
  const Z = globalThis.Zero;
  const { Msg, Outcome } = Z;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const waitFor = async (find, timeout = 8000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const found = find();
      if (found) return found;
      await sleep(250);
    }
    return null;
  };

  const scrollCollect = async (collect, { scroller = null, rounds = 1500, partialOk = false } = {}) => {
    const seen = new Map();
    let idle = 0;
    for (let i = 0; idle < 8; i++) {
      if (i >= rounds && partialOk) break;
      if (i >= rounds) throw new Error(`Stopped after ${seen.size} without reaching the end of the list. Nothing was saved.`);
      const before = seen.size;
      for (const it of collect()) seen.set(it.id ?? it, it);
      idle = seen.size === before ? idle + 1 : 0;
      if (scroller) scroller.scrollTop += scroller.clientHeight * 0.8;
      else window.scrollBy(0, window.innerHeight * 0.8);
      await sleep(1200 + Math.random() * 800);
    }
    return [...seen.values()];
  };

  const findWithScroll = async (find, rounds = 25) => {
    window.scrollTo(0, 0);
    for (let i = 0; i < rounds; i++) {
      const found = find();
      if (found) return found;
      window.scrollBy(0, window.innerHeight * 0.9);
      await sleep(900);
    }
    return null;
  };

  const press = (el) => {
    el.scrollIntoView({ block: 'center' });
    el.click();
  };

  const byText = (selector, pattern, root = document) =>
    [...root.querySelectorAll(selector)].find((el) => pattern.test(el.textContent.trim()));

  const requirePage = (ok, hint) => {
    if (!ok) throw new Error(`Page not recognised (${hint}). Nothing was done.`);
  };

  const requireEnglish = () => {
    const lang = document.documentElement.lang || navigator.language;
    if (!/^en\b/i.test(lang)) throw new Error('Set this site\'s language to English first. Nothing was done.');
  };

  const ROUTE_WORDS = new Set(['', 'i', 'p', 'status', 'video', 'photo', 'likes', 'with_replies', 'followers', 'following',
    'verified_followers', 'friends', 'allactivity', 'your_activity', 'interactions', 'comments', 'home', 'me']);
  const safePath = () => location.pathname.split('/').map((seg) => (ROUTE_WORDS.has(seg) ? seg : '*')).join('/');

  const removeChecked = async (adapter, item, ctx) => {
    const facts = await adapter.inspect(item, ctx);
    if (!facts) return { status: Outcome.NOT_FOUND };
    const { proceed, reason } = Z.recheck(item, facts, ctx);
    if (!proceed) return { status: Outcome.SKIPPED, reason };
    return { status: (await adapter.remove(item, facts)) ? Outcome.REMOVED : Outcome.FAILED };
  };

  const diagnose = (adapter) => ({
    platform: adapter.platform,
    path: safePath(),
    lang: document.documentElement.lang,
    probes: Object.fromEntries(Object.entries(adapter.probes).map(([k, sel]) => [k, document.querySelectorAll(sel).length])),
  });

  let detected = null;
  const requireSameAccount = async (adapter, ctx) => {
    if (!adapter.detectMe) return;
    detected ??= await adapter.detectMe();
    if (Z.normalizeHandle(detected) !== Z.normalizeHandle(ctx?.me)) {
      throw new Error(`This tab is logged in as ${detected}, not ${ctx?.me}. Fix the name in the dashboard. Nothing was done.`);
    }
  };

  const handle = async (adapter, msg) => {
    if (msg.cmd === Msg.SCAN || msg.cmd === Msg.REMOVE || msg.cmd === Msg.CAPTURE_HANDLES) {
      requireEnglish();
      await requireSameAccount(adapter, msg.ctx);
    }
    switch (msg.cmd) {
      case Msg.PING: return adapter.platform;
      case Msg.DETECT_ME: return adapter.detectMe?.() ?? null;
      case Msg.CAPTURE_HANDLES: return adapter.captureHandles(msg.list, msg.ctx);
      case Msg.SCAN: return adapter.scan(msg.ctx);
      case Msg.REMOVE: return removeChecked(adapter, msg.item, msg.ctx);
      case Msg.DIAGNOSE: return diagnose(adapter);
      default: throw new Error(`Unknown command ${msg.cmd}`);
    }
  };

  const register = (adapter) => {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (sender.id !== chrome.runtime.id) return false;
      (async () => {
        try {
          sendResponse({ ok: true, result: await handle(adapter, msg) });
        } catch (e) {
          sendResponse({ ok: false, error: e.message });
        }
      })();
      return true;
    });
  };

  Z.dom = { sleep, waitFor, scrollCollect, findWithScroll, press, byText, requirePage };
  Z.register = register;
})();
