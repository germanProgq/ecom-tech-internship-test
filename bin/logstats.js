const fs = require('node:fs');
const { scan, format } = require('../src/logstats');

const usage = 'Usage: node bin/logstats.js <file>|-\n';
let path = null;

function errText(err, file) {
  if (!err || typeof err !== 'object') return String(err);
  if (file) {
    if (err.code === 'ENOENT') return `Input not found: ${file}`;
    if (err.code === 'EISDIR') return `Input is a directory: ${file}`;
    if (err.code === 'EACCES') return `Input not readable: ${file}`;
  }
  if (err.code === 'ERR_STREAM_PREMATURE_CLOSE') return 'Input stream closed unexpectedly';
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

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] === '-h' || args[0] === '--help') {
    process.stderr.write(usage);
    process.exitCode = 1;
    return;
  }

  const file = args[0];
  path = file;
  const input = file === '-' ? process.stdin : fs.createReadStream(file, { encoding: 'utf8', highWaterMark: 1024 * 1024 });

  try {
    const stats = await scan(input);
    const out = format(stats);
    process.stdout.write(out + '\n');
  } catch (err) {
    fail(err, file);
  }
}

main();
