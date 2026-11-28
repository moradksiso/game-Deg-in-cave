import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { caveAudio } from '../audio/caveAudio';
import {
  BLOCK_CATALOG,
  BLOCK_SIZE,
  CAMP_Y,
  GRID_X,
  GRID_Y,
  GRID_Z,
  LevelDef,
  MACHINE_REACH,
  MAX_LEVEL,
  STARTING_GOLD,
  STARTING_TOOLS,
  TOOL_DEFS,
  UPGRADE_TRACKS,
  getLevelDef,
  getTierDef,
  isOre,
} from '../data/caveConfig';
import { STORY_CHAPTERS, STORY_COMPLETE_SELL_BONUS, getStoryChapter } from '../data/storyData';
import {
  BlockType,
  CaveHudSnapshot,
  CaveToast,
  GameScreen,
  InventoryItem,
  MachineKind,
  TargetBlockInfo,
  ToolKind,
  UpgradeCategory,
} from '../types/cave';
import { MachinePlacement, generateCaveWorld, gridIndex, inBounds } from './caveGenerator';
import { CaveTextureBundle, createCaveTextures, makeSignTexture } from './caveTextures';

const _vec3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _color = new THREE.Color();
const _euler = new THREE.Euler();

const SAVE_KEY = 'deg-cave-save-v2';

const RENDERABLE_TYPES: BlockType[] = [
  BlockType.Dirt,
  BlockType.Limestone,
  BlockType.Basalt,
  BlockType.Obsidian,
  BlockType.CopperOre,
  BlockType.GoldOre,
  BlockType.EmeraldOre,
  BlockType.RubyOre,
  BlockType.AmethystOre,
  BlockType.SapphireOre,
  BlockType.DiamondOre,
  BlockType.CrystalWall,
  BlockType.VoidCrystal,
  BlockType.Bedrock,
  BlockType.CampFloor,
  BlockType.WoodSupport,
  BlockType.Ladder,
  BlockType.Lava,
];

const TRANSPARENT = new Set<number>([
  BlockType.Air,
  BlockType.Ladder,
  BlockType.LegendaryGem,
  BlockType.Lava,
  BlockType.Machine,
  BlockType.Coffin,
]);

const STONES = new Set<number>([BlockType.Dirt, BlockType.Limestone, BlockType.Basalt, BlockType.Obsidian]);

let _softDot: THREE.CanvasTexture | null = null;
const softDotTexture = (): THREE.CanvasTexture => {
  if (_softDot) return _softDot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _softDot = new THREE.CanvasTexture(c);
  return _softDot;
};

const hash3 = (x: number, y: number, z: number, seed: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.123) * 43758.5453;
  return s - Math.floor(s);
};

interface Particle {
  active: boolean;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface PlacedTorch {
  mesh: THREE.Group;
  flame: THREE.Mesh;
  pos: THREE.Vector3;
}

interface LitDynamite {
  gx: number;
  gy: number;
  gz: number;
  timer: number;
  mesh: THREE.Group;
}

interface SaveData {
  level: number;
  gold: number;
  tiers: Record<UpgradeCategory, number>;
  tools: Record<ToolKind, number>;
  storyFound: number[];
  totalEarned: number;
  blocksMined: number;
  elapsedSeconds: number;
  inventory: Array<[number, number]>;
}

export interface CaveEngineCallbacks {
  onHudUpdate: (hud: CaveHudSnapshot) => void;
  onToast: (toast: Omit<CaveToast, 'id'>) => void;
  onOpenMachine: (kind: MachineKind) => void;
}

const defaultTiers = (): Record<UpgradeCategory, number> => ({
  pickaxe: 1,
  gloves: 1,
  backpack: 1,
  lantern: 1,
  boots: 1,
  armor: 1,
  scanner: 1,
  license: 1,
});

export class CaveEngine {
  private container: HTMLElement;
  private callbacks: CaveEngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private textures: CaveTextureBundle;
  private fog: THREE.FogExp2;

  private grid!: Uint8Array;
  private naturalAir!: Uint8Array;
  private blockDamage: Map<number, number> = new Map();
  private campPosGrid!: { x: number; y: number; z: number };
  private gemGrid!: { x: number; y: number; z: number };
  private coffinGrid!: { x: number; y: number; z: number };
  private machineCells: Map<number, MachineKind> = new Map();
  private machinePlacements: MachinePlacement[] = [];
  private lavaCells: Array<{ x: number; y: number; z: number }> = [];
  private levelSeed = 0;

  // Rendering
  private blockInstances: Map<BlockType, THREE.InstancedMesh> = new Map();
  private blockMaterials: Map<BlockType, THREE.MeshStandardMaterial> = new Map();
  private blockGeo: THREE.BoxGeometry;
  private crackMeshes: THREE.InstancedMesh[] = [];
  private stalactites: THREE.InstancedMesh;
  private stalactiteMat: THREE.MeshStandardMaterial;
  private crystals: THREE.InstancedMesh;
  private scanMarkers: THREE.InstancedMesh;
  private scanTimer = 0;
  private dust: THREE.Points;

  // Hero gem
  private gemGroup: THREE.Group;
  private gemLight: THREE.PointLight;
  private gemSparkles: THREE.Points;
  private gemCollected = false;

  // Coffin
  private coffinGroup: THREE.Group;
  private coffinWoodMat: THREE.MeshStandardMaterial;
  private coffinLight: THREE.PointLight;
  private coffinFound = false;

  // Camp
  private campGroup: THREE.Group;
  private campLight: THREE.PointLight;
  private campFlame!: THREE.Mesh;
  private machineGroups: Map<MachineKind, THREE.Group> = new Map();
  private machineSpinners: THREE.Object3D[] = [];
  private skyShaftLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // Viewmodel
  private viewModelGroup: THREE.Group;
  private pickaxeGroup: THREE.Group;
  private pickaxeHeadMat!: THREE.MeshStandardMaterial;
  private lanternGroup: THREE.Group;
  private headlamp: THREE.SpotLight;
  private headlampTarget: THREE.Object3D;

  private targetBox: THREE.LineSegments;

  private torches: PlacedTorch[] = [];
  private torchLights: THREE.PointLight[] = [];
  private lavaLights: THREE.PointLight[] = [];
  private dynamites: LitDynamite[] = [];
  private particles: Particle[] = [];

  // Player physics
  private playerPos = new THREE.Vector3();
  private playerVel = new THREE.Vector3();
  private onGround = false;
  private yaw = 0;
  private pitch = -0.12;
  private walkBob = 0;
  private stepTimer = 0;
  private swingAnim = 0;
  private swingCooldown = 0;
  private shake = 0;

  // Progression
  private screen: GameScreen = 'title';
  private level = 1;
  private gold = STARTING_GOLD;
  private tiers: Record<UpgradeCategory, number> = defaultTiers();
  private tools: Record<ToolKind, number> = { ...STARTING_TOOLS };
  private inventoryMap: Map<BlockType, number> = new Map();
  private storyFound = new Set<number>();
  private activeStoryChapter: number | null = null;
  private health = 100;
  private hurtFlash = 0;
  private inLava = false;
  private lavaTick = 0;
  private scannerCooldown = 0;
  private blocksMined = 0;
  private elapsedSeconds = 0;
  private totalEarned = 0;
  private hasSave = false;
  private activeMachine: MachineKind | null = null;
  private uiBlocked = false;

  // Input
  private heldKeys = new Set<string>();
  private mouseDigHeld = false;
  private dragLookActive = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private currentTarget: TargetBlockInfo | null = null;

  private clock = new THREE.Clock();
  private time = 0;
  private hudEmitTimer = 0;
  private titleAngle = 0;
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: CaveEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      Math.max(1, container.clientHeight || window.innerHeight)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090e);
    this.fog = new THREE.FogExp2(0x07090e, 0.036);
    this.scene.fog = this.fog;

