// The colony itself: no drawing and no page, so it can be tested on its own.
//
// Searching ants wander, and follow the food trail when they smell one. Ants that find food head
// home and lay that trail. It evaporates, so routes to finished food fade and busy ones stay strong.
(function (root) {
  "use strict";

  const CELL = 4; // size of a grid square, in world units
  const SPEED = 1.6; // how far an ant walks in one step
  const TURN = 0.35; // sharpest turn per step, in radians
  const JITTER = 0.25; // random wander per step
  const SENSE_DISTANCE = 14;
  const SENSE_ANGLE = 0.55;
  const DEPOSIT = 0.045;
  const TAU = Math.PI * 2;

  const turnTo = (from, to) => {
    const d = (((to - from) % TAU) + TAU) % TAU;
    return d > Math.PI ? d - TAU : d;
  };

  class Colony {
    constructor({ width = 1200, height = 800, ants = 500, evaporation = 0.008, random = Math.random } = {}) {
      this.width = width;
      this.height = height;
      this.cols = width / CELL;
      this.rows = height / CELL;
      this.nest = { x: width / 2, y: height / 2, r: 22 };
      this.random = random;
      this.antCount = ants;
      this.evaporation = evaporation;
      const n = this.cols * this.rows;
      this.trail = new Float32Array(n); // laid by ants carrying food
      this.steps = new Float32Array(n); // faint footprints, only for show
      this.food = new Float32Array(n);
      this.wall = new Uint8Array(n);
      this.reset();
    }

    reset() {
      for (const g of [this.trail, this.steps, this.food, this.wall]) g.fill(0);
      this.collected = 0;
      this.ants = [];
      this.setAnts(this.antCount);
      const far = Math.min(this.width, this.height) / 2;
      for (let i = 0; i < 5; i++) {
        const a = ((i + this.random() * 0.7) / 5) * TAU;
        const d = far * (0.55 + this.random() * 0.35);
        this.dropFood(this.nest.x + Math.cos(a) * d, this.nest.y + Math.sin(a) * d, 8);
      }
    }

    setAnts(n) {
      this.antCount = n;
      while (this.ants.length < n) this.ants.push({ x: this.nest.x, y: this.nest.y, angle: this.random() * TAU, carrying: false, strength: 1, along: 0 });
      this.ants.length = n;
    }

    cell(x, y) {
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      return cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows ? -1 : cy * this.cols + cx;
    }

    /** Calls fn for every grid square within r squares of a point. */
    brush(x, y, r, fn) {
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      for (let j = Math.max(0, cy - r); j <= Math.min(this.rows - 1, cy + r); j++)
        for (let i = Math.max(0, cx - r); i <= Math.min(this.cols - 1, cx + r); i++)
          if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r) fn(j * this.cols + i, i, j);
    }

    dropFood(x, y, r = 5) {
      this.brush(x, y, r, (i) => { if (!this.wall[i]) this.food[i] = Math.min(9, this.food[i] + 3); });
    }

    addWall(x, y, r = 3) {
      const { nest } = this;
      this.brush(x, y, r, (k, i, j) => {
        // Never wall in the nest itself.
        if (Math.hypot((i + 0.5) * CELL - nest.x, (j + 0.5) * CELL - nest.y) < nest.r + 8) return;
        this.wall[k] = 1;
        this.food[k] = this.trail[k] = this.steps[k] = 0;
      });
    }

    erase(x, y, r = 6) {
      this.brush(x, y, r, (k) => { this.wall[k] = this.food[k] = this.trail[k] = this.steps[k] = 0; });
    }

    blocked(x, y) {
      const k = this.cell(x, y);
      return k < 0 || this.wall[k] === 1;
    }

    smell(ant, offset) {
      const a = ant.angle + offset;
      const k = this.cell(ant.x + Math.cos(a) * SENSE_DISTANCE, ant.y + Math.sin(a) * SENSE_DISTANCE);
      return k < 0 || this.wall[k] ? -1 : this.trail[k] + this.food[k] * 10;
    }

    stepAnt(ant) {
      const { nest, random } = this;
      const here = this.cell(ant.x, ant.y);

      // A wall drawn on top of an ant pushes it back to the nest.
      if (here < 0 || this.wall[here]) {
        Object.assign(ant, { x: nest.x, y: nest.y, carrying: false, along: 0 });
        return;
      }

      if (ant.carrying) {
        this.trail[here] = Math.min(1, this.trail[here] + DEPOSIT * ant.strength);
        const home = Math.atan2(nest.y - ant.y, nest.x - ant.x);
        if (!ant.along) ant.angle += Math.max(-TURN, Math.min(TURN, turnTo(ant.angle, home))) + (random() - 0.5) * JITTER * 0.5;
        if (Math.hypot(ant.x - nest.x, ant.y - nest.y) < nest.r) {
          Object.assign(ant, { carrying: false, strength: 1, along: 0, angle: ant.angle + Math.PI });
          this.collected++;
        }
      } else {
        const l = this.smell(ant, -SENSE_ANGLE), c = this.smell(ant, 0), r = this.smell(ant, SENSE_ANGLE);
        if (Math.max(l, c, r) > 0.005 && !(c >= l && c >= r)) ant.angle += l > r ? -TURN : TURN;
        ant.angle += (random() - 0.5) * JITTER;
        this.steps[here] = Math.min(1, this.steps[here] + 0.006);
        if (this.food[here] > 0) {
          this.food[here] = Math.max(0, this.food[here] - 1);
          Object.assign(ant, { carrying: true, strength: 1, along: 0, angle: ant.angle + Math.PI });
        }
      }
      ant.strength = Math.max(0.15, ant.strength - 0.0012);
      this.move(ant);
    }

    move(ant) {
      const { random } = this;
      const free = (a, d = SPEED) => !this.blocked(ant.x + Math.cos(a) * d, ant.y + Math.sin(a) * d);
      if (ant.carrying && ant.along) this.followWall(ant, free);
      if (!free(ant.angle)) {
        if (ant.carrying) {
          // Blocked on the way home: pick a side and feel along the wall.
          ant.along = random() < 0.5 ? 1 : -1;
          ant.start = Math.hypot(ant.x - this.nest.x, ant.y - this.nest.y);
          this.followWall(ant, free);
        }
        if (!free(ant.angle)) {
          ant.angle += Math.PI / 2 + random() * Math.PI;
          return;
        }
      }
      ant.x += Math.cos(ant.angle) * SPEED;
      ant.y += Math.sin(ant.angle) * SPEED;
    }

    /** Keeps the wall on one side. Lets go once the ant is nearer home than where it hit, with a clear way ahead. */
    followWall(ant, free) {
      const { nest } = this;
      const home = Math.atan2(nest.y - ant.y, nest.x - ant.x);
      const nearer = Math.hypot(ant.x - nest.x, ant.y - nest.y) < ant.start - 2;
      if (nearer && free(home) && free(home, CELL * 1.5) && free(home, CELL * 3)) {
        ant.along = 0;
        ant.angle = home;
        return;
      }
      // Try turning toward the wall first, then sweep away from it until something is open.
      for (let k = -4; k <= 12; k++) {
        const a = ant.angle + ant.along * k * 0.26;
        if (free(a) && free(a, CELL * 0.9)) {
          ant.angle = a;
          return;
        }
      }
    }

    step() {
      for (const ant of this.ants) this.stepAnt(ant);
      const keep = 1 - this.evaporation, fade = 1 - this.evaporation * 2;
      for (let i = 0; i < this.trail.length; i++) {
        this.trail[i] *= keep;
        this.steps[i] *= fade;
      }
    }
  }

  Colony.CELL = CELL;
  if (typeof module !== "undefined") module.exports = { Colony };
  else root.Colony = Colony;
})(globalThis);
