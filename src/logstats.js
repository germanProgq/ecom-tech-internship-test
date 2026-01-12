const fs = require('node:fs');

function scan(stream) {
  return new Promise((resolve, reject) => {
    let lineCount = 0;
    let errCount = 0;
    const userMap = new Map();
    let tail = '';
    let done = false;

    function finish(err) {
      if (done) return;
      done = true;
      if (err) reject(err);
      else resolve({ lines: lineCount, errors: errCount, users: userMap });
    }

    function readLine(text, start, end) {
      lineCount++;
      if (start >= end) return;
      if (text.charCodeAt(end - 1) === 13) end--;
      if (start >= end) return;

      const firstSpace = text.indexOf(' ', start);
      if (firstSpace === -1 || firstSpace >= end) return;

      let levelStart = firstSpace + 1;
      while (levelStart < end && text.charCodeAt(levelStart) === 32) levelStart++;
      if (levelStart >= end) return;

      let levelEnd = text.indexOf(' ', levelStart);
      if (levelEnd === -1 || levelEnd > end) levelEnd = end;
      if (levelEnd - levelStart !== 5) return;
      if (!text.startsWith('ERROR', levelStart)) return;

      errCount++;

      let userStart = text.indexOf('user=', levelEnd + 1);
      if (userStart === -1 || userStart >= end) return;
      userStart += 5;
      if (userStart >= end) return;

      let userEnd = text.indexOf(' ', userStart);
      if (userEnd === -1 || userEnd > end) userEnd = end;
      if (userEnd === userStart) return;

      const user = text.slice(userStart, userEnd);
      const prev = userMap.get(user);
      if (prev === undefined) userMap.set(user, 1);
      else userMap.set(user, prev + 1);
    }

    if (!stream.readableEncoding) stream.setEncoding('utf8');

    stream.on('data', chunk => {
      const text = tail ? tail + chunk : chunk;
      let start = 0;
      let nl = text.indexOf('\n', start);
      while (nl !== -1) {
        readLine(text, start, nl);
        start = nl + 1;
        nl = text.indexOf('\n', start);
      }
      tail = start === text.length ? '' : text.slice(start);
    });

    stream.once('end', () => {
      if (tail.length) readLine(tail, 0, tail.length);
      finish();
    });

    stream.once('error', finish);
  });
}

function scanFile(file) {
  const stream = fs.createReadStream(file, { encoding: 'utf8', highWaterMark: 1024 * 1024 });
  return scan(stream);
}

function top(users, max = 3) {
  const best = [];
  for (const [user, count] of users) {
    let spot = 0;
    while (spot < best.length) {
      const item = best[spot];
      if (count > item.count) break;
      if (count === item.count && user < item.user) break;
      spot++;
    }
    if (spot < max) {
      best.splice(spot, 0, { user, count });
      if (best.length > max) best.pop();
    } else if (best.length < max) {
      best.push({ user, count });
    }
  }
  return best;
}

function format(stats, max = 3) {
  const best = top(stats.users, max);
  const list = best.map(item => `${item.user}=${item.count}`).join(', ');
  return `total_lines: ${stats.lines}\nerror_lines: ${stats.errors}\ntop_users: ${list}`;
}

module.exports = { scan, scanFile, top, format };
