(() => {
  const Z = (globalThis.Zero ??= {});

  const get = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
  const set = (key, value) => chrome.storage.local.set({ [key]: value });

  let tail = Promise.resolve();
  const mutate = (key, fallback, change) => {
    const step = (async () => {
      try {
        await tail;
      } catch {}
      const next = await change(await get(key, fallback));
      await set(key, next);
      return next;
    })();
    tail = step;
    return step;
  };

  Z.store = { get, set, mutate, remove: (key) => chrome.storage.local.remove(key), clear: () => chrome.storage.local.clear() };
})();
