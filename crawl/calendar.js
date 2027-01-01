// The crawl calendar draws itself: this reads facts.json and turns it into a row of rooms for every crawler, the months
// and the status window. floorplan.js draws walls and floors. Whatever stands in a room is a picture from art/ (art.html
// says who made them); nothing else is drawn here but boxes and letters.
import { plan, corridor, image, wobble, toPath, random, COLOUR } from "./floorplan.js";

const { ink: INK, soft: SOFT } = COLOUR;

// ------------------------------------------------------------------ dates and words
// A date like "2027-01-02" is a plain day. new Date() would make it January 1 in America, so it's only ever taken apart.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const split = date => date.split("-").map(Number);
const day = date => split(date)[2];
const month = date => MONTHS[split(date)[1] - 1];
const shortDate = date => `${month(date).slice(0, 3)} ${day(date)}`;
const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
const isOver = ({ date }) => date < today;

const number = n => n.toLocaleString("en-US");
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
const list = l => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`;

// Names, notes and gear were typed in by people: everything out of the facts goes through here, so it lands on the page as text
const safe = t => String(t ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);

// ------------------------------------------------------------------ the facts, sorted out for drawing
// dates in lines, so many to a line, and a new month on a new line
const lineUp = (dates, across) => dates.reduce((lines, p) => {
  const last = lines.at(-1);
  if ( last && last.length < across && month(last[0].date) === month(p.date) ) last.push(p);
  else lines.push([p]);
  return lines;
}, []);

function read(facts) {
  const played = facts.sessions.slice(-3); // these get rooms
  // and these get squares in one, with space for two lines of five. An evening that's over, but not in the facts yet, gets none
  const soon = lineUp(facts.planned.filter(p => !isOver(p)), 5).slice(0, 2).flat();
  const names = [...new Set(soon.map(p => month(p.date)))];
  const ahead = names.length > 1 ? names.map(m => m.slice(0, 3)).join(" / ") : names[0] ?? "";

  // who was there most often comes first, then the higher level, then the alphabet
  const crawlers = facts.crawlers.map(c => ({
    ...c,
    been: facts.sessions.filter(s => c.evenings[s.date]).length,
    plays: soon.some(p => p.crawlers.includes(c.id))
  })).sort((a, b) => b.been - a.been || b.level - a.level || a.name.localeCompare(b.name, "en"));

  // the month of the last evening and every later one that has a date, or the month after when nothing is planned
  const last = played.at(-1).date.slice(0, 7), [y, m] = split(last);
  const later = [...new Set(facts.planned.map(p => p.date.slice(0, 7)))].filter(k => k > last).sort();
  const after = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;

  return { ...facts, crawlers, played, soon, ahead, oneMonth: names.length === 1, months: [last, ...(later.length ? later : [after])] };
}

// What a crawler did on one evening: a symbol, and a word or two. What counts most comes first, a small room only shows three.
const SYMBOL = { // picture, width, turned by
  joined: ["silohoutte-1x1", 25],
  damage: ["sword-1x1", 27, 45],
  nat20: ["star-2x2", 21],
  nat1: ["crack-1x1", 27],
  down: ["goopblood-2x2", 21],
  lost: ["shield-1x1", 26],
  firstAid: ["staff-1x1", 25],
  items: ["bow-1x1", 31],
  gold: ["blackdot-1x1", 26]
};
function deeds(e, narrow = false) {
  const did = [], short = (n, of, sign) => `${+(n / of).toFixed(1)}${sign}`;
  if ( e.joined ) did.push(["joined", "joined"]);
  if ( e.damage ) did.push(["damage", `${e.damage} ${narrow && e.damage > 99 ? "dmg" : "damage"}`]);
  if ( e.nat20 ) did.push(["nat20", e.nat20 === 1 ? "a nat 20" : `${e.nat20} nat 20s`]);
  if ( e.nat1 ) did.push(["nat1", e.nat1 === 1 ? "a nat 1" : `${e.nat1} nat 1s`]);
  if ( e.down ) did.push(["down", "0 HP"]);
  else if ( e.lost ) did.push(["lost", `-${e.lost} HP`]);
  if ( e.firstAid ) did.push(["firstAid", "First Aid"]);
  if ( e.items ) did.push(["items", many(e.items, "item")]);
  if ( e.gold ) did.push(["gold", `${e.gold > 999999 ? short(e.gold, 1e6, "M") : narrow && e.gold > 999 ? short(e.gold, 1000, "k") : number(e.gold)} gold`]);
  if ( !did.length || (e.joined && did.length === 1 && e.rolls) ) did.push(["", many(e.rolls ?? 0, "roll")]);
  return did;
}

// ------------------------------------------------------------------ pieces of the map
// A piece is a set of layers, drawn in this order: ground (walls, floor), pics (they get the brown ink), light (yellow over
// a day), words. Whatever belongs to a crawler carries their id in data-for, and pick() at the end turns it on.
const LAYERS = ["ground", "pics", "light", "words"];
const join = pieces => Object.fromEntries(LAYERS.map(k => [k, pieces.map(p => p[k] ?? "").join("")]));
const move = (piece, x, y) => Object.fromEntries(Object.entries(piece).map(([k, v]) => [k, v && `<g transform="translate(${x} ${y})">${v}</g>`]));
const svg = (cls, [w, h], p) => `<svg class="${cls}" aria-hidden="true" viewBox="0 0 ${w} ${h}">${p.ground ?? ""}<g filter="url(#brown)">${p.pics ?? ""}</g>${p.light ?? ""}${p.words ?? ""}</svg>`;

// a letter is half as wide as it's high. Words that would get wider than `most` are pressed together
const width = (words, size) => String(words).length * size / 2;
const text = (x, y, words, { size = 16, fill = INK, middle = false, most = Infinity } = {}) =>
  `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}" fill="${fill}"${middle ? ` text-anchor="middle"` : ""}${width(words, size) > most ? ` textLength="${most}" lengthAdjust="spacingAndGlyphs"` : ""}>${safe(words)}</text>`;
