const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { scan, top, format } = require('../src/logstats');

function stream(text) {
  return Readable.from([text]);
}

test('parses sample input', async () => {
  const input = [
    '2024-12-01T12:00:01Z INFO user=42 action=login',
    '2024-12-01T12:00:03Z ERROR user=17 action=pay',
    '2024-12-01T12:00:05Z INFO user=42 action=view'
  ].join('\n');
  const stats = await scan(stream(input));
  assert.equal(stats.lines, 3);
  assert.equal(stats.errors, 1);
  const topList = top(stats.users, 3);
  assert.deepEqual(topList, [{ user: '17', count: 1 }]);
});

test('counts errors without user id', async () => {
  const input = [
    '2024-12-01T12:00:01Z ERROR action=pay',
    '2024-12-01T12:00:02Z ERROR user=7 action=pay'
  ].join('\n');
  const stats = await scan(stream(input));
  assert.equal(stats.lines, 2);
  assert.equal(stats.errors, 2);
  const topList = top(stats.users, 3);
  assert.deepEqual(topList, [{ user: '7', count: 1 }]);
});

test('handles windows line endings and no trailing newline', async () => {
  const input = '2024-12-01T12:00:01Z ERROR user=1 action=pay\r\n2024-12-01T12:00:02Z INFO user=2 action=login';
  const stats = await scan(stream(input));
  assert.equal(stats.lines, 2);
  assert.equal(stats.errors, 1);
  const topList = top(stats.users, 3);
  assert.deepEqual(topList, [{ user: '1', count: 1 }]);
});

test('top users order is deterministic on ties', () => {
  const userMap = new Map([
    ['b', 2],
    ['a', 2],
    ['c', 1],
    ['d', 3]
  ]);
  const topList = top(userMap, 3);
  assert.deepEqual(topList, [
    { user: 'd', count: 3 },
    { user: 'a', count: 2 },
    { user: 'b', count: 2 }
  ]);
});

test('format output is stable', () => {
  const stats = {
    lines: 2,
    errors: 1,
    users: new Map([['9', 1]])
  };
  const out = format(stats);
  assert.equal(out, 'total_lines: 2\nerror_lines: 1\ntop_users: 9=1');
});
