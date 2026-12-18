import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANIMAL_COLORS,
  CUP_DESIGNS,
  LATTE_ART_LIST,
  PACE_DURATIONS,
  SPECIES_LIST,
} from '../data/presets';
import type {
  ActiveCaption,
  PaceSpeed,
  SequencePhase,
  SpeciesId,
  StudioState,
  YarnTone,
} from '../types/studio';
import {
  applyYarnTone,
  buildCrochetAnimal,
  COASTER_TOP,
  CrochetAnimalActor,
  disposeObject3D,
} from './animals';
import { KidsAudioEngine } from './audio';
import {
  buildMilkPitcher,
  buildPatternedCup,
  CupActor,
  MilkPitcherActor,
} from './cups';
import { TextureLibrary } from './textures';

export interface StageCallbacks {
  onStateChange: (state: StudioState) => void;
  onRecordingComplete: (blobUrl: string, filename: string) => void;
  onContextError: (msg: string | null) => void;
}

const _camTargetGoal = new THREE.Vector3();
const _camPosGoal = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _spoutWorld = new THREE.Vector3();
const _streamTarget = new THREE.Vector3();
const _streamDir = new THREE.Vector3();
const _streamMid = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CrochetStageManager {
  private mountEl: HTMLElement;
  private callbacks: StageCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private texLib: TextureLibrary;
  private shadowTex: THREE.CanvasTexture;
  private audio: KidsAudioEngine;

  private actorsGroup = new THREE.Group();
  private animals: CrochetAnimalActor[] = [];
  private cups: CupActor[] = [];
  private pitcher: MilkPitcherActor;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private downAt: [number, number] | null = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private reduceMotion: boolean;

  // Choreography state
  private species: SpeciesId = 'sapo';
  private count = 8;
  private pace: PaceSpeed = 'slow';
  private yarnTone: YarnTone = 'vivid';
  private phase: SequencePhase = 'adding-animals';
  private isPlaying = true;
  private muted = false;
  private showCaptions = true;
  private phaseTimer = 0;
  private animalsShown = 0;
  private cupsShown = 0;
  private lattesDone = 0;
  private pourActiveIndex = -1;
  private pourTimer = 0;
  private pourSoundTriggered = false;
  private activeIndex = -1;
  private caption: ActiveCaption | null = null;
  private userInteractingCamera = false;
  private autoCamActive = true;

  // Video recording state
  private isRecording = false;
  private autoStopOnFinale = false;
  private finaleHoldTimer = 0;
  private exportCanvas: HTMLCanvasElement | null = null;
  private exportCtx: CanvasRenderingContext2D | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  constructor(mountEl: HTMLElement, callbacks: StageCallbacks) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    this.mountEl.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.texLib = new TextureLibrary(maxAniso);
    this.shadowTex = this.texLib.createContactShadowTexture();
    this.audio = new KidsAudioEngine();

    this.setupEnvironmentAndLights();
    this.scene.add(this.actorsGroup);

    this.pitcher = buildMilkPitcher(!this.isSoftwareGl);
    this.scene.add(this.pitcher.group);
    this.scene.add(this.pitcher.streamMesh);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.32;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 26;
    this.controls.target.set(0, 0.4, 0.1);

    this.controls.addEventListener('start', () => {
      this.userInteractingCamera = true;
      this.autoCamActive = false;
    });
    this.controls.addEventListener('end', () => {
      this.userInteractingCamera = false;
    });

    this.bindEvents(canvas);
    this.handleResize();
    this.rebuildCast(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  private setupEnvironmentAndLights() {
    this.scene.background = this.texLib.createRoomBackdropTexture();
    this.scene.fog = new THREE.FogExp2(0xead9be, 0.015);

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x8d6c4b, 1.45);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdfb0, 2.75);
    sun.position.set(-7, 11, 6);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 32;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3.5;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xd9ecff, 0.65);
    rim.position.set(8, 6, -8);
    this.scene.add(rim);

    // Warm wooden table
    const woodTex = this.texLib.createWoodTableTexture();
    const tableMats = [0, 1, 2, 3, 4, 5].map((i) =>
      i === 2
        ? new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.52 })
        : new THREE.MeshStandardMaterial({ color: 0xa6773f, roughness: 0.6 }),
    );
    const table = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 18), tableMats);
    table.position.set(0, -0.3, -0.4);
    table.receiveShadow = !this.isSoftwareGl;
    this.scene.add(table);

    // Decorative braided placemat + glass vase off to back-right corner
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0xd9bd88,
      roughness: 0.9,
      bumpMap: this.texLib.getStitchTex(8, 8, false),
      bumpScale: 1.8,
    });
    const placemat = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.0, 0.06, 48),
      matMaterial,
    );
    placemat.position.set(7.6, 0.03, -4.4);
    placemat.receiveShadow = !this.isSoftwareGl;
    placemat.castShadow = !this.isSoftwareGl;
    this.scene.add(placemat);

    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32 + i * 0.28, 0.032, 8, 48),
        matMaterial,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(7.6, 0.07, -4.4);
      this.scene.add(ring);
    }

    const glassVase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.4, 1.25, 28, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xdff2ec,
        transmission: this.isSoftwareGl ? 0 : 0.88,
        roughness: 0.06,
        thickness: 0.25,
        transparent: true,
        opacity: this.isSoftwareGl ? 0.35 : 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glassVase.position.set(7.7, 0.68, -4.4);
    this.scene.add(glassVase);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x5c8b39,
      roughness: 0.68,
    });
    for (let i = 0; i < 24; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), leafMat);
      leaf.scale.set(1, 0.18, 0.52);
      const t = i / 24;
      const ang = i * 2.4;
      leaf.position.set(
        7.7 + Math.cos(ang) * (0.2 + t * 0.65),
        1.15 + t * 1.5,
        -4.4 + Math.sin(ang) * (0.2 + t * 0.55),
      );
      leaf.rotation.set(0.5, ang, 0.4);
      leaf.castShadow = !this.isSoftwareGl;
      this.scene.add(leaf);
    }
    for (let i = 0; i < 4; i++) {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x4b6b2b }),
      );
      stem.position.set(7.7 + (i - 1.5) * 0.11, 1.15, -4.4);
      stem.rotation.z = (i - 1.5) * 0.12;
      this.scene.add(stem);
    }
  }

  private computeFormation(count: number): { pos: THREE.Vector3; rotY: number }[] {
    const slots: { pos: THREE.Vector3; rotY: number }[] = [];
    if (count <= 4) {
      const spacing = 3.15;
      for (let i = 0; i < count; i++) {
        const offset = i - (count - 1) / 2;
        const x = offset * spacing;
        const z = 0.25 + Math.abs(offset) * 0.18;
        const rotY = -offset * 0.12;
        slots.push({ pos: new THREE.Vector3(x, 0, z), rotY });
      }
      return slots;
    }

    const topCount = Math.ceil(count / 2);
    const bottomCount = count - topCount;
    const xStep = 3.05;

    for (let i = 0; i < topCount; i++) {
      const offset = i - (topCount - 1) / 2;
      const x = offset * xStep;
      const z = -1.65 + Math.abs(offset) * 0.14;
      const rotY = -offset * 0.1;
      slots.push({ pos: new THREE.Vector3(x, 0, z), rotY });
    }
    for (let i = 0; i < bottomCount; i++) {
      const offset = i - (bottomCount - 1) / 2;
      const x = offset * xStep;
      const z = 1.65 + Math.abs(offset) * 0.14;
      const rotY = -offset * 0.12;
      slots.push({ pos: new THREE.Vector3(x, 0, z), rotY });
    }
    return slots;
  }

  private clearCast() {
    for (const a of this.animals) {
      this.actorsGroup.remove(a.group);
      disposeObject3D(a.group);
    }
    for (const c of this.cups) {
      c.latteSurface.dispose();
      this.actorsGroup.remove(c.group);
      disposeObject3D(c.group);
    }
    this.animals = [];
    this.cups = [];
  }

  private rebuildCast(startSequence: boolean) {
    this.clearCast();
    const slots = this.computeFormation(this.count);
    const castShadows = !this.isSoftwareGl;
    const shuffledLatte = [...LATTE_ART_LIST].sort(() => Math.random() - 0.5);
    const cupLocalZ = this.species === 'crocodilo' ? -0.34 : -0.25;

    for (let i = 0; i < this.count; i++) {
      const colorPreset = ANIMAL_COLORS[i % ANIMAL_COLORS.length];
      const slot = slots[i];
      const animal = buildCrochetAnimal(
        i,
        this.species,
        colorPreset,
        slot.pos,
        slot.rotY,
        this.texLib,
        this.shadowTex,
        castShadows,
        this.yarnTone,
      );
      this.actorsGroup.add(animal.group);
      this.animals.push(animal);

      const cupDesign = CUP_DESIGNS[i % CUP_DESIGNS.length];
      const latteArt = shuffledLatte[i % shuffledLatte.length];
      const cup = buildPatternedCup(
        i,
        cupDesign,
        latteArt,
        this.texLib,
        castShadows,
      );
      const localOffset = new THREE.Vector3(0, COASTER_TOP + 0.01, cupLocalZ);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), slot.rotY);
      cup.targetPos.copy(slot.pos).add(localOffset);
      cup.startPos.copy(cup.targetPos).add(new THREE.Vector3(0, 3.6, 0));
      cup.targetRotY = slot.rotY - 0.18 + (i % 3) * 0.16;
      cup.group.position.copy(cup.startPos);
      cup.group.rotation.y = cup.targetRotY;
      this.actorsGroup.add(cup.group);
      this.cups.push(cup);
    }

    if (startSequence) {
      this.restartSequence();
    } else {
      this.showAllInstant();
    }
  }

  private getSpeciesMeta() {
    return (
      SPECIES_LIST.find((s) => s.id === this.species) ?? SPECIES_LIST[0]
    );
  }

  restartSequence() {
    this.phase = 'adding-animals';
    this.isPlaying = true;
    this.phaseTimer = 0.25;
    this.animalsShown = 0;
    this.cupsShown = 0;
    this.lattesDone = 0;
    this.pourActiveIndex = -1;
    this.pourTimer = 0;
    this.pourSoundTriggered = false;
    this.activeIndex = -1;
    this.finaleHoldTimer = 0;
    this.autoCamActive = true;
    this.pitcher.group.visible = false;
    this.pitcher.streamMesh.visible = false;
    this.audio.stopPourSound();

    const meta = this.getSpeciesMeta();
    this.caption = {
      number: 0,
      title: `Conheça os ${meta.plural}!`,
      subtitle: `${this.count} bichinhos de crochê em cores alegres`,
      accentColor: '#e04248',
    };

    for (const a of this.animals) {
      a.visible = false;
      a.group.visible = false;
      a.contentGroup.scale.setScalar(0.001);
      a.appearProgress = 0;
      a.hasCup = false;
      a.hug = 0;
      a.excite = 0;
      a.hump.scale.y = a.humpY;
    }
    const shuffledLatte = [...LATTE_ART_LIST].sort(() => Math.random() - 0.5);
    for (let i = 0; i < this.cups.length; i++) {
      const c = this.cups[i];
      const nextLatte = shuffledLatte[i % shuffledLatte.length];
      c.latteArt = nextLatte;
      c.latteSurface.dispose();
      c.latteSurface = this.texLib.createLatteArtSurface(
        nextLatte.id,
        c.design.drinkColor,
      );
      const drinkMat = c.drinkMesh.material as THREE.MeshPhysicalMaterial;
      drinkMat.map = c.latteSurface.texture;
      drinkMat.needsUpdate = true;
      c.pourProgress = 0;
      c.lastDrawnPourProgress = 0;
      c.visible = false;
      c.group.visible = false;
      c.landed = false;
      c.dropProgress = 0;
      c.group.position.copy(c.startPos);
    }

    this.audio.startMusicLoop();
    this.emitState();
  }

  private showAllInstant() {
    this.phase = 'finale';
    this.isPlaying = false;
    this.animalsShown = this.count;
    this.cupsShown = this.count;
    this.lattesDone = this.count;
    this.pourActiveIndex = -1;
    this.activeIndex = -1;
    this.pitcher.group.visible = false;
    this.pitcher.streamMesh.visible = false;
    this.audio.stopPourSound();
    for (let i = 0; i < this.count; i++) {
      const a = this.animals[i];
      a.visible = true;
      a.group.visible = true;
      a.appearProgress = 1;
      a.contentGroup.scale.setScalar(1);
      a.hasCup = true;
      a.hug = 1;
      const c = this.cups[i];
      c.visible = true;
      c.group.visible = true;
      c.landed = true;
      c.dropProgress = 1;
      c.pourProgress = 1;
      c.lastDrawnPourProgress = 1;
      c.latteSurface.setProgress(1);
      c.group.position.copy(c.targetPos);
    }
    this.audio.stopMusicLoop();
    this.emitState();
  }

  setSpecies(species: SpeciesId) {
    if (this.species === species) return;
    this.species = species;
    this.rebuildCast(true);
  }

  setCount(count: number) {
    const clamped = Math.max(1, Math.min(8, Math.round(count)));
    if (this.count === clamped) return;
    this.count = clamped;
    this.rebuildCast(true);
  }

  setPace(pace: PaceSpeed) {
    this.pace = pace;
    this.emitState();
  }

  setYarnTone(tone: YarnTone) {
    if (this.yarnTone === tone) return;
    this.yarnTone = tone;
    for (const animal of this.animals) {
      for (const ref of animal.yarnMaterials) {
        applyYarnTone(ref.mat, ref.baseColor, tone);
      }
    }
    this.emitState();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.audio.setMuted(muted);
    this.emitState();
  }

  setShowCaptions(show: boolean) {
    this.showCaptions = show;
    this.emitState();
  }

  togglePlayPause() {
    if (this.phase === 'finale' || this.phase === 'idle') {
      this.restartSequence();
      return;
    }
    this.isPlaying = !this.isPlaying;
    if (this.isPlaying) {
      this.audio.startMusicLoop();
    } else {
      this.audio.stopPourSound();
      this.audio.stopMusicLoop();
    }
    this.emitState();
  }

  resetCameraView() {
    this.autoCamActive = true;
    const asp = Math.max(1, this.mountEl.clientWidth / Math.max(1, this.mountEl.clientHeight));
    const dist = this.getWideDistance(asp);
    const dir = new THREE.Vector3(0, 0.58, 0.81).normalize();
    this.controls.target.set(0, 0.45, 0.1);
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    this.controls.update();
  }

  startRecording(fullEpisode = false) {
    if (this.isRecording) return;
    if (typeof MediaRecorder === 'undefined') {
      this.callbacks.onContextError(
        'Gravação de vídeo não suportada neste navegador.',
      );
      return;
    }

    if (!this.exportCanvas) {
      this.exportCanvas = document.createElement('canvas');
      this.exportCanvas.width = 1280;
      this.exportCanvas.height = 720;
      this.exportCtx = this.exportCanvas.getContext('2d');
    }

    this.recordedChunks = [];
    const videoStream = this.exportCanvas.captureStream(30);
    const combined = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
    const audioStream = this.audio.getAudioStream();
    if (audioStream) {
      audioStream.getAudioTracks().forEach((t) => combined.addTrack(t));
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) =>
      MediaRecorder.isTypeSupported(m),
    );

    try {
      this.mediaRecorder = new MediaRecorder(
        combined,
        mimeType
          ? { mimeType, videoBitsPerSecond: 5_000_000 }
          : { videoBitsPerSecond: 5_000_000 },
      );
    } catch {
      this.mediaRecorder = new MediaRecorder(combined);
    }

    this.mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.recordedChunks.push(ev.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const filename = `youtube-kids-${this.species}-${this.count}.webm`;
      this.isRecording = false;
      this.autoStopOnFinale = false;
      this.emitState();
      this.callbacks.onRecordingComplete(url, filename);
    };

    this.mediaRecorder.start(250);
    this.isRecording = true;
    this.autoStopOnFinale = fullEpisode;
    if (fullEpisode) {
      this.restartSequence();
    } else {
      this.emitState();
    }
  }

  stopRecording() {
    if (!this.isRecording || !this.mediaRecorder) return;
    if (this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  getCupLatteLabels(): string[] {
    return this.cups.map((c) => c.latteArt.label);
  }

  captureThumbnailDataUrl(headline?: string): string {
    // Draw fresh frame right before reading pixels (drawing buffer clears after show)
    this.renderer.render(this.scene, this.camera);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 1280;
    thumbCanvas.height = 720;
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) return '';

    const glCanvas = this.renderer.domElement;
    const sw = glCanvas.width;
    const sh = glCanvas.height;
    if (sw > 0 && sh > 0) {
      const srcAsp = sw / sh;
      const dstAsp = 1280 / 720;
      let sx = 0;
      let sy = 0;
      let cropW = sw;
      let cropH = sh;
      if (srcAsp > dstAsp) {
        cropW = sh * dstAsp;
        sx = (sw - cropW) * 0.5;
      } else {
        cropH = sw / dstAsp;
        sy = (sh - cropH) * 0.5;
      }
      ctx.drawImage(glCanvas, sx, sy, cropW, cropH, 0, 0, 1280, 720);
    }

    if (headline && headline.trim()) {
      const text = headline.trim();
      ctx.save();
      ctx.font = '700 62px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      // Bold YouTube Kids thumbnail drop shadow + crisp dark outline + bright cream fill
      ctx.shadowColor = 'rgba(28, 16, 8, 0.55)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#3b2a1c';
      ctx.strokeText(text, 640, 34);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#ffd94a';
      ctx.fillText(text, 640, 34);
      ctx.restore();
    }

    return thumbCanvas.toDataURL('image/png');
  }

  private getWideDistance(asp: number): number {
    const baseDist = this.count <= 4 ? 12.2 : 14.8;
    return baseDist * Math.max(1, 1.05 / asp);
  }

  private emitState() {
    this.callbacks.onStateChange({
      species: this.species,
      count: this.count,
      pace: this.pace,
      yarnTone: this.yarnTone,
      phase: this.phase,
      isPlaying: this.isPlaying,
      isRecording: this.isRecording,
      muted: this.muted,
      showCaptions: this.showCaptions,
      animalsShown: this.animalsShown,
      cupsShown: this.cupsShown,
      lattesDone: this.lattesDone,
      activeIndex: this.activeIndex,
      caption: this.caption,
    });
  }

  private spawnNextAnimal() {
    const idx = this.animalsShown;
    if (idx >= this.count) return;
    const a = this.animals[idx];
    a.visible = true;
    a.group.visible = true;
    a.appearProgress = 0.01;
    a.excite = 1.0;
    this.animalsShown += 1;
    this.activeIndex = idx;

    const meta = this.getSpeciesMeta();
    this.audio.playAnimalPop(idx, meta.noteBaseMidi);
    this.caption = {
      number: idx + 1,
      title: `${meta.label} ${a.colorPreset.name}`,
      subtitle: `Bichinho ${idx + 1} de ${this.count} chegou na mesa!`,
      accentColor: a.colorPreset.main,
    };
    this.emitState();
  }

  private dropNextCup() {
    const idx = this.cupsShown;
    if (idx >= this.count) return;
    const c = this.cups[idx];
    const a = this.animals[idx];
    c.visible = true;
    c.group.visible = true;
    c.dropProgress = 0.001;
    c.landed = false;
    this.cupsShown += 1;
    this.activeIndex = idx;

    this.caption = {
      number: idx + 1,
      title: `Copo ${c.design.title}`,
      subtitle: `Café com ${c.latteArt.label.toLowerCase()} para o ${this.getSpeciesMeta().label.toLowerCase()} ${a.colorPreset.name.toLowerCase()}!`,
      accentColor: c.design.rimColor,
    };
    this.emitState();
  }

  private updateMilkPourVisuals(u: number, c: CupActor) {
    const cupWorldTopY = c.group.position.y + c.drinkY;
    const enterT = Math.min(1, u / 0.14);
    const enterEase = enterT * enterT * (3 - 2 * enterT);
    const exitT = u > 0.86 ? Math.min(1, (u - 0.86) / 0.14) : 0;
    const exitEase = exitT * exitT * (3 - 2 * exitT);
    const pourU = Math.max(0, Math.min(1, (u - 0.14) / 0.72));

    const swayX = Math.sin(pourU * Math.PI * 5) * 0.14;
    const swayZ = Math.cos(pourU * Math.PI * 4) * 0.12;
    const liftY = (1 - enterEase) * 2.1 + exitEase * 2.2;
    const lateralOut = (1 - enterEase) * 0.85 + exitEase * 0.85;
    const tilt = 0.72 * enterEase * (1 - exitEase);

    this.pitcher.group.visible = true;
    this.pitcher.group.position.set(
      c.group.position.x + 0.94 + lateralOut + swayX * 0.55,
      cupWorldTopY + 1.05 + liftY,
      c.group.position.z + swayZ * 0.55,
    );
    this.pitcher.bodyPivot.rotation.z = tilt;
    this.pitcher.milkInsideMesh.rotation.z = -tilt * 0.82;
    this.pitcher.milkInsideMesh.position.y = 0.76 - pourU * 0.14;

    if (u >= 0.12 && u <= 0.87) {
      this.pitcher.group.updateMatrixWorld(true);
      this.pitcher.spoutAnchor.getWorldPosition(_spoutWorld);
      _streamTarget.set(
        c.group.position.x + swayX,
        cupWorldTopY,
        c.group.position.z + swayZ,
      );
      _streamDir.subVectors(_streamTarget, _spoutWorld);
      const len = Math.max(0.05, _streamDir.length());
      _streamDir.normalize();

      const streamRamp =
        u < 0.16
          ? (u - 0.12) / 0.04
          : u > 0.83
            ? (0.87 - u) / 0.04
            : 1;
      _streamMid
        .copy(_spoutWorld)
        .addScaledVector(_streamDir, len * 0.5 * streamRamp);

      this.pitcher.streamMesh.visible = streamRamp > 0.02;
      this.pitcher.streamMesh.position.copy(_streamMid);
      this.pitcher.streamMesh.quaternion.setFromUnitVectors(_upVec, _streamDir);
      const widthScale = 0.68 + 0.42 * streamRamp;
      this.pitcher.streamMesh.scale.set(
        widthScale,
        len * streamRamp,
        widthScale,
      );
    } else {
      this.pitcher.streamMesh.visible = false;
    }

    return { pourU, swayX, swayZ };
  }

  private advanceChoreography(dt: number) {
    if (!this.isPlaying) return;
    const timing = PACE_DURATIONS[this.pace];
    const meta = this.getSpeciesMeta();

    if (this.phase === 'adding-animals') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.animalsShown < this.count) {
          this.spawnNextAnimal();
          this.phaseTimer =
            this.animalsShown < this.count
              ? timing.animalInterval
              : timing.pauseBetween;
        } else {
          this.phase = 'adding-cups';
          this.phaseTimer = 0.35;
          this.caption = {
            number: 0,
            title: 'Hora dos Copos Coloridos!',
            subtitle: 'Cada bichinho vai abraçar um copo diferente',
            accentColor: '#f58220',
          };
          this.emitState();
        }
      }
    } else if (this.phase === 'adding-cups') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.cupsShown < this.count) {
          this.dropNextCup();
          this.phaseTimer = timing.cupInterval;
        } else {
          const allLanded = this.cups.every((c) => c.landed);
          if (allLanded) {
            this.phase = 'pouring-latte';
            this.pourActiveIndex = 0;
            this.pourTimer = 0;
            this.pourSoundTriggered = false;
            this.activeIndex = 0;
            const firstCup = this.cups[0];
            const firstAnimal = this.animals[0];
            this.caption = {
              number: 1,
              title: 'Hora do Leite Quentinho!',
              subtitle: `Preparando café no copo ${firstCup.design.title.toLowerCase()} do ${meta.label.toLowerCase()} ${firstAnimal.colorPreset.name.toLowerCase()}`,
              accentColor: '#d98a38',
            };
            this.emitState();
          }
        }
      }
    } else if (this.phase === 'pouring-latte') {
      const idx = this.pourActiveIndex;
      if (idx < 0 || idx >= this.count) {
        this.pitcher.group.visible = false;
        this.pitcher.streamMesh.visible = false;
        this.phase = 'finale';
        this.activeIndex = -1;
        this.finaleHoldTimer = 0;
        this.audio.playFinaleFanfare();
        this.audio.stopMusicLoop();
        this.emitState();
        return;
      }

      const c = this.cups[idx];
      const a = this.animals[idx];
      const dur = timing.pourDuration;
      this.pourTimer += dt;
      const u = Math.min(1, this.pourTimer / dur);

      const { pourU, swayX, swayZ } = this.updateMilkPourVisuals(u, c);

      if (u >= 0.14 && !this.pourSoundTriggered) {
        this.pourSoundTriggered = true;
        this.audio.playMilkPour(dur * 0.72);
        this.caption = {
          number: idx + 1,
          title: `Derramando Leite · Copo ${idx + 1}`,
          subtitle: `Misturando leite cremoso no copo ${c.design.title.toLowerCase()}`,
          accentColor: c.design.rimColor,
        };
        this.emitState();
      }

      if (
        pourU >= 0.28 &&
        this.caption &&
        this.caption.title.startsWith('Derramando Leite')
      ) {
        this.caption = {
          number: idx + 1,
          title: `Desenhando: ${c.latteArt.label}!`,
          subtitle: `Café especial para o ${meta.label.toLowerCase()} ${a.colorPreset.name.toLowerCase()}`,
          accentColor: c.design.rimColor,
        };
        this.emitState();
      }

      c.pourProgress = pourU;
      const drawStep = this.isSoftwareGl ? 0.032 : 0.015;
      if (
        pourU > 0 &&
        Math.abs(pourU - c.lastDrawnPourProgress) >= drawStep &&
        pourU < 1
      ) {
        c.latteSurface.setProgress(pourU, swayX * 2.2, swayZ * 2.2);
        c.lastDrawnPourProgress = pourU;
      }

      if (u >= 0.86 && c.lastDrawnPourProgress < 1) {
        c.latteSurface.setProgress(1);
        c.lastDrawnPourProgress = 1;
        c.pourProgress = 1;
        this.lattesDone = idx + 1;
        a.excite = 1.0;
        this.audio.playLatteSparkle(idx, meta.noteBaseMidi);
        this.emitState();
      }

      if (u >= 1) {
        this.lattesDone = idx + 1;
        if (idx + 1 < this.count) {
          this.pourActiveIndex = idx + 1;
          this.activeIndex = this.pourActiveIndex;
          this.pourTimer = 0;
          this.pourSoundTriggered = false;
          const nextCup = this.cups[this.pourActiveIndex];
          const nextAnimal = this.animals[this.pourActiveIndex];
          this.caption = {
            number: this.pourActiveIndex + 1,
            title: `Próximo Copo: ${nextCup.design.title}`,
            subtitle: `Levando a jarra de leite até o ${meta.label.toLowerCase()} ${nextAnimal.colorPreset.name.toLowerCase()}`,
            accentColor: nextCup.design.rimColor,
          };
          this.emitState();
        } else {
          this.pitcher.group.visible = false;
          this.pitcher.streamMesh.visible = false;
          this.phase = 'finale';
          this.activeIndex = -1;
          this.finaleHoldTimer = 0;
          this.audio.playFinaleFanfare();
          this.audio.stopMusicLoop();
          this.caption = {
            number: this.count,
            title: `Todos os ${this.count} ${meta.plural} com Latte Art!`,
            subtitle: 'Clique em qualquer bichinho para brincar!',
            accentColor: '#35a853',
          };
          this.animals.forEach((an) => {
            an.excite = 1.0;
          });
          this.emitState();
        }
      }
    } else if (
      this.phase === 'finale' &&
      this.isRecording &&
      this.autoStopOnFinale
    ) {
      this.finaleHoldTimer += dt;
      if (this.finaleHoldTimer >= timing.finaleHold) {
        this.stopRecording();
      }
    }
  }

  private updateCameraChoreography(dt: number) {
    if (!this.autoCamActive || this.userInteractingCamera || this.reduceMotion) {
      return;
    }

    const asp = Math.max(
      1,
      this.mountEl.clientWidth / Math.max(1, this.mountEl.clientHeight),
    );
    const wideDist = this.getWideDistance(asp);

    if (
      this.phase === 'pouring-latte' &&
      this.activeIndex >= 0 &&
      this.activeIndex < this.cups.length
    ) {
      const targetCup = this.cups[this.activeIndex];
      _camTargetGoal.set(
        targetCup.targetPos.x * 0.72,
        targetCup.targetPos.y + targetCup.drinkY * 0.7,
        targetCup.targetPos.z * 0.68,
      );
      const pourDist = wideDist * 0.62;
      const sway = Math.sin(this.clock.elapsedTime * 0.42) * 0.1;
      _tmpVec.set(sway, 0.72, 0.68).normalize();
      _camPosGoal.copy(_camTargetGoal).addScaledVector(_tmpVec, pourDist);
    } else if (
      (this.phase === 'adding-cups' || this.phase === 'adding-animals') &&
      this.activeIndex >= 0 &&
      this.activeIndex < this.animals.length
    ) {
      const targetAnimal = this.animals[this.activeIndex];
      _camTargetGoal.set(
        targetAnimal.basePos.x * 0.42,
        0.55,
        targetAnimal.basePos.z * 0.38,
      );
      const focusDist = wideDist * 0.86;
      const sway = Math.sin(this.clock.elapsedTime * 0.45) * 0.14;
      _tmpVec.set(sway, 0.56, 0.82).normalize();
      _camPosGoal.copy(_camTargetGoal).addScaledVector(_tmpVec, focusDist);
    } else {
      _camTargetGoal.set(0, 0.45, 0.1);
      const sway = Math.sin(this.clock.elapsedTime * 0.32) * 0.18;
      _tmpVec.set(sway, 0.58, 0.8).normalize();
      _camPosGoal.copy(_camTargetGoal).addScaledVector(_tmpVec, wideDist);
    }

    const dampLambda = 2.6;
    this.controls.target.x = THREE.MathUtils.damp(
      this.controls.target.x,
      _camTargetGoal.x,
      dampLambda,
      dt,
    );
    this.controls.target.y = THREE.MathUtils.damp(
      this.controls.target.y,
      _camTargetGoal.y,
      dampLambda,
      dt,
    );
    this.controls.target.z = THREE.MathUtils.damp(
      this.controls.target.z,
      _camTargetGoal.z,
      dampLambda,
      dt,
    );
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camPosGoal.x,
      dampLambda,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camPosGoal.y,
      dampLambda,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camPosGoal.z,
      dampLambda,
      dt,
    );
  }

  private renderExportFrame() {
    if (!this.isRecording || !this.exportCanvas || !this.exportCtx) return;
    const ctx = this.exportCtx;
    const ew = this.exportCanvas.width;
    const eh = this.exportCanvas.height;
    const glCanvas = this.renderer.domElement;

    // Cover-fit WebGL canvas into 1280x720 16:9 YouTube Kids frame
    const sw = glCanvas.width;
    const sh = glCanvas.height;
    if (sw > 0 && sh > 0) {
      const srcAsp = sw / sh;
      const dstAsp = ew / eh;
      let sx = 0;
      let sy = 0;
      let cropW = sw;
      let cropH = sh;
      if (srcAsp > dstAsp) {
        cropW = sh * dstAsp;
        sx = (sw - cropW) * 0.5;
      } else {
        cropH = sw / dstAsp;
        sy = (sh - cropH) * 0.5;
      }
      ctx.drawImage(glCanvas, sx, sy, cropW, cropH, 0, 0, ew, eh);
    }

    // Optional clean YouTube Kids caption banner baked into recorded video
    if (this.showCaptions && this.caption) {
      const padX = 28;
      const boxW = 640;
      const boxH = 82;
      const bx = (ew - boxW) / 2;
      const by = eh - boxH - 28;

      ctx.save();
      ctx.fillStyle = 'rgba(255, 248, 236, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 22);
      ctx.fill();

      ctx.strokeStyle = this.caption.accentColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      if (this.caption.number > 0) {
        ctx.fillStyle = this.caption.accentColor;
        ctx.beginPath();
        ctx.arc(bx + 42, by + boxH / 2, 23, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 24px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(this.caption.number), bx + 42, by + boxH / 2 + 1);
      }

      const textX = this.caption.number > 0 ? bx + 82 : bx + padX;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#3b2a1c';
      ctx.font = '700 26px Fredoka, sans-serif';
      ctx.fillText(this.caption.title, textX, by + 37);

      ctx.fillStyle = '#6d5640';
      ctx.font = '600 18px Nunito, sans-serif';
      ctx.fillText(this.caption.subtitle, textX, by + 64);
      ctx.restore();
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const motionScale = this.reduceMotion ? 0 : 1;

    this.advanceChoreography(dt);
    this.updateCameraChoreography(dt);

    const meta = this.getSpeciesMeta();

    // Update animals
    for (const a of this.animals) {
      if (!a.visible) continue;

      if (a.appearProgress < 1) {
        a.appearProgress = Math.min(1, a.appearProgress + dt / 0.5);
        const p = a.appearProgress;
        // Elastic pop-in scale
        const s =
          p === 1
            ? 1
            : 1 - Math.pow(2, -10 * p) * Math.cos((p * 10 - 0.75) * ((2 * Math.PI) / 3)) * 0.45;
        a.contentGroup.scale.setScalar(Math.max(0.01, s));
      } else {
        a.contentGroup.scale.setScalar(1);
      }

      a.excite = Math.max(0, a.excite - dt * 0.95);
      const k = a.excite;
      const bounce = Math.abs(Math.sin(t * 9 + a.phase)) * 0.22 * k * motionScale;
      a.group.position.y = bounce;
      a.group.rotation.y = a.rotY + Math.sin(t * 14) * 0.09 * k * motionScale;
      a.shadowPlane.scale.setScalar(1 - bounce * 0.35);

      if (a.head) {
        a.head.position.y =
          a.headBase.y +
          Math.sin(t * 1.8 + a.phase) * 0.025 * motionScale +
          k * 0.08 * motionScale;
        a.head.scale.set(
          1 + k * 0.06,
          1 - k * 0.05 * Math.sin(t * 12),
          1,
        );
      }

      for (const m of a.mouths) {
        const o =
          1 +
          Math.sin(t * 2.4 + a.phase) * 0.05 * motionScale +
          k * 0.24 * Math.abs(Math.sin(t * 11));
        m.m.scale.set(m.base.x, m.base.y * o, m.base.z);
      }

      if (a.jaw) {
        a.jaw.rotation.x =
          a.jawBase -
          Math.sin(t * 2.1 + a.phase) * 0.06 * motionScale -
          k * 0.25 * Math.abs(Math.sin(t * 10));
      }

      const wantHug = a.hasCup ? 1 : 0;
      a.hug += (wantHug - a.hug) * Math.min(1, dt * (wantHug ? 6 : 8));
      const hg = a.hug;
      const ease = hg * hg * (3 - 2 * hg);
      a.hump.scale.y = a.humpY * (1 - 0.94 * ease);

      for (const r of a.arms) {
        if (r.still) {
          r.g.rotation.z =
            -0.5 +
            1.4 * ease +
            Math.sin(t * 2 + r.phase) * 0.03 * motionScale * ease +
            Math.sin(t * 12 + r.phase) * 0.12 * k;
          continue;
        }
        r.g.rotation.z =
          r.down +
          (r.tilt - r.down) * ease +
          (Math.sin(t * 1.8 + r.phase) * 0.05 * motionScale * ease +
            Math.sin(t * 12 + r.phase) * 0.14 * k * Math.sign(r.tilt));
      }
    }

    // Update cups dropping / resting on coasters
    for (let i = 0; i < this.cups.length; i++) {
      const c = this.cups[i];
      if (!c.visible) continue;
      const a = this.animals[i];

      if (!c.landed) {
        c.dropProgress = Math.min(1, c.dropProgress + dt / 0.65);
        const e = c.dropProgress;
        const easeOut = 1 - Math.pow(1 - e, 3);
        c.group.position.lerpVectors(c.startPos, c.targetPos, easeOut);
        // Cute bounce arc near landing
        c.group.position.y += Math.sin(e * Math.PI) * 0.85;
        c.group.rotation.y =
          c.targetRotY + (1 - easeOut) * Math.PI * 1.25;

        if (c.dropProgress >= 1) {
          c.landed = true;
          c.bouncePhase = 1;
          a.hasCup = true;
          a.excite = 1.0;
          this.audio.playCupLand(i, meta.noteBaseMidi);
        }
      } else {
        if (c.bouncePhase > 0) {
          c.bouncePhase = Math.max(0, c.bouncePhase - dt * 3.5);
        }
        const squash = Math.sin(c.bouncePhase * Math.PI * 2) * 0.05 * c.bouncePhase;
        c.group.scale.set(1 + squash, 1 - squash, 1 + squash);
        c.group.position.copy(c.targetPos);
        c.group.position.y += a.group.position.y;
        c.group.rotation.y = c.targetRotY + (a.group.rotation.y - a.rotY);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.renderExportFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private pickAnimal(ev: PointerEvent): CrochetAnimalActor | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.set(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const visibleGroups = this.animals
      .filter((a) => a.visible)
      .map((a) => a.group);
    const hits = this.raycaster.intersectObjects(visibleGroups, true);
    if (!hits.length) return null;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && obj.userData.animalIndex === undefined) {
      obj = obj.parent;
    }
    if (!obj) return null;
    const idx = obj.userData.animalIndex as number;
    return this.animals[idx] ?? null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.downAt = [e.clientX, e.clientY];
  };

  private onPointerUp = (e: PointerEvent) => {
    if (
      !this.downAt ||
      Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 7
    ) {
      return;
    }
    const animal = this.pickAnimal(e);
    if (!animal) return;
    animal.excite = 1.0;
    const meta = this.getSpeciesMeta();
    this.audio.playAnimalCheer(animal.index, meta.noteBaseMidi);
    const cup = this.cups[animal.index];
    if (!cup.visible && this.phase === 'finale') {
      cup.visible = true;
      cup.group.visible = true;
      cup.dropProgress = 0.01;
      cup.landed = false;
    }
    this.caption = {
      number: animal.index + 1,
      title: `${meta.label} ${animal.colorPreset.name}`,
      subtitle: animal.hasCup
        ? `Copo ${cup.design.title} · Café: ${cup.latteArt.label}`
        : 'Esperando seu copo colorido!',
      accentColor: animal.colorPreset.main,
    };
    this.emitState();
  };

  private onPointerMove = (e: PointerEvent) => {
    const hit = this.pickAnimal(e);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
  };

  private handleResize = () => {
    const w = Math.max(1, this.mountEl.clientWidth);
    const h = Math.max(1, this.mountEl.clientHeight);
    const asp = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = asp;
    if (this.autoCamActive && !this.userInteractingCamera) {
      const dist = this.getWideDistance(asp);
      const dir = new THREE.Vector3(0, 0.58, 0.81).normalize();
      this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    }
    this.camera.updateProjectionMatrix();
    this.controls.update();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextError(
      'Contexto WebGL pausado temporariamente. Restaurando cena 3D...',
    );
  };

  private onContextRestored = () => {
    this.callbacks.onContextError(null);
  };

  private bindEvents(canvas: HTMLCanvasElement) {
    window.addEventListener('resize', this.handleResize);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    if (this.isRecording) {
      this.stopRecording();
    }
    this.audio.dispose();
    this.clearCast();
    disposeObject3D(this.scene);
    this.texLib.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.mountEl) {
      this.mountEl.removeChild(canvas);
    }
  }
}