const pic = (symbol, x, y, w, more) => image(`art/flat/${symbol}.png`, x, y, w, more);
const gate = (x, y, w, turn = 90) => pic("porticullis-1x1", x, y, w, { turn });
const floorOf = c => `class="floor" data-for="${safe(c.id)}"`;

// the pictures are black and white: black becomes the ink of the map, white stays
const BROWN = `<svg class="ink" aria-hidden="true" width="0" height="0"><filter id="brown" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
<feColorMatrix values=".761 0 0 0 .239  0 .839 0 0 .141  0 0 .863 0 .071  0 0 0 1 0"></feColorMatrix></filter>
<filter id="night" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix values=".816 0 0 0 .184  0 .878 0 0 .102  0 0 .890 0 .043  0 0 0 1 0"></feColorMatrix></filter></svg>`;

// The title is set like the one on the book's cover: every line as wide as the others, and no letter cut quite straight.
// The numbers say how wide a line is in its own letter size. TIGHT has the pairs of letters that move closer together.
const TITLE = [["DUNGEON", 4.47], ["CRAWLER", 4.2], ["WORLD: EARTH", 6.46]], TIGHT = { RA: 5, AW: 5, RT: 2, WO: 2, EA: 2 };
const title = () => `<h1 aria-label="Dungeon Crawler World: Earth">${TITLE.map(([line, em]) => `<span aria-hidden="true" style="--em: ${em}">${[...line].map((c, i) => `<i style="--tight: ${TIGHT[c + line[i + 1]] ?? 0}">${c}</i>`).join("")}</span>`).join("")}</h1>`;

