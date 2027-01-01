// Draws a floor plan the way a map program does: give it the squares of the floor, it works out walls, grid and shade.
// Plain functions that return SVG text, without anything from Node, so a page in the browser can use the same file.
// It draws nothing but that. Everything that stands in a room is a picture from an art pack (see image()).

export const COLOUR = { paper: "#f6ead0", floor: "#fffaee", ink: "#2f1a0b", soft: "#64401f", shade: "#d3b184", line: "#eadbbd", pick: "#f5c451" };
const WALL = 13, GAP = 7; // two brown lines, with the wall between them

// the same "random" numbers every time, so that a wall never moves between two visits
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const short = v => +v.toFixed(1), key = (x, y) => `${x},${y}`;

// rooms and corridors [x, y, width, height], in squares -> the set of floor squares
export const squares = rects => { const s = new Set(); for ( const [x, y, w, h] of rects ) for ( let i = x; i < x + w; i++ ) for ( let j = y; j < y + h; j++ ) s.add(key(i, j)); return s; };

// the outline of the floor: closed rings of corners, clockwise, straight runs joined
export function outline(floor) {
  const next = new Map();
  for ( const k of floor ) {
    const [x, y] = k.split(",").map(Number);
    if ( !floor.has(key(x, y - 1)) ) next.set(key(x, y) + ">", [x + 1, y]);
    if ( !floor.has(key(x + 1, y)) ) next.set(key(x + 1, y) + "v", [x + 1, y + 1]);
    if ( !floor.has(key(x, y + 1)) ) next.set(key(x + 1, y + 1) + "<", [x, y + 1]);
    if ( !floor.has(key(x - 1, y)) ) next.set(key(x, y + 1) + "^", [x, y]);
  }
  const TURN = { ">": "v>^", v: "<v>", "<": "^<v", "^": ">^<" }, rings = [];
  while ( next.size ) {
    const start = next.keys().next().value, ring = []; let at = start;
    do { const to = next.get(at), dir = at.at(-1), corner = at.slice(0, -1).split(",").map(Number); next.delete(at); const turn = [...TURN[dir]].find(d => next.has(key(...to) + d) || key(...to) + d === start); if ( ring.length === 0 || ring.at(-1)[2] !== dir ) ring.push([...corner, dir]); at = key(...to) + turn; } while ( at !== start );
    if ( ring.length > 1 && ring[0][2] === ring.at(-1)[2] ) ring.shift();
    rings.push(ring.map(([x, y]) => [x, y]));
  }
  return rings;
}

// the same outline a few pixels further out
const grow = (ring, by) => ring.map((p, i) => { const a = ring.at(i - 1), b = ring[(i + 1) % ring.length], out = (from, to) => [Math.sign(to[1] - from[1]) * by, -Math.sign(to[0] - from[0]) * by], before = out(a, p), after = out(p, b); return [p[0] + before[0] + after[0], p[1] + before[1] + after[1]]; });

// a line that isn't quite straight, as from a pen along a ruler
export function wobble(points, rnd, { by = 0.7, every = 14, closed = false } = {}) {
  const out = [];
  for ( let i = 0; i < points.length - (closed ? 0 : 1); i++ ) {
    const a = points[i], b = points[(i + 1) % points.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / every));
    for ( let k = 0; k < n; k++ ) { const t = k / n, off = k ? (rnd() - 0.5) * 2 * by : 0; out.push([a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / long * off, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / long * off]); }
  }
  if ( !closed ) out.push(points.at(-1));
  return out;
}
export const toPath = (points, closed) => "M" + points.map(([x, y]) => `${short(x)} ${short(y)}`).join("L") + (closed ? "Z" : "");

// the outline cut in two: walls that stand, and walls that are only planned (and get dashed). Planned is everything right of and below `from`.
function cut(ring, from) {
  if ( !from ) return [{ planned: false, closed: true, points: ring }];
  const p = [], crosses = (a, b, line) => (a - line) * (b - line) < 0;
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; p.push(a); if ( crosses(a[0], b[0], from[0]) ) p.push([from[0], a[1]]); if ( crosses(a[1], b[1], from[1]) ) p.push([a[0], from[1]]); });
  const n = p.length, planned = i => [0, 1].every(k => (p[i][k] + p[(i + 1) % n][k]) / 2 >= from[k]), first = p.findIndex((_, i) => planned(i) !== planned((i + n - 1) % n));
  if ( first < 0 ) return [{ planned: planned(0), closed: true, points: p }];
  const runs = [];
  for ( let i = 0; i < n; i++ ) { const at = (first + i) % n, last = runs.at(-1), next = p[(at + 1) % n]; if ( last?.planned === planned(at) ) last.points.push(next); else runs.push({ planned: planned(at), closed: false, points: [p[at], next] }); }
  return runs;
}

