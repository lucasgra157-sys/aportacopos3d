import * as THREE from 'three';
import type { CupDesignPreset, CupShapeId, LatteArtId } from '../types/studio';
import { TextureLibrary } from './textures';

export interface CupActor {
  index: number;
  design: CupDesignPreset;
  latteArt: { id: LatteArtId; label: string };
  group: THREE.Group;
  drinkMesh: THREE.Mesh;
  latteSurface: ReturnType<TextureLibrary['createLatteArtSurface']>;
  drinkY: number;
  pourProgress: number;
  lastDrawnPourProgress: number;
  visible: boolean;
  landed: boolean;
  dropProgress: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetRotY: number;
  bouncePhase: number;
}

export interface MilkPitcherActor {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  spoutAnchor: THREE.Object3D;
  milkInsideMesh: THREE.Mesh;
  streamMesh: THREE.Mesh;
}

function getProfilePoints(shape: CupShapeId): {
  pts: THREE.Vector2[];
  rimY: number;
  rimR: number;
  handleX: number;
  handleY: number;
} {
  if (shape === 'chubby') {
    const pts = [
      [0, 0],
      [0.54, 0],
      [0.68, 0.08],
      [0.78, 0.35],
      [0.79, 0.65],
      [0.72, 0.92],
      [0.7, 0.98],
      [0.65, 0.98],
      [0.63, 0.88],
      [0.69, 0.55],
      [0.62, 0.14],
      [0.45, 0.08],
      [0, 0.08],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return { pts, rimY: 0.98, rimR: 0.68, handleX: 0.76, handleY: 0.54 };
  }

  if (shape === 'tall') {
    const pts = [
      [0, 0],
      [0.56, 0],
      [0.62, 0.06],
      [0.66, 0.35],
      [0.71, 0.85],
      [0.74, 1.18],
      [0.71, 1.21],
      [0.67, 1.18],
      [0.64, 0.85],
      [0.58, 0.14],
      [0.45, 0.08],
      [0, 0.08],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return { pts, rimY: 1.2, rimR: 0.7, handleX: 0.69, handleY: 0.72 };
  }

  if (shape === 'fluted') {
    const pts = [
      [0, 0],
      [0.52, 0],
      [0.6, 0.06],
      [0.65, 0.25],
      [0.72, 0.45],
      [0.69, 0.66],
      [0.77, 0.88],
      [0.8, 1.02],
      [0.76, 1.05],
      [0.71, 1.01],
      [0.66, 0.78],
      [0.6, 0.14],
      [0.45, 0.08],
      [0, 0.08],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return { pts, rimY: 1.04, rimR: 0.76, handleX: 0.71, handleY: 0.58 };
  }

  // classic mug
  const pts = [
    [0, 0],
    [0.6, 0],
    [0.68, 0.05],
    [0.72, 0.22],
    [0.74, 0.9],
    [0.74, 1.04],
    [0.71, 1.07],
    [0.67, 1.04],
    [0.66, 0.88],
    [0.63, 0.14],
    [0.48, 0.08],
    [0, 0.08],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return { pts, rimY: 1.06, rimR: 0.705, handleX: 0.73, handleY: 0.6 };
}

export function buildPatternedCup(
  index: number,
  design: CupDesignPreset,
  latteArt: { id: LatteArtId; label: string },
  texLib: TextureLibrary,
  castShadows: boolean,
): CupActor {
  const group = new THREE.Group();
  const { pts, rimY, rimR, handleX, handleY } = getProfilePoints(design.shape);
  const { map, bumpMap } = texLib.getCupTextures(design);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: design.bumpIntensity,
    roughness: design.roughness,
    clearcoat: design.clearcoat,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });

  const bodyGeo = new THREE.LatheGeometry(pts, 48);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = castShadows;
  bodyMesh.receiveShadow = castShadows;
  group.add(bodyMesh);

  // Colored accent rim
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: design.rimColor,
    roughness: 0.25,
    clearcoat: 0.85,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.032, 10, 48), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = rimY;
  rim.castShadow = castShadows;
  group.add(rim);

  // Handle in matching rim accent or glazed base
  const handleMat = new THREE.MeshPhysicalMaterial({
    color: design.rimColor,
    roughness: design.roughness * 0.85,
    clearcoat: Math.max(0.4, design.clearcoat),
  });
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.068, 12, 24, Math.PI * 1.15),
    handleMat,
  );
  handle.position.set(handleX, handleY, 0);
  handle.rotation.z = -Math.PI * 0.575;
  handle.castShadow = castShadows;
  handle.receiveShadow = castShadows;
  group.add(handle);

  // Progressive espresso crema -> milk pour -> barista latte art surface
  const latteSurface = texLib.createLatteArtSurface(
    latteArt.id,
    design.drinkColor,
  );
  const drinkY = rimY - 0.14;
  const drink = new THREE.Mesh(
    new THREE.CircleGeometry(rimR - 0.055, 40),
    new THREE.MeshPhysicalMaterial({
      map: latteSurface.texture,
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    }),
  );
  drink.rotation.x = -Math.PI / 2;
  drink.rotation.z = ((index * 1.1) % 1.4) - 0.7;
  drink.position.y = drinkY;
  group.add(drink);

  group.visible = false;

  return {
    index,
    design,
    latteArt,
    group,
    drinkMesh: drink,
    latteSurface,
    drinkY,
    pourProgress: 0,
    lastDrawnPourProgress: 0,
    visible: false,
    landed: false,
    dropProgress: 0,
    startPos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
    targetRotY: -0.25 + (index % 3) * 0.18,
    bouncePhase: 0,
  };
}

