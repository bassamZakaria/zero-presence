const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../src/enums.js');
require('../src/parsers.js');

const { parseXArchive, parseTikTokExport, ItemType, Platform } = Z;

const ytd = (name, rows) => `window.YTD.${name}.part0 = ${JSON.stringify(rows)}`;

test('X like.js becomes like items whose owner is resolved on the page later', () => {
  const items = parseXArchive(ytd('like', [{ like: { tweetId: '111', fullText: 'hello' } }]));
  assert.deepEqual(items, [{
    id: 'x-like-111', platform: Platform.X, type: ItemType.LIKE, owner: null, interactions: null,
    url: 'https://x.com/i/status/111', label: 'hello', nav: true,
  }]);
});

test('X tweets.js yields replies and reposts but skips my original posts', () => {
  const items = parseXArchive(ytd('tweets', [
    { tweet: { id_str: '1', full_text: '@bob nice', in_reply_to_screen_name: 'bob', favorite_count: '2', retweet_count: '1' } },
    { tweet: { id_str: '2', full_text: 'RT @carol: wow', favorite_count: '0', retweet_count: '50' } },
    { tweet: { id_str: '3', full_text: 'my own post', favorite_count: '0', retweet_count: '0' } },
    { tweet: { id_str: '4', full_text: '@eve hi', in_reply_to_screen_name: 'eve' } },
  ]));
  assert.deepEqual(items.map((i) => [i.type, i.owner, i.interactions]), [
    [ItemType.COMMENT, 'bob', 3],
    [ItemType.REPOST, 'carol', 0],
    [ItemType.COMMENT, 'eve', null],
  ]);
});

test('X parser rejects files it does not recognise', () => {
  assert.throws(() => parseXArchive('{"not":"an archive"}'), /not recognised/);
  assert.throws(() => parseXArchive(ytd('like', [{ something: 1 }])), /not recognised/);
});

test('TikTok export comments are found wherever they sit in the file', () => {
  const file = { Comment: { Comments: { CommentsList: [
    { date: '2024-01-01', comment: 'lol', url: 'https://www.tiktok.com/@dana/video/42' },
    { Date: '2024-01-02', Comment: 'ok', Link: 'https://www.tiktokv.com/share/video/43/' },
  ] } } };
  const items = parseTikTokExport(JSON.stringify(file));
  assert.deepEqual(items.map((i) => [i.type, i.owner, i.url, i.nav]), [
    [ItemType.COMMENT, 'dana', 'https://www.tiktok.com/@dana/video/42', true],
    [ItemType.COMMENT, null, 'https://www.tiktokv.com/share/video/43/', true],
  ]);
  assert.equal(items[0].label, 'lol');
});

test('TikTok parser rejects files with no commented video links', () => {
  assert.throws(() => parseTikTokExport('{"Profile":{}}'), /not recognised/);
  assert.throws(() => parseTikTokExport('not json'), /not recognised/);
});

test('parseCount reads counts as the sites print them', () => {
  const { parseCount } = Z;
  assert.equal(parseCount('12 Likes. Like'), 12);
  assert.equal(parseCount('1,234'), 1234);
  assert.equal(parseCount('1.2K'), 1200);
  assert.equal(parseCount('3M'), 3000000);
  assert.equal(parseCount('Like'), null);
  assert.equal(parseCount('5 Months ago'), 5);
  assert.equal(parseCount(undefined), null);
});

test('fbOwner finds whose post a Facebook activity line is about', () => {
  const { fbOwner } = Z;
  const me = 'Me Myself';
  assert.equal(fbOwner('You commented on John Smith\'s post.', me), 'John Smith');
  assert.equal(fbOwner('You reacted to his own comment on John\'s post.', me), 'John');
  assert.equal(fbOwner('You liked a photo in John\'s album.', me), 'John');
  assert.equal(fbOwner('You liked Jane Doe\'s comment on Chris\' post.', me), 'Chris');
  assert.equal(fbOwner('You replied to Jane\'s comment on John’s post.', me), 'John');
  assert.equal(fbOwner('You shared National Geographic\'s video.', me), 'National Geographic');
  assert.equal(fbOwner('You commented on سارة\'s post.', me), 'سارة');
});

test('fbOwner treats your own and his/her own posts as yours', () => {
  const { fbOwner } = Z;
  assert.equal(fbOwner('You commented on your own post.', 'Me'), 'Me');
  assert.equal(fbOwner('You replied to Jane\'s comment on your post.', 'Me'), 'Me');
  assert.equal(fbOwner('Me commented on his own post.', 'Me'), 'Me');
});

test('fbOwner returns null when it cannot tell', () => {
  assert.equal(Z.fbOwner('You reacted to a post.', 'Me'), null);
});
