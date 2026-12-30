const test = require("node:test");
const assert = require("node:assert/strict");
const { Colony } = require("./sim.js");

const random = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
const world = (seed = 1, ants = 300) => {
  const c = new Colony({ ants, random: random(seed) });
  c.food.fill(0);
  return c;
};
const total = (g) => g.reduce((a, b) => a + b, 0);
const run = (c, n) => { for (let i = 0; i < n; i++) c.step(); };

test("ants bring food home, and none appears or disappears", () => {
  const c = world();
  c.dropFood(900, 400, 8);
  const start = total(c.food);
  run(c, 4000);
  const carried = c.ants.filter((a) => a.carrying).length;
  assert.ok(c.collected > 200, `only ${c.collected}`);
  assert.equal(total(c.food) + carried + c.collected, start);
});

test("trails help: a colony that smells them collects far more", () => {
  const collect = (evaporation) => {
    let sum = 0;
    for (let s = 1; s <= 3; s++) {
      const c = world(s);
      c.evaporation = evaporation;
      c.dropFood(1000, 250, 8);
      run(c, 3000);
      sum += c.collected;
    }
    return sum;
  };
  assert.ok(collect(0.008) > 1.5 * collect(1));
});

test("trails fade after the food is gone", () => {
  const c = world();
  c.dropFood(800, 400, 2);
  run(c, 3000);
  c.food.fill(0);
  c.ants.forEach((a) => (a.carrying = false));
  run(c, 1500);
  assert.ok(Math.max(...c.trail) < 0.001);
});

test("ants find their way home around a wall", () => {
  for (const shape of ["line", "cup"]) {
    const c = world(4);
    for (let y = 250; y <= 550; y += 4) c.addWall(760, y);
    if (shape === "cup") for (let x = 760; x <= 900; x += 4) { c.addWall(x, 250); c.addWall(x, 550); }
    c.ants.forEach((a) => Object.assign(a, { x: 850, y: 400, carrying: true }));
    c.setAnts(200);
    const home = new Set();
    for (let i = 0; i < 2500; i++) {
      c.step();
      c.ants.forEach((a, k) => { if (!a.carrying) home.add(k); });
    }
    assert.ok(home.size > 190, `${shape}: ${home.size} of 200 got home`);
  }
});

test("ants never stand in a wall or leave the world", () => {
  const c = world(7);
  const r = random(3);
  for (let i = 0; i < 25; i++) c.addWall(r() * 1200, r() * 800, 6);
  c.dropFood(200, 200);
  for (let i = 0; i < 1500; i++) {
    c.step();
    for (const a of c.ants) assert.ok(!c.blocked(a.x, a.y));
  }
});

test("a wall can't be drawn over the nest", () => {
  const c = world();
  c.addWall(c.nest.x, c.nest.y, 20);
  assert.ok(!c.blocked(c.nest.x, c.nest.y));
});
