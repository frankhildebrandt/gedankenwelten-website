import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// Use the browser's vendored Three.js revision for geometry tests.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "three") return next(name, context);
    return { url: new URL("../../public/raum/vendor/three.module.min.js", import.meta.url).href, shortCircuit: true };
  },
});
const { tuerrahmen } = await import("./tuerrahmen.ts");
hooks.deregister();

test("Stuck lässt die Türöffnung und den Platz für das Bild frei", () => {
  const radius = 1.5, hoehe = 5.4;
  for (const art of [0, 1, 2]) {
    for (const gold of [false, true]) {
      const geo = tuerrahmen(2 * radius, hoehe, art, gold);
      const { position, color, normal } = geo.attributes;
      assert.equal(position.count, normal.count);
      let rundeSockelkante = false;
      for (const i of geo.index!.array) {
        const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
        assert.ok(Math.hypot(nx, ny, nz) > .99);
        if (position.getY(i) < .3 && Math.abs(nx) > .2 && nz > .2) rundeSockelkante = true;
      }
      assert.ok(rundeSockelkante, "Die Sockelkante muss in die Vorderseite übergehen");
      assert.equal(position.count, color.count);
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i);
        const abstand = Math.hypot(x, Math.max(0, y - (hoehe - radius)));
        assert.ok(abstand >= radius - 1e-6);
        assert.ok(y >= -1e-6 && y < hoehe + .42);
      }
      geo.dispose();
    }
  }
});

test("Gleiche Rahmen bleiben reproduzierbar und die Zufallstür ist farblich erkennbar", () => {
  const form = (gold: boolean) => tuerrahmen(3, 5.4, 1, gold);
  const a = form(false), b = form(false), c = form(true);
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
  assert.deepEqual(a.attributes.color.array, b.attributes.color.array);
  assert.notDeepEqual(a.attributes.color.array, c.attributes.color.array);
  for (const geo of [a, b, c]) geo.dispose();
});
