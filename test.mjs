// Run with node test.mjs, without a server or a browser.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const root = new URL('./', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const assets = new Set();
for (const [, ref] of read('index.html').matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
  if (/^(?:#|https?:|data:|\/\/)/i.test(ref)) continue;
  const url = new URL(ref, root);
  assert(url.href.startsWith(root.href), `Asset outside the project: ${ref}`);
  const file = statSync(url);
  assert(file.isFile() && file.size > 0, `Missing or empty asset: ${ref}`);
  const name = url.pathname.slice(root.pathname.length);
  assets.add(name);
  if (name.endsWith('.js')) new Script(read(name), { filename: name });
}
for (const name of ['intro.js', 'advanced.js', 'kids.js', 'terms.js', 'pitch.js', 'app.js', 'styles.css', 'mark.svg']) {
  assert(assets.has(name), `index.html is missing ${name}`);
}

function array(value, count, where) {
  assert(Array.isArray(value), `${where} must be an array`);
  if (count !== null) assert.equal(value.length, count, where);
}

function point(x, y, where, goal = false) {
  assert(Number.isFinite(y) && y >= 0 && y <= 100, `${where}: invalid y ${y}`);
  // The last shot in the first children's lesson may stop inside the net.
  if (goal && x === 102 && y === 50) return;
  assert(Number.isFinite(x) && x >= 0 && x <= 100, `${where}: invalid x ${x}`);
}

for (const course of ['intro', 'advanced', 'kids']) {
  const window = {};
  const filename = `${course}.js`;
  runInNewContext(read(filename), { window }, { filename });
  const lessons = window[course];
  array(lessons, 12, course);
  const titles = new Set();
  for (const [i, lesson] of lessons.entries()) {
    const where = `${course} #${i + 1}`;
    const text = (s, field) => {
      assert(typeof s === 'string' && s.trim(), `${where} ${field}: text required`);
      if (course === 'kids') assert.doesNotMatch(s, /\p{Script=Han}/u, `${where} ${field}: 漢字を含む表記「${s}」`);
    };
    for (const key of ['title', 'category', 'lead', 'tip', 'question', 'why']) text(lesson[key], key);
    assert(!titles.has(lesson.title), `${where}: duplicate title ${lesson.title}`);
    titles.add(lesson.title);
    for (const key of ['steps', 'balls', 'routes']) array(lesson[key], 3, `${where} ${key}`);
    for (const step of lesson.steps) text(step, 'step');
    array(lesson.options, 2, `${where} options`);
    for (const option of lesson.options) text(option, 'option');
    assert.notEqual(lesson.options[0].trim(), lesson.options[1].trim(), `${where}: duplicate options`);
    assert([0, 1].includes(lesson.correct), `${where}: expected a correct answer index of 0 or 1`);

    array(lesson.players, null, `${where} players`);
    assert(lesson.players.length > 0, `${where}: no players`);
    for (const [j, player] of lesson.players.entries()) {
      const label = `${where} player ${j + 1}`;
      array(player, 8, label);
      text(player[0], 'player label');
      assert([0, 1].includes(player[1]), `${label}: invalid team`);
      for (let n = 2; n < 8; n += 2) point(player[n], player[n + 1], label);
    }
    for (let j = 0; j < 3; j++) {
      const frame = `${where} frame ${j + 1}`;
      const goal = course === 'kids' && i === 0 && j === 2;
      const ball = lesson.balls[j];
      if (ball !== null) {
        array(ball, 2, `${frame} ball`);
        point(ball[0], ball[1], `${frame} ball`, goal);
      }
      array(lesson.routes[j], null, `${frame} routes`);
      for (const route of lesson.routes[j]) {
        array(route, 5, `${frame} route`);
        const [x, y, ex, ey, kind] = route;
        assert(['run', 'pass'].includes(kind), `${frame}: invalid route kind`);
        point(x, y, `${frame} start`);
        point(ex, ey, `${frame} end`, goal && kind === 'pass' && ball?.[0] === ex);
      }
    }
  }
  console.log(`✓ ${course}: ${lessons.length} lessons`);
}
console.log(`✓ All 36 lessons, 108 frames and ${assets.size} local assets passed.`);
