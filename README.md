# Ant Colony Sim

Hundreds of simple ants find food and build trails, with nobody in charge.

**[Watch it in your browser](https://jeffers97.github.io/ant-colony-sim/)**. Drop food, draw walls, or press "Add obstacles" and see them find a way around.

## How it works

Each ant follows a few rules and knows nothing about the others:

1. **Wander** away from the nest.
2. **Follow the scent.** An ant smells ahead, to its left and to its right, and turns toward the strongest trail.
3. **Carry food home,** leaving scent on the way. Real desert ants track their own way back like this, by keeping count of distance and direction.
4. **Feel along walls** when the way home is blocked, until there's a clear path.

The scent evaporates. Routes to finished food fade, busy ones get reinforced, and highways appear that no single ant planned.

## Try this

- Move **Scent fades** to its lowest and old routes stay on the map. At its highest, only the freshest ones show.
- Draw a wall across a busy trail and watch the detour form.
- Raise the ants to 2,000.

## The code

No build step and nothing to install: open `index.html`.

- `sim.js` is the colony, with no drawing in it
- `main.js` draws it and handles the controls
- `sim.test.js` checks that no food is lost or invented, that trails really do help, that ants get home around walls, and that they never walk through one

```bash
npm test
```
