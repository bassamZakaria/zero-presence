(() => {
  const Z = globalThis.Zero;
  const { Platform, HandleList } = Z;

  Z.PLATFORMS = Object.freeze({
    [Platform.X]: {
      name: 'X',
      match: 'https://x.com/*',
      home: 'https://x.com/home',
      meLabel: 'Your X handle',
      needsMe: true,
      canDetect: true,
      lists: [HandleList.FOLLOWERS, HandleList.FOLLOWING],
      pages: (me) => [
        ['Your likes', `https://x.com/${me}/likes`],
        ['Your replies', `https://x.com/${me}/with_replies`],
        ['Your posts tab (for reposts)', `https://x.com/${me}`],
        ['Your followers', `https://x.com/${me}/followers`],
        ['Who you follow', `https://x.com/${me}/following`],
      ],
      file: { label: 'X archive file (data/like.js or data/tweets.js)', accept: '.js', parse: (t) => Z.parseXArchive(t) },
      cap: 300,
      howTo: 'Open one of the pages below in your logged-in X tab, then press Scan this page. The website only loads about your last 3,200 items; for older ones, load files from your X archive (Settings → Your account → Download an archive).',
    },
    [Platform.INSTAGRAM]: {
      name: 'Instagram',
      match: 'https://www.instagram.com/*',
      home: 'https://www.instagram.com/',
      meLabel: 'Your Instagram username',
      needsMe: false,
      canDetect: true,
      lists: [HandleList.FOLLOWERS, HandleList.FOLLOWING],
      pages: () => [
        ['Your comments (delete these by hand: Select → tick → Delete)', 'https://www.instagram.com/your_activity/interactions/comments'],
      ],
      file: null,
      cap: 150,
      howTo: 'With any Instagram page open and logged in, Scan loads all your likes. Followers and following are loaded the same way. Comments cannot be removed automatically yet; use the link below.',
    },
    [Platform.TIKTOK]: {
      name: 'TikTok',
      match: 'https://www.tiktok.com/*',
      home: 'https://www.tiktok.com/',
      meLabel: 'Your TikTok username',
      needsMe: true,
      canDetect: true,
      lists: [HandleList.FOLLOWERS, HandleList.FOLLOWING],
      pages: (me) => [['Your profile (open the Liked or Reposts tab, or the Followers / Following list)', `https://www.tiktok.com/@${me}`]],
      file: { label: 'TikTok data file (JSON, for comments)', accept: '.json', parse: (t) => Z.parseTikTokExport(t) },
      cap: 150,
      howTo: 'On your profile, open the Liked or Reposts tab and press Scan this page. For followers, open the Followers list on your profile and press its capture button, then the same for Following. For comments, request your data (Settings → Privacy → Download your data, JSON format) and load the file.',
    },
    [Platform.FACEBOOK]: {
      name: 'Facebook',
      match: 'https://www.facebook.com/*',
      home: 'https://www.facebook.com/',
      meLabel: 'Your Facebook name (exactly as shown on your profile)',
      needsMe: false,
      canDetect: false,
      lists: [HandleList.FRIENDS],
      pages: () => [
        ['Your Activity Log (pick a filter: Comments, Likes and reactions, or Shares)', 'https://www.facebook.com/me/allactivity'],
        ['Your friends list', 'https://www.facebook.com/me/friends'],
      ],
      file: null,
      cap: 80,
      howTo: 'Open your friends list and capture it. Then open the Activity Log, pick one filter, and press Scan this page. Facebook does not show how many likes your comments got, so comments and shares are listed as "check yourself": tick the ones you want gone.',
    },
  });
})();
