# .rfs (RetroFolio Shaders) spec v1

A `.rfs` file describes one visual effect (CRT scanlines, amber phosphor, glitch, VHS noise, and so on). RetroFolio reads it and runs it as a WebGL overlay on a whole page or on one window.

## File

- extension: `.rfs`
- plain UTF-8 text, LF line endings
- max 5 KB for the whole file (comments and fragment included)
- first line must be: `rfs 1`
- `#` starts a comment, blank lines are ignored

## Sections

Written as `[name]`, in this order:

1. `[meta]`
2. `[uniforms]`
3. `[target]`
4. `[fragment]`

### [meta]

- `name` slug: lowercase letters, numbers, dashes, max 40 chars
- `author` text
- `description` one line, max 120 chars

### [uniforms]

One `key = value` per line. Types:

- `float`  e.g. `0.18`
- `color`  e.g. `#ffb000`
- `bool`   `0` or `1`

The runtime declares every key as a GLSL uniform with prefix `u_`, so do not redeclare them in the fragment (`scanline` becomes `u_scanline`, `tint` becomes `u_tint`). The studio builds sliders and pickers from these lines.

### [target]

- `scope = page` whole site (default)
- `scope = window:<name>` one window, where `<name>` is the window type (for example `window:terminal`, `window:notes`)
- `blend = overlay` drawn on top of content (default)
- `blend = replace` drawn under content, acts as the background

### [fragment]

Everything after this line is GLSL ES 1.00 (WebGL 1). It must define `void main()`.

Built-in uniforms, always available:

- `u_time` float, seconds since load
- `u_resolution` vec2, canvas size in pixels

Use `gl_FragCoord` for pixel position and `gl_FragColor` for output.

Limits:

- no texture sampling from URLs
- no loops over 64 iterations

## Runtime notes

- `page` scope: one fixed full-screen canvas on the site
- `window` scope: one canvas inside the matching window element
- `replace` blend: canvas sits under all content (lower z-index)
- `overlay` blend: canvas sits above all content, pointer events off
- no external requests, so no CSP change is needed

## Example

See `examples/amber-crt.rfs`.
