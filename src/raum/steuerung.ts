import { Spring } from "slop3.js/animation/spring";

export const richtungen = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]);

export class Schritte {
  private vor = new Spring();
  private rechts = new Spring();

  /** Dampen local velocity so a portal rotation never changes the held direction. */
  schritt(tasten: ReadonlySet<string>, dt: number) {
    const taste = (a: string, b: string) => Number(tasten.has(a) || tasten.has(b));
    const x = taste("KeyD", "ArrowRight") - taste("KeyA", "ArrowLeft");
    const z = taste("KeyW", "ArrowUp") - taste("KeyS", "ArrowDown");
    const tempo = taste("ShiftLeft", "ShiftRight") ? 4.8 : 2.4;
    const faktor = tempo / Math.max(1, Math.hypot(x, z));
    return {
      rechts: this.rechts.step(x * faktor, dt, 6, 1),
      vor: this.vor.step(z * faktor, dt, 6, 1),
    };
  }

  stop() {
    this.vor.snap(0);
    this.rechts.snap(0);
  }
}

type Richtung = { yaw: number; pitch: number };

export class Blick {
  private canvas: HTMLCanvasElement;
  private knopf: HTMLButtonElement;
  private frei = false;

  /** Only a user gesture may acquire the mouse. The browser owns Escape and lock loss. */
  constructor(canvas: HTMLCanvasElement, knopf: HTMLButtonElement, flug: Richtung, stop: () => void) {
    this.canvas = canvas;
    this.knopf = knopf;
    knopf.addEventListener("click", () => this.fangen());
    document.addEventListener("pointerlockerror", () => this.fehler());
    document.addEventListener("pointerlockchange", () => {
      if (!this.frei && this.aktiv) return this.loslassen();
      stop();
      document.body.classList.toggle("fps", this.aktiv);
      knopf.textContent = "Maus einfangen · F";
      if (this.aktiv) canvas.focus({ preventScroll: true });
    });
    document.addEventListener("mousemove", (ev) => {
      if (!this.aktiv || !this.frei) return;
      flug.yaw -= ev.movementX * .0022;
      flug.pitch = Math.max(-1.54, Math.min(1.54, flug.pitch - ev.movementY * .0022));
    });
    window.addEventListener("blur", () => this.loslassen());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.loslassen();
    });
  }

  get aktiv() { return document.pointerLockElement === this.canvas; }

  erlauben(frei: boolean) {
    this.frei = frei;
    this.knopf.hidden = !frei || !this.canvas.requestPointerLock;
    if (!frei) this.loslassen();
  }

  async fangen() {
    if (!this.frei || this.aktiv || this.knopf.hidden) return;
    this.canvas.focus({ preventScroll: true });
    try {
      await this.canvas.requestPointerLock();
    } catch {
      this.fehler();
    }
  }

  private fehler() {
    this.knopf.textContent = "Mausfang nicht möglich · Ziehen zum Schauen";
  }

  loslassen() {
    if (this.aktiv) document.exitPointerLock();
  }
}