// The title and the print are a room of their own, as wide as the page. Its upper right corner is left out: that's where the
// link is. Should the print be missing, the title stands there alone.
function header() {
  const walls = (cls, w, h) => `<svg class="walls ${cls}" aria-hidden="true" viewBox="0 0 ${w * 20} ${h * 20}" preserveAspectRatio="none">${plan([[0, 0, w, h]], 20, { seed: 2, floor: `fill="${INK}"`, grid: "", more: ` vector-effect="non-scaling-stroke"` })}</svg>`;
  const line = toPath(wobble([[-20, 0], [0, 0], [0, 52], [104, 52], [104, 72]], random(3))), { paper, shade } = COLOUR;
  const corner = [["M0 -10H118V52H0Z", paper, "none", 0], ["M5 6V52", "none", shade, 15], [line, "none", INK, 13], [line, "none", paper, 7]];
  return `<header class="start">${walls("tee", 62, 12)}${walls("box", 26, 12)}${title()}<img src="art/entrance.webp" alt="The entrance to the dungeon, in the snow at night" onerror="this.remove()">
<svg class="corner" aria-hidden="true">${corner.map(([d, fill, stroke, w]) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"></path>`).join("")}</svg><a class="art" href="art.html">Art assets</a></header>`;
}

// the better the level, the better the rug: plain, round from 2, with fringes from 4
function rug(level, x, y, w, long) {
  if ( level > 3 ) return pic("rug4-2x2", x, y, w, { h: long, stretch: true }); // longer, because of the line inside it
  if ( level > 1 ) return pic("rug3-2x2", x, y, w, { turn: 150 });              // turned until its specks are clear of the words
  return pic("rug2-2x2", x, y, w);
}

// an evening somebody was there: the rug with the level, then what they did
const BIG = { rug: 66, long: 71, gap: 19, lines: 3, line: 25, column: 122 };
const SMALL = { rug: 54, long: 70, gap: 14, lines: 8, line: 23, column: 0 };
function evening(e, x, y, h, size, most) {
  const did = deeds(e, size === SMALL && most < 4).slice(0, most), rows = Math.min(size.lines, did.length);
  const cx = x + size.rug / 2 + 11, cy = y + h / 2;
  const at = i => [x + size.rug + size.gap + Math.floor(i / size.lines) * size.column, cy + (i % size.lines - (rows - 1) / 2) * size.line];
  return {
    pics: rug(e.level, cx, cy, size.rug, size.long) + did.map(([k], i) => {
      if ( !k ) return "";
      const [symbol, w, turn] = SYMBOL[k], [left, middle] = at(i);
      return pic(symbol, left + 11, middle, w, { turn });
    }).join(""),
    words: text(cx, cy - 8, "LV", { middle: true, fill: SOFT }) + text(cx, cy + 20.5, e.level, { size: 32, middle: true })
      + did.map(([, words], i) => text(at(i)[0] + 26, at(i)[1] + 6, words)).join("")
  };
}

// the dates to come: a square for each, with a rug on it where this crawler plays
function squares(soon, c, [x, y, w, h], across, apart) {
  const tile = 36, lines = lineUp(soon, across), mine = p => p.crawlers.includes(c.id);
  const spots = lines.flatMap((line, j) => line.map((p, i) => ({
    p,
    x: x + w / 2 + (i - (across - 1) / 2) * apart,
    y: y + h / 2 + (j - (lines.length - 1) / 2) * tile
  })));
  return {
    pics: spots.filter(s => mine(s.p)).map(s => pic("rug4-1x1", s.x, s.y, tile)).join(""),
    words: spots.map(s => text(s.x, s.y + 6, day(s.p.date), { middle: true, fill: mine(s.p) ? INK : SOFT })).join("")
  };
}

// ------------------------------------------------------------------ the months
const DAY = 50, TOP = 90; // how wide a day is, and where the days begin under the month's name
function shape(ym) {
  const [y, m] = split(ym), first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { year: y, name: MONTHS[m - 1], first, days, weeks: Math.ceil((first + days) / 7) };
}

function calendar({ sessions, planned, crawlers }, ym, x, cls) {
  const { year, name, first, days, weeks } = shape(ym), inMonth = l => l.filter(s => s.date.startsWith(ym));
  const was = inMonth(sessions), will = inMonth(planned), on = [...was, ...will], isOn = d => on.some(s => day(s.date) === d);
  const at = d => [x + ((first + d - 1) % 7 + 0.5) * DAY, TOP + (Math.floor((first + d - 1) / 7) + 0.5) * DAY];
  const who = s => crawlers.filter(c => s.crawlers ? s.crawlers.includes(c.id) : c.evenings[s.date]).map(c => safe(c.id)).join(" ");

  const rooms = []; // every week is a row of squares
  for ( let d = 1; d <= days; ) {
    const cell = first + d - 1, col = cell % 7, n = Math.min(7 - col, days - d + 1);
    rooms.push([col, Math.floor(cell / 7), n, 1]);
    d += n;
  }

  // the open seats stand beside the last week when it's short enough, otherwise below it
  const open = will.filter(s => s.open && !isOver(s)), which = open.map(s => day(s.date)), last = (first + days - 1) % 7 + 1;
  const how = open.length > 1 ? "seats" : open[0]?.open > 1 ? `${open[0].open} seats` : "one seat";
  const seats = open.length > 3 ? `seats open: ${which.join(", ")}` : open.length ? `${how} open on the ${list(which.map(nth))}` : "";
  const beside = last < 4 && x + last * DAY + 20 + seats.length * 8 < 378, end = TOP + weeks * DAY;

  return svg(`month ${cls}`, [378, end + (seats && !beside ? 40 : 20)], {
    ground: `<g transform="translate(${x} ${TOP})">${plan(rooms, DAY, { planned: !was.length && [-1, -1], out: 5, grid: "#d9c49c", gridWidth: 2 })}</g>`,
    pics: on.map(s => pic("rug4-1x1", ...at(day(s.date)), DAY * 0.94)).join(""),
    light: on.map(s => {
      const [cx, cy] = at(day(s.date));
      return `<rect class="day" data-for="${who(s)}" x="${cx - 23}" y="${cy - 23}" width="46" height="46"></rect>`;
    }).join(""),
    words: text(x, TOP - 46, name, { size: 48 }) + text(x + width(name, 48) + 14, TOP - 46, year, { size: 32, fill: SOFT })
      + [..."SMTWTFS"].map((w, i) => text(x + (i + 0.5) * DAY, TOP - 14, w, { middle: true, fill: SOFT })).join("")
      + Array.from({ length: days }, (_, i) => i + 1).map(d => text(at(d)[0], at(d)[1] + 11, d, { middle: true, size: 32, fill: isOn(d) ? INK : SOFT })).join("")
      + (seats && (beside ? text(x + last * DAY + 20, end - DAY / 2 + 6, seats, { fill: SOFT }) : text(x, end + 30, seats, { fill: SOFT })))
  });
}

// from a month into the window, and out of it into the next month
const way = (cls, from, to, planned) => svg(`way ${cls}`, [64, 60], { ground: corridor(from, to, 30, 30, { planned }), pics: gate((from + to) / 2, 30, 45) });

// ------------------------------------------------------------------ computer: a line of rooms for every crawler
const U = 30, STEP = 4;                         // pixels in a square, and squares from one row to the next
const EVENINGS = [[5, 7], [13, 7], [21, 11]];   // where a room starts and how wide it is, in squares
const DATES = [33, 7];                          // the same for the dates to come

function wideRows({ sessions, played, soon, ahead, oneMonth, crawlers }) {
  const spots = EVENINGS.slice(-played.length);

  const row = (c, i) => {
    const y = i * STEP, middle = (y + 1.5) * U, long = c.name.length > 8; // a long name is written small
    const stops = played.map((s, k) => ({ e: c.evenings[s.date], spot: spots[k] })).filter(s => s.e && !s.e.noCrawler);
    if ( c.plays ) stops.push({ spot: DATES });
    const rooms = stops.map(({ spot: [x, w] }) => [x, y, w, 3]);
    const pieces = [{ words: text(0, middle + (long ? -4 : 1), c.name, { size: long ? 16 : 32, most: 136 }) + text(0, middle + (long ? 19 : 25), many(c.been, "session"), { fill: SOFT }) }];

    played.forEach((s, k) => {
      if ( c.evenings[s.date]?.noCrawler ) pieces.push({ words: text(spots[k][0] * U + 10, middle + 6, "no crawler yet", { fill: SOFT }) });
    });

    // a corridor leads from one room to the next. A long one is an evening they missed
    stops.slice(1).forEach(({ spot: [to] }, k) => {
      const from = stops[k].spot[0] + stops[k].spot[1];
      rooms.push([from, y + 1, to - from, 1]);
      pieces.push({ pics: gate((to - 0.5) * U, middle, 45) });
    });
    for ( const { e, spot: [x, w] } of stops ) {
      pieces.push(e ? evening(e, x * U, y * U, 3 * U, BIG, w > 7 ? 6 : 3) : squares(soon, c, [x, y, w, 3].map(v => v * U), 5, 38.5));
    }
    return { ...join(pieces), ground: plan(rooms, U, { seed: i + 5, planned: [DATES[0] - 0.5, -1], floor: floorOf(c) }) };
  };

  const head = (x, words, note) => text(x * U, -21, words, { size: 32 }) + (note ? text(x * U + width(words, 32) + 12, -21, note, { fill: SOFT, most: 240 }) : "");
  const heads = played.map((s, i) => head(spots[i][0], shortDate(s.date), s === sessions.at(-1) ? s.note : ""));
  if ( soon.length ) heads.push(head(DATES[0], ahead, oneMonth ? "who plays" : ""));

  // rows at the end with nothing on the right: that's where the compass goes, small beside one row, big beside two
  const deep = crawlers.length * STEP * U, used = [...crawlers].reverse().findIndex(c => c.evenings[played.at(-1).date] || c.plays);
  const free = used < 0 ? crawlers.length : used;
  const compass = free ? pic("CompassRoughWithLettersAndWhite-1400x1400", 1086, deep - (free > 1 ? 80 : 7), free > 1 ? 270 : 142) : "";
  return svg("rows wide", [1248, deep + 70], join([move(join([{ words: heads.join("") }, ...crawlers.map(row)]), 22, 56), { pics: compass }]));
}

// ------------------------------------------------------------------ phone: two evenings side by side, the third and the dates to come under them
const V = 22;
function block({ played, soon, ahead }, c, i) {
  const [a, b, last] = [played.at(-3), played.at(-2), played.at(-1)];
  const on = s => s && c.evenings[s.date], there = s => on(s) && !on(s).noCrawler && on(s);
  const A = there(a), B = there(b), C = there(last), D = c.plays;
  const LOW = on(a) || on(b) ? 6 : 0, did = C ? deeds(C).length : 0; // with nothing side by side, the rest moves up
  const low = Math.max(did > 3 ? did + 1 : 4, Math.ceil((lineUp(soon, 3).length * 36 + 14) / V));
  const R = { a: [0, 0, 8, 4], b: [9, 0, 8, 4], c: [0, LOW, 9, low], d: [10, LOW, 7, low] };
  const rooms = [A && R.a, B && R.b, C && R.c, D && R.d].filter(Boolean);

  const size = c.name.length > 17 ? 16 : 32, most = 280;
  const pieces = [{ words: text(0, -36, c.name, { size, most }) + text(Math.min(most, width(c.name, size)) + 12, -36, many(c.been, "session"), { fill: SOFT }) }];
  const passage = (x, y, turn, ...corridor) => { rooms.push(...corridor); pieces.push({ pics: gate(x * V, y * V, V * 1.5, turn) }); };
  if ( A && B ) passage(8.5, 1.5, 90, [8, 1, 1, 1]);
  if ( A && !B && C ) passage(7.5, 5.4, 0, [7, 4, 1, 2]);
  if ( A && !B && !C && D ) passage(7.5, 5.4, 0, [7, 4, 1, 4], [8, 7, 2, 1]);
  if ( B && C ) passage(9.5, 5, 0, [9, 4, 1, 4]);
  if ( B && !C && D ) passage(15.5, 5.4, 0, [15, 4, 1, 2]);

  for ( const [s, [x, y, , h], fit] of [[a, R.a, 3], [b, R.b, 3], [last, R.c, 8]] ) {
    if ( !on(s) ) continue; // an evening they missed stays empty, without a date
    pieces.push({ words: text(x * V, y * V - 13, shortDate(s.date)) });
    pieces.push(there(s) ? evening(there(s), x * V, y * V, h * V, SMALL, fit) : { words: text(x * V, (y + 0.8) * V, "no crawler yet", { fill: SOFT }) });
  }
  if ( D ) pieces.push({ words: text((R.d[0] + 0.6) * V, LOW * V - 13, ahead) }, squares(soon, c, R.d.map(v => v * V), 3, 42));

  const ground = plan(rooms, V, { seed: i + 31, planned: D && [R.d[0], LOW], floor: floorOf(c) });
  return svg("rows", [390, (on(last) || D ? LOW + low : LOW && 4) * V + 104], move({ ...join(pieces), ground }, 9, 72));
}

// ------------------------------------------------------------------ the status window
// On a computer it's one room in the shape of a T: the status stands between the months, the lists lie below them.
// What belongs to one crawler lies in a stack with the same thing of all the others, and only the picked one shows: so the
// window is always as high as the longest needs, and nothing below it jumps.
const Q = 13, LINE = 24, SIGN = 9.6; // pixels in a square of its walls, in a line of a list, and in a letter of one

// How many lines words take, `wide` letters to a line. All letters are equally wide, so that can be counted, and the walls
// fit before the fonts are there.
function wrap(words, wide) {
  let lines = 1, x = 0;
  for ( const { length } of words ) {
    if ( x && x + 1 + length > wide ) { lines++; x = 0; }
    x += (x ? 1 : 0) + length;
    while ( x > wide ) { lines++; x -= wide; } // a word longer than a line is broken
  }
  return lines;
}

function statusWindow({ saved, floor, crawlers, months }) {
  const kind = c => `${c.race}, floor ${floor}, ${c.class ?? "no class yet"}`;
  const stack = (cls, piece) => `<div class="stack ${cls}">${crawlers.map(c => `<div data-for="${safe(c.id)}">${piece(c)}</div>`).join("")}</div>`;

  // How high the T has to be, in squares: 96 across, 36 of them for the status. That part is as high as the longest name
  // needs, and never ends beside the months' last week.
  const highest = Math.max(94, ...crawlers.map(c => 28 + 22 * wrap(c.fullName.split(" "), 19) + 28 * wrap(kind(c).split(" "), 31)));
  const weeks = Math.max(...months.slice(0, 2).map(ym => shape(ym).weeks)), up = Math.ceil(Math.max(244 + highest, weeks * DAY + 142) / Q);
  const lines = q => wrap(q.name.split(" "), Math.max(1, Math.floor((240 - Math.max(34, 6 + (q.up ? 18 : 0) + SIGN * String(q.level).length)) / SIGN)));
  const listed = l => l.reduce((n, q) => n + lines(q), 0) || 1;
  const halved = l => { // in two columns: as few lines as both can do with, when no skill is torn apart
    const all = listed(l);
    for ( let high = Math.ceil(all / 2); ; high++ ) {
      let first = 0;
      for ( const q of l ) { if ( first + lines(q) > high ) break; first += lines(q); }
      if ( all - first <= high ) return high;
    }
  };
  const together = q => q.name.length < 26; // a short thing isn't torn apart either. The mark of a new one is two letters wide
  const carried = l => wrap(l.flatMap(q => { const it = `${q.new ? "##" : ""}${q.name},`; return together(q) ? [it] : it.split(" "); }), 41);
  const tallest = Math.max(...crawlers.map(c => Math.max(
    56 + (listed(c.attacks) + listed(c.spells)) * LINE,
    24 + halved(c.skills) * LINE,
    56 + (carried(c.equipped) + carried(c.inventory)) * LINE
  )));
  const down = Math.ceil((tallest + 46) / Q);
  const paint = { seed: 9, floor: `class="pane"`, grid: "", more: ` vector-effect="non-scaling-stroke"` };
  const walls = (cls, w, h, rooms, size) => `<svg class="walls ${cls}" aria-hidden="true" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${plan(rooms, size, paint)}</svg>`;

  const bar = (name, [now, most]) => {
    const full = i => i * Math.max(1, most / 10) < now ? ` class="full"` : "";
    return `<div class="bar ${name.toLowerCase()}"><span class="big">${name}</span><span class="blocks" aria-hidden="true">${Array.from({ length: Math.min(10, most) }, (_, i) => `<i${full(i)}></i>`).join("")}</span><span class="big">${safe(now)}/${safe(most)}</span></div>`;
  };

  // a line for each skill, and the gear one after the other. What's gold went up, or is new, since the last evening
  const since = shortDate(saved), mark = (cls, word) => `<span class="small dim nb"><span aria-hidden="true" class="${cls}"></span>${word} on ${since}</span>`;
  const rows = l => (l.length ? l : [{ name: "none" }]).map(q => `<div class="row small${q.up ? " gold" : ""}"><span>${safe(q.name)}</span><span class="nb">${q.up ? `<span aria-hidden="true" class="tri"></span>` : ""}${safe(q.level)}</span></div>`).join("");
  const things = l => `<p class="small">${(l.length ? l : [{ name: "nothing" }]).map((q, i, all) =>
    `<span class="${[q.new && "gold", together(q) && "nb"].filter(Boolean).join(" ")}">${q.new ? `<span aria-hidden="true" class="new"></span>` : ""}${safe(q.name)}${i < all.length - 1 ? "," : ""}</span>`).join(" ")}</p>`;
  const lists = c => `
