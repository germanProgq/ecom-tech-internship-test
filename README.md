# logstats

A small command line tool that reads a log file (or stdin) line by line and reports
some statistics: the total number of lines, how many were error lines, and the users
with the most errors.

This is a practice task written for an interview exercise at ecom.tech.

## What it does

It streams the input so it can handle large files without loading them into memory. For
each line it counts the line, and if the line is an `ERROR` line with a `user=` field it
adds to that user's error count. The output looks like this:

```
total_lines: 100000
error_lines: 9987
top_users: 535=42, 866=39, 405=37
```

Expected log line format:

```
2026-01-12T14:20:20.366Z ERROR user=535 action=logout
```

## Requirements

Node.js 18 or newer. No dependencies. Docker is optional.

## Usage

Run on a file:

```bash
node bin/logstats.js sample.log
```

Read from stdin with `-`:

```bash
cat sample.log | node bin/logstats.js -
```

Generate a sample log for testing (arguments: output file, number of lines, error rate,
number of distinct users):

```bash
npm run genlog -- sample.log 100000 0.1 1000
```

## With Docker

```bash
docker build -t logstats .

docker run --rm -v "$PWD":/data logstats /data/sample.log

cat sample.log | docker run --rm -i logstats -
```

## Tests

```bash
npm test
```
