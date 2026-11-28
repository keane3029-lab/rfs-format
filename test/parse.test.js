'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { parse, MAX_BYTES } = require('../src/parse');

const example = fs.readFileSync(path.join(__dirname, '..', 'examples', 'amber-crt.rfs'), 'utf8');

test('amber-crt example is valid', () => {
  const result = parse(example);
  assert.deepStrictEqual(result.errors, []);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.doc.meta.name, 'amber-crt');
  assert.strictEqual(result.doc.uniforms.tint.type, 'color');
  assert.strictEqual(result.doc.uniforms.scanline.type, 'float');
  assert.strictEqual(result.doc.target.blend, 'overlay');
});

test('rejects a wrong header', () => {
  assert.strictEqual(parse(example.replace('rfs 1', 'rfs 2')).ok, false);
});

test('rejects files over 5 KB', () => {
  const big = example + 'x'.repeat(MAX_BYTES);
  assert.strictEqual(parse(big).ok, false);
});

test('rejects texture sampling', () => {
  const bad = example.replace('vec3 col = u_tint', 'vec3 col = texture2D(u_tint, uv).rgb');
  assert.strictEqual(parse(bad).ok, false);
});

test('rejects loops over 64 iterations', () => {
  const bad = example.replace('void main() {', 'void main() {\n  for (int i = 0; i < 100; i++) {}');
  assert.strictEqual(parse(bad).ok, false);
});

test('rejects a bad window scope', () => {
  const bad = example.replace('scope = page', 'scope = window:Bad Name');
  assert.strictEqual(parse(bad).ok, false);
});

test('rejects a missing main', () => {
  const bad = example.replace('void main()', 'void mian()');
  assert.strictEqual(parse(bad).ok, false);
});

test('rejects reserved uniform names', () => {
  const bad = example.replace('flicker = 0.03', 'time = 0.03');
  assert.strictEqual(parse(bad).ok, false);
});

test('rejects uniform declarations in the fragment', () => {
  const bad = example.replace('void main()', 'uniform float u_extra;\nvoid main()');
  assert.strictEqual(parse(bad).ok, false);
});