<div><h3 class="big gold">ATTACKS</h3>${rows(c.attacks)}<h3 class="big gold">SPELLS</h3>${rows(c.spells)}</div>
<div><div class="row head"><h3 class="big gold">SKILLS</h3>${[c.attacks, c.spells, c.skills].flat().some(q => q.up) ? mark("tri", "up") : ""}</div><div class="two">${rows(c.skills)}</div></div>
<div><div class="row head"><h3 class="big gold">EQUIPPED</h3>${[c.equipped, c.inventory].flat().some(q => q.new) ? mark("new", "new") : ""}</div>${things(c.equipped)}<h3 class="big gold">INVENTORY</h3>${things(c.inventory)}</div>`;

  return `<section class="status" aria-label="Status window" style="--up: ${up * Q - 7}px; --down: ${down * Q - 7}px">
${walls("tee", 96 * Q, (up + down) * Q, [[30, 0, 36, up], [0, up, 96, down]], Q)}${walls("box", 460, 420, [[0, 0, 23, 21]], 20)}
<div class="upper"><div class="title"><span class="big gold">STATUS</span><span class="small">as of ${since}</span></div>
<div class="body">
<div class="who"><div class="level"><span class="big">LEVEL</span>${stack("big", c => safe(c.level))}</div>
${stack("name", c => `<span class="small mp">Crawler #${safe(c.number)}</span><h2 class="big">${safe(c.fullName)}</h2><span class="small">${safe(kind(c))}</span>`)}</div>
${stack("bars", c => bar("HP", c.hp) + bar("MP", c.mana))}
${stack("stats", c => Object.entries(c.stats).map(([name, value]) => `<div class="stat"><span class="big gold">${safe(name)}</span> <span class="big">${safe(value)}</span></div>`).join(""))}
${stack("boxes", c => `<span class="gold">Boxes</span> ${safe(c.boxes)} to open`)}
</div></div>
<div class="lower">${stack("lists", lists)}</div></section>`;
}

// ------------------------------------------------------------------ the same facts for a screen reader, to which the map is only pictures
function tables({ sessions, planned, played, soon, ahead, crawlers, months }) {
  const long = date => `${month(date)} ${day(date)}, ${split(date)[0]}`, cells = (tag, l) => l.map(t => `<${tag}>${safe(t)}</${tag}>`).join("");
  const table = (caption, head, rows) => `<div class="unseen"><table><caption>${safe(caption)}</caption><thead><tr>${cells("th", head)}</tr></thead>
<tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${safe(first)}</th>${cells("td", rest)}</tr>`).join("")}</tbody></table></div>`;
  const names = l => l.map(c => c.name).join(", ");

  const was = sessions.filter(s => s.date.startsWith(months[0])).map(s => [long(s.date), "played", names(crawlers.filter(c => c.evenings[s.date])), ""]);
  const will = planned.map(s => [long(s.date), "planned", names(crawlers.filter(c => s.crawlers.includes(c.id))), s.open && !isOver(s) ? many(s.open, "open seat") : ""]);

  const on = (c, { date }) => {
    const e = c.evenings[date];
    if ( e?.noCrawler ) return "no crawler yet";
    if ( e ) return [`level ${e.level}`, ...deeds(e).map(([, words]) => words)].join(", ");
    return Object.keys(c.evenings).some(d => d < date) ? "missed" : "";
  };
  const did = crawlers.map(c => [c.name, many(c.been, "session"), ...played.map(s => on(c, s)), ...(soon.length ? [soon.filter(p => p.crawlers.includes(c.id)).map(p => shortDate(p.date)).join(", ")] : [])]);

  return {
    dates: table("Sessions", ["Date", "Status", "Who", "Seats"], [...was, ...will]),
    rooms: table("What every crawler did", ["Crawler", "Sessions", ...played.map(s => [shortDate(s.date), s === played.at(-1) && s.note].filter(Boolean).join(", ")), ...(soon.length ? [`Plays in ${ahead}`] : [])], did)
  };
}

