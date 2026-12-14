import { Frustum, Matrix4, Vector3, type Camera, type Mesh } from "three";

/** The first and second arch each own three of WebGL's eight stencil bits. */
export const tuerMaske = 0b111;
export const portalId = (vorher: number, tuer: number) => vorher | (tuer << 3);

/** Reject doors whose projected width misses the outer arch, even in a wide field of view. */
export class Durchblick {
  private sicht = new Frustum();
  private matrix = new Matrix4();
  private auge = new Vector3();
  private rand = new Vector3();
  private halb: number;
  private tiefe: number;

  constructor(breite: number, tiefe: number) {
    this.halb = breite / 2;
    this.tiefe = tiefe / 2;
  }

  aktualisieren(kamera: Camera) {
    kamera.updateMatrixWorld();
    this.matrix.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
    this.sicht.setFromProjectionMatrix(this.matrix);
  }

  aussen(kamera: Camera, portal: Mesh, invers: Matrix4) {
    this.auge.copy(kamera.position).applyMatrix4(invers);
    return this.auge.z < this.tiefe && this.sicht.intersectsObject(portal);
  }

  innen(portal: Mesh, invers: Matrix4) {
    if (!this.sicht.intersectsObject(portal)) return false;
    this.matrix.multiplyMatrices(invers, portal.matrixWorld);
    const links = this.projektion(-this.halb);
    const rechts = this.projektion(this.halb);
    return Math.min(links, rechts) < this.halb && Math.max(links, rechts) > -this.halb;
  }

  /** Project a jamb onto the far face of the first wall, in doorway coordinates. */
  private projektion(x: number) {
    const p = this.rand.set(x, 0, 0).applyMatrix4(this.matrix);
    const a = this.auge;
    return a.x + (p.x - a.x) * (this.tiefe - a.z) / (p.z - a.z);
  }
}