/**
 * Rooms and corridors as one floor plan.
 * @param rects    [x, y, width, height] in squares
 * @param size     how many pixels a square has
 * @param planned  [x, y] in squares: walls right of and below this point are dashed, because nobody has been there yet
 * @param out      how many pixels the walls stand outside the floor's edge (0 = right on it)
 * @param floor    attributes for the floor, such as fill="#fff"
 */
export function plan(rects, size, { seed = 4, planned, out = 0, floor = `fill="${COLOUR.floor}"`, grid = COLOUR.line, gridWidth = 1.5, ink = COLOUR.ink, gap = COLOUR.paper, shade = COLOUR.shade, more = "" } = {}) {
  const s = squares(rects), rnd = random(seed), rings = outline(s).map(r => grow(r.map(([x, y]) => [x * size, y * size]), out)); let lines = "", stand = "", dashed = "";
  for ( const k of s ) { const [x, y] = k.split(",").map(Number); if ( s.has(key(x + 1, y)) ) lines += `M${short((x + 1) * size)} ${short(y * size)}v${short(size)}`; if ( s.has(key(x, y + 1)) ) lines += `M${short(x * size)} ${short((y + 1) * size)}h${short(size)}`; }
  for ( const ring of rings ) for ( const run of cut(ring, planned && planned.map(v => v * size)) ) { const d = toPath(wobble(run.points, rnd, { closed: run.closed }), run.closed); if ( run.planned ) dashed += d; else stand += d; }
  const wall = (d, colour, width, extra = "") => d && `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}"${extra}${more}></path>`;
  return (stand && `<path d="${stand}" transform="translate(5 6)" fill="none" stroke="${shade}" stroke-width="15" stroke-linejoin="round"${more}></path>`)
    + `<path d="${rings.map(r => toPath(r, true)).join("")}" ${floor}></path>`
    + (grid ? `<path d="${lines}" stroke="${grid}" stroke-width="${gridWidth}"${more}></path>` : "")
    + wall(stand, ink, WALL) + wall(dashed, ink, WALL, ` stroke-dasharray="14 9"`) + wall(stand + dashed, gap, GAP);
}

// a picture from an art pack, placed by its middle. `stretch` lets it be longer than wide; `turn` is in degrees.
export const image = (href, x, y, w, { h = w, turn = 0, stretch = false } = {}) => `<image ${stretch ? `preserveAspectRatio="none" ` : ""}href="${href}" x="${short(x - w / 2)}" y="${short(y - h / 2)}" width="${short(w)}" height="${short(h)}"${turn ? ` transform="rotate(${turn} ${short(x)} ${short(y)})"` : ""}></image>`;

// a short corridor laid over the walls of two rooms, so that both open into it. Its middle is at y; the rooms' walls stand at x1 and x2.
export function corridor(x1, x2, y, width, { planned = false, floor = COLOUR.floor, ink = COLOUR.ink, gap = COLOUR.paper, shade = COLOUR.shade } = {}) {
  const top = y - width / 2, low = y + width / 2, line = (v, colour, w, a, b, extra = "") => `<path d="M${a} ${v}H${b}" stroke="${colour}" stroke-width="${w}"${extra}></path>`, dash = planned ? ` stroke-dasharray="9 7"` : "";
  return (planned ? "" : line(low + 6, shade, 15, x1 + WALL / 2 + 5, x2 - WALL / 2)) + [top, low].map(v => line(v, ink, WALL, x1 + GAP / 2, x2 - GAP / 2, dash) + line(v, gap, GAP, x1, x2)).join("") + `<path d="M${x1 - WALL / 2 - 0.5} ${top + WALL / 2}H${x2 + WALL / 2 + 0.5}V${low - WALL / 2}H${x1 - WALL / 2 - 0.5}Z" fill="${floor}"></path>`;
}
