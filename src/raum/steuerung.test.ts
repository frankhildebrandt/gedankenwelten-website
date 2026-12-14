import assert from "node:assert/strict";
import test from "node:test";
import { Schritte } from "./steuerung.ts";

function fahren(tasten: string[], hz = 60) {
  const schritte = new Schritte();
  const eingabe = new Set(tasten);
  for (let i = 1; i < hz; i++) schritte.schritt(eingabe, 1 / hz);
  return schritte.schritt(eingabe, 1 / hz);
}

test("Diagonalen und doppelte Belegung erhöhen das Tempo nicht", () => {
  const { vor, rechts } = fahren(["KeyW", "ArrowUp", "KeyD"]);
  assert.equal(vor, rechts);
  assert.ok(Math.abs(Math.hypot(vor, rechts) - 2.4) < 1e-6);
  assert.equal(fahren(["KeyW", "KeyS"]).vor, 0);
});

test("Shift verdoppelt das Tempo bei 30 und 144 Hz", () => {
  for (const hz of [30, 144]) {
    assert.ok(Math.abs(fahren(["ArrowLeft", "ShiftRight"], hz).rechts + 4.8) < 1e-6);
  }
});

test("Loslassen bremst weich, Fokusverlust stoppt sofort", () => {
  const schritte = new Schritte();
  const { vor } = schritte.schritt(new Set(["KeyW"]), .2);
  const rest = schritte.schritt(new Set(), .05).vor;
  assert.ok(rest > 0 && rest < vor);
  schritte.stop();
  assert.deepEqual(schritte.schritt(new Set(), .01), { vor: 0, rechts: 0 });
});
