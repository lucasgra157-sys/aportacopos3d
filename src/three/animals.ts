import * as THREE from 'three';
import type { AnimalColorPreset, SpeciesId, YarnTone } from '../types/studio';
import { STITCH_W, TextureLibrary } from './textures';

export const COASTER_TOP = 0.1;

export interface YarnMaterialRef {
  mat: THREE.MeshPhysicalMaterial;
  baseColor: string;
}

export function applyYarnTone(
  mat: THREE.MeshPhysicalMaterial,
  baseColor: string,
  tone: YarnTone,
) {
  const col = new THREE.Color(baseColor);
  if (tone === 'vivid') {
    col.offsetHSL(0, 0.14, -0.05);
    mat.color.copy(col).multiplyScalar(1.32);
    mat.sheenRoughness = 0.68;
    mat.sheenColor.copy(col).lerp(new THREE.Color(1, 1, 1), 0.18);
  } else {
    mat.color.copy(col).multiplyScalar(1.95);
    mat.sheenRoughness = 0.55;
    mat.sheenColor.copy(col).lerp(new THREE.Color(1, 1, 1), 0.45);
  }
}

export interface ArmRig {
  g: THREE.Group;
  tilt: number;
  down: number;
  phase: number;
  x: number;
  still?: boolean;
}

export interface MouthRig {
  m: THREE.Group;
  base: THREE.Vector3;
}

export interface CrochetAnimalActor {
  index: number;
  species: SpeciesId;
  colorPreset: AnimalColorPreset;
  group: THREE.Group;
  contentGroup: THREE.Group;
  shadowPlane: THREE.Mesh;
  basePos: THREE.Vector3;
  rotY: number;
  hump: THREE.Mesh;
  humpY: number;
  head: THREE.Group | null;
  headBase: THREE.Vector3;
  mouths: MouthRig[];
  arms: ArmRig[];
  yarnMaterials: YarnMaterialRef[];
  jaw: THREE.Group | null;
  jawBase: number;
  excite: number;
  hug: number;
  hasCup: boolean;
  appearProgress: number;
  visible: boolean;
  phase: number;
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

export function buildCrochetAnimal(
  index: number,
  species: SpeciesId,
  colorPreset: AnimalColorPreset,
  pos: THREE.Vector3,
  rotY: number,
  texLib: TextureLibrary,
  shadowTex: THREE.Texture,
  castShadows: boolean,
  yarnTone: YarnTone = 'vivid',
): CrochetAnimalActor {
  const shadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = castShadows;
    m.receiveShadow = castShadows;
    return m;
  };

