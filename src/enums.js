(() => {
  const Z = (globalThis.Zero ??= {});

  Z.Platform = Object.freeze({
    INSTAGRAM: 'instagram',
    TIKTOK: 'tiktok',
    FACEBOOK: 'facebook',
    X: 'x',
  });

  Z.ItemType = Object.freeze({
    LIKE: 'like',
    REPOST: 'repost',
    COMMENT: 'comment',
  });

  Z.Action = Object.freeze({
    REMOVE: 'remove',
    KEEP: 'keep',
    UNKNOWN: 'unknown',
  });

  Z.Reason = Object.freeze({
    SETUP_INCOMPLETE: 'Your handle or friends list is not set up yet',
    OWNER_UNKNOWN: 'Could not tell whose post this is',
    OWN_POST: 'On your own post',
    FRIEND_POST: 'On a friend\'s post',
    POPULAR: 'Has many interactions',
    INTERACTIONS_UNKNOWN: 'Could not read how many interactions it has',
    REMOVABLE: 'Not yours, not a friend\'s, few interactions',
  });

  Z.Msg = Object.freeze({
    PING: 'ping',
    DETECT_ME: 'detect-me',
    CAPTURE_HANDLES: 'capture-handles',
    SCAN: 'scan',
    REMOVE: 'remove',
    DIAGNOSE: 'diagnose',
  });

  Z.Outcome = Object.freeze({
    REMOVED: 'removed',
    SKIPPED: 'skipped',
    NOT_FOUND: 'not-found',
    FAILED: 'failed',
  });

  Z.HandleList = Object.freeze({
    FOLLOWERS: 'followers',
    FOLLOWING: 'following',
    FRIENDS: 'friends',
  });

  if (typeof module !== 'undefined') module.exports = Z;
})();
