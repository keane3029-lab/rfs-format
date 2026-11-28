#!/usr/bin/env node
'use strict';

// usage: rfs <file.rfs> [more files...]
// exit 0 if every file is valid, 1 if any file fails, 2 on usage error.

const fs = require('fs');
const { parse } = require('./parse');

const files = process.argv.slice(2);
if (files.length === 0) {
  console.log('usage: rfs <file.rfs> [more files...]');
  process.exit(2);
}

let failed = 0;
for (const file of files) {
  const result = parse(fs.readFileSync(file, 'utf8'));
  if (result.ok === true) {
    console.log(`ok    ${file}`);
  } else {
    failed += 1;
    console.log(`fail  ${file}`);
    for (const error of result.errors) console.log(`  - ${error}`);
  }
}

if (failed > 0) process.exit(1);
process.exit(0);