// ------------------------------------------------------------------ the page
function draw(facts) {
  const all = read(facts), [first, second, ...more] = all.months, { dates, rooms } = tables(all);
  return `${BROWN}${header()}
${rooms}${wideRows(all)}<div class="narrow">${all.crawlers.map((c, i) => block(all, c, i)).join("")}</div>
<nav class="names" aria-label="Crawlers">${all.crawlers.map(c => `<button type="button" data-for="${safe(c.id)}">${safe(c.name)}</button>`).join("")}</nav>
${dates}<div class="top">${calendar(all, first, 10, "first")}${calendar(all, second, 18, "second")}${statusWindow(all)}${way("l", 20, 45, false)}${way("r", 19, 44, true)}</div>
${more.length ? `<div class="more">${more.map(ym => calendar(all, ym, 10, "")).join("")}</div>` : ""}`;
}

// A click on a name is the only thing that happens here: it turns that crawler's row and days yellow, and the window shows them
const page = document.querySelector("main");
function pick(id) {
  for ( const it of page.querySelectorAll("[data-for]") ) it.classList.toggle("picked", it.dataset.for.split(" ").includes(id));
  for ( const button of page.querySelectorAll(".names button") ) button.setAttribute("aria-pressed", button.dataset.for === id);
}
page.addEventListener("click", e => { const button = e.target.closest(".names button"); if ( button ) pick(button.dataset.for); });

try {
  // no-cache: a browser would keep the file for ten minutes, this way it asks every time whether there's a new one
  const answer = await fetch("facts.json", { cache: "no-cache" });
  if ( !answer.ok ) throw new Error(`facts.json: ${answer.status}`);
  page.innerHTML = draw(await answer.json());
  pick(page.querySelector(".names button").dataset.for);
} catch ( error ) {
  console.error(error);
  page.innerHTML = `<h1 class="sorry">The calendar didn't load</h1><p>Try again in a few minutes.</p>`;
}
