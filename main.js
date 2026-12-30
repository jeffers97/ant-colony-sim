// Draws the colony and connects the controls. The ants themselves are in sim.js.
"use strict";

const $ = (id) => document.getElementById(id);
const canvas = $("sim");
const ctx = canvas.getContext("2d");
const { CELL } = Colony;

// A tall world on phones, a wide one on everything else.
const tall = innerHeight > innerWidth;
const colony = new Colony(tall ? { width: 720, height: 800, ants: 300 } : { width: 1400, height: 800, ants: 500 });
const W = colony.width, H = colony.height;
$("ants").value = colony.antCount;

const grid = document.createElement("canvas");
grid.width = colony.cols;
grid.height = colony.rows;
const gridCtx = grid.getContext("2d");
const image = gridCtx.createImageData(colony.cols, colony.rows);

let scale = 1;
function fit() {
  const box = canvas.parentElement.getBoundingClientRect();
  const k = Math.min(box.width / W, box.height / H);
  canvas.style.width = `${W * k}px`;
  canvas.style.height = `${H * k}px`;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * k * dpr);
  canvas.height = Math.round(H * k * dpr);
  scale = canvas.width / W;
  draw();
}

function draw() {
  const px = image.data;
  const { wall, food, trail, steps } = colony;
  for (let i = 0, o = 0; i < wall.length; i++, o += 4) {
    let r = 0, g = 0, b = 0, a = 255;
    if (wall[i]) { r = 126; g = 118; b = 100; }
    else if (food[i] > 0) { const t = Math.min(1, food[i] / 3); r = 190 * t + 40; g = 235; b = 90; }
    else {
      const f = Math.min(1, trail[i] * 1.6), e = Math.min(1, steps[i] * 1.2);
      r = 30 * f + 40 * e; g = 224 * f + 48 * e; b = 105 * f + 40 * e; a = Math.min(255, f * 235 + e * 110);
    }
    px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = a;
  }
  gridCtx.putImageData(image, 0, 0);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(grid, 0, 0, W, H);

  const { nest } = colony;
  const glow = ctx.createRadialGradient(nest.x, nest.y, 2, nest.x, nest.y, nest.r * 2);
  glow.addColorStop(0, "rgba(255,180,84,.9)");
  glow.addColorStop(1, "rgba(255,180,84,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(nest.x - nest.r * 2, nest.y - nest.r * 2, nest.r * 4, nest.r * 4);

  // Each ant is a short line in the direction it is walking.
  for (const carrying of [false, true]) {
    ctx.beginPath();
    for (const a of colony.ants) {
      if (a.carrying !== carrying) continue;
      const dx = Math.cos(a.angle) * 2.4, dy = Math.sin(a.angle) * 2.4;
      ctx.moveTo(a.x - dx, a.y - dy);
      ctx.lineTo(a.x + dx, a.y + dy);
    }
    ctx.strokeStyle = carrying ? "#ffd65c" : "#f0eee2";
    ctx.lineWidth = tall ? 2.6 : 2;
    ctx.stroke();
  }
  $("collected").textContent = colony.collected.toLocaleString("en-US");
}

// --- Drawing with a finger or mouse ---
let last = null;
const at = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
};
function paint(p) {
  const tool = new FormData($("controls")).get("tool");
  const from = last ?? p;
  // Fill in between two pointer positions, so quick strokes leave no gaps.
  const n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (tool === "food" ? 24 : CELL * 2)));
  for (let i = last ? 1 : 0; i <= n; i++) {
    const x = from.x + ((p.x - from.x) * i) / n, y = from.y + ((p.y - from.y) * i) / n;
    if (tool === "food") colony.dropFood(x, y);
    else if (tool === "wall") colony.addWall(x, y);
    else colony.erase(x, y);
  }
  last = p;
  if (paused) draw();
}
canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); last = null; paint(at(e)); });
canvas.addEventListener("pointermove", (e) => { if (last) paint(at(e)); });
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { last = null; });

// --- Controls ---
let paused = false, speed = 2;
function read() {
  colony.setAnts(+$("ants").value);
  speed = +$("speed").value;
  colony.evaporation = $("evap").value / 1000;
  $("v-ants").textContent = $("ants").value;
  $("v-speed").textContent = `${speed}×`;
  $("v-evap").textContent = `${($("evap").value / 10).toFixed(1)}%`;
}
for (const id of ["ants", "speed", "evap"]) $(id).addEventListener("input", read);
$("controls").addEventListener("submit", (e) => e.preventDefault());

function setPaused(on) {
  paused = on;
  $("pause").textContent = on ? "Resume" : "Pause";
}
$("pause").addEventListener("click", () => setPaused(!paused));
$("reset").addEventListener("click", () => { colony.reset(); setPaused(false); draw(); });
$("maze").addEventListener("click", () => {
  // Curved walls between the nest and the food, each at a random angle.
  for (let k = 0; k < 4; k++) {
    const a = ((k + Math.random() * 0.8) / 4) * Math.PI * 2, r = Math.min(W, H) * (0.17 + Math.random() * 0.1);
    for (let t = -0.55; t <= 0.55; t += 0.02) colony.addWall(colony.nest.x + Math.cos(a + t) * r, colony.nest.y + Math.sin(a + t) * r, 2);
  }
  draw();
});

let previous = 0, owed = 0;
function frame(now) {
  // Steps follow the clock, so the ants walk at the same pace on any screen.
  owed = Math.min(owed + (Math.min(now - previous, 100) * 60 * speed) / 1000, speed * 4);
  previous = now;
  if (!paused) {
    for (; owed >= 1; owed--) colony.step();
    draw();
  } else owed = 0;
  requestAnimationFrame(frame);
}

read();
const resized = new ResizeObserver(fit);
resized.observe(canvas.parentElement);
for (let i = 0; i < 400; i++) colony.step(); // open with the ants already out looking
requestAnimationFrame(frame);