  const yarnMaterials: YarnMaterialRef[] = [];
  const yarn = (color: string, rx = 4, ry = 3) => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: texLib.getStitchTex(rx, ry, true),
      bumpMap: texLib.getStitchTex(rx, ry, false),
      bumpScale: 2.6,
      roughness: 0.94,
      sheen: 1,
    });
    applyYarnTone(mat, color, yarnTone);
    yarnMaterials.push({ mat, baseColor: color });
    return mat;
  };

  const plastic = (color: number, rough = 0.22) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: rough,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
    });

  const blob = (
    r: number,
    color: string,
    sx = 1,
    sy = 1,
    sz = 1,
  ): THREE.Mesh => {
    const rx = Math.max(
      2,
      Math.round((2 * Math.PI * r * Math.max(sx, sz)) / STITCH_W),
    );
    const ry = Math.max(1, Math.round((Math.PI * r * sy) / STITCH_W));
    const m = shadow(
      new THREE.Mesh(new THREE.SphereGeometry(r, 32, 22), yarn(color, rx, ry)),
    );
    m.scale.set(sx, sy, sz);
    return m;
  };

  const limb = (r: number, len: number, color: string): THREE.Mesh => {
    const rx = Math.max(2, Math.round((2 * Math.PI * r) / STITCH_W));
    const ry = Math.max(1, Math.round((len + 2 * r) / STITCH_W));
    return shadow(
      new THREE.Mesh(
        new THREE.CapsuleGeometry(r, len, 8, 16),
        yarn(color, rx, ry),
      ),
    );
  };

  const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => {
    o.position.set(x, y, z);
    return o;
  };

  const googly = (
    r: number,
    pupilScale = 0.52,
    look: [number, number] = [0, 0],
  ) => {
    const g = new THREE.Group();
    const w = shadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 18),
        plastic(0xfdfdfb, 0.16),
      ),
    );
    const p = shadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(r * pupilScale, 18, 14),
        plastic(0x0d0d0d, 0.1),
      ),
    );
    p.position.set(look[0] * r, look[1] * r, r * 0.62);
    const h = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.13, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    h.position.set(
      p.position.x + r * 0.14,
      p.position.y + r * 0.16,
      r * 0.62 + r * pupilScale * 0.86,
    );
    g.add(w, p, h);
    return g;
  };

  const bead = (r: number) =>
    shadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(r, 14, 12),
        plastic(0x0d0d0d, 0.15),
      ),
    );

  const mouth = (
    rw: number,
    rh: number,
    rim: string,
    inner: string,
    tongue: string | null,
  ) => {
    const g = new THREE.Group();
    const ring = shadow(
      new THREE.Mesh(new THREE.TorusGeometry(1, 0.26, 16, 36), yarn(rim, 12, 3)),
    );
    const cav = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      yarn(inner, 6, 4),
    );
    cav.scale.set(1.02, 1.02, 0.42);
    cav.position.z = -0.12;
    cav.receiveShadow = castShadows;
    g.add(ring, cav);
    if (tongue) {
      const t = shadow(
        new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), yarn(tongue, 3, 2)),
      );
      t.scale.set(0.62, 0.48, 0.3);
      t.position.set(0, -0.36, 0.06);
      g.add(t);
    }
    g.scale.set(rw, rh, rw * 0.9);
    return g;
  };

  const tube = (points: [number, number, number][], r: number, color: string) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    );
    const m = shadow(
      new THREE.Mesh(
        new THREE.TubeGeometry(curve, 22, r, 12, false),
        yarn(color, 2, 8),
      ),
    );
    const tip = blob(r, color);
    tip.position.copy(curve.getPoint(1));
    const g = new THREE.Group();
    g.add(m, tip);
    return g;
  };

  const cross = (h: number, color: string) => {
    const g = new THREE.Group();
    g.add(at(limb(0.05, h, color), 0, h / 2 + 0.05, 0));
    const a = at(limb(0.045, 0.2, color), 0, h * 0.65, 0);
    a.rotation.z = Math.PI / 2;
    g.add(a);
    return g;
  };

  const coasterBase = (color: string) => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, COASTER_TOP + 0.01)];
    for (let r = 0.05; r <= 1.02; r += 0.03) {
      pts.push(
        new THREE.Vector2(r, COASTER_TOP + 0.012 * Math.cos(r * 38)),
      );
    }
    for (let a = 0; a <= 1; a += 0.1) {
      pts.push(
        new THREE.Vector2(
          1.02 + 0.2 * Math.sin(a * Math.PI * 0.5),
          COASTER_TOP + 0.09 * Math.sin(a * Math.PI),
        ),
      );
    }
    pts.push(
      new THREE.Vector2(1.22, 0.05),
      new THREE.Vector2(1.18, 0.0),
      new THREE.Vector2(0.01, 0.0),
    );
    const geo = new THREE.LatheGeometry(pts, 64);
    const mat = yarn(color, 13, 3);
    mat.side = THREE.DoubleSide;
    return shadow(new THREE.Mesh(geo, mat));
  };

  const root = new THREE.Group();
  root.position.copy(pos);
  root.rotation.y = rotY;
  root.userData.animalIndex = index;

  // Contact shadow disc grounded flush on table
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);

  const contentGroup = new THREE.Group();
  root.add(contentGroup);

  const mainCol = colorPreset.main;
  const accentCol = colorPreset.accent;
  const snoutCol = colorPreset.snout;
  const innerCol = colorPreset.innerMouth;
  const tongueCol = colorPreset.tongue;

  contentGroup.add(coasterBase(mainCol));
  const hump = blob(0.78, mainCol, 1.0, 0.5, 0.95);
  hump.position.set(0, COASTER_TOP - 0.03, -0.42);
  contentGroup.add(hump);

  const actor: CrochetAnimalActor = {
    index,
    species,
    colorPreset,
    group: root,
    contentGroup,
    shadowPlane,
    basePos: pos.clone(),
    rotY,
    hump,
    humpY: 0.5,
    head: null,
    headBase: new THREE.Vector3(),
    mouths: [],
    arms: [],
    yarnMaterials,
    jaw: null,
    jawBase: -0.75,
    excite: 0,
    hug: 0,
    hasCup: false,
    appearProgress: 0,
    visible: false,
    phase: index * 0.85,
  };

  const addArm = (
    x: number,
    z: number,
    tilt: number,
    len: number,
    color: string,
    pawColor: string,
    claws = false,
  ) => {
    const p = new THREE.Group();
    p.position.set(x, 0.12, z);
    p.rotation.z = tilt;
    p.rotation.x = z < 0 ? -0.12 : 0.1;
    const L = limb(0.14, len, color);
    L.position.y = len / 2 + 0.05;
    p.add(L);
    const paw = blob(0.19, pawColor);
    paw.position.y = len + 0.16;
    p.add(paw);
    if (claws) {
      for (let i = -1; i <= 1; i++) {
        const c = limb(0.045, 0.12, '#f7f3ea');
        c.position.set(i * 0.1, len + 0.37, 0);
        c.rotation.z = -i * 0.28;
        p.add(c);
      }
    }
    contentGroup.add(p);
    actor.arms.push({
      g: p,
      tilt,
      down: Math.sign(tilt) * 1.42,
      phase: index * 0.7 + actor.arms.length * 1.1,
      x: p.rotation.x,
    });
  };

  const addLegPaw = (
    side: number,
    z: number,
    color: string,
    toeColor: string,
    big = 1,
    toes = 3,
  ) => {
    const g = new THREE.Group();
    g.position.set(side * 1.0, 0.2, z);
    g.rotation.y = side > 0 ? 0 : Math.PI;
    const up = limb(0.13 * big, 0.2 * big, color);
    up.rotation.z = Math.PI / 2;
    up.position.set(0.12 * big, 0, 0);
    g.add(up);
    const foot = blob(0.2 * big, color, 1.1, 0.55, 1.2);
    foot.position.set(0.42 * big, -0.03, 0);
    g.add(foot);
    for (let i = 0; i < toes; i++) {
      const k = i - (toes - 1) / 2;
      const t = limb(0.055 * big, 0.1 * big, toeColor);
      t.rotation.z = Math.PI / 2;
      t.rotation.y = -k * 0.5;
      t.position.set(0.62 * big, -0.03, k * 0.15 * big);
      g.add(t);
    }
    contentGroup.add(g);
    actor.arms.push({
      g,
      tilt: 0,
      down: -0.5,
      phase: index * 0.7 + actor.arms.length,
      x: 0,
      still: true,
    });
  };

  const headOf = (y = 0.6, z = 0.95) => {
    const h = new THREE.Group();
    h.position.set(0, y, z);
    contentGroup.add(h);
    actor.head = h;
    actor.headBase.copy(h.position);
    return h;
  };

  const addMouth = (
    h: THREE.Group,
    rw: number,
    rh: number,
    posArr: [number, number, number],
    rim: string,
    inner: string,
    tongue: string | null,
  ) => {
    const m = mouth(rw, rh, rim, inner, tongue);
    m.position.set(...posArr);
    h.add(m);
    actor.mouths.push({ m, base: m.scale.clone() });
    return m;
  };

  if (species === 'sapo') {
    const h = headOf(0.5, 0.9);
    h.add(blob(0.62, mainCol, 1.1, 0.82, 1));
    addMouth(h, 0.4, 0.46, [0, -0.02, 0.58], mainCol, innerCol, tongueCol);
    for (const s of [-1, 1]) {
      const e = googly(0.25, 0.5, [-0.1 * s, -0.05]);
      e.position.set(s * 0.36, 0.55, 0.28);
      h.add(e);
      const cup = blob(0.2, mainCol, 1.0, 0.7, 1.0);
      cup.position.set(s * 0.36, 0.42, 0.18);
      h.add(cup);
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const ang = t * 6.5;
      const s = blob(0.11 - t * 0.045, mainCol);
      s.position.set(
        -1.08 - Math.cos(ang) * 0.2 * (1 - t * 0.4) - t * 0.32,
        0.18,
        -0.35 + Math.sin(ang) * 0.2,
      );
      contentGroup.add(s);
    }
    for (const sd of [-1, 1]) {
      addLegPaw(sd, 0.2, mainCol, snoutCol, 1.0, 3);
      addLegPaw(sd, -0.7, mainCol, snoutCol, 1.2, 4);
    }
    for (const [x, z, hh] of [
      [-0.1, -1.0, 0.42],
      [0.8, -0.8, 0.35],
    ]) {
      const c = cross(hh, accentCol);
      c.position.set(x, 0.1, z);
      contentGroup.add(c);
    }
  } else if (species === 'suricato') {
    const h = headOf(0.62, 0.9);
    h.rotation.x = -0.25;
    h.add(blob(0.5, mainCol, 1, 0.95, 1.0));
    h.add(at(blob(0.3, snoutCol, 1.1, 0.9, 0.9), 0, -0.1, 0.32));
    addMouth(h, 0.25, 0.32, [0, -0.1, 0.5], snoutCol, innerCol, tongueCol);
    for (const s of [-1, 1]) {
      h.add(at(blob(0.2, accentCol, 1, 1.2, 0.55), s * 0.25, 0.2, 0.36));
      const e = googly(0.15, 0.5, [0.1 * s, 0]);
      e.position.set(s * 0.25, 0.2, 0.44);
      h.add(e);
      h.add(at(blob(0.12, accentCol), s * 0.5, 0.14, 0.02));
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const r = 0.15 - t * 0.06;
      const s = blob(r, i % 2 ? mainCol : accentCol, 1, 1, 1.15);
      s.position.set(
        0.35 - t * 0.45,
        0.2 + t * 1.15 + Math.sin(t * 3) * 0.05,
        -1.12 - Math.sin(t * Math.PI) * 0.2,
      );
      contentGroup.add(s);
    }
    addArm(-0.98, -0.4, 0.22, 0.6, mainCol, accentCol);
    addArm(0.98, -0.4, -0.22, 0.6, mainCol, accentCol);
    addArm(-1.05, 0.25, 0.45, 0.4, mainCol, accentCol);
    addArm(1.05, 0.25, -0.45, 0.4, mainCol, accentCol);
  } else if (species === 'preguica') {
    const h = headOf(0.55, 0.8);
    h.add(blob(0.52, mainCol, 1.05, 0.95, 1));
    h.add(at(blob(0.44, snoutCol, 1.0, 0.95, 0.5), 0, 0, 0.3));
    for (const s of [-1, 1]) {
      const p = at(blob(0.16, accentCol, 0.85, 1.5, 0.5), s * 0.2, 0.1, 0.5);
      p.rotation.z = -s * 0.35;
      h.add(p);
      h.add(at(bead(0.075), s * 0.2, 0.08, 0.57));
    }
    h.add(at(blob(0.09, '#2a1d17', 1.2, 0.8, 0.8), 0, -0.02, 0.58));
    addMouth(h, 0.16, 0.2, [0, -0.22, 0.52], snoutCol, innerCol, tongueCol);
    addArm(-0.95, -0.4, 0.2, 0.7, mainCol, mainCol, true);
    addArm(0.95, -0.4, -0.2, 0.7, mainCol, mainCol, true);
    addArm(-1.05, 0.3, 0.45, 0.45, mainCol, mainCol, true);
    addArm(1.05, 0.3, -0.45, 0.45, mainCol, mainCol, true);
  } else if (species === 'gazela') {
    const h = headOf(0.72, 0.9);
    h.add(blob(0.5, mainCol, 0.92, 1.15, 0.95));
    h.add(at(blob(0.09, snoutCol, 1, 4.2, 0.5), 0, 0.1, 0.46));
    addMouth(h, 0.27, 0.34, [0, -0.2, 0.43], snoutCol, innerCol, tongueCol);
    for (const s of [-1, 1]) {
      const e = googly(0.2, 0.5, [-0.15 * s, -0.05]);
      e.position.set(s * 0.28, 0.25, 0.34);
      h.add(e);
      const ear = blob(0.3, mainCol, 1.2, 0.4, 0.3);
      ear.position.set(s * 0.58, 0.38, -0.02);
      ear.rotation.z = -s * 0.7;
      h.add(ear);
      const inn = blob(0.2, snoutCol, 1.1, 0.3, 0.3);
      inn.position.set(s * 0.58, 0.38, 0.05);
      inn.rotation.z = -s * 0.7;
      h.add(inn);
      h.add(
        tube(
          [
            [s * 0.15, 0.5, 0],
            [s * 0.3, 0.9, -0.12],
            [s * 0.2, 1.32, -0.08],
            [s * 0.04, 1.6, 0.06],
          ],
          0.075,
          '#2b2b2b',
        ),
      );
    }
    addArm(-0.95, -0.45, 0.28, 0.7, mainCol, accentCol);
    addArm(0.95, -0.45, -0.28, 0.7, mainCol, accentCol);
    addArm(-1.05, 0.25, 0.5, 0.35, mainCol, accentCol);
    addArm(1.05, 0.25, -0.5, 0.35, mainCol, accentCol);
  } else if (species === 'bufalo') {
    const h = headOf(0.68, 0.85);
    h.add(blob(0.53, mainCol, 1, 1, 1));
    h.add(at(blob(0.3, snoutCol, 1.15, 0.95, 0.85), 0, -0.2, 0.36));
    addMouth(h, 0.2, 0.26, [0, -0.2, 0.55], snoutCol, innerCol, tongueCol);
    for (const s of [-1, 1]) {
      const e = googly(0.14, 0.5, [0, 0]);
      e.position.set(s * 0.3, 0.28, 0.4);
      h.add(e);
      const ear = blob(0.27, snoutCol, 1.1, 0.5, 0.32);
      ear.position.set(s * 0.62, 0.2, 0);
      ear.rotation.z = s * 0.5;
      h.add(ear);
      h.add(
        tube(
          [
            [s * 0.35, 0.4, 0],
            [s * 0.7, 0.5, 0],
            [s * 0.95, 0.78, 0.05],
            [s * 0.85, 1.08, 0.1],
          ],
          0.085,
          '#e8dfd1',
        ),
      );
    }
    for (let i = 0; i < 9; i++) {
      const t = limb(0.045, 0.28, accentCol);
      const ang = (i / 9) * 6.28;
      t.position.set(
        Math.cos(ang) * 0.12,
        0.5 + Math.sin(i) * 0.03,
        0.05 + Math.sin(ang) * 0.1,
      );
      t.rotation.set(Math.sin(ang) * 0.6, 0, -Math.cos(ang) * 0.6);
      h.add(t);
    }
    addArm(-0.95, -0.45, 0.22, 0.6, mainCol, accentCol);
    addArm(0.95, -0.45, -0.22, 0.6, mainCol, accentCol);
    addArm(-1.05, 0.2, 0.4, 0.4, mainCol, accentCol);
    addArm(1.05, 0.2, -0.4, 0.4, mainCol, accentCol);
  } else if (species === 'crocodilo') {
    const lower = blob(0.58, mainCol, 1.0, 0.22, 1.18);
    lower.position.set(0, 0.2, 1.24);
    contentGroup.add(lower);
    const lowIn = blob(0.48, innerCol, 0.95, 0.12, 1.08);
    lowIn.position.set(0, 0.3, 1.27);
    contentGroup.add(lowIn);
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.32, 0.76);
    pivot.rotation.x = -0.75;
    contentGroup.add(pivot);
    actor.jaw = pivot;
    actor.jawBase = -0.75;
    const up = blob(0.58, mainCol, 1.0, 0.28, 1.18);
    up.position.set(0, 0.05, 0.62);
    pivot.add(up);
    const upIn = blob(0.48, innerCol, 0.95, 0.1, 1.08);
    upIn.position.set(0, -0.08, 0.64);
    pivot.add(upIn);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.21;
      const zOff = Math.abs(i - 2) * 0.11;
      const t1 = shadow(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.065, 0.2, 10),
          yarn('#f6f1e4', 2, 2),
        ),
      );
      t1.position.set(x, 0.42, 1.72 - zOff);
      contentGroup.add(t1);
      const t2 = shadow(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.065, 0.2, 10),
          yarn('#f6f1e4', 2, 2),
        ),
      );
      t2.rotation.x = Math.PI;
      t2.position.set(x, -0.12, 1.14 - zOff);
      pivot.add(t2);
    }
    for (const s of [-1, 1]) {
      const bump = blob(0.24, mainCol);
      bump.position.set(s * 0.32, 0.22, 0.24);
      pivot.add(bump);
      const e = googly(0.22, 0.45, [0, -0.1]);
      e.position.set(s * 0.32, 0.36, 0.31);
      pivot.add(e);
    }
    for (const sd of [-1, 1]) {
      addLegPaw(sd, 0.12, mainCol, snoutCol);
      addLegPaw(sd, -0.78, mainCol, snoutCol);
    }
  }

  root.visible = false;
  contentGroup.scale.setScalar(0.001);
  return actor;
}
