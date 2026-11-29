(() => {
  const Z = globalThis.Zero;
  const { Platform, Action, ItemType, Msg, Outcome, HandleList, PLATFORMS, decide, friendsFrom, normalizeHandle, store } = Z;

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const today = () => new Date().toLocaleDateString('en-CA');

  const Key = {
    settings: 'settings',
    lastPlatform: 'lastPlatform',
    profile: (p) => `profile:${p}`,
    items: (p) => `items:${p}`,
    run: (p) => `run:${p}`,
    count: (p) => `count:${p}:${today()}`,
  };

  const DEFAULT_SETTINGS = { threshold: 5, delayMin: 3, delayMax: 8, caps: {} };
  const MAX_FAILS = 3;
  const MAX_ROWS = 500;

  const LIST_LABEL = {
    [HandleList.FOLLOWERS]: 'followers',
    [HandleList.FOLLOWING]: 'who you follow',
    [HandleList.FRIENDS]: 'friends list',
  };
  const ACTION_LABEL = { [Action.REMOVE]: 'Remove', [Action.KEEP]: 'Keep', [Action.UNKNOWN]: 'Check yourself' };
  const TYPE_LABEL = { [ItemType.LIKE]: 'Like', [ItemType.REPOST]: 'Repost', [ItemType.COMMENT]: 'Comment' };
  const OUTCOME_LABEL = {
    [Outcome.REMOVED]: 'Removed',
    [Outcome.SKIPPED]: 'Skipped',
    [Outcome.NOT_FOUND]: 'Not found on the page',
    [Outcome.FAILED]: 'Failed',
  };

  const session = { platform: Platform.X, running: false, stopping: false };

  const cfg = () => PLATFORMS[session.platform];
  const settings = async () => ({ ...DEFAULT_SETTINGS, ...(await store.get(Key.settings, {})) });
  const profile = async () => ({
    me: '', [HandleList.FOLLOWERS]: [], [HandleList.FOLLOWING]: [], [HandleList.FRIENDS]: [],
    ...(await store.get(Key.profile(session.platform), {})),
  });
  const items = () => store.get(Key.items(session.platform), []);

  const ctx = async () => {
    const [p, s] = await Promise.all([profile(), settings()]);
    return { me: p.me, friends: p[HandleList.FRIENDS], threshold: s.threshold };
  };

  const status = (text) => { $('status').textContent = text; };
  const log = (text) => {
    const li = document.createElement('li');
    li.textContent = `${new Date().toLocaleTimeString()} ${text}`;
    $('log').prepend(li);
    while ($('log').children.length > 100) $('log').lastChild.remove();
  };

  const findTab = async () => (await chrome.tabs.query({ url: cfg().match })).sort((a, b) => b.lastAccessed - a.lastAccessed)[0] ?? null;

  const send = async (tabId, msg) => {
    let res;
    try {
      res = await chrome.tabs.sendMessage(tabId, msg);
    } catch {
      throw new Error(`Could not reach the ${cfg().name} tab. Reload that tab and try again.`);
    }
    if (!res?.ok) throw new Error(res?.error ?? 'The page did not answer.');
    return res.result;
  };

  const withTab = async (fn) => {
    const tab = await findTab();
    if (!tab) return status(`Open ${cfg().name} in a tab and log in first.`);
    try {
      await fn(tab);
    } catch (e) {
      status(e.message);
    }
  };

  const waitForLoad = (tabId) => new Promise((resolve, reject) => {
    const done = (fn) => { clearTimeout(timer); chrome.tabs.onUpdated.removeListener(listener); fn(); };
    const listener = (id, info) => { if (id === tabId && info.status === 'complete') done(resolve); };
    const timer = setTimeout(() => done(() => reject(new Error('The page took too long to load.'))), 30000);
    chrome.tabs.onUpdated.addListener(listener);
  });

  const navigate = async (tabId, url) => {
    const loaded = waitForLoad(tabId);
    await chrome.tabs.update(tabId, { url });
    await loaded;
    for (let i = 0; i < 20; i++) {
      try {
        await send(tabId, { cmd: Msg.PING });
        return;
      } catch {
        await sleep(500);
      }
    }
    throw new Error('The extension could not reach the page after it loaded.');
  };

  const saveProfile = (patch) => store.mutate(Key.profile(session.platform), {}, (p) => ({ ...p, ...patch }));

  const mergeItems = async (incoming) => {
    let added = 0;
    await store.mutate(Key.items(session.platform), [], (current) => {
      const byId = new Map(current.map((i) => [i.id, i]));
      for (const it of incoming) if (!byId.has(it.id)) byId.set(it.id, it);
      added = byId.size - current.length;
      return [...byId.values()];
    });
    return added;
  };

  const isTicked = (it, { action, reason }) => (it.tickedFor === reason ? it.ticked : action === Action.REMOVE);

  const link = (label, url) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = label;
    return a;
  };

  const buildTabs = () => {
    $('tabs').replaceChildren(...Object.entries(PLATFORMS).map(([id, p]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.dataset.platform = id;
      b.addEventListener('click', async () => {
        if (session.running) return status('Stop the current run before switching platform.');
        session.platform = id;
        await store.set(Key.lastPlatform, id);
        render();
      });
      return b;
    }));
  };

  const renderTabs = () => {
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', String(b.dataset.platform === session.platform));
  };

  const pageLinks = (p) => {
    const me = normalizeHandle(p.me);
    if (!me && cfg().needsMe) {
      const li = document.createElement('li');
      li.textContent = `Fill in ${cfg().meLabel.toLowerCase()} below to get the links.`;
      return [li];
    }
    return cfg().pages(me).map(([label, url]) => {
      const li = document.createElement('li');
      li.append(link(label, url));
      return li;
    });
  };

  const renderFriendsCount = (p) => {
    const friends = p[HandleList.FRIENDS];
    $('friends-count').textContent = friends.length
      ? `Friends saved: ${friends.length}. Check this looks right before removing anything.`
      : 'No friends list yet. Removing stays locked until there is one, so friends\' posts are never touched by mistake.';
  };

  const renderSetup = async () => {
    const [p, s] = await Promise.all([profile(), settings()]);
    $('how-to').textContent = cfg().howTo;
    $('me-label').textContent = cfg().meLabel;
    $('me').value = p.me;
    $('detect').hidden = !cfg().canDetect;
    $('pages').replaceChildren(...pageLinks(p));
    $('lists').replaceChildren(...cfg().lists.map((list) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.list = list;
      b.textContent = `Capture ${LIST_LABEL[list]}${p[list]?.length ? ` (${p[list].length} saved)` : ''}`;
      b.addEventListener('click', () => captureList(list));
      return b;
    }));
    $('friends').value = p[HandleList.FRIENDS].join('\n');
    renderFriendsCount(p);
    $('file-wrap').hidden = !cfg().file;
    if (cfg().file) {
      $('file-label').textContent = cfg().file.label;
      $('file').accept = cfg().file.accept;
    }
    $('threshold').value = s.threshold;
    $('delay-min').value = s.delayMin;
    $('delay-max').value = s.delayMax;
    $('cap').value = s.caps[session.platform] ?? cfg().cap;
  };

  const cell = (text) => {
    const td = document.createElement('td');
    td.textContent = text;
    return td;
  };

  const renderSummary = async () => {
    const [list, c, run] = await Promise.all([items(), ctx(), store.get(Key.run(session.platform), null)]);
    const counts = { [Action.REMOVE]: 0, [Action.KEEP]: 0, [Action.UNKNOWN]: 0 };
    let ticked = 0;
    let unknownUnticked = 0;
    for (const it of list) {
      const verdict = decide(it, c);
      counts[verdict.action]++;
      if (isTicked(it, verdict)) ticked++;
      else if (verdict.action === Action.UNKNOWN) unknownUnticked++;
    }
    $('summary').textContent = list.length
      ? `${list.length} items: ${counts[Action.REMOVE]} to remove, ${counts[Action.KEEP]} to keep, ${counts[Action.UNKNOWN]} to check yourself. ${ticked} ticked.`
      : 'Nothing scanned yet.';
    const ready = c.me && c.friends.length;
    $('confirm').disabled = session.running || !ready || !ticked;
    $('confirm-hint').textContent = !ready
      ? `Locked: fill in ${cfg().meLabel.toLowerCase()} and capture your friends first.`
      : (ticked ? '' : 'Nothing is ticked.');
    $('tick-unknown').hidden = !unknownUnticked;
    $('tick-unknown').textContent = `Tick all ${unknownUnticked} "Check yourself" items`;
    $('resume').hidden = session.running || !run?.ids?.length;
    $('resume').textContent = `Resume (${run?.ids?.length ?? 0} left)`;
    $('stop').disabled = !session.running;
    for (const id of ['scan', 'file', 'clear', 'detect', 'wipe', 'tick-unknown']) $(id).disabled = session.running;
  };

  const renderRows = async () => {
    const [list, c] = await Promise.all([items(), ctx()]);
    // shortcut: renders the first 500 rows only, add paging if people need to review more by hand
    $('rows').replaceChildren(...list.slice(0, MAX_ROWS).map((it) => {
      const verdict = decide(it, c);
      const { action, reason } = verdict;
      const tr = document.createElement('tr');
      tr.dataset.action = action;
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = isTicked(it, verdict);
      box.disabled = session.running;
      box.setAttribute('aria-label', `Remove ${TYPE_LABEL[it.type].toLowerCase()} on ${it.owner ?? 'unknown'}'s post`);
      box.addEventListener('change', () => setTicked(it.id, box.checked, reason));
      const tdBox = document.createElement('td');
      tdBox.append(box);
      const tdLink = document.createElement('td');
      tdLink.append(link(it.label || it.url, it.url));
      const note = it.note ? ` (last try: ${it.note})` : '';
      tr.append(tdBox, cell(TYPE_LABEL[it.type]), cell(it.owner ?? '?'), cell(it.interactions ?? '?'), cell(`${ACTION_LABEL[action]}: ${reason}${note}`), tdLink);
      return tr;
    }));
    $('more-rows').textContent = list.length > MAX_ROWS ? `Showing the first ${MAX_ROWS} of ${list.length}. The rest follow the same rules.` : '';
    await renderSummary();
  };

  const render = async () => {
    renderTabs();
    await renderSetup();
    await renderRows();
  };

  const setTicked = async (id, ticked, reason) => {
    await store.mutate(Key.items(session.platform), [], (list) => list.map((i) => (i.id === id ? { ...i, ticked, tickedFor: reason } : i)));
    renderSummary();
  };

  const tickAllUnknown = async () => {
    const c = await ctx();
    await store.mutate(Key.items(session.platform), [], (list) => list.map((i) => {
      const { action, reason } = decide(i, c);
      return action === Action.UNKNOWN ? { ...i, ticked: true, tickedFor: reason } : i;
    }));
    renderRows();
  };

  const captureList = (list) => withTab(async (tab) => {
    const c = await ctx();
    if (!c.me) return status(`Fill in ${cfg().meLabel.toLowerCase()} first.`);
    status(`Collecting your ${LIST_LABEL[list]}… keep the ${cfg().name} tab open. Long lists take a few minutes.`);
    const handles = await send(tab.id, { cmd: Msg.CAPTURE_HANDLES, list, ctx: c });
    if (!handles.length) return status(`Found nobody in your ${LIST_LABEL[list]}. Nothing was saved.`);
    const p = await saveProfile({ [list]: handles });
    const followers = p[HandleList.FOLLOWERS] ?? [];
    const following = p[HandleList.FOLLOWING] ?? [];
    const friends = list === HandleList.FRIENDS ? handles : (followers.length && following.length ? friendsFrom(followers, following) : null);
    const saved = friends ? await saveProfile({ [HandleList.FRIENDS]: friends }) : p;
    const count = saved[HandleList.FRIENDS]?.length;
    status(`Saved ${handles.length} from your ${LIST_LABEL[list]}. Compare this with the number on your profile; if it's lower, capture again.${count ? ` Friends: ${count}.` : ''}`);
    await render();
    $('lists').querySelector(`[data-list="${list}"]`)?.focus();
  });

  const scan = () => withTab(async (tab) => {
    const c = await ctx();
    if (!c.me) return status(`Fill in ${cfg().meLabel.toLowerCase()} first.`);
    status('Scanning… this scrolls the page and can take a few minutes. Nothing is removed.');
    const found = await send(tab.id, { cmd: Msg.SCAN, ctx: c });
    const added = await mergeItems(found);
    status(`Scan finished: ${found.length} found, ${added} new.`);
    renderRows();
  });

  const loadFile = async (file) => {
    try {
      const added = await mergeItems(cfg().file.parse(await file.text()));
      status(`Loaded ${file.name}: ${added} new items.`);
    } catch (e) {
      status(e.message);
    }
    $('file').value = '';
    renderRows();
  };

  const startRun = async () => {
    if (session.running) return;
    const [list, c] = await Promise.all([items(), ctx()]);
    const ids = list.filter((it) => isTicked(it, decide(it, c))).map((it) => it.id);
    if (!ids.length) return;
    if (!confirm(`Remove ${ids.length} items from ${cfg().name}? This cannot be undone.`)) return;
    await store.set(Key.run(session.platform), { ids });
    runQueue();
  };

  const advance = (id, removed) => Promise.all([
    store.mutate(Key.run(session.platform), { ids: [] }, (run) => ({ ids: run.ids.filter((x) => x !== id) })),
    removed ? store.mutate(Key.count(session.platform), 0, (n) => n + 1) : null,
  ]);

  const finishItem = (it, outcome) => store.mutate(Key.items(session.platform), [], (list) => (outcome.status === Outcome.REMOVED
    ? list.filter((i) => i.id !== it.id)
    : list.map((i) => (i.id === it.id ? { ...i, note: outcome.reason ?? OUTCOME_LABEL[outcome.status] } : i))));

  const runOne = async (tab, id) => {
    const c = await ctx();
    const current = (await items()).find((i) => i.id === id);
    const verdict = current && decide(current, c);
    if (!current || !isTicked(current, verdict)) {
      await advance(id, false);
      return null;
    }
    const it = { ...current, forced: verdict.action !== Action.REMOVE };
    let outcome;
    try {
      if (it.nav) await navigate(tab.id, it.url);
      outcome = await send(tab.id, { cmd: Msg.REMOVE, item: it, ctx: c });
    } catch (e) {
      outcome = { status: Outcome.FAILED, reason: e.message };
    }
    await advance(id, outcome.status === Outcome.REMOVED);
    await finishItem(it, outcome);
    log(`${OUTCOME_LABEL[outcome.status]}: ${TYPE_LABEL[it.type].toLowerCase()} on ${it.owner ?? '?'}'s post${outcome.reason ? ` (${outcome.reason})` : ''}`);
    return outcome;
  };

  const runQueue = () => {
    if (session.running) return;
    session.running = true;
    return navigator.locks.request(`run:${session.platform}`, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        session.running = false;
        return status('Another Zero Presence tab is already removing on this platform. Use that tab.');
      }
      await withTab(runLoop);
      session.running = false;
      await renderRows();
    });
  };

  const runLoop = async (tab) => {
    session.stopping = false;
    await renderRows();
    let fails = 0;
    try {
      while (!session.stopping) {
        const run = await store.get(Key.run(session.platform), null);
        const id = run?.ids?.[0];
        if (!id) {
          status('Done.');
          break;
        }
        const [s, used] = await Promise.all([settings(), store.get(Key.count(session.platform), 0)]);
        if (used >= (s.caps[session.platform] ?? cfg().cap)) {
          status(`Daily limit reached (${used}). Press Resume tomorrow.`);
          break;
        }
        const outcome = await runOne(tab, id);
        if (!outcome) continue;
        fails = [Outcome.FAILED, Outcome.NOT_FOUND].includes(outcome.status) ? fails + 1 : 0;
        if (fails >= MAX_FAILS) {
          status(`Stopped after ${MAX_FAILS} failures in a row. The site may have changed: press "Copy problem report" and send the result to whoever maintains this extension.`);
          break;
        }
        $('progress').textContent = `${run.ids.length - 1} left · ${await store.get(Key.count(session.platform), 0)} removed today`;
        await renderRows();
        await sleep((s.delayMin + Math.random() * Math.max(0, s.delayMax - s.delayMin)) * 1000);
      }
      if (session.stopping) status('Stopped. Press Resume to continue.');
    } catch (e) {
      status(e.message);
    }
  };

  const diagnose = () => withTab(async (tab) => {
    const report = JSON.stringify(await send(tab.id, { cmd: Msg.DIAGNOSE }), null, 2);
    $('diag').hidden = false;
    $('diag').textContent = report;
    try {
      await navigator.clipboard.writeText(report);
      status('Problem report copied. It holds only counts of page elements and the kind of page, no names or posts.');
    } catch {
      status('Problem report is shown below; copy it from there.');
    }
  });

  const saveSetting = async (change) => {
    await store.mutate(Key.settings, {}, change);
    renderSummary();
  };

  const positive = (el) => Math.max(1, Number.parseInt(el.value, 10) || 1);

  $('me').addEventListener('change', async () => {
    const p = await saveProfile({ me: $('me').value.trim() });
    $('pages').replaceChildren(...pageLinks(p));
    renderRows();
  });
  $('detect').addEventListener('click', () => withTab(async (tab) => {
    const me = await send(tab.id, { cmd: Msg.DETECT_ME });
    await saveProfile({ me });
    status(`Detected: ${me}`);
    render();
  }));
  $('friends').addEventListener('change', async () => {
    renderFriendsCount(await saveProfile({ [HandleList.FRIENDS]: [...new Set($('friends').value.split('\n').map((l) => l.trim()).filter(Boolean))] }));
    renderRows();
  });
  $('scan').addEventListener('click', scan);
  $('file').addEventListener('change', () => $('file').files[0] && loadFile($('file').files[0]));
  $('clear').addEventListener('click', async () => {
    if (session.running || !confirm('Clear the scanned list? Nothing on the site changes.')) return;
    await Promise.all([store.set(Key.items(session.platform), []), store.remove(Key.run(session.platform))]);
    renderRows();
  });
  $('wipe').addEventListener('click', async () => {
    if (session.running || !confirm('Delete everything this extension saved (names, friends lists, scans, emails, checklist) on this computer? Nothing on the sites changes.')) return;
    await store.clear();
    status('All saved data deleted.');
    render();
  });
  $('diagnose').addEventListener('click', diagnose);
  $('tick-unknown').addEventListener('click', tickAllUnknown);
  $('confirm').addEventListener('click', startRun);
  $('resume').addEventListener('click', runQueue);
  $('stop').addEventListener('click', () => { session.stopping = true; status('Stopping after the current item…'); });
  $('threshold').addEventListener('change', () => saveSetting((s) => ({ ...s, threshold: positive($('threshold')) })));
  $('delay-min').addEventListener('change', () => saveSetting((s) => ({ ...s, delayMin: positive($('delay-min')) })));
  $('delay-max').addEventListener('change', () => saveSetting((s) => ({ ...s, delayMax: positive($('delay-max')) })));
  $('cap').addEventListener('change', () => saveSetting((s) => ({ ...s, caps: { ...s.caps, [session.platform]: positive($('cap')) } })));

  (async () => {
    const last = await store.get(Key.lastPlatform, Platform.X);
    if (PLATFORMS[last]) session.platform = last;
    buildTabs();
    render();
  })();
})();
