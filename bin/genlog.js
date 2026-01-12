const fs = require('node:fs');
const usage = 'Usage: node bin/genlog.js <file>|- [lines] [errorRate] [userCount]\n';
let path = null;

function errText(err, file) {
  if (!err || typeof err !== 'object') return String(err);
  if (file) {
    if (err.code === 'ENOENT') return `Output path not found: ${file}`;
    if (err.code === 'EISDIR') return `Output is a directory: ${file}`;
    if (err.code === 'EACCES') return `Output not writable: ${file}`;
  }
  return err.message ? err.message : String(err);
}

function fail(err, file) {
  const msg = errText(err, file);
  process.stderr.write(msg + '\n');
  process.exitCode = 1;
}

process.on('uncaughtException', err => fail(err, path));
process.on('unhandledRejection', err => fail(err, path));
process.stdout.on('error', err => {
  if (err && err.code === 'EPIPE') process.exit(0);
  fail(err, path);
});

function getInt(text, fallback) {
  if (text === undefined) return fallback;
  const value = Number(text);
  if (!Number.isInteger(value)) return null;
  return value;
}

function getNum(text, fallback) {
  if (text === undefined) return fallback;
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return value;
}

async function writeChunk(out, chunk) {
  if (!out.write(chunk)) await waitDrain(out);
}

function waitDrain(out) {
  return new Promise((resolve, reject) => {
    const onDrain = () => {
      out.off('error', onError);
      resolve();
    };
    const onError = err => {
      out.off('drain', onDrain);
      reject(err);
    };
    out.once('drain', onDrain);
    out.once('error', onError);
  });
}

function waitDone(out) {
  return new Promise((resolve, reject) => {
    const onFinish = () => {
      out.off('error', onError);
      resolve();
    };
    const onError = err => {
      out.off('finish', onFinish);
      reject(err);
    };
    out.once('finish', onFinish);
    out.once('error', onError);
  });
}

async function writeLines(out, lineCount, errRate, userCount) {
  const actions = ['login', 'pay', 'view', 'logout', 'signup', 'edit', 'delete'];
  let buf = '';
  let time = Date.now();
  const bufSize = 1 << 20;
  for (let i = 0; i < lineCount; i++) {
    const level = Math.random() < errRate ? 'ERROR' : 'INFO';
    const user = Math.floor(Math.random() * userCount) + 1;
    const action = actions[Math.floor(Math.random() * actions.length)];
    const line = `${new Date(time).toISOString()} ${level} user=${user} action=${action}\n`;
    time += 1000;
    buf += line;
    if (buf.length >= bufSize) {
      await writeChunk(out, buf);
      buf = '';
    }
  }
  if (buf.length) await writeChunk(out, buf);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 1 || args[0] === '-h' || args[0] === '--help') {
    process.stderr.write(usage);
    process.exitCode = 1;
    return;
  }

  const file = args[0];
  path = file;
  const lineCount = getInt(args[1], 100000);
  const errRate = getNum(args[2], 0.1);
  const userCount = getInt(args[3], 1000);

  if (lineCount === null || lineCount < 0) {
    process.stderr.write(usage);
    process.exitCode = 1;
    return;
  }

  if (errRate === null || errRate < 0 || errRate > 1) {
    process.stderr.write(usage);
    process.exitCode = 1;
    return;
  }

  if (userCount === null || userCount < 1) {
    process.stderr.write(usage);
    process.exitCode = 1;
    return;
  }

  const out = file === '-' ? process.stdout : fs.createWriteStream(file, { highWaterMark: 1024 * 1024 });

  try {
    await writeLines(out, lineCount, errRate, userCount);
    if (out !== process.stdout) {
      out.end();
      await waitDone(out);
    }
  } catch (err) {
    fail(err, file);
  }
}

main();
