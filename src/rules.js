(() => {
  const Z = globalThis.Zero;
  const { ItemType, Action, Reason } = Z;

  const normalizeHandle = (h) => String(h ?? '').trim().replace(/^@/, '').toLowerCase();

  const friendsFrom = (followers, following) => {
    const theirs = new Set(followers.map(normalizeHandle));
    return [...new Set(following.map(normalizeHandle))].filter((h) => h && theirs.has(h));
  };

  const verdict = (action, reason) => ({ action, reason });

  const decide = (item, { me, friends, threshold }) => {
    const self = normalizeHandle(me);
    if (!self || !friends?.length) return verdict(Action.UNKNOWN, Reason.SETUP_INCOMPLETE);

    const owner = normalizeHandle(item.owner);
    if (!owner) return verdict(Action.UNKNOWN, Reason.OWNER_UNKNOWN);
    if (owner === self) return verdict(Action.KEEP, Reason.OWN_POST);
    if (friends.some((f) => normalizeHandle(f) === owner)) return verdict(Action.KEEP, Reason.FRIEND_POST);

    if (item.type === ItemType.LIKE) return verdict(Action.REMOVE, Reason.REMOVABLE);
    if (!Number.isFinite(item.interactions)) return verdict(Action.UNKNOWN, Reason.INTERACTIONS_UNKNOWN);
    if (item.interactions >= threshold) return verdict(Action.KEEP, Reason.POPULAR);
    return verdict(Action.REMOVE, Reason.REMOVABLE);
  };

  const OVERRIDABLE = new Set([Reason.OWNER_UNKNOWN, Reason.INTERACTIONS_UNKNOWN]);

  const recheck = (item, facts, ctx) => {
    const now = {
      ...item,
      owner: facts.owner ?? item.owner,
      interactions: 'interactions' in facts ? facts.interactions : item.interactions,
    };
    const { action, reason } = decide(now, ctx);
    return { proceed: action === Action.REMOVE || (Boolean(item.forced) && OVERRIDABLE.has(reason)), reason };
  };

  Object.assign(Z, { normalizeHandle, friendsFrom, decide, recheck });
})();
