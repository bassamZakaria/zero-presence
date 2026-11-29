const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../src/enums.js');
require('../src/rules.js');

const { decide, normalizeHandle, friendsFrom } = Z;
const { ItemType, Action, Reason } = Z;

const ctx = { me: 'me', friends: ['pal'], threshold: 5 };
const item = (over) => ({ type: ItemType.LIKE, owner: 'stranger', interactions: 0, ...over });

test('removes a like on a stranger post', () => {
  assert.deepEqual(decide(item(), ctx), { action: Action.REMOVE, reason: Reason.REMOVABLE });
});

test('keeps anything on my own post', () => {
  for (const type of Object.values(ItemType)) {
    assert.equal(decide(item({ type, owner: 'me' }), ctx).action, Action.KEEP);
  }
});

test('keeps anything on a friend post, matching handles loosely', () => {
  assert.deepEqual(decide(item({ owner: '@PAL' }), ctx), { action: Action.KEEP, reason: Reason.FRIEND_POST });
});

test('removes a like even when the post itself is popular', () => {
  assert.equal(decide(item({ interactions: 9999 }), ctx).action, Action.REMOVE);
});

test('keeps a comment that reached the threshold', () => {
  assert.deepEqual(
    decide(item({ type: ItemType.COMMENT, interactions: 5 }), ctx),
    { action: Action.KEEP, reason: Reason.POPULAR },
  );
});

test('removes a comment below the threshold', () => {
  assert.equal(decide(item({ type: ItemType.COMMENT, interactions: 4 }), ctx).action, Action.REMOVE);
});

test('a comment or repost with unreadable interactions is never removed', () => {
  for (const type of [ItemType.COMMENT, ItemType.REPOST]) {
    assert.deepEqual(
      decide(item({ type, interactions: null }), ctx),
      { action: Action.UNKNOWN, reason: Reason.INTERACTIONS_UNKNOWN },
    );
  }
});

test('an unknown owner is never removed', () => {
  assert.deepEqual(decide(item({ owner: null }), ctx), { action: Action.UNKNOWN, reason: Reason.OWNER_UNKNOWN });
  assert.equal(decide(item({ owner: '  ' }), ctx).action, Action.UNKNOWN);
});

test('nothing is removed before my handle and friends list are set up', () => {
  assert.equal(decide(item(), { ...ctx, me: '' }).action, Action.UNKNOWN);
  assert.deepEqual(decide(item(), { ...ctx, friends: [] }), { action: Action.UNKNOWN, reason: Reason.SETUP_INCOMPLETE });
});

test('normalizeHandle trims, lowercases and drops a leading @', () => {
  assert.equal(normalizeHandle('  @Some.One '), 'some.one');
  assert.equal(normalizeHandle(null), '');
});

test('friendsFrom keeps only mutual follows', () => {
  assert.deepEqual(friendsFrom(['@A', 'b', 'c'], ['a', 'C', 'd']).sort(), ['a', 'c']);
});

test('recheck uses what the page shows now, not what the scan saw', () => {
  const { recheck } = Z;
  const scanned = item({ owner: null, interactions: null });
  assert.deepEqual(recheck(scanned, { owner: 'pal' }, ctx), { proceed: false, reason: Reason.FRIEND_POST });
  assert.deepEqual(recheck(scanned, { owner: 'stranger' }, ctx), { proceed: true, reason: Reason.REMOVABLE });
});

test('recheck skips unknowns unless I ticked them myself', () => {
  const { recheck } = Z;
  const comment = item({ type: ItemType.COMMENT, interactions: null });
  assert.equal(recheck(comment, {}, ctx).proceed, false);
  assert.equal(recheck({ ...comment, forced: true }, {}, ctx).proceed, true);
});

test('a tick never overrides a keep the page confirms', () => {
  const { recheck } = Z;
  assert.equal(recheck(item({ owner: null, forced: true }), { owner: 'pal' }, ctx).proceed, false);
  assert.equal(recheck(item({ owner: 'me', forced: true }), {}, ctx).proceed, false);
  assert.equal(recheck(item({ type: ItemType.COMMENT, interactions: 9, forced: true }), {}, ctx).proceed, false);
});

test('recheck trusts the page count over the scanned one, even when the page shows none', () => {
  const { recheck } = Z;
  const comment = item({ type: ItemType.COMMENT, interactions: 0 });
  assert.equal(recheck(comment, { interactions: 7 }, ctx).proceed, false);
  assert.deepEqual(recheck(comment, { interactions: null }, ctx), { proceed: false, reason: Reason.INTERACTIONS_UNKNOWN });
});

test('recheck never proceeds when setup is incomplete, even if ticked', () => {
  assert.equal(Z.recheck(item({ forced: true }), {}, { ...ctx, friends: [] }).proceed, false);
});
