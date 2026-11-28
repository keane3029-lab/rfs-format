'use strict';

// .rfs (RetroFolio Shaders) v1 parser and validator.
// Spec: README.md. Returns { ok, errors, doc } and never throws on bad input.

const MAX_BYTES = 5 * 1024;
const SECTION_ORDER = ['meta', 'uniforms', 'target', 'fragment'];
const META_KEYS = ['name', 'author', 'description'];
const TARGET_KEYS = ['scope', 'blend'];
const RESERVED_UNIFORMS = ['time', 'resolution'];
const KEY_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const NAME_RE = /^[a-z0-9-]{1,40}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const WINDOW_RE = /^window:[a-z0-9-]+$/;
const DECL_RE = /\buniform\s+/;
const MAIN_RE = /void\s+main\s*\(\s*\)/;
const TEXTURE_RE = /\btexture(2D|Cube)?\s*\(/;
const LOOP_RE = /for\s*\([^;]*;\s*[^;]*<\s*(\d+)/g;

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// color: #rrggbb. bool: exactly 0 or 1. float: any other number.
function inferType(value) {
  if (HEX_RE.test(value)) return { type: 'color', value: value };
  if (value === '0' || value === '1') return { type: 'bool', value: Number(value) };
  if (NUMBER_RE.test(value)) return { type: 'float', value: Number(value) };
  return null;
}

function parse(source) {
  const errors = [];
  const text = String(source);
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > MAX_BYTES) errors.push(`file is ${bytes} bytes, max is ${MAX_BYTES}`);

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines[0].trim() !== 'rfs 1') errors.push('line 1 must be "rfs 1"');

  const doc = {
    meta: {},
    uniforms: {},
    target: { scope: 'page', blend: 'overlay' },
    fragment: '',
  };
  const seen = [];
  const fragmentLines = [];
  let section = null;

  for (let i = 1; i < lines.length; i += 1) {
    const raw = lines[i];
    const line = raw.trim();
    const where = `line ${i + 1}`;

    // everything after [fragment] is GLSL, kept verbatim
    if (section === 'fragment') {
      fragmentLines.push(raw);
      continue;
    }

    if (line === '' || line.charAt(0) === '#') continue;

    const header = line.match(/^\[([a-z]+)\]$/);
    if (header !== null) {
      const name = header[1];
      if (SECTION_ORDER.indexOf(name) === -1) {
        errors.push(`${where}: unknown section [${name}]`);
      } else if (seen.indexOf(name) > -1) {
        errors.push(`${where}: section [${name}] appears twice`);
      } else if (seen.length > 0 && SECTION_ORDER.indexOf(name) < SECTION_ORDER.indexOf(seen[seen.length - 1])) {
        errors.push(`${where}: section [${name}] is out of order`);
      }
      seen.push(name);
      section = name;
      continue;
    }

    if (section === null) {
      errors.push(`${where}: content before the first section`);
      continue;
    }

    const kv = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
    if (kv === null) {
      errors.push(`${where}: expected key = value`);
      continue;
    }
    const key = kv[1];
    const value = kv[2].trim();

    if (section === 'meta') {
      if (META_KEYS.indexOf(key) === -1) errors.push(`${where}: unknown meta key "${key}"`);
      else doc.meta[key] = value;
    } else if (section === 'target') {
      if (TARGET_KEYS.indexOf(key) === -1) errors.push(`${where}: unknown target key "${key}"`);
      else doc.target[key] = value;
    } else if (section === 'uniforms') {
      if (KEY_RE.test(key) === false) {
        errors.push(`${where}: bad uniform name "${key}"`);
      } else if (RESERVED_UNIFORMS.indexOf(key) > -1) {
        errors.push(`${where}: "${key}" is a reserved built-in name`);
      } else {
        const typed = inferType(value);
        if (typed === null) errors.push(`${where}: uniform "${key}" has unknown value "${value}"`);
        else doc.uniforms[key] = typed;
      }
    }
  }

  for (const name of SECTION_ORDER) {
    if (seen.indexOf(name) === -1 && name !== 'target') {
      errors.push(`missing section [${name}]`);
    }
  }

  // [meta]
  for (const key of ['name', 'author', 'description']) {
    if (has(doc.meta, key) === false) errors.push(`[meta] is missing ${key}`);
  }
  if (has(doc.meta, 'name') && NAME_RE.test(doc.meta.name) === false) {
    errors.push('[meta] name must be lowercase letters, numbers, dashes, max 40 chars');
  }
  if (has(doc.meta, 'description') && doc.meta.description.length > 120) {
    errors.push('[meta] description max is 120 chars');
  }

  // [target]
  if (doc.target.scope !== 'page' && WINDOW_RE.test(doc.target.scope) === false) {
    errors.push('[target] scope must be page or window:<name>');
  }
  if (doc.target.blend !== 'overlay' && doc.target.blend !== 'replace') {
    errors.push('[target] blend must be overlay or replace');
  }

  // [fragment]
  doc.fragment = fragmentLines.join('\n').trim();
  if (seen.indexOf('fragment') > -1) {
    if (doc.fragment === '') {
      errors.push('[fragment] is empty');
    } else {
      if (MAIN_RE.test(doc.fragment) === false) errors.push('[fragment] must define void main()');
      if (TEXTURE_RE.test(doc.fragment)) errors.push('[fragment] texture sampling is not allowed');
      if (DECL_RE.test(doc.fragment)) errors.push('[fragment] declare uniforms in [uniforms], not in the fragment');
      let loop = LOOP_RE.exec(doc.fragment);
      while (loop !== null) {
        if (Number(loop[1]) > 64) errors.push('[fragment] loops over 64 iterations are not allowed');
        loop = LOOP_RE.exec(doc.fragment);
      }
      LOOP_RE.lastIndex = 0;
    }
  }

  return { ok: errors.length === 0, errors: errors, doc: doc };
}

module.exports = { parse: parse, MAX_BYTES: MAX_BYTES };
