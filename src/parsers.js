(() => {
  const Z = globalThis.Zero;
  const { ItemType, Platform } = Z;
  const XArchiveFile = Object.freeze({ LIKE: 'like', TWEETS: 'tweets' });

  const notRecognised = (what) => new Error(`${what} file not recognised. Nothing was loaded.`);
  const count = (v) => (v == null ? null : Number.parseInt(v, 10) || 0);
  const sum = (a, b) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));

  const parseYtd = (text) => {
    const match = /^\s*window\.YTD\.(\w+)\.part\d+\s*=\s*([\s\S]*)$/.exec(text);
    if (!match) throw notRecognised('X archive');
    try {
      return { name: match[1], rows: JSON.parse(match[2]) };
    } catch {
      throw notRecognised('X archive');
    }
  };

  const xItem = (id, type, owner, interactions, label) => ({
    id: `x-${type}-${id}`, platform: Platform.X, type, owner, interactions,
    url: `https://x.com/i/status/${id}`, label: String(label ?? '').slice(0, 140), nav: true,
  });

  const xFromTweet = ({ id_str: id, full_text: text = '', in_reply_to_screen_name: replyTo, favorite_count: likes, retweet_count: reposts }) => {
    const rt = /^RT @(\w+):/.exec(text);
    if (rt) return xItem(id, ItemType.REPOST, rt[1], 0, text);
    if (replyTo) return xItem(id, ItemType.COMMENT, replyTo, sum(count(likes), count(reposts)), text);
    return null;
  };

  const parseXArchive = (text) => {
    const { name, rows } = parseYtd(text);
    if (!Array.isArray(rows)) throw notRecognised('X archive');
    const items = rows.map((row) => {
      if (name === XArchiveFile.LIKE && row?.like?.tweetId) return xItem(row.like.tweetId, ItemType.LIKE, null, null, row.like.fullText);
      if (name === XArchiveFile.TWEETS && row?.tweet?.id_str) return xFromTweet(row.tweet);
      throw notRecognised('X archive');
    });
    return items.filter(Boolean);
  };

  const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) | 0, 7).toString(36);
  const field = (obj, pattern) => Object.entries(obj).find(([k, v]) => pattern.test(k) && typeof v === 'string')?.[1];
  const TIKTOK_VIDEO = /^https:\/\/(www\.|m\.)?tiktokv?\.com\/.*video\/(\d+)/;

  const collectTikTokComments = (node, out) => {
    if (Array.isArray(node)) return node.forEach((n) => collectTikTokComments(n, out));
    if (!node || typeof node !== 'object') return;
    const text = field(node, /^comments?$/i);
    const url = field(node, /^(url|link|video ?link)$/i);
    const video = url && TIKTOK_VIDEO.exec(url);
    if (text && video) {
      out.push({
        id: `tiktok-${ItemType.COMMENT}-${video[2]}-${hash(text)}`, platform: Platform.TIKTOK, type: ItemType.COMMENT,
        owner: /\/@([\w.]+)\/video\//.exec(url)?.[1] ?? null, interactions: null, url,
        label: text.slice(0, 140), text, nav: true,
      });
      return;
    }
    Object.values(node).forEach((n) => collectTikTokComments(n, out));
  };

  const parseTikTokExport = (text) => {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw notRecognised('TikTok data');
    }
    const items = [];
    collectTikTokComments(json, items);
    if (!items.length) throw notRecognised('TikTok data');
    return items;
  };

  const parseCount = (text) => {
    const m = /(\d[\d,]*(?:\.\d+)?)\s*([KkMm](?![a-z]))?/.exec(String(text ?? ''));
    if (!m) return null;
    const n = Number.parseFloat(m[1].replace(/,/g, ''));
    const scale = { k: 1e3, m: 1e6 }[m[2]?.toLowerCase()] ?? 1;
    return Math.round(n * scale);
  };

  const FB_NOUN = '(?:post|photo|video|reel|comment|status|link|story|album|event|life event|note)';
  const FB_POSSESSIVE = new RegExp(`['’]s?\\s+(?:own\\s+)?${FB_NOUN}\\b`, 'gi');
  const FB_YOURS = new RegExp(`\\byour\\s+(?:own\\s+)?${FB_NOUN}\\b`, 'i');
  const FB_THEIR_OWN = new RegExp(`\\b(?:his|her|their)\\s+own\\s+${FB_NOUN}\\b`, 'i');
  const FB_BEFORE = /\b(?:on|to|in|likes|liked|shared|at|from)\s+/gi;
  const FB_STOP = /\b(?:on|in|a|an|the|his|her|their|own|to|of|at|your)\b/i;

  const fbOwner = (text, me) => {
    if (FB_YOURS.test(text)) return me;
    const names = [...text.matchAll(FB_POSSESSIVE)].map((m) => {
      const before = text.slice(0, m.index);
      const keyword = [...before.matchAll(FB_BEFORE)].pop();
      const name = keyword && before.slice(keyword.index + keyword[0].length).trim();
      return name && name.length <= 60 && !FB_STOP.test(name) ? name : null;
    });
    if (names.length) return names.at(-1);
    return FB_THEIR_OWN.test(text) ? me : null;
  };

  Object.assign(Z, { parseXArchive, parseTikTokExport, parseCount, xItem, fbOwner });
})();
