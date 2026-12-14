import assert from "node:assert/strict";
import test from "node:test";
import { richtung, stand } from "./tageszeit.ts";

test("Die Sonne folgt der lokalen Uhr im Sommer und im Winter", () => {
  for (const monat of [5, 11]) {
    const sonne = (stunde: number) => {
      const { H, dek } = stand(new Date(2026, monat, 14, stunde));
      return richtung(H, dek);
    };
    assert.equal(stand(new Date(2026, monat, 14, 12)).H, 0);
    assert.ok(sonne(0).y < 0);
    assert.ok(sonne(10).x > 0 && sonne(14).x < 0);
    assert.ok(sonne(12).y > .75);
  }
});

test("Die Projektion erhält Horizont und Einheitslänge", () => {
  for (const H of [-Math.PI / 2, Math.PI / 2]) {
    const { x, y, z } = richtung(H, 0);
    assert.ok(Math.abs(y) < 1e-10);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-10);
  }
});

test("Der Sonnenstand bewegt sich auch zwischen zwei vollen Minuten", () => {
  const jetzt = new Date(2026, 11, 14, 13, 59, 59);
  const danach = new Date(jetzt.getTime() + 1000);
  assert.ok(Math.abs(stand(danach).H - stand(jetzt).H - 2 * Math.PI / 86400) < 1e-10);
});