export function buildMilkPitcher(castShadows: boolean): MilkPitcherActor {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const ceramicPts = [
    [0, 0],
    [0.29, 0],
    [0.37, 0.08],
    [0.42, 0.32],
    [0.35, 0.62],
    [0.29, 0.84],
    [0.35, 0.96],
    [0.31, 0.98],
    [0.26, 0.86],
    [0.3, 0.6],
    [0.35, 0.32],
    [0.27, 0.09],
    [0, 0.08],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const pitcherMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffaf0,
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(
    new THREE.LatheGeometry(ceramicPts, 40),
    pitcherMat,
  );
  body.castShadow = castShadows;
  bodyPivot.add(body);

  // Cute pastel sky-blue glaze collar & handle
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0x56a8e8,
    roughness: 0.22,
    clearcoat: 0.9,
  });

  const collarBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.305, 0.024, 10, 40),
    accentMat,
  );
  collarBand.rotation.x = Math.PI / 2;
  collarBand.position.y = 0.78;
  bodyPivot.add(collarBand);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.048, 10, 22, Math.PI * 1.15),
    accentMat,
  );
  handle.position.set(0.36, 0.5, 0);
  handle.rotation.z = -Math.PI * 0.575;
  handle.castShadow = castShadows;
  bodyPivot.add(handle);

  // Pinched pouring spout on -X side
  const spoutLip = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.24, 18, 1, true),
    pitcherMat,
  );
  spoutLip.position.set(-0.34, 0.93, 0);
  spoutLip.rotation.z = Math.PI * 0.42;
  spoutLip.scale.set(0.85, 1, 0.7);
  bodyPivot.add(spoutLip);

  const spoutAnchor = new THREE.Object3D();
  spoutAnchor.position.set(-0.42, 0.95, 0);
  bodyPivot.add(spoutAnchor);

  // Steamed milk inside pitcher
  const milkMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffcf5,
    roughness: 0.25,
    clearcoat: 0.6,
  });
  const milkInsideMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.275, 28),
    milkMat,
  );
  milkInsideMesh.rotation.x = -Math.PI / 2;
  milkInsideMesh.position.y = 0.76;
  bodyPivot.add(milkInsideMesh);

  // Creamy milk stream mesh (added to scene independently so world orientation aligns between spout & cup)
  const streamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.046, 1, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xfffdf6,
      roughness: 0.16,
      clearcoat: 0.75,
      transparent: true,
      opacity: 0.96,
    }),
  );
  streamMesh.castShadow = castShadows;
  streamMesh.visible = false;

  group.visible = false;

  return {
    group,
    bodyPivot,
    spoutAnchor,
    milkInsideMesh,
    streamMesh,
  };
}