    const aspect =
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(70, aspect, 0.08, 95);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x4b6a88, 0x1a1410, 0.5);
    this.scene.add(this.hemiLight);

    this.skyShaftLight = new THREE.DirectionalLight(0xfff1d6, 1.4);
    this.skyShaftLight.position.set(10, 62, 12);
    this.skyShaftLight.target.position.set(GRID_X * BLOCK_SIZE * 0.5, CAMP_Y * BLOCK_SIZE, GRID_Z * BLOCK_SIZE * 0.5);
    this.scene.add(this.skyShaftLight.target);
    this.skyShaftLight.castShadow = !this.isSoftwareGl;
    this.skyShaftLight.shadow.mapSize.set(1024, 1024);
    const sc = this.skyShaftLight.shadow.camera;
    sc.left = -22;
    sc.right = 22;
    sc.top = 22;
    sc.bottom = -22;
    sc.far = 120;
    this.scene.add(this.skyShaftLight);

    this.textures = createCaveTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.blockGeo = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);

    for (const bt of RENDERABLE_TYPES) {
      const set = this.textures.blocks[bt]!;
      const crystal = bt === BlockType.CrystalWall || bt === BlockType.VoidCrystal;
      const ore = isOre(bt);
      const lava = bt === BlockType.Lava;
      const glass = bt === BlockType.Obsidian;
      const mat = new THREE.MeshStandardMaterial({
        map: set.map,
        roughness: crystal ? 0.18 : ore ? 0.4 : glass ? 0.22 : lava ? 0.9 : 0.9,
        metalness: crystal ? 0.2 : ore ? 0.35 : glass ? 0.3 : 0.02,
        emissive: set.emissiveMap ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
        emissiveMap: set.emissiveMap ?? null,
        emissiveIntensity: lava ? 1.6 : crystal ? 0.75 : ore ? 0.35 : 0,
        transparent: false,
        alphaTest: bt === BlockType.Ladder ? 0.5 : 0,
        side: bt === BlockType.Ladder ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.blockMaterials.set(bt, mat);
      const maxCount = bt === BlockType.Ladder ? 250 : bt === BlockType.Lava ? 400 : 3600;
      const geo =
        bt === BlockType.Ladder
          ? new THREE.BoxGeometry(BLOCK_SIZE * 0.8, BLOCK_SIZE, BLOCK_SIZE * 0.1)
          : bt === BlockType.Lava
            ? new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE * 0.82, BLOCK_SIZE)
            : this.blockGeo;
      const inst = new THREE.InstancedMesh(geo, mat, maxCount);
      inst.count = 0;
      inst.castShadow = !this.isSoftwareGl && bt !== BlockType.Ladder && bt !== BlockType.Lava;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.setColorAt(0, _color.setRGB(1, 1, 1));
      this.scene.add(inst);
      this.blockInstances.set(bt, inst);
    }

    // Crack overlays
    const crackGeo = new THREE.BoxGeometry(BLOCK_SIZE * 1.012, BLOCK_SIZE * 1.012, BLOCK_SIZE * 1.012);
    this.textures.cracks.forEach((tex) => {
      const m = new THREE.InstancedMesh(
        crackGeo,
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }),
        24
      );
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
      this.crackMeshes.push(m);
    });

    // Cave decorations: stalactites / stalagmites and glowing crystal clusters
    this.stalactiteMat = new THREE.MeshStandardMaterial({ color: 0x8b8579, roughness: 0.85 });
    this.stalactites = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1, 6), this.stalactiteMat, 900);
    this.stalactites.count = 0;
    this.stalactites.frustumCulled = false;
    this.stalactites.castShadow = false;
    this.stalactites.setColorAt(0, _color.setRGB(1, 1, 1));
    this.scene.add(this.stalactites);

    this.crystals = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.1,
      }),
      500
    );
    this.crystals.count = 0;
    this.crystals.frustumCulled = false;
    this.crystals.setColorAt(0, _color.setRGB(1, 1, 1));
    this.scene.add(this.crystals);

    // Scanner markers (visible through walls)
    this.scanMarkers = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
        depthWrite: false,
      }),
      260
    );
    this.scanMarkers.count = 0;
    this.scanMarkers.renderOrder = 999;
    this.scanMarkers.frustumCulled = false;
    this.scanMarkers.setColorAt(0, _color.setRGB(1, 1, 1));
    this.scene.add(this.scanMarkers);

    // Floating dust motes
    {
      const count = this.isSoftwareGl ? 120 : 380;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 16;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.dust = new THREE.Points(
        g,
        new THREE.PointsMaterial({
          color: 0xffe2b0,
          map: softDotTexture(),
          size: 0.07,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      this.dust.frustumCulled = false;
      this.scene.add(this.dust);
    }

    // Camp
    this.campGroup = new THREE.Group();
    this.campLight = new THREE.PointLight(0xffaa44, 4.2, 20, 1.5);
    this.buildCampProps();
    this.scene.add(this.campGroup);

    // Gem
    this.gemGroup = new THREE.Group();
    this.gemLight = new THREE.PointLight(0x38bdf8, 4.5, 18, 1.4);
    this.gemSparkles = this.buildGem();
    this.scene.add(this.gemGroup);

    // Coffin
    this.coffinGroup = new THREE.Group();
    this.coffinWoodMat = new THREE.MeshStandardMaterial({ color: 0x4a2511, roughness: 0.75, metalness: 0.05 });
    this.coffinLight = new THREE.PointLight(0xa855f7, 1.6, 7, 1.6);
    this.buildCoffin();
    this.scene.add(this.coffinGroup);

    // Viewmodel
    this.viewModelGroup = new THREE.Group();
    this.camera.add(this.viewModelGroup);
    this.pickaxeGroup = this.buildPickaxeViewModel();
    this.pickaxeGroup.position.set(0.42, -0.34, -0.58);
    this.viewModelGroup.add(this.pickaxeGroup);
    this.lanternGroup = this.buildLanternViewModel();
    this.lanternGroup.position.set(-0.46, -0.34, -0.52);
    this.viewModelGroup.add(this.lanternGroup);

    this.headlampTarget = new THREE.Object3D();
    this.headlampTarget.position.set(0, 0, -10);
    this.camera.add(this.headlampTarget);
    this.headlamp = new THREE.SpotLight(0xffe6b3, 4.6, 22, Math.PI / 4.2, 0.55, 1.35);
    this.headlamp.position.set(0, 0.05, 0);
    this.headlamp.target = this.headlampTarget;
    this.camera.add(this.headlamp);

    const edges = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(BLOCK_SIZE * 1.02, BLOCK_SIZE * 1.02, BLOCK_SIZE * 1.02)
    );
    this.targetBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
    );
    this.targetBox.visible = false;
    this.scene.add(this.targetBox);

    for (let i = 0; i < 5; i++) {
      const pl = new THREE.PointLight(0xff9d3b, 0, 12, 1.6);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xff5a1f, 0, 11, 1.4);
      this.scene.add(pl);
      this.lavaLights.push(pl);
    }

    const shardGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85, emissive: 0x000000 });
      const mesh = new THREE.Mesh(shardGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ active: false, mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.5, gravity: 13.5 });
    }

    this.loadSave();
    this.buildLevel();

    if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  /* ================================================================ */
  /*  Model builders                                                  */
  /* ================================================================ */

  private buildCampProps(): void {
    const g = this.campGroup;
    // Campfire (placed to the right-front of spawn)
    const fire = new THREE.Group();
    fire.position.set(1.7, 0, 0.9);
    const logMat = new THREE.MeshStandardMaterial({ color: 0x4a2a12, roughness: 0.95 });
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.8, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 4) * Math.PI;
      log.position.y = 0.08;
      fire.add(log);
    }
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), stoneMat);
      const a = (i / 9) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5);
      fire.add(s);
    }
    this.campFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.6, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    this.campFlame.position.y = 0.42;
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.38, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    inner.position.y = -0.08;
    this.campFlame.add(inner);
    fire.add(this.campFlame);
    this.campLight.position.set(0, 1.4, 0);
    fire.add(this.campLight);
    g.add(fire);

    // Tent
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.9, side: THREE.DoubleSide });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.9, 4, 1, true), tentMat);
    tent.rotation.y = Math.PI / 4;
    tent.position.set(-2.4, 0.95, 2.6);
    g.add(tent);

    // Crates & barrels
    const crateTex = this.textures.blocks[BlockType.WoodSupport]!.map;
    const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.8 });
    [
      [2.6, 0.3, 2.8, 0.6, 0.2],
      [3.1, 0.3, 2.1, 0.6, -0.3],
      [2.8, 0.9, 2.5, 0.55, 0.5],
    ].forEach(([x, y, z, s, r]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      c.position.set(x, y, z);
      c.rotation.y = r;
      c.castShadow = true;
      g.add(c);
    });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.7 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8, roughness: 0.4 });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 12), barrelMat);
    barrel.position.set(-3.2, 0.4, -0.6);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 16), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const band2 = band.clone();
    band2.position.y = -0.22;
    barrel.add(band, band2);
    g.add(barrel);
  }

  private buildMachines(placements: MachinePlacement[]): void {
    this.machineGroups.forEach((m) => this.scene.remove(m));
    this.machineGroups.clear();
    this.machineSpinners = [];

    const specs: Record<MachineKind, { title: string; sub: string; accent: string; color: number; icon: string }> = {
      sell: { title: 'آلة البيع', sub: 'بيع الخامات', accent: '#34d399', color: 0x10b981, icon: '💰' },
      upgrade: { title: 'آلة التطوير', sub: 'ترقية المعدات', accent: '#fbbf24', color: 0xf59e0b, icon: '⚒' },
      tools: { title: 'آلة الأدوات', sub: 'شراء الأدوات', accent: '#38bdf8', color: 0x0ea5e9, icon: '🧨' },
    };

    for (const p of placements) {
      const spec = specs[p.kind];
      const g = new THREE.Group();
      g.position.set(p.x * BLOCK_SIZE, (CAMP_Y - 0.5) * BLOCK_SIZE, p.z * BLOCK_SIZE);
      g.rotation.y = p.facing;

      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
      const trimMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        metalness: 0.4,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.5, 1.0), bodyMat);
      body.position.y = 1.25;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 1.12), trimMat);
      hood.position.y = 2.6;
      g.add(hood);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 1.1), bodyMat);
      plinth.position.y = 0.07;
      g.add(plinth);

      // Screen with Arabic sign
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.0, 1.25),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(spec.title, spec.sub, spec.accent, spec.icon) })
      );
      screen.position.set(0, 1.62, 0.505);
      g.add(screen);

      // Side neon strips
      [-0.69, 0.69].forEach((x) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, 0.05), trimMat);
        strip.position.set(x, 1.25, 0.5);
        g.add(strip);
      });

      // Tray / slot
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 }));
      tray.position.set(0, 0.6, 0.55);
      g.add(tray);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.03), trimMat);
      slot.position.set(0, 0.86, 0.51);
      g.add(slot);

      // Rotating top ornament
      let spinner: THREE.Object3D;
      if (p.kind === 'sell') {
        spinner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.07, 24),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 1, roughness: 0.2, emissive: 0x92400e, emissiveIntensity: 0.4 })
        );
        spinner.rotation.x = Math.PI / 2;
        const holder = new THREE.Group();
        holder.add(spinner);
        spinner = holder;
      } else if (p.kind === 'upgrade') {
        const gear = new THREE.Group();
        const gm = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.25 });
        gear.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 20), gm));
        for (let i = 0; i < 8; i++) {
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), gm);
          const a = (i / 8) * Math.PI * 2;
          tooth.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0);
          gear.add(tooth);
        }
        spinner = gear;
      } else {
        const stick = new THREE.Group();
        const dm = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, emissive: 0x450a0a, emissiveIntensity: 0.4 });
        for (let i = 0; i < 3; i++) {
          const d = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), dm);
          d.position.x = (i - 1) * 0.15;
          stick.add(d);
        }
        spinner = stick;
      }
      spinner.position.y = 3.05;
      g.add(spinner);
      this.machineSpinners.push(spinner);

      this.scene.add(g);
      this.machineGroups.set(p.kind, g);
    }
  }

  private buildGem(): THREE.Points {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 1.1,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        flatShading: true,
      })
    );
    core.scale.set(1, 1.35, 1);
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.72, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.22,
        roughness: 0,
        metalness: 0,
        flatShading: true,
        depthWrite: false,
      })
    );
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.9,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 10, 40), ringMat);
    ring.rotation.x = Math.PI / 3;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.025, 8, 40), ringMat);
    ring2.rotation.x = -Math.PI / 4;
    ring2.rotation.y = Math.PI / 5;

    const count = 60;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.8 + Math.random() * 0.9;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 1.8;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparkles = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        color: 0xfef9c3,
        map: softDotTexture(),
        size: 0.16,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.gemGroup.add(core, shell, ring, ring2, sparkles, this.gemLight);
    return sparkles;
  }

  private buildCoffin(): void {
    const shape = new THREE.Shape();
    shape.moveTo(-0.26, -0.72);
    shape.lineTo(0.26, -0.72);
    shape.lineTo(0.4, 0.32);
    shape.lineTo(0.28, 0.72);
    shape.lineTo(-0.28, 0.72);
    shape.lineTo(-0.4, 0.32);
    shape.closePath();
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }),
      this.coffinWoodMat
    );
    body.rotation.x = -Math.PI / 2;
    body.castShadow = true;
    const lid = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.02, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({ color: 0x2f160a, roughness: 0.6 })
    );
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = 0.44;
    lid.rotation.z = 0.06;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 1, roughness: 0.25, emissive: 0x3a2a00, emissiveIntensity: 0.5 });
    // Star emblem
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 0.18 : 0.08;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    star.closePath();
    const emblem = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false }), goldMat);
    emblem.rotation.x = -Math.PI / 2;
    emblem.position.set(0, 0.56, -0.12);
    // Chains / bands
    [-0.35, 0.35].forEach((z) => {
      const bandM = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.5, 0.05), goldMat);
      bandM.position.set(0, 0.24, z);
      this.coffinGroup.add(bandM);
    });
    // Candles
    const candleMat = new THREE.MeshStandardMaterial({ color: 0xf5f5dc, roughness: 0.8 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, blending: THREE.AdditiveBlending });
    [[-0.6, 0.55], [0.6, 0.55], [-0.6, -0.55], [0.6, -0.55]].forEach(([x, z]) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.28, 8), candleMat);
      c.position.set(x, 0.14, z);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), flameMat);
      f.position.y = 0.19;
      c.add(f);
      this.coffinGroup.add(c);
    });
    this.coffinLight.position.set(0, 1.0, 0);
    this.coffinGroup.add(body, lid, emblem, this.coffinLight);
  }

  private buildPickaxeViewModel(): THREE.Group {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.027, 0.64, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.85 })
    );
    handle.rotation.x = -0.35;
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.95 });
    for (let i = 0; i < 4; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.008, 6, 10), gripMat);
      wrap.rotation.x = Math.PI / 2 - 0.35;
      wrap.position.set(0, -0.24 + i * 0.045, 0.085 - i * 0.016);
      g.add(wrap);
    }
    this.pickaxeHeadMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.42), this.pickaxeHeadMat);
    headBar.position.set(0, 0.25, -0.1);
    headBar.rotation.x = -0.35;
    const tipFront = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 4), this.pickaxeHeadMat);
    tipFront.rotation.x = -Math.PI / 2 - 0.35;
    tipFront.position.set(0, 0.33, -0.35);
    const tipBack = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 4), this.pickaxeHeadMat);
    tipBack.rotation.x = Math.PI / 2 - 0.35;
    tipBack.position.set(0, 0.18, 0.12);
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8, roughness: 0.4 })
    );
    collar.position.set(0, 0.25, -0.1);
    collar.rotation.x = -0.35;
    g.add(handle, headBar, tipFront, tipBack, collar);
    g.rotation.set(0.1, -0.25, 0.12);
    return g;
  }

  private buildLanternViewModel(): THREE.Group {
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0xb47b2b, roughness: 0.3, metalness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10), brass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.06, 10), brass);
    cap.position.y = 0.22;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 14, Math.PI), brass);
    handle.position.y = 0.26;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.2 })
    );
    glass.position.y = 0.11;
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.17, 0.008), brass);
      const a = (i / 4) * Math.PI * 2;
      bar.position.set(Math.cos(a) * 0.058, 0.11, Math.sin(a) * 0.058);
      g.add(bar);
    }
    g.add(base, cap, glass, handle);
    return g;
  }

  /* ================================================================ */
  /*  Save / load / level lifecycle                                    */
  /* ================================================================ */

  private loadSave(): void {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as SaveData;
      this.level = Math.max(1, Math.min(MAX_LEVEL, d.level || 1));
      this.gold = d.gold ?? STARTING_GOLD;
      this.tiers = { ...defaultTiers(), ...(d.tiers || {}) };
      this.tools = { ...STARTING_TOOLS, ...(d.tools || {}) };
      this.storyFound = new Set(d.storyFound || []);
      this.totalEarned = d.totalEarned || 0;
      this.blocksMined = d.blocksMined || 0;
      this.elapsedSeconds = d.elapsedSeconds || 0;
      this.inventoryMap = new Map((d.inventory || []).map(([k, v]) => [k as BlockType, v]));
      this.hasSave = true;
    } catch {
      this.hasSave = false;
    }
  }

  private writeSave(): void {
    const d: SaveData = {
      level: this.level,
      gold: this.gold,
      tiers: this.tiers,
      tools: this.tools,
      storyFound: [...this.storyFound],
      totalEarned: this.totalEarned,
      blocksMined: this.blocksMined,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      inventory: [...this.inventoryMap.entries()],
    };
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(d));
      this.hasSave = true;
    } catch {
      // storage unavailable — progress just won't persist
    }
  }

  private get levelDef(): LevelDef {
    return getLevelDef(this.level);
  }

  private buildLevel(): void {
    const def = this.levelDef;
    const data = generateCaveWorld(def);
    this.grid = data.grid;
    this.naturalAir = data.naturalAir;
    this.campPosGrid = data.campPosGrid;
    this.gemGrid = data.gemGrid;
    this.coffinGrid = data.coffinGrid;
    this.lavaCells = data.lavaCells;
    this.machinePlacements = data.machines;
    this.levelSeed = Math.random() * 1000;
    this.blockDamage.clear();
    this.gemCollected = false;
    this.gemGroup.visible = true;
    this.coffinFound = this.storyFound.has(this.level);
    this.scanTimer = 0;
    this.scanMarkers.count = 0;

    this.machineCells.clear();
    for (const m of data.machines) {
      this.machineCells.set(gridIndex(m.x, m.y, m.z), m.kind);
      this.machineCells.set(gridIndex(m.x, m.y + 1, m.z), m.kind);
    }
    this.buildMachines(data.machines);

    // If this level's coffin was already opened earlier, leave an empty crypt
    if (this.coffinFound) {
      this.grid[gridIndex(this.coffinGrid.x, this.coffinGrid.y, this.coffinGrid.z)] = BlockType.Air;
    }
    this.coffinGroup.visible = !this.coffinFound;
    this.coffinGroup.position.set(
      this.coffinGrid.x * BLOCK_SIZE,
      (this.coffinGrid.y - 0.5) * BLOCK_SIZE,
      this.coffinGrid.z * BLOCK_SIZE
    );
    this.coffinGroup.rotation.y = Math.random() * Math.PI;
    const crystalCoffin = this.level === MAX_LEVEL;
    this.coffinWoodMat.color.setHex(crystalCoffin ? 0x4c1d95 : 0x4a2511);
    this.coffinWoodMat.emissive.setHex(crystalCoffin ? 0x6b21a8 : 0x000000);
    this.coffinWoodMat.emissiveIntensity = crystalCoffin ? 0.6 : 0;
    this.coffinWoodMat.metalness = crystalCoffin ? 0.3 : 0.05;
    this.coffinWoodMat.roughness = crystalCoffin ? 0.15 : 0.75;

    // Clear torches & dynamite
    this.torches.forEach((t) => this.scene.remove(t.mesh));
    this.torches = [];
    this.dynamites.forEach((d) => this.scene.remove(d.mesh));
    this.dynamites = [];

    // Atmosphere per level
    this.fog.color.setHex(def.fogColor);
    this.fog.density = def.fogDensity;
    (this.scene.background as THREE.Color).setHex(def.fogColor);
    this.hemiLight.color.setHex(def.hemiSky);
    this.hemiLight.groundColor.setHex(def.hemiGround);
    const stoneTint: Record<number, number> = {
      [BlockType.Dirt]: 0x8a6a4a,
      [BlockType.Limestone]: 0x8b8579,
      [BlockType.Basalt]: 0x3d424e,
      [BlockType.Obsidian]: 0x2a1c3a,
    };
    this.stalactiteMat.color.setHex(stoneTint[def.strata[Math.min(1, def.strata.length - 1)].block] ?? 0x8b8579);

    this.campGroup.position.set(
      this.campPosGrid.x * BLOCK_SIZE,
      (this.campPosGrid.y - 0.5) * BLOCK_SIZE,
      this.campPosGrid.z * BLOCK_SIZE
    );
    this.gemGroup.position.set(this.gemGrid.x * BLOCK_SIZE, this.gemGrid.y * BLOCK_SIZE, this.gemGrid.z * BLOCK_SIZE);

    this.health = this.maxHealth;
    this.teleportToCamp();
    this.updateGearVisuals();
    this.rebuildExposedInstances();
    this.emitHud();
  }

  /** Start a brand-new run from level 1 */
  public newGame(): void {
    this.level = 1;
    this.gold = STARTING_GOLD;
    this.tiers = defaultTiers();
    this.tools = { ...STARTING_TOOLS };
    this.inventoryMap.clear();
    this.storyFound.clear();
    this.totalEarned = 0;
    this.blocksMined = 0;
    this.elapsedSeconds = 0;
    this.buildLevel();
    this.writeSave();
  }

  /** Regenerate the current level (keeps gear & gold) */
  public regenerateLevel(): void {
    this.buildLevel();
    this.writeSave();
  }

  public nextLevel(): void {
    if (this.level < MAX_LEVEL) this.level += 1;
    this.buildLevel();
    this.writeSave();
    this.callbacks.onToast({ text: `المرحلة ${this.level}: ${this.levelDef.nameAr}`, tone: 'cyan' });
  }

  private teleportToCamp(): void {
    this.playerPos.set(
      this.campPosGrid.x * BLOCK_SIZE,
      (this.campPosGrid.y - 0.5) * BLOCK_SIZE + 0.05,
      this.campPosGrid.z * BLOCK_SIZE
    );
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.18;
  }

  private updateGearVisuals(): void {
    const pickColors = [0x94a3b8, 0xe2e8f0, 0x2563eb, 0x67e8f9, 0xd946ef, 0xfbbf24];
    const t = this.tiers.pickaxe;
    const c = pickColors[t - 1] ?? 0x94a3b8;
    this.pickaxeHeadMat.color.setHex(c);
    this.pickaxeHeadMat.emissive.setHex(t >= 4 ? c : 0x000000);
    this.pickaxeHeadMat.emissiveIntensity = t >= 4 ? 0.35 + (t - 4) * 0.2 : 0;

    const lt = this.tiers.lantern;
    this.headlamp.distance = getTierDef('lantern', lt).statValue;
    this.headlamp.intensity = 4.2 + (lt - 1) * 1.7;
    this.headlamp.angle = Math.PI / (4.3 - (lt - 1) * 0.4);
  }

  /* ================================================================ */
  /*  World rendering                                                  */
  /* ================================================================ */

  private isBlockExposed(x: number, y: number, z: number): boolean {
    const dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    for (const [dx, dy, dz] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (!inBounds(nx, ny, nz)) return true;
      if (TRANSPARENT.has(this.grid[gridIndex(nx, ny, nz)])) return true;
    }
    return false;
  }

  private rebuildExposedInstances(): void {
    const counts = new Map<BlockType, number>();
    this.blockInstances.forEach((_, bt) => counts.set(bt, 0));
    let stal = 0;
    let crys = 0;
    const deep = this.level >= 2;
    const crystalColors = [0xa855f7, 0x22d3ee, 0xf472b6, 0x60a5fa];

    for (let y = 0; y < GRID_Y; y++) {
      for (let z = 0; z < GRID_Z; z++) {
        for (let x = 0; x < GRID_X; x++) {
          const idx = gridIndex(x, y, z);
          const bt = this.grid[idx] as BlockType;

          if (bt === BlockType.Air) {
            if (!this.naturalAir[idx]) continue;
            // Decorations hanging from ceilings / growing from floors
            const above = y + 1 < GRID_Y ? this.grid[gridIndex(x, y + 1, z)] : BlockType.Air;
            const below = y > 0 ? this.grid[gridIndex(x, y - 1, z)] : BlockType.Air;
            const h = hash3(x, y, z, this.levelSeed);
            if (STONES.has(above) && h < 0.42 && stal < this.stalactites.instanceMatrix.count) {
              const len = 0.45 + hash3(z, x, y, this.levelSeed) * 0.9;
              _vec3.set(
                x * BLOCK_SIZE + (h - 0.2) * 0.9,
                (y + 0.5) * BLOCK_SIZE - len / 2,
                z * BLOCK_SIZE + (hash3(y, z, x, 3) - 0.5) * 0.9
              );
              _quat.setFromEuler(_euler.set(Math.PI, 0, 0));
              _scale.set(1, len, 1);
              _mat4.compose(_vec3, _quat, _scale);
              this.stalactites.setMatrixAt(stal, _mat4);
              const shade = 0.75 + hash3(x, z, y, 7) * 0.35;
              this.stalactites.setColorAt(stal, _color.setRGB(shade, shade, shade));
              stal++;
            }
            if (STONES.has(below)) {
              const h2 = hash3(x + 31, y, z, this.levelSeed);
              if (deep && h2 < 0.16 && crys < this.crystals.instanceMatrix.count) {
                const cc = crystalColors[Math.floor(hash3(x, y, z, 11) * crystalColors.length)];
                for (let k = 0; k < 3 && crys < this.crystals.instanceMatrix.count; k++) {
                  const s = 0.6 + hash3(x, k, z, 5) * 0.9;
                  _vec3.set(
                    x * BLOCK_SIZE + (hash3(k, x, z, 2) - 0.5) * 0.8,
                    (y - 0.5) * BLOCK_SIZE + 0.18 * s,
                    z * BLOCK_SIZE + (hash3(z, k, x, 4) - 0.5) * 0.8
                  );
                  _quat.setFromEuler(_euler.set((hash3(k, k, x, 1) - 0.5) * 0.7, k, (hash3(z, k, k, 9) - 0.5) * 0.7));
                  _scale.set(s * 0.6, s * 1.6, s * 0.6);
                  _mat4.compose(_vec3, _quat, _scale);
                  this.crystals.setMatrixAt(crys, _mat4);
                  this.crystals.setColorAt(crys, _color.setHex(cc));
                  crys++;
                }
              } else if (h2 > 0.86 && stal < this.stalactites.instanceMatrix.count) {
                const len = 0.4 + hash3(z, y, x, 13) * 0.7;
                _vec3.set(x * BLOCK_SIZE, (y - 0.5) * BLOCK_SIZE + len / 2, z * BLOCK_SIZE);
                _quat.identity();
                _scale.set(1.3, len, 1.3);
                _mat4.compose(_vec3, _quat, _scale);
                this.stalactites.setMatrixAt(stal, _mat4);
                this.stalactites.setColorAt(stal, _color.setRGB(0.8, 0.8, 0.8));
                stal++;
              }
            }
            continue;
          }

          if (bt === BlockType.LegendaryGem || bt === BlockType.Machine || bt === BlockType.Coffin) continue;
          if (bt !== BlockType.Ladder && bt !== BlockType.Lava && !this.isBlockExposed(x, y, z)) continue;

          const inst = this.blockInstances.get(bt);
          if (!inst) continue;
          const i = counts.get(bt) || 0;
          if (i >= inst.instanceMatrix.count) continue;

          const dmg = this.blockDamage.get(idx) || 0;
          const hardness = BLOCK_CATALOG[bt].hardness;
          const shrink = dmg > 0 && hardness < 9000 ? 1 - (dmg / hardness) * 0.08 : 1;
          _scale.setScalar(shrink);
          _vec3.set(x * BLOCK_SIZE, y * BLOCK_SIZE - (bt === BlockType.Lava ? BLOCK_SIZE * 0.09 : 0), z * BLOCK_SIZE);
          _quat.identity();
          if (bt === BlockType.Ladder) {
            // lean the ladder against the nearest solid wall
            const walls: Array<[number, number, number]> = [
              [0, 0, -1],
              [0, 0, 1],
              [-1, 0, 0],
              [1, 0, 0],
            ];
            for (const [dx, , dz] of walls) {
              if (inBounds(x + dx, y, z + dz) && BLOCK_CATALOG[this.grid[gridIndex(x + dx, y, z + dz)] as BlockType].isSolid) {
                _vec3.x += dx * BLOCK_SIZE * 0.42;
                _vec3.z += dz * BLOCK_SIZE * 0.42;
                if (dx !== 0) _quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
                break;
              }
            }
          }
          _mat4.compose(_vec3, _quat, _scale);
          inst.setMatrixAt(i, _mat4);
          // subtle per-block brightness variation
          const v = bt === BlockType.Lava || bt === BlockType.Ladder ? 1 : 0.82 + hash3(x, y, z, 1.7) * 0.24;
          inst.setColorAt(i, _color.setRGB(v, v, v * (0.97 + hash3(z, x, y, 2) * 0.06)));
          counts.set(bt, i + 1);
        }
      }
    }

    this.blockInstances.forEach((inst, bt) => {
      inst.count = counts.get(bt) || 0;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    });
    this.stalactites.count = stal;
    this.stalactites.instanceMatrix.needsUpdate = true;
    if (this.stalactites.instanceColor) this.stalactites.instanceColor.needsUpdate = true;
    this.crystals.count = crys;
    this.crystals.instanceMatrix.needsUpdate = true;
    if (this.crystals.instanceColor) this.crystals.instanceColor.needsUpdate = true;

    this.rebuildCracks();
  }

  private rebuildCracks(): void {
    const counts = [0, 0, 0];
    this.blockDamage.forEach((dmg, idx) => {
      const bt = this.grid[idx] as BlockType;
      const hardness = BLOCK_CATALOG[bt].hardness;
      if (hardness >= 9000) return;
      const stage = Math.min(2, Math.floor((dmg / hardness) * 3));
      const mesh = this.crackMeshes[stage];
      if (counts[stage] >= mesh.instanceMatrix.count) return;
      const x = idx % GRID_X;
      const z = Math.floor(idx / GRID_X) % GRID_Z;
      const y = Math.floor(idx / (GRID_X * GRID_Z));
      _vec3.set(x * BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE);
      _quat.identity();
      _scale.setScalar(1);
      _mat4.compose(_vec3, _quat, _scale);
      mesh.setMatrixAt(counts[stage]++, _mat4);
    });
    this.crackMeshes.forEach((m, i) => {
      m.count = counts[i];
      m.instanceMatrix.needsUpdate = true;
    });
  }

  /* ================================================================ */
  /*  Targeting & digging                                              */
  /* ================================================================ */

  private rayMarchTargetBlock(): TargetBlockInfo | null {
    this.camera.getWorldDirection(_dir);
    const origin = this.camera.position;
    let prevX = Math.round(origin.x / BLOCK_SIZE);
    let prevY = Math.round(origin.y / BLOCK_SIZE);
    let prevZ = Math.round(origin.z / BLOCK_SIZE);

    for (let d = 0.3; d <= 4.8; d += 0.06) {
      const gx = Math.round((origin.x + _dir.x * d) / BLOCK_SIZE);
      const gy = Math.round((origin.y + _dir.y * d) / BLOCK_SIZE);
      const gz = Math.round((origin.z + _dir.z * d) / BLOCK_SIZE);
      if (!inBounds(gx, gy, gz)) continue;
      const idx = gridIndex(gx, gy, gz);
      const bt = this.grid[idx] as BlockType;
      if (bt !== BlockType.Air && bt !== BlockType.Lava) {
        const info = BLOCK_CATALOG[bt];
        const dmg = this.blockDamage.get(idx) || 0;
        const machine = bt === BlockType.Machine ? this.machineCells.get(idx) ?? null : null;
        return {
          gx,
          gy,
          gz,
          nx: THREE.MathUtils.clamp(prevX - gx, -1, 1),
          ny: THREE.MathUtils.clamp(prevY - gy, -1, 1),
          nz: THREE.MathUtils.clamp(prevZ - gz, -1, 1),
          blockType: bt,
          nameAr: machine ? this.machineName(machine) : info.nameAr,
          damageRatio: info.hardness < 9000 ? THREE.MathUtils.clamp(dmg / info.hardness, 0, 1) : 0,
          canMine: info.hardness < 9000 && this.tiers.pickaxe >= info.minTier,
          minTierNeeded: info.minTier,
          machine,
        };
      }
      prevX = gx;
      prevY = gy;
      prevZ = gz;
    }
    return null;
  }

  private machineName(kind: MachineKind): string {
    return kind === 'sell' ? 'آلة البيع' : kind === 'upgrade' ? 'آلة التطوير' : 'آلة الأدوات';
  }

  private tryInteract(): boolean {
    const t = this.currentTarget;
    if (t?.machine) {
      this.openMachine(t.machine);
      return true;
    }
    // Fallback: closest machine within reach
    let best: MachinePlacement | null = null;
    let bestD = MACHINE_REACH;
    for (const m of this.machinePlacements) {
      const d = Math.hypot(
        m.x * BLOCK_SIZE - this.playerPos.x,
        (m.y - 0.5) * BLOCK_SIZE - this.playerPos.y,
        m.z * BLOCK_SIZE - this.playerPos.z
      );
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) {
      this.openMachine(best.kind);
      return true;
    }
    return false;
  }

  private openMachine(kind: MachineKind): void {
    this.activeMachine = kind;
    this.mouseDigHeld = false;
    caveAudio.playTorchIgnite();
    this.callbacks.onOpenMachine(kind);
  }

  public closeMachine(): void {
    this.activeMachine = null;
  }

  public setUiBlocked(blocked: boolean): void {
    this.uiBlocked = blocked;
    if (blocked) {
      this.heldKeys.clear();
      this.mouseDigHeld = false;
      this.dragLookActive = false;
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    }
  }

  private performSwingDig(): void {
    if (this.swingCooldown > 0) return;
    const target = this.currentTarget;

    if (target?.machine) {
      this.mouseDigHeld = false;
      this.openMachine(target.machine);
      return;
    }

    this.swingCooldown = getTierDef('gloves', this.tiers.gloves).statValue;
    this.swingAnim = 1.0;
    if (!target) return;

    const info = BLOCK_CATALOG[target.blockType];
    if (info.hardness >= 9000) {
      caveAudio.playPickaxeHit(true, false);
      return;
    }

    if (this.tiers.pickaxe < info.minTier) {
      caveAudio.playPickaxeHit(true, true);
      this.shake = 0.06;
      const reqName = getTierDef('pickaxe', info.minTier).nameAr;
      this.callbacks.onToast({ text: `هذا الصخر يتطلب: ${reqName} (آلة التطوير)`, tone: 'crimson' });
      return;
    }

    const pickPower = getTierDef('pickaxe', this.tiers.pickaxe).statValue;
    const idx = gridIndex(target.gx, target.gy, target.gz);
    const nextDmg = (this.blockDamage.get(idx) || 0) + pickPower;
    const worldPos = new THREE.Vector3(target.gx * BLOCK_SIZE, target.gy * BLOCK_SIZE, target.gz * BLOCK_SIZE);
    // shards burst from the face we hit
    worldPos.x += target.nx * BLOCK_SIZE * 0.5;
    worldPos.y += target.ny * BLOCK_SIZE * 0.5;
    worldPos.z += target.nz * BLOCK_SIZE * 0.5;
    this.spawnShards(worldPos, info.colorHex, 6, isOre(target.blockType));
    this.shake = 0.045;
    caveAudio.playPickaxeHit(
      target.blockType !== BlockType.Dirt,
      target.blockType === BlockType.CrystalWall ||
        target.blockType === BlockType.VoidCrystal ||
        target.blockType === BlockType.LegendaryGem ||
        isOre(target.blockType)
    );

    if (nextDmg >= info.hardness) {
      this.breakBlock(target.gx, target.gy, target.gz, true);
    } else {
      this.blockDamage.set(idx, nextDmg);
      this.rebuildExposedInstances();
    }
    this.emitHud();
  }

  /** Removes a block, collecting ores / triggering gem & coffin events */
  private breakBlock(gx: number, gy: number, gz: number, rebuild: boolean): void {
    const idx = gridIndex(gx, gy, gz);
    const bt = this.grid[idx] as BlockType;
    const info = BLOCK_CATALOG[bt];
    const worldPos = new THREE.Vector3(gx * BLOCK_SIZE, gy * BLOCK_SIZE, gz * BLOCK_SIZE);
    this.blockDamage.delete(idx);
    this.grid[idx] = BlockType.Air;
    this.blocksMined += 1;
    this.spawnShards(worldPos, info.colorHex, 12, isOre(bt));
    caveAudio.playBlockBreak(info.value > 0);

    if (bt === BlockType.LegendaryGem) {
      this.onGemCollected();
    } else if (bt === BlockType.Coffin) {
      this.onCoffinOpened();
    } else if (isOre(bt)) {
      if (this.getBackpackCount() < this.getBackpackCapacity()) {
        this.inventoryMap.set(bt, (this.inventoryMap.get(bt) || 0) + 1);
        this.callbacks.onToast({ text: `+1 ${info.nameAr} (${info.value} ذهب)`, tone: 'emerald' });
      } else {
        this.callbacks.onToast({ text: 'الحقيبة ممتلئة! عد إلى آلة البيع في المعسكر', tone: 'crimson' });
      }
    }
    if (rebuild) this.rebuildExposedInstances();
  }

  private onGemCollected(): void {
    this.gemCollected = true;
    this.gemGroup.visible = false;
    const reward = this.levelDef.gemReward;
    this.gold += reward;
    this.totalEarned += reward;
    caveAudio.playVictoryFanfare();
    this.screen = 'victory';
    this.heldKeys.clear();
    this.mouseDigHeld = false;
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.callbacks.onToast({ text: `تم استخراج الجوهرة! +${reward} ذهب`, tone: 'gold' });
    this.writeSave();
  }

  private onCoffinOpened(): void {
    this.coffinFound = true;
    this.coffinGroup.visible = false;
    const chapter = getStoryChapter(this.level);
    this.storyFound.add(this.level);
    if (chapter) {
      this.gold += chapter.rewardGold;
      this.totalEarned += chapter.rewardGold;
      (Object.keys(chapter.rewardTools) as ToolKind[]).forEach((k) => {
        this.tools[k] = Math.min(TOOL_DEFS[k].max, this.tools[k] + (chapter.rewardTools[k] || 0));
      });
    }
    this.spawnShards(this.coffinGroup.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xa855f7, 24, true);
    caveAudio.playCoffinOpen();
    this.activeStoryChapter = this.level;
    this.screen = 'story';
    this.heldKeys.clear();
    this.mouseDigHeld = false;
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    if (this.storyFound.size === STORY_CHAPTERS.length) {
      this.callbacks.onToast({ text: 'اكتملت القصة! +10% دائمة على سعر البيع', tone: 'gold' });
    }
    this.writeSave();
  }

  public closeStory(): void {
    this.activeStoryChapter = null;
  }

  private spawnShards(origin: THREE.Vector3, colorHex: number, count: number, glow = false): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.gravity = 13.5;
      p.mesh.position.copy(origin);
      const m = p.mesh.material as THREE.MeshStandardMaterial;
      m.color.setHex(colorHex);
      m.emissive.setHex(glow ? colorHex : 0x000000);
      m.emissiveIntensity = glow ? 0.8 : 0;
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.8);
      p.mesh.visible = true;
      p.vel.set((Math.random() - 0.5) * 4.5, 1.2 + Math.random() * 3.0, (Math.random() - 0.5) * 4.5);
      if (++spawned >= count) break;
    }
  }

  private spawnFire(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.5 + Math.random() * 0.5;
      p.gravity = -2;
      p.mesh.position.copy(origin);
      const m = p.mesh.material as THREE.MeshStandardMaterial;
      const c = Math.random() > 0.5 ? 0xff7b00 : 0xfde047;
      m.color.setHex(c);
      m.emissive.setHex(c);
      m.emissiveIntensity = 2;
      p.mesh.scale.setScalar(1 + Math.random() * 1.5);
      p.mesh.visible = true;
      p.vel.set((Math.random() - 0.5) * 9, (Math.random() - 0.3) * 8, (Math.random() - 0.5) * 9);
      if (++spawned >= count) break;
    }
  }

  /* ================================================================ */
  /*  Tools                                                            */
  /* ================================================================ */

  private placementCell(yOffset: number): { gx: number; gy: number; gz: number } {
    const t = this.currentTarget;
    if (t && inBounds(t.gx + t.nx, t.gy + t.ny, t.gz + t.nz)) {
      return { gx: t.gx + t.nx, gy: t.gy + t.ny, gz: t.gz + t.nz };
    }
    return {
      gx: Math.round(this.playerPos.x / BLOCK_SIZE),
      gy: Math.round((this.playerPos.y + yOffset) / BLOCK_SIZE),
      gz: Math.round(this.playerPos.z / BLOCK_SIZE),
    };
  }

  private outOf(kind: ToolKind): void {
    this.callbacks.onToast({
      text: `نفدت ${TOOL_DEFS[kind].nameAr}! اشترِ المزيد من آلة الأدوات في المعسكر`,
      tone: 'crimson',
    });
  }

  public placeTorch(): void {
    if (this.tools.torch <= 0) return this.outOf('torch');
    const { gx, gy, gz } = this.placementCell(0.6);
    if (!inBounds(gx, gy, gz)) return;

    const torchGroup = new THREE.Group();
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.035, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.055, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0x3f2a14, roughness: 1 })
    );
    wrap.position.y = 0.24;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.28, 7),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    flame.position.y = 0.42;
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.16, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff7c2, transparent: true, blending: THREE.AdditiveBlending })
    );
    core.position.y = -0.04;
    flame.add(core);
    torchGroup.add(stick, wrap, flame);

    const pos = new THREE.Vector3(gx * BLOCK_SIZE, gy * BLOCK_SIZE, gz * BLOCK_SIZE);
    torchGroup.position.copy(pos);
    this.scene.add(torchGroup);
    this.torches.push({ mesh: torchGroup, flame, pos });
    this.tools.torch -= 1;
    caveAudio.playTorchIgnite();
    this.emitHud();
  }

  public placeLadder(): void {
    if (this.tools.ladder <= 0) return this.outOf('ladder');
    const { gx, gy, gz } = this.placementCell(0.4);
    if (!inBounds(gx, gy, gz) || this.grid[gridIndex(gx, gy, gz)] !== BlockType.Air) return;
    this.grid[gridIndex(gx, gy, gz)] = BlockType.Ladder;
    this.tools.ladder -= 1;
    caveAudio.playPickaxeHit(false, false);
    this.rebuildExposedInstances();
    this.emitHud();
  }

  public throwDynamite(): void {
    if (this.tools.dynamite <= 0) return this.outOf('dynamite');
    const t = this.currentTarget;
    let cell: { gx: number; gy: number; gz: number };
    if (t && !t.machine) {
      cell = { gx: t.gx, gy: t.gy, gz: t.gz };
    } else {
      this.camera.getWorldDirection(_dir);
      cell = {
        gx: Math.round((this.camera.position.x + _dir.x * 3) / BLOCK_SIZE),
        gy: Math.round((this.camera.position.y + _dir.y * 3) / BLOCK_SIZE),
        gz: Math.round((this.camera.position.z + _dir.z * 3) / BLOCK_SIZE),
      };
    }
    if (Math.abs(cell.gy - CAMP_Y) <= 2 && this.isNearCamp()) {
      this.callbacks.onToast({ text: 'ممنوع التفجير داخل المعسكر!', tone: 'crimson' });
      return;
    }
    const g = new THREE.Group();
    const dm = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10), dm);
      s.position.x = (i - 1) * 0.15;
      g.add(s);
    }
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047, blending: THREE.AdditiveBlending, transparent: true })
    );
    spark.position.y = 0.28;
    g.add(spark);
    // place the stick on the face toward the player
    const pos = new THREE.Vector3(cell.gx * BLOCK_SIZE, cell.gy * BLOCK_SIZE, cell.gz * BLOCK_SIZE);
    if (t && !t.machine) {
      pos.x += t.nx * BLOCK_SIZE * 0.55;
      pos.y += t.ny * BLOCK_SIZE * 0.55;
      pos.z += t.nz * BLOCK_SIZE * 0.55;
    }
    g.position.copy(pos);
    this.scene.add(g);
    this.dynamites.push({ ...cell, timer: 1.8, mesh: g });
    this.tools.dynamite -= 1;
    caveAudio.playFuse();
    this.callbacks.onToast({ text: 'ابتعد! الديناميت سينفجر…', tone: 'crimson' });
    this.emitHud();
  }

  private explode(d: LitDynamite): void {
    this.scene.remove(d.mesh);
    const center = d.mesh.position.clone();
    caveAudio.playExplosion();
    this.spawnFire(center, 30);
    let broken = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = d.gx + dx;
          const y = d.gy + dy;
          const z = d.gz + dz;
          if (!inBounds(x, y, z)) continue;
          const bt = this.grid[gridIndex(x, y, z)] as BlockType;
          if (bt === BlockType.Air || bt === BlockType.Lava || bt === BlockType.LegendaryGem) continue;
          const info = BLOCK_CATALOG[bt];
          if (info.hardness >= 9000 || info.minTier > this.tiers.pickaxe) continue;
          this.breakBlock(x, y, z, false);
          broken++;
        }
      }
    }
    if (broken) this.rebuildExposedInstances();
    const dist = center.distanceTo(_vec3.copy(this.playerPos).setY(this.playerPos.y + 0.8));
    this.shake = Math.max(this.shake, dist < 10 ? 0.35 * (1 - dist / 10) + 0.05 : 0.04);
    if (dist < 3.6) this.damage(45 * (1 - dist / 4.5), 'انفجار');
    this.emitHud();
  }

  public drinkPotion(): void {
    if (this.tools.potion <= 0) return this.outOf('potion');
    if (this.health >= this.maxHealth) {
      this.callbacks.onToast({ text: 'صحتك ممتلئة بالفعل', tone: 'cyan' });
      return;
    }
    this.tools.potion -= 1;
    this.health = Math.min(this.maxHealth, this.health + 60);
    caveAudio.playHeal();
    this.callbacks.onToast({ text: '+60 صحة', tone: 'emerald' });
    this.emitHud();
  }

  public recallToCamp(): void {
    if (this.isNearCamp()) {
      this.callbacks.onToast({ text: 'أنت في المعسكر بالفعل', tone: 'cyan' });
      return;
    }
    if (this.tools.recall <= 0) {
      this.callbacks.onToast({ text: 'لا تملك أحجار عودة! تسلق بالسلالم أو اشترِ من آلة الأدوات', tone: 'crimson' });
      return;
    }
    this.tools.recall -= 1;
    this.teleportToCamp();
    caveAudio.playScan();
    this.callbacks.onToast({ text: 'استخدمت حجر العودة — أنت الآن في المعسكر', tone: 'cyan' });
    this.emitHud();
  }

  /** Free rescue from the pause menu: costs the backpack contents */
  public emergencyRescue(): void {
    this.inventoryMap.clear();
    this.health = this.maxHealth;
    this.teleportToCamp();
    this.callbacks.onToast({ text: 'تم إنقاذك… لكنك فقدت خامات الحقيبة', tone: 'crimson' });
    this.emitHud();
  }

  public scanOres(): void {
    if (this.scannerCooldown > 0) {
      this.callbacks.onToast({ text: `الماسح يعيد الشحن (${Math.ceil(this.scannerCooldown)} ث)`, tone: 'cyan' });
      return;
    }
    const radius = getTierDef('scanner', this.tiers.scanner).statValue;
    const r = Math.ceil(radius / BLOCK_SIZE);
    const px = Math.round(this.playerPos.x / BLOCK_SIZE);
    const py = Math.round((this.playerPos.y + 0.8) / BLOCK_SIZE);
    const pz = Math.round(this.playerPos.z / BLOCK_SIZE);
    let n = 0;
    let coffinSeen = false;
    for (let y = py - r; y <= py + r; y++) {
      for (let z = pz - r; z <= pz + r; z++) {
        for (let x = px - r; x <= px + r; x++) {
          if (!inBounds(x, y, z)) continue;
          if (Math.hypot(x - px, y - py, z - pz) * BLOCK_SIZE > radius) continue;
          const bt = this.grid[gridIndex(x, y, z)] as BlockType;
          const ore = isOre(bt);
          if (!ore && bt !== BlockType.Coffin && bt !== BlockType.LegendaryGem) continue;
          if (n >= this.scanMarkers.instanceMatrix.count) continue;
          if (bt === BlockType.Coffin) coffinSeen = true;
          _vec3.set(x * BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE);
          _quat.identity();
          _scale.setScalar(bt === BlockType.Coffin || bt === BlockType.LegendaryGem ? 2 : 1);
          _mat4.compose(_vec3, _quat, _scale);
          this.scanMarkers.setMatrixAt(n, _mat4);
          this.scanMarkers.setColorAt(n, _color.setHex(bt === BlockType.Coffin ? 0xc084fc : BLOCK_CATALOG[bt].colorHex));
          n++;
        }
      }
    }
    this.scanMarkers.count = n;
    this.scanMarkers.instanceMatrix.needsUpdate = true;
    if (this.scanMarkers.instanceColor) this.scanMarkers.instanceColor.needsUpdate = true;
    this.scanTimer = 7;
    this.scannerCooldown = 12;
    caveAudio.playScan();
    this.callbacks.onToast({
      text: coffinSeen ? `الماسح: ${n - 1} خام… وشيء غامض بنفسجي!` : `الماسح كشف ${n} خاماً ضمن ${radius}م`,
      tone: coffinSeen ? 'gold' : 'cyan',
    });
    this.emitHud();
  }

  /* ================================================================ */
  /*  Machine actions                                                  */
  /* ================================================================ */

  private get sellMultiplier(): number {
    const lic = getTierDef('license', this.tiers.license).statValue;
    return lic + (this.storyFound.size >= STORY_CHAPTERS.length ? STORY_COMPLETE_SELL_BONUS : 0);
  }

  private priceOf(bt: BlockType): number {
    return Math.round(BLOCK_CATALOG[bt].value * this.sellMultiplier);
  }

  public sellAllInventory(): number {
    if (this.activeMachine !== 'sell') return 0;
    let earned = 0;
    this.inventoryMap.forEach((count, bt) => (earned += count * this.priceOf(bt)));
    if (earned > 0) {
      this.inventoryMap.clear();
      this.gold += earned;
      this.totalEarned += earned;
      caveAudio.playCoins();
      this.callbacks.onToast({ text: `بعت الخامات مقابل +${earned} ذهب!`, tone: 'gold' });
      this.writeSave();
      this.emitHud();
    }
    return earned;
  }

  public sellOne(bt: BlockType): void {
    if (this.activeMachine !== 'sell') return;
    const c = this.inventoryMap.get(bt) || 0;
    if (c <= 0) return;
    const earned = c * this.priceOf(bt);
    this.inventoryMap.delete(bt);
    this.gold += earned;
    this.totalEarned += earned;
    caveAudio.playCoins();
    this.callbacks.onToast({ text: `بعت ${BLOCK_CATALOG[bt].nameAr} ×${c} مقابل +${earned} ذهب`, tone: 'gold' });
    this.writeSave();
    this.emitHud();
  }

  public buyUpgrade(category: UpgradeCategory): boolean {
    if (this.activeMachine !== 'upgrade') return false;
    const next = UPGRADE_TRACKS[category].tiers.find((p) => p.tier === this.tiers[category] + 1);
    if (!next || this.gold < next.cost) return false;
    const hpRatio = this.health / this.maxHealth;
    this.gold -= next.cost;
    this.tiers[category] = next.tier;
    if (category === 'armor') this.health = Math.round(this.maxHealth * hpRatio);
    this.updateGearVisuals();
    caveAudio.playUpgrade();
    this.callbacks.onToast({ text: `تمت الترقية: ${next.nameAr}`, tone: 'gold' });
    this.writeSave();
    this.emitHud();
    return true;
  }

  public buyTool(kind: ToolKind): boolean {
    if (this.activeMachine !== 'tools') return false;
    const def = TOOL_DEFS[kind];
    if (this.gold < def.cost || this.tools[kind] >= def.max) return false;
    this.gold -= def.cost;
    this.tools[kind] = Math.min(def.max, this.tools[kind] + def.packSize);
    caveAudio.playCoins();
    this.writeSave();
    this.emitHud();
    return true;
  }

  /* ================================================================ */
  /*  Health                                                           */
  /* ================================================================ */

  private get maxHealth(): number {
    return getTierDef('armor', this.tiers.armor).statValue;
  }

  private get armorFactor(): number {
    return [1, 0.85, 0.7, 0.5][this.tiers.armor - 1] ?? 1;
  }

  private damage(amount: number, sourceAr: string): void {
    const dmg = amount * this.armorFactor;
    if (dmg <= 0.1) return;
    this.health -= dmg;
    this.hurtFlash = Math.min(1, this.hurtFlash + 0.5 + dmg / 60);
    this.shake = Math.max(this.shake, 0.08);
    caveAudio.playHurt();
    if (this.health <= 0) this.die(sourceAr);
  }

  private die(sourceAr: string): void {
    const lost = this.getBackpackCount();
    this.inventoryMap.clear();
    this.health = this.maxHealth;
    this.teleportToCamp();
    this.hurtFlash = 1;
    this.callbacks.onToast({
      text: `أُغمي عليك (${sourceAr})! أعادك المنقذون للمعسكر${lost ? ` وفقدت ${lost} خامات` : ''}`,
      tone: 'crimson',
    });
    this.writeSave();
  }

  /* ================================================================ */
  /*  Misc API                                                         */
  /* ================================================================ */

  private getBackpackCount(): number {
    let total = 0;
    this.inventoryMap.forEach((c) => (total += c));
    return total;
  }

  private getBackpackCapacity(): number {
    return getTierDef('backpack', this.tiers.backpack).statValue;
  }

  private isNearCamp(): boolean {
    const cx = this.campPosGrid.x * BLOCK_SIZE;
    const cy = (this.campPosGrid.y - 0.5) * BLOCK_SIZE;
    const cz = this.campPosGrid.z * BLOCK_SIZE;
    return Math.hypot(this.playerPos.x - cx, this.playerPos.y - cy, this.playerPos.z - cz) < 7.5;
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'playing') {
      caveAudio.ensureStarted();
      this.writeSave();
    } else {
      this.heldKeys.clear();
      this.mouseDigHeld = false;
      this.dragLookActive = false;
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    }
    this.emitHud();
  }

  public requestPointerLock(): void {
    try {
      const p = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => undefined);
    } catch {
      // iframe may restrict pointer lock; drag-look & keyboard-look still work
    }
  }

  public toggleMute(): void {
    caveAudio.toggleMute();
    this.emitHud();
  }

  /* ================================================================ */
  /*  Physics                                                          */
  /* ================================================================ */

  private collidesAt(pos: THREE.Vector3): boolean {
    const r = 0.4;
    const h = 1.35;
    const minGx = Math.floor((pos.x - r) / BLOCK_SIZE + 0.5);
    const maxGx = Math.floor((pos.x + r) / BLOCK_SIZE + 0.5);
    const minGy = Math.floor(pos.y / BLOCK_SIZE + 0.5);
    const maxGy = Math.floor((pos.y + h) / BLOCK_SIZE + 0.5);
    const minGz = Math.floor((pos.z - r) / BLOCK_SIZE + 0.5);
    const maxGz = Math.floor((pos.z + r) / BLOCK_SIZE + 0.5);
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        for (let gx = minGx; gx <= maxGx; gx++) {
          if (!inBounds(gx, gy, gz)) {
            if (gy >= GRID_Y) continue; // open sky above camp
            return true;
          }
          if (BLOCK_CATALOG[this.grid[gridIndex(gx, gy, gz)] as BlockType].isSolid) return true;
        }
      }
    }
    return false;
  }

  private cellAtPlayer(yOff: number): BlockType {
    const gx = Math.round(this.playerPos.x / BLOCK_SIZE);
    const gy = Math.round((this.playerPos.y + yOff) / BLOCK_SIZE);
    const gz = Math.round(this.playerPos.z / BLOCK_SIZE);
    if (!inBounds(gx, gy, gz)) return BlockType.Air;
    return this.grid[gridIndex(gx, gy, gz)] as BlockType;
  }

  private updatePlayerPhysics(dt: number): void {
    const lookSpeed = 1.85;
    if (this.heldKeys.has('ArrowLeft')) this.yaw += lookSpeed * dt;
    if (this.heldKeys.has('ArrowRight')) this.yaw -= lookSpeed * dt;
    if (this.heldKeys.has('ArrowUp')) this.pitch = Math.min(1.42, this.pitch + lookSpeed * 0.75 * dt);
    if (this.heldKeys.has('ArrowDown')) this.pitch = Math.max(-1.42, this.pitch - lookSpeed * 0.75 * dt);

    const bootsMult = getTierDef('boots', this.tiers.boots).statValue;
    this.inLava = this.cellAtPlayer(0.2) === BlockType.Lava || this.cellAtPlayer(0.9) === BlockType.Lava;
    const moveSpeed = 5.2 * bootsMult * (this.inLava ? 0.45 : 1) * (this.heldKeys.has('ShiftLeft') ? 0.5 : 1);

    let fwd = 0;
    let strafe = 0;
    if (this.heldKeys.has('KeyW')) fwd += 1;
    if (this.heldKeys.has('KeyS')) fwd -= 1;
    if (this.heldKeys.has('KeyD')) strafe += 1;
    if (this.heldKeys.has('KeyA')) strafe -= 1;

    _dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const moveVec = new THREE.Vector3().addScaledVector(_dir, fwd).addScaledVector(_right, strafe);
    if (moveVec.lengthSq() > 0) {
      moveVec.normalize().multiplyScalar(moveSpeed);
      this.walkBob += dt * 11;
      this.stepTimer += dt;
      if (this.onGround && this.stepTimer >= 0.42) {
        this.stepTimer = 0;
        caveAudio.playFootstep();
      }
    } else {
      this.walkBob = THREE.MathUtils.damp(this.walkBob, 0, 8, dt);
    }

    const onLadder = this.cellAtPlayer(0.4) === BlockType.Ladder;
    if (onLadder) {
      this.playerVel.y = this.heldKeys.has('Space') || this.heldKeys.has('KeyW') ? 4.4 : this.heldKeys.has('ShiftLeft') ? -3 : -1.2;
    } else if (this.inLava) {
      this.playerVel.y = Math.max(this.playerVel.y - 6 * dt, -1.5);
      if (this.heldKeys.has('Space')) this.playerVel.y = 3.2;
    } else {
      this.playerVel.y -= 17.5 * dt;
      if (this.heldKeys.has('Space') && this.onGround) {
        this.playerVel.y = 7.6 * Math.sqrt(bootsMult);
        this.onGround = false;
      }
    }

    const nextX = this.playerPos.clone();
    nextX.x += moveVec.x * dt;
    if (!this.collidesAt(nextX)) this.playerPos.x = nextX.x;
    const nextZ = this.playerPos.clone();
    nextZ.z += moveVec.z * dt;
    if (!this.collidesAt(nextZ)) this.playerPos.z = nextZ.z;

    const nextY = this.playerPos.clone();
    nextY.y += this.playerVel.y * dt;
    if (!this.collidesAt(nextY)) {
      this.playerPos.y = nextY.y;
      this.onGround = false;
    } else {
      if (this.playerVel.y < 0) {
        // Fall damage on hard landings
        const impact = -this.playerVel.y;
        const safe = 12.5 * Math.sqrt(bootsMult);
        if (!this.onGround && impact > safe) this.damage((impact - safe) * 7, 'سقوط');
        this.onGround = true;
      }
      this.playerVel.y = 0;
    }

    // Hazards & regen
    if (this.inLava) {
      this.lavaTick -= dt;
      if (this.lavaTick <= 0) {
        this.lavaTick = 0.35;
        this.damage(12, 'حمم');
        this.spawnFire(this.playerPos.clone().setY(this.playerPos.y + 0.3), 4);
      }
    }
    if (this.isNearCamp() && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + 18 * dt);
    }
    if (this.playerPos.y < -10) {
      this.die('هاوية');
    }
  }

  /* ================================================================ */
  /*  Per-frame visuals                                                */
  /* ================================================================ */

  private updateDynamicLightsAndParticles(dt: number): void {
    const sortedTorches = [...this.torches].sort(
      (a, b) => a.pos.distanceToSquared(this.playerPos) - b.pos.distanceToSquared(this.playerPos)
    );
    for (let i = 0; i < this.torchLights.length; i++) {
      const t = sortedTorches[i];
      const pl = this.torchLights[i];
      if (t) {
        pl.position.copy(t.pos);
        pl.position.y += 0.45;
        pl.intensity = 2.8 + Math.sin(this.time * 11 + i * 2) * 0.3 + Math.sin(this.time * 23 + i) * 0.2;
      } else {
        pl.intensity = 0;
      }
    }
    this.torches.forEach((t, i) => {
      const f = 1 + Math.sin(this.time * 18 + i * 1.7) * 0.12;
      t.flame.scale.set(f, 1 + Math.sin(this.time * 13 + i) * 0.18, f);
    });

    // Lava: nearest pools get real lights, texture flows
    if (this.lavaCells.length) {
      const sorted = [...this.lavaCells]
        .map((c) => ({ c, d: (c.x * BLOCK_SIZE - this.playerPos.x) ** 2 + (c.y * BLOCK_SIZE - this.playerPos.y) ** 2 + (c.z * BLOCK_SIZE - this.playerPos.z) ** 2 }))
        .sort((a, b) => a.d - b.d);
      const used: Array<{ x: number; y: number; z: number }> = [];
      for (const { c } of sorted) {
        if (used.length >= this.lavaLights.length) break;
        if (this.grid[gridIndex(c.x, c.y, c.z)] !== BlockType.Lava) continue;
        if (used.some((u) => Math.hypot(u.x - c.x, u.z - c.z) < 4)) continue;
        used.push(c);
      }
      this.lavaLights.forEach((pl, i) => {
        const c = used[i];
        if (c) {
          pl.position.set(c.x * BLOCK_SIZE, (c.y + 0.9) * BLOCK_SIZE, c.z * BLOCK_SIZE);
          pl.intensity = 3.2 + Math.sin(this.time * 2.3 + i) * 0.6;
        } else pl.intensity = 0;
      });
    } else {
      this.lavaLights.forEach((pl) => (pl.intensity = 0));
    }
    this.textures.lava.offset.x += dt * 0.025;
    this.textures.lava.offset.y += dt * 0.012;
    const lavaMat = this.blockMaterials.get(BlockType.Lava);
    if (lavaMat) lavaMat.emissiveIntensity = 1.5 + Math.sin(this.time * 1.7) * 0.25;

    // Ore shimmer
    const oreGlow = 0.3 + Math.sin(this.time * 2.2) * 0.08 + (this.scanTimer > 0 ? 0.5 : 0);
    for (const bt of [BlockType.CopperOre, BlockType.GoldOre, BlockType.EmeraldOre, BlockType.RubyOre, BlockType.AmethystOre, BlockType.SapphireOre, BlockType.DiamondOre]) {
      const m = this.blockMaterials.get(bt);
      if (m) m.emissiveIntensity = oreGlow;
    }

    // Campfire flicker
    const flick = 1 + Math.sin(this.time * 14) * 0.1 + Math.sin(this.time * 31) * 0.06;
    this.campFlame.scale.set(flick, 1 + Math.sin(this.time * 9) * 0.15, flick);
    this.campLight.intensity = 4 * flick;
    this.machineSpinners.forEach((s, i) => (s.rotation.y = this.time * (1.2 + i * 0.2)));

    // Gem
    if (!this.gemCollected) {
      this.gemGroup.rotation.y += dt * 1.1;
      this.gemGroup.position.y = this.gemGrid.y * BLOCK_SIZE + Math.sin(this.time * 2.5) * 0.14;
      this.gemLight.intensity = 4.0 + Math.sin(this.time * 4) * 0.9;
      this.gemSparkles.rotation.y -= dt * 2.4;
    }

    // Coffin eerie glow
    if (!this.coffinFound) {
      this.coffinLight.intensity = 1.3 + Math.sin(this.time * 1.4) * 0.5 + Math.sin(this.time * 7.3) * 0.15;
    }

    // Scanner pulse
    if (this.scanTimer > 0) {
      this.scanTimer -= dt;
      const mat = this.scanMarkers.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.9, this.scanTimer / 1.5) * (0.65 + Math.sin(this.time * 8) * 0.25);
      if (this.scanTimer <= 0) this.scanMarkers.count = 0;
    }
    if (this.scannerCooldown > 0) this.scannerCooldown = Math.max(0, this.scannerCooldown - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.6);

    // Dynamite fuses
    for (let i = this.dynamites.length - 1; i >= 0; i--) {
      const d = this.dynamites[i];
      d.timer -= dt;
      const spark = d.mesh.children[d.mesh.children.length - 1];
      spark.scale.setScalar(0.7 + Math.random() * 0.9);
      if (d.timer <= 0) {
        this.dynamites.splice(i, 1);
        this.explode(d);
      }
    }

    // Dust follows player loosely
    this.dust.position.set(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z);
    this.dust.rotation.y += dt * 0.03;

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.multiplyScalar(1 - dt * 1.6);
    }
  }

  /* ================================================================ */
  /*  Input                                                            */
  /* ================================================================ */

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: Event): void => e.preventDefault();

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.screen !== 'playing' || this.uiBlocked) return;
    this.heldKeys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyF':
        this.placeTorch();
        break;
      case 'KeyR':
        this.placeLadder();
        break;
      case 'KeyB':
        this.recallToCamp();
        break;
      case 'KeyX':
        this.throwDynamite();
        break;
      case 'KeyC':
        this.drinkPotion();
        break;
      case 'KeyG':
        this.scanOres();
        break;
      case 'KeyE':
        if (!this.tryInteract()) {
          this.callbacks.onToast({ text: 'اقترب من إحدى آلات المعسكر للتفاعل معها', tone: 'cyan' });
        }
        break;
      case 'KeyJ':
        this.performSwingDig();
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.heldKeys.clear();
    this.mouseDigHeld = false;
    this.dragLookActive = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.uiBlocked) return;
    caveAudio.ensureStarted();
    if (e.button === 0) {
      if (!this.pointerLocked) this.requestPointerLock();
      this.mouseDigHeld = true;
      this.performSwingDig();
    } else if (e.button === 2) {
      this.dragLookActive = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.uiBlocked) return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0023;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0023, -1.42, 1.42);
    } else if (this.dragLookActive || (e.buttons & 2) !== 0) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0045;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0045, -1.42, 1.42);
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDigHeld = false;
    if (e.button === 2) this.dragLookActive = false;
  };

  /* ================================================================ */
  /*  HUD                                                              */
  /* ================================================================ */

  private getGemDirectionHintAr(): { dist: number; hint: string } {
    const gx = this.gemGrid.x * BLOCK_SIZE;
    const gy = this.gemGrid.y * BLOCK_SIZE;
    const gz = this.gemGrid.z * BLOCK_SIZE;
    const dist = Math.round(Math.hypot(gx - this.playerPos.x, gy - this.playerPos.y, gz - this.playerPos.z));
    const horiz = Math.hypot(gx - this.playerPos.x, gz - this.playerPos.z);
    const dy = gy - this.playerPos.y;
    if (Math.abs(dy) > 3.5 && horiz < 6) {
      return { dist, hint: dy < 0 ? 'احفر للأسفل ⬇️' : 'اصعد للأعلى ⬆️' };
    }
    const angleToGem = Math.atan2(-(gx - this.playerPos.x), -(gz - this.playerPos.z));
    let rel = angleToGem - this.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const down = dy < -3.5 ? ' ثم للأسفل' : '';
    if (Math.abs(rel) < 0.55) return { dist, hint: `أمامك${down} ⬆️` };
    if (Math.abs(rel) > 2.55) return { dist, hint: `خلفك${down} ⬇️` };
    return { dist, hint: rel > 0 ? `يساراً${down} ⬅️` : `يميناً${down} ➡️` };
  }

  private emitHud(): void {
    const depthMeters = Math.max(0, Math.round(this.campPosGrid.y * BLOCK_SIZE - this.playerPos.y));
    const maxDepthMeters = Math.round((this.campPosGrid.y - this.gemGrid.y) * BLOCK_SIZE);
    const gemInfo = this.getGemDirectionHintAr();

    const inventory: InventoryItem[] = [];
    this.inventoryMap.forEach((count, bt) => {
      if (count > 0) {
        inventory.push({
          blockType: bt,
          nameAr: BLOCK_CATALOG[bt].nameAr,
          count,
          unitValue: this.priceOf(bt),
          colorHex: BLOCK_CATALOG[bt].colorHex,
        });
      }
    });
    inventory.sort((a, b) => b.unitValue - a.unitValue);

    let coffinDist = -1;
    if (!this.coffinFound) {
      const d = Math.hypot(
        this.coffinGrid.x * BLOCK_SIZE - this.playerPos.x,
        this.coffinGrid.y * BLOCK_SIZE - this.playerPos.y,
        this.coffinGrid.z * BLOCK_SIZE - this.playerPos.z
      );
      if (d < 14) coffinDist = Math.round(d);
    }

    this.callbacks.onHudUpdate({
      screen: this.screen,
      level: this.level,
      maxLevel: MAX_LEVEL,
      levelNameAr: this.levelDef.nameAr,
      gold: this.gold,
      depthMeters,
      maxDepthMeters,
      gemDistanceMeters: gemInfo.dist,
      gemDirectionHintAr: gemInfo.hint,
      gemFound: this.gemCollected,
      tiers: { ...this.tiers },
      backpackCount: this.getBackpackCount(),
      backpackCapacity: this.getBackpackCapacity(),
      inventory,
      tools: { ...this.tools },
      health: Math.max(0, Math.round(this.health)),
      maxHealth: this.maxHealth,
      hurtFlash: this.hurtFlash,
      inLava: this.inLava,
      scannerCooldown: Math.ceil(this.scannerCooldown),
      scannerCooldownMax: 12,
      sellMultiplier: this.sellMultiplier,
      nearCamp: this.isNearCamp(),
      pointerLocked: this.pointerLocked,
      target: this.currentTarget,
      blocksMined: this.blocksMined,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      totalEarned: this.totalEarned,
      muted: caveAudio.isMuted(),
      hasSave: this.hasSave,
      storyFound: [...this.storyFound].sort((a, b) => a - b),
      coffinFoundThisLevel: this.coffinFound,
      coffinDistanceMeters: coffinDist,
      activeStoryChapter: this.activeStoryChapter,
    });
  }

  /* ================================================================ */
  /*  Loop                                                             */
  /* ================================================================ */

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.time += dt;

      if (this.screen === 'playing') {
        this.elapsedSeconds += dt;
        if (!this.uiBlocked) this.updatePlayerPhysics(dt);

        if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
        if (this.mouseDigHeld && this.swingCooldown <= 0 && !this.uiBlocked) this.performSwingDig();

        const bobOffset = Math.sin(this.walkBob) * 0.045;
        this.camera.position.set(
          this.playerPos.x + (Math.random() - 0.5) * this.shake,
          this.playerPos.y + 1.18 + bobOffset + (Math.random() - 0.5) * this.shake,
          this.playerPos.z + (Math.random() - 0.5) * this.shake
        );
        this.shake = THREE.MathUtils.damp(this.shake, 0, 10, dt);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

        if (this.swingAnim > 0) {
          this.swingAnim = Math.max(0, this.swingAnim - dt * (1.25 / getTierDef('gloves', this.tiers.gloves).statValue));
          const s = Math.sin(this.swingAnim * Math.PI);
          this.pickaxeGroup.rotation.set(0.1 - s * 1.15, -0.25 + s * 0.25, 0.12 + s * 0.25);
          this.pickaxeGroup.position.set(0.42 - s * 0.1, -0.34 - s * 0.06, -0.58 - s * 0.12);
        } else {
          this.pickaxeGroup.rotation.set(0.1, -0.25, 0.12);
          this.pickaxeGroup.position.set(0.42, -0.34 + bobOffset * 0.35, -0.58);
        }
        this.lanternGroup.position.set(-0.46, -0.34 - bobOffset * 0.4, -0.52);
        this.lanternGroup.rotation.z = Math.sin(this.walkBob * 0.5) * 0.08;

        this.viewModelGroup.visible = true;
        this.currentTarget = this.rayMarchTargetBlock();
        const outlined =
          this.currentTarget &&
          !this.currentTarget.machine &&
          this.currentTarget.blockType !== BlockType.Coffin &&
          this.currentTarget.blockType !== BlockType.LegendaryGem;
        if (this.currentTarget && outlined) {
          this.targetBox.visible = true;
          this.targetBox.position.set(
            this.currentTarget.gx * BLOCK_SIZE,
            this.currentTarget.gy * BLOCK_SIZE,
            this.currentTarget.gz * BLOCK_SIZE
          );
          (this.targetBox.material as THREE.LineBasicMaterial).color.setHex(
            this.currentTarget.canMine ? 0xfef08a : 0xef4444
          );
        } else {
          this.targetBox.visible = false;
        }
      } else if (this.screen === 'title') {
        this.titleAngle += dt * 0.2;
        this.viewModelGroup.visible = false;
        this.targetBox.visible = false;
        const cx = this.campPosGrid.x * BLOCK_SIZE;
        const cy = (this.campPosGrid.y + 1.2) * BLOCK_SIZE;
        const cz = (this.campPosGrid.z - 1) * BLOCK_SIZE;
        this.camera.position.set(cx + Math.sin(this.titleAngle) * 4.2, cy + 1.4, cz + Math.cos(this.titleAngle) * 4.2);
        this.camera.lookAt(cx, cy - 2.4, cz - 1.5);
      }

      this.updateDynamicLightsAndParticles(this.screen === 'playing' || this.screen === 'title' ? dt : 0);

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.066) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) this.afterDraw(tick);
    else this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    this.textures.dispose();
    this.blockGeo.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

