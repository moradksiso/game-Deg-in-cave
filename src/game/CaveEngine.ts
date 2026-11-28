import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { caveAudio } from '../audio/caveAudio';
import {
  BACKPACK_TIERS,
  BLOCK_CATALOG,
  BLOCK_SIZE,
  BOOTS_TIERS,
  CAMP_Y,
  GRID_X,
  GRID_Y,
  GRID_Z,
  LANTERN_TIERS,
  PICKAXE_TIERS,
} from '../data/caveConfig';
import {
  BlockType,
  CaveHudSnapshot,
  CaveToast,
  GameScreen,
  InventoryItem,
  TargetBlockInfo,
} from '../types/cave';
import { generateCaveWorld, gridIndex, inBounds } from './caveGenerator';
import { CaveTextureBundle, createCaveTextures } from './caveTextures';

const _vec3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);

interface Particle {
  active: boolean;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface PlacedTorch {
  gx: number;
  gy: number;
  gz: number;
  mesh: THREE.Group;
  pos: THREE.Vector3;
}

export interface CaveEngineCallbacks {
  onHudUpdate: (hud: CaveHudSnapshot) => void;
  onToast: (toast: Omit<CaveToast, 'id'>) => void;
}

export class CaveEngine {
  private container: HTMLElement;
  private callbacks: CaveEngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private textures: CaveTextureBundle;

  private grid!: Uint8Array;
  private blockDamage: Map<number, number> = new Map();
  private campPosGrid!: { x: number; y: number; z: number };
  private gemGrid!: { x: number; y: number; z: number };

  // Instanced block meshes per BlockType
  private blockInstances: Map<BlockType, THREE.InstancedMesh> = new Map();
  private blockGeo: THREE.BoxGeometry;

  // Hero Legendary Gem & Sanctuary Altar
  private gemGroup: THREE.Group;
  private gemLight: THREE.PointLight;
  private gemCollected = false;

  // Camp Lighting & Anvil Prop
  private campGroup: THREE.Group;
  private campLight: THREE.PointLight;
  private skyShaftLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  // First-person Viewmodel (Pickaxe + Lantern + Headlamp)
  private viewModelGroup: THREE.Group;
  private pickaxeGroup: THREE.Group;
  private pickaxeHeadMat!: THREE.MeshStandardMaterial;
  private lanternGroup: THREE.Group;
  private headlamp: THREE.SpotLight;
  private headlampTarget: THREE.Object3D;

  // Target Wireframe Highlight
  private targetBox: THREE.LineSegments;

  // Torches (visual meshes + pool of 6 dynamic PointLights)
  private torches: PlacedTorch[] = [];
  private torchLights: THREE.PointLight[] = [];

  // Particle Pool
  private particles: Particle[] = [];

  // Player Physics State (world space meters)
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

  // Gameplay Progression
  private screen: GameScreen = 'title';
  private gold = 40;
  private pickaxeTier = 1;
  private backpackTier = 1;
  private lanternTier = 1;
  private bootsTier = 1;
  private inventoryMap: Map<BlockType, number> = new Map();
  private torchesLeft = 18;
  private laddersLeft = 14;
  private blocksMined = 0;
  private elapsedSeconds = 0;

  // Input State
  private heldKeys = new Set<string>();
  private mouseDigHeld = false;
  private dragLookActive = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private currentTarget: TargetBlockInfo | null = null;

  private clock = new THREE.Clock();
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
    this.renderer.toneMappingExposure = 1.15;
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
    this.scene.fog = new THREE.FogExp2(0x07090e, 0.036);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(70, aspect, 0.12, 95);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Cave Ambient & Sunlight Shaft at Base Camp
    this.hemiLight = new THREE.HemisphereLight(0x4b6a88, 0x1a1410, 0.48);
    this.scene.add(this.hemiLight);

    this.skyShaftLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
    this.skyShaftLight.position.set(10, 58, 12);
    this.skyShaftLight.castShadow = !this.isSoftwareGl;
    this.skyShaftLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.skyShaftLight);

    this.textures = createCaveTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.blockGeo = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);

    // Setup InstancedMesh pool per BlockType
    const renderableTypes = [
      BlockType.Dirt,
      BlockType.Limestone,
      BlockType.Basalt,
      BlockType.GoldOre,
      BlockType.EmeraldOre,
      BlockType.RubyOre,
      BlockType.CrystalWall,
      BlockType.Bedrock,
      BlockType.CampFloor,
      BlockType.WoodSupport,
      BlockType.Ladder,
    ];
    for (const bt of renderableTypes) {
      const isCrystal = bt === BlockType.CrystalWall;
      const isOre = bt === BlockType.GoldOre || bt === BlockType.EmeraldOre || bt === BlockType.RubyOre;
      const mat = new THREE.MeshStandardMaterial({
        map: this.textures.blocks[bt],
        roughness: isCrystal ? 0.2 : isOre ? 0.45 : 0.88,
        metalness: isCrystal ? 0.25 : isOre ? 0.45 : 0.05,
        emissive: isCrystal ? new THREE.Color(0x084c61) : isOre ? new THREE.Color(0x141414) : new THREE.Color(0x000000),
        emissiveIntensity: isCrystal ? 0.65 : 0.2,
      });
      const maxCount = bt === BlockType.Ladder ? 250 : 3200;
      const geo =
        bt === BlockType.Ladder
          ? new THREE.BoxGeometry(BLOCK_SIZE * 0.72, BLOCK_SIZE, BLOCK_SIZE * 0.16)
          : this.blockGeo;
      const inst = new THREE.InstancedMesh(geo, mat, maxCount);
      inst.count = 0;
      inst.castShadow = !this.isSoftwareGl && bt !== BlockType.Ladder;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.scene.add(inst);
      this.blockInstances.set(bt, inst);
    }

    // Camp Prop Group (Anvil + Lantern)
    this.campGroup = new THREE.Group();
    this.campLight = new THREE.PointLight(0xffaa44, 3.8, 22, 1.5);
    this.campGroup.add(this.campLight);
    const anvilMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.55), anvilMat);
    anvilBase.position.set(2.2, 0.22, 0);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.32, 0.52), anvilMat);
    anvilTop.position.set(2.2, 0.6, 0);
    const campFire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.5 })
    );
    campFire.position.set(0, 0.32, -1.6);
    this.campLight.position.set(0, 1.8, -1.6);
    this.campGroup.add(anvilBase, anvilTop, campFire);
    this.scene.add(this.campGroup);

    // Legendary Gem Hero Group
    this.gemGroup = new THREE.Group();
    const gemCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
      })
    );
    const gemRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.05, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.8,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    gemRing.rotation.x = Math.PI / 3;
    this.gemLight = new THREE.PointLight(0x38bdf8, 4.5, 18, 1.4);
    this.gemGroup.add(gemCore, gemRing, this.gemLight);
    this.scene.add(this.gemGroup);

    // First-Person Held Viewmodel (Pickaxe + Lantern + Headlamp)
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

    // Target Block Wireframe
    const edges = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(BLOCK_SIZE * 1.015, BLOCK_SIZE * 1.015, BLOCK_SIZE * 1.015)
    );
    this.targetBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
    );
    this.targetBox.visible = false;
    this.scene.add(this.targetBox);

    // Torch PointLight Pool (6 dynamic lights)
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xff9d3b, 0, 12, 1.6);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }

    // Particle Pool (48 rock shards)
    const shardGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 });
      const mesh = new THREE.Mesh(shardGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ active: false, mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.5 });
    }

    this.generateNewCave(false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private buildPickaxeViewModel(): THREE.Group {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.025, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.85 })
    );
    handle.rotation.x = -0.35;

    this.pickaxeHeadMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.85,
    });
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.42), this.pickaxeHeadMat);
    headBar.position.set(0, 0.25, -0.1);
    headBar.rotation.x = -0.35;

    const tipFront = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), this.pickaxeHeadMat);
    tipFront.rotation.x = -Math.PI / 2 - 0.35;
    tipFront.position.set(0, 0.32, -0.34);

    const tipBack = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 4), this.pickaxeHeadMat);
    tipBack.rotation.x = Math.PI / 2 - 0.35;
    tipBack.position.set(0, 0.18, 0.12);

    g.add(handle, headBar, tipFront, tipBack);
    g.rotation.set(0.1, -0.25, 0.12);
    return g;
  }

  private buildLanternViewModel(): THREE.Group {
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0xb47b2b, roughness: 0.3, metalness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10), brass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.06, 10), brass);
    cap.position.y = 0.22;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    glass.position.y = 0.11;
    g.add(base, cap, glass);
    return g;
  }

  public generateNewCave(resetStats = true): void {
    const data = generateCaveWorld();
    this.grid = data.grid;
    this.campPosGrid = data.campPosGrid;
    this.gemGrid = data.gemGrid;
    this.blockDamage.clear();
    this.gemCollected = false;
    this.gemGroup.visible = true;

    // Clear torches
    this.torches.forEach((t) => this.scene.remove(t.mesh));
    this.torches = [];

    if (resetStats) {
      this.gold = 40;
      this.pickaxeTier = 1;
      this.backpackTier = 1;
      this.lanternTier = 1;
      this.bootsTier = 1;
      this.inventoryMap.clear();
      this.torchesLeft = 18;
      this.laddersLeft = 14;
      this.blocksMined = 0;
      this.elapsedSeconds = 0;
    }

    this.campGroup.position.set(
      this.campPosGrid.x * BLOCK_SIZE,
      (this.campPosGrid.y - 0.5) * BLOCK_SIZE,
      this.campPosGrid.z * BLOCK_SIZE
    );

    this.gemGroup.position.set(
      this.gemGrid.x * BLOCK_SIZE,
      this.gemGrid.y * BLOCK_SIZE,
      this.gemGrid.z * BLOCK_SIZE
    );

    this.teleportToCamp();
    this.updateGearVisuals();
    this.rebuildExposedInstances();
    this.emitHud();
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
    const pickColors = [0x94a3b8, 0xe2e8f0, 0x22d3ee, 0xfbbf24];
    const c = pickColors[this.pickaxeTier - 1] ?? 0x94a3b8;
    this.pickaxeHeadMat.color.setHex(c);
    this.pickaxeHeadMat.emissive.setHex(this.pickaxeTier >= 3 ? c : 0x000000);
    this.pickaxeHeadMat.emissiveIntensity = this.pickaxeTier >= 3 ? 0.45 : 0;

    const lanternDef = LANTERN_TIERS.find((l) => l.tier === this.lanternTier)!;
    this.headlamp.distance = lanternDef.statValue;
    this.headlamp.intensity = 4.2 + (this.lanternTier - 1) * 1.8;
    this.headlamp.angle = Math.PI / (4.3 - (this.lanternTier - 1) * 0.45);
  }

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
      const neighbor = this.grid[gridIndex(nx, ny, nz)] as BlockType;
      if (neighbor === BlockType.Air || neighbor === BlockType.Ladder || neighbor === BlockType.LegendaryGem) {
        return true;
      }
    }
    return false;
  }

  private rebuildExposedInstances(): void {
    const counts = new Map<BlockType, number>();
    this.blockInstances.forEach((_, bt) => counts.set(bt, 0));

    for (let y = 0; y < GRID_Y; y++) {
      for (let z = 0; z < GRID_Z; z++) {
        for (let x = 0; x < GRID_X; x++) {
          const bt = this.grid[gridIndex(x, y, z)] as BlockType;
          if (bt === BlockType.Air || bt === BlockType.LegendaryGem) continue;
          if (bt !== BlockType.Ladder && !this.isBlockExposed(x, y, z)) continue;

          const inst = this.blockInstances.get(bt);
          if (!inst) continue;
          const idx = counts.get(bt) || 0;
          if (idx >= inst.instanceMatrix.count) continue;

          const dmg = this.blockDamage.get(gridIndex(x, y, z)) || 0;
          const hardness = BLOCK_CATALOG[bt].hardness;
          const shrink = dmg > 0 && hardness < 9000 ? 1 - (dmg / hardness) * 0.14 : 1;
          _scale.setScalar(shrink);

          _vec3.set(x * BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE);
          _quat.identity();
          _mat4.compose(_vec3, _quat, _scale);
          inst.setMatrixAt(idx, _mat4);
          counts.set(bt, idx + 1);
        }
      }
    }

    this.blockInstances.forEach((inst, bt) => {
      inst.count = counts.get(bt) || 0;
      inst.instanceMatrix.needsUpdate = true;
    });
  }

  private rayMarchTargetBlock(): TargetBlockInfo | null {
    this.camera.getWorldDirection(_dir);
    const origin = this.camera.position;
    let prevX = Math.round(origin.x / BLOCK_SIZE);
    let prevY = Math.round(origin.y / BLOCK_SIZE);
    let prevZ = Math.round(origin.z / BLOCK_SIZE);

    const maxDist = 4.8;
    const step = 0.06;
    for (let d = 0.3; d <= maxDist; d += step) {
      const wx = origin.x + _dir.x * d;
      const wy = origin.y + _dir.y * d;
      const wz = origin.z + _dir.z * d;
      const gx = Math.round(wx / BLOCK_SIZE);
      const gy = Math.round(wy / BLOCK_SIZE);
      const gz = Math.round(wz / BLOCK_SIZE);

      if (!inBounds(gx, gy, gz)) continue;
      const bt = this.grid[gridIndex(gx, gy, gz)] as BlockType;
      if (bt !== BlockType.Air) {
        const info = BLOCK_CATALOG[bt];
        const dmg = this.blockDamage.get(gridIndex(gx, gy, gz)) || 0;
        const canMine = info.hardness < 9000 && this.pickaxeTier >= info.minTier;
        return {
          gx,
          gy,
          gz,
          nx: THREE.MathUtils.clamp(prevX - gx, -1, 1),
          ny: THREE.MathUtils.clamp(prevY - gy, -1, 1),
          nz: THREE.MathUtils.clamp(prevZ - gz, -1, 1),
          blockType: bt,
          nameAr: info.nameAr,
          damageRatio: info.hardness < 9000 ? THREE.MathUtils.clamp(dmg / info.hardness, 0, 1) : 0,
          canMine,
          minTierNeeded: info.minTier,
        };
      }
      prevX = gx;
      prevY = gy;
      prevZ = gz;
    }
    return null;
  }

  private performSwingDig(): void {
    if (this.swingCooldown > 0) return;
    this.swingCooldown = 0.24;
    this.swingAnim = 1.0;

    const target = this.currentTarget;
    if (!target) return;

    const info = BLOCK_CATALOG[target.blockType];
    if (info.hardness >= 9000) {
      caveAudio.playPickaxeHit(true, false);
      return;
    }

    if (this.pickaxeTier < info.minTier) {
      caveAudio.playPickaxeHit(true, true);
      this.shake = 0.06;
      const reqName = PICKAXE_TIERS.find((p) => p.tier === info.minTier)?.nameAr ?? '';
      this.callbacks.onToast({
        text: `هذا الصخر يتطلب: ${reqName}`,
        tone: 'crimson',
      });
      return;
    }

    const pickPower = PICKAXE_TIERS.find((p) => p.tier === this.pickaxeTier)?.statValue ?? 1;
    const idx = gridIndex(target.gx, target.gy, target.gz);
    const nextDmg = (this.blockDamage.get(idx) || 0) + pickPower;

    const worldPos = new THREE.Vector3(
      target.gx * BLOCK_SIZE,
      target.gy * BLOCK_SIZE,
      target.gz * BLOCK_SIZE
    );
    this.spawnShards(worldPos, info.colorHex, 6);
    this.shake = 0.045;
    caveAudio.playPickaxeHit(
      target.blockType !== BlockType.Dirt,
      target.blockType === BlockType.CrystalWall || target.blockType === BlockType.LegendaryGem
    );

    if (nextDmg >= info.hardness) {
      this.blockDamage.delete(idx);
      this.grid[idx] = BlockType.Air;
      this.blocksMined += 1;
      this.spawnShards(worldPos, info.colorHex, 14);
      caveAudio.playBlockBreak(info.value > 0);

      if (target.blockType === BlockType.LegendaryGem) {
        this.gemCollected = true;
        this.gemGroup.visible = false;
        this.gold += info.value;
        caveAudio.playVictoryFanfare();
        this.screen = 'victory';
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock();
        }
        this.callbacks.onToast({
          text: 'تم استخراج الجوهرة الأسطورية بنجاح!',
          tone: 'gold',
        });
      } else if (info.value > 0) {
        const curCount = this.getBackpackCount();
        const cap = this.getBackpackCapacity();
        if (curCount < cap) {
          this.inventoryMap.set(target.blockType, (this.inventoryMap.get(target.blockType) || 0) + 1);
          this.callbacks.onToast({
            text: `+1 ${info.nameAr} (${info.value} ذهب)`,
            tone: 'emerald',
          });
        } else {
          this.callbacks.onToast({
            text: 'الحقيبة ممتلئة! اضغط B للعودة للمعسكر وبيع الخامات',
            tone: 'crimson',
          });
        }
      }
      this.rebuildExposedInstances();
    } else {
      this.blockDamage.set(idx, nextDmg);
      this.rebuildExposedInstances();
    }
    this.emitHud();
  }

  private spawnShards(origin: THREE.Vector3, colorHex: number, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.4 + Math.random() * 0.25;
        p.mesh.position.copy(origin);
        (p.mesh.material as THREE.MeshStandardMaterial).color.setHex(colorHex);
        p.mesh.scale.setScalar(1);
        p.mesh.visible = true;
        p.vel.set(
          (Math.random() - 0.5) * 4.5,
          1.2 + Math.random() * 3.0,
          (Math.random() - 0.5) * 4.5
        );
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  public placeTorch(): void {
    if (this.torchesLeft <= 0) {
      this.callbacks.onToast({ text: 'نفدت المشاعل! زر المعسكر (B) لإعادة التزود مجاناً', tone: 'crimson' });
      return;
    }
    const t = this.currentTarget;
    let gx = Math.round(this.playerPos.x / BLOCK_SIZE);
    let gy = Math.round((this.playerPos.y + 0.6) / BLOCK_SIZE);
    let gz = Math.round(this.playerPos.z / BLOCK_SIZE);
    if (t && inBounds(t.gx + t.nx, t.gy + t.ny, t.gz + t.nz)) {
      gx = t.gx + t.nx;
      gy = t.gy + t.ny;
      gz = t.gz + t.nz;
    }
    if (!inBounds(gx, gy, gz)) return;

    const torchGroup = new THREE.Group();
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.04, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xff7b00, emissiveIntensity: 1.8 })
    );
    flame.position.y = 0.32;
    torchGroup.add(stick, flame);

    const pos = new THREE.Vector3(gx * BLOCK_SIZE, gy * BLOCK_SIZE, gz * BLOCK_SIZE);
    torchGroup.position.copy(pos);
    this.scene.add(torchGroup);
    this.torches.push({ gx, gy, gz, mesh: torchGroup, pos });
    this.torchesLeft -= 1;
    caveAudio.playTorchIgnite();
    this.emitHud();
  }

  public placeLadder(): void {
    if (this.laddersLeft <= 0) {
      this.callbacks.onToast({ text: 'نفدت السلالم! عد للمعسكر (B) لإعادة التزود', tone: 'crimson' });
      return;
    }
    const t = this.currentTarget;
    let gx = Math.round(this.playerPos.x / BLOCK_SIZE);
    let gy = Math.round((this.playerPos.y + 0.4) / BLOCK_SIZE);
    let gz = Math.round(this.playerPos.z / BLOCK_SIZE);
    if (t && inBounds(t.gx + t.nx, t.gy + t.ny, t.gz + t.nz)) {
      gx = t.gx + t.nx;
      gy = t.gy + t.ny;
      gz = t.gz + t.nz;
    }
    if (!inBounds(gx, gy, gz) || this.grid[gridIndex(gx, gy, gz)] !== BlockType.Air) return;
    this.grid[gridIndex(gx, gy, gz)] = BlockType.Ladder;
    this.laddersLeft -= 1;
    caveAudio.playPickaxeHit(false, false);
    this.rebuildExposedInstances();
    this.emitHud();
  }

  public recallToCamp(): void {
    this.teleportToCamp();
    // Auto-refill torches & ladders at camp
    this.torchesLeft = Math.max(this.torchesLeft, 18);
    this.laddersLeft = Math.max(this.laddersLeft, 14);
    caveAudio.playTorchIgnite();
    this.callbacks.onToast({ text: 'عدت إلى المعسكر وتمت تعبئة المشاعل والسلالم', tone: 'cyan' });
    this.emitHud();
  }

  public sellAllInventory(): number {
    let earned = 0;
    this.inventoryMap.forEach((count, bt) => {
      earned += count * BLOCK_CATALOG[bt].value;
    });
    if (earned > 0) {
      this.inventoryMap.clear();
      this.gold += earned;
      caveAudio.playUpgrade();
      this.callbacks.onToast({ text: `بعت الخامات مقابل +${earned} قطعة ذهبية!`, tone: 'gold' });
      this.emitHud();
    }
    return earned;
  }

  public buyUpgrade(category: 'pickaxe' | 'backpack' | 'lantern' | 'boots'): boolean {
    if (category === 'pickaxe') {
      const next = PICKAXE_TIERS.find((p) => p.tier === this.pickaxeTier + 1);
      if (!next || this.gold < next.cost) return false;
      this.gold -= next.cost;
      this.pickaxeTier = next.tier;
      this.updateGearVisuals();
      caveAudio.playUpgrade();
      this.callbacks.onToast({ text: `تمت الترقية: ${next.nameAr}`, tone: 'gold' });
      this.emitHud();
      return true;
    }
    if (category === 'backpack') {
      const next = BACKPACK_TIERS.find((p) => p.tier === this.backpackTier + 1);
      if (!next || this.gold < next.cost) return false;
      this.gold -= next.cost;
      this.backpackTier = next.tier;
      caveAudio.playUpgrade();
      this.callbacks.onToast({ text: `تمت الترقية: ${next.nameAr}`, tone: 'emerald' });
      this.emitHud();
      return true;
    }
    if (category === 'lantern') {
      const next = LANTERN_TIERS.find((p) => p.tier === this.lanternTier + 1);
      if (!next || this.gold < next.cost) return false;
      this.gold -= next.cost;
      this.lanternTier = next.tier;
      this.updateGearVisuals();
      caveAudio.playUpgrade();
      this.callbacks.onToast({ text: `تمت الترقية: ${next.nameAr}`, tone: 'cyan' });
      this.emitHud();
      return true;
    }
    const next = BOOTS_TIERS.find((p) => p.tier === this.bootsTier + 1);
    if (!next || this.gold < next.cost) return false;
    this.gold -= next.cost;
    this.bootsTier = next.tier;
    caveAudio.playUpgrade();
    this.callbacks.onToast({ text: `تمت الترقية: ${next.nameAr}`, tone: 'emerald' });
    this.emitHud();
    return true;
  }

  private getBackpackCount(): number {
    let total = 0;
    this.inventoryMap.forEach((c) => {
      total += c;
    });
    return total;
  }

  private getBackpackCapacity(): number {
    return BACKPACK_TIERS.find((b) => b.tier === this.backpackTier)?.statValue ?? 8;
  }

  private isNearCamp(): boolean {
    const campWorldX = this.campPosGrid.x * BLOCK_SIZE;
    const campWorldY = (this.campPosGrid.y - 0.5) * BLOCK_SIZE;
    const campWorldZ = this.campPosGrid.z * BLOCK_SIZE;
    return (
      Math.hypot(this.playerPos.x - campWorldX, this.playerPos.y - campWorldY, this.playerPos.z - campWorldZ) <
      6.8
    );
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'playing') {
      caveAudio.ensureStarted();
    } else {
      this.heldKeys.clear();
      this.mouseDigHeld = false;
      this.dragLookActive = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
    this.emitHud();
  }

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Safe ignore if iframe restricts pointer lock; drag-look & keyboard-look still work
    }
  }

  public toggleMute(): void {
    caveAudio.toggleMute();
    this.emitHud();
  }

  private collidesAt(pos: THREE.Vector3): boolean {
    const r = 0.4;
    const h = 1.35; // Fits comfortably inside 1.6m tall dug tunnels
    const minGx = Math.floor((pos.x - r) / BLOCK_SIZE + 0.5);
    const maxGx = Math.floor((pos.x + r) / BLOCK_SIZE + 0.5);
    const minGy = Math.floor(pos.y / BLOCK_SIZE + 0.5);
    const maxGy = Math.floor((pos.y + h) / BLOCK_SIZE + 0.5);
    const minGz = Math.floor((pos.z - r) / BLOCK_SIZE + 0.5);
    const maxGz = Math.floor((pos.z + r) / BLOCK_SIZE + 0.5);

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        for (let gx = minGx; gx <= maxGx; gx++) {
          if (!inBounds(gx, gy, gz)) return true;
          const bt = this.grid[gridIndex(gx, gy, gz)] as BlockType;
          if (BLOCK_CATALOG[bt].isSolid) return true;
        }
      }
    }
    return false;
  }

  private isPlayerOnLadder(): boolean {
    const gx = Math.round(this.playerPos.x / BLOCK_SIZE);
    const gy = Math.round((this.playerPos.y + 0.4) / BLOCK_SIZE);
    const gz = Math.round(this.playerPos.z / BLOCK_SIZE);
    if (!inBounds(gx, gy, gz)) return false;
    return this.grid[gridIndex(gx, gy, gz)] === BlockType.Ladder;
  }

  private updatePlayerPhysics(dt: number): void {
    // Keyboard look fallback (Arrow keys / Q & E)
    const lookSpeed = 1.85;
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyQ')) this.yaw += lookSpeed * dt;
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyE')) this.yaw -= lookSpeed * dt;
    if (this.heldKeys.has('ArrowUp')) this.pitch = Math.min(1.42, this.pitch + lookSpeed * 0.75 * dt);
    if (this.heldKeys.has('ArrowDown')) this.pitch = Math.max(-1.42, this.pitch - lookSpeed * 0.75 * dt);

    const bootsMult = BOOTS_TIERS.find((b) => b.tier === this.bootsTier)?.statValue ?? 1.0;
    const moveSpeed = 5.2 * bootsMult;

    let fwd = 0;
    let strafe = 0;
    if (this.heldKeys.has('KeyW')) fwd += 1;
    if (this.heldKeys.has('KeyS')) fwd -= 1;
    if (this.heldKeys.has('KeyD')) strafe += 1;
    if (this.heldKeys.has('KeyA')) strafe -= 1;

    _dir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveVec = new THREE.Vector3();
    moveVec.addScaledVector(_dir, fwd).addScaledVector(_right, strafe);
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

    const onLadder = this.isPlayerOnLadder();
    if (onLadder) {
      this.playerVel.y = this.heldKeys.has('Space') || this.heldKeys.has('KeyW') ? 4.4 : -1.8;
    } else {
      this.playerVel.y -= 17.5 * dt;
      if (this.heldKeys.has('Space') && this.onGround) {
        this.playerVel.y = 7.6 * Math.sqrt(bootsMult);
        this.onGround = false;
      }
    }

    // Separate X, Z, Y resolution for crisp sliding along cave walls
    const nextX = this.playerPos.clone();
    nextX.x += moveVec.x * dt;
    if (!this.collidesAt(nextX)) {
      this.playerPos.x = nextX.x;
    }

    const nextZ = this.playerPos.clone();
    nextZ.z += moveVec.z * dt;
    if (!this.collidesAt(nextZ)) {
      this.playerPos.z = nextZ.z;
    }

    const nextY = this.playerPos.clone();
    nextY.y += this.playerVel.y * dt;
    if (!this.collidesAt(nextY)) {
      this.playerPos.y = nextY.y;
      this.onGround = false;
    } else {
      if (this.playerVel.y < 0) {
        this.onGround = true;
      }
      this.playerVel.y = 0;
    }
  }

  private updateDynamicLightsAndParticles(dt: number): void {
    // Assign 6 closest torches to pooled PointLights
    const sortedTorches = [...this.torches].sort(
      (a, b) => a.pos.distanceToSquared(this.playerPos) - b.pos.distanceToSquared(this.playerPos)
    );
    for (let i = 0; i < this.torchLights.length; i++) {
      const t = sortedTorches[i];
      const pl = this.torchLights[i];
      if (t) {
        pl.position.copy(t.pos).add(new THREE.Vector3(0, 0.25, 0));
        pl.intensity = 2.6 + Math.sin(this.elapsedSeconds * 11 + i * 2) * 0.35;
      } else {
        pl.intensity = 0;
      }
    }

    // Rotate & pulse Legendary Gem
    if (!this.gemCollected) {
      this.gemGroup.rotation.y += dt * 1.4;
      this.gemGroup.position.y = this.gemGrid.y * BLOCK_SIZE + Math.sin(this.elapsedSeconds * 2.5) * 0.14;
      this.gemLight.intensity = 4.0 + Math.sin(this.elapsedSeconds * 4) * 0.9;
    }

    // Update Rock Shard Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 13.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(1 - p.life / p.maxLife);
    }
  }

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
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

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
    if (this.screen !== 'playing') return;
    this.heldKeys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyF') this.placeTorch();
    if (e.code === 'KeyR') this.placeLadder();
    if (e.code === 'KeyB') this.recallToCamp();
    if (e.code === 'KeyJ') this.performSwingDig();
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
    if (this.screen !== 'playing') return;
    caveAudio.ensureStarted();
    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      this.mouseDigHeld = true;
      this.performSwingDig();
    } else if (e.button === 2) {
      this.dragLookActive = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing') return;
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

  private getGemDirectionHintAr(): { dist: number; hint: string } {
    const gx = this.gemGrid.x * BLOCK_SIZE;
    const gy = this.gemGrid.y * BLOCK_SIZE;
    const gz = this.gemGrid.z * BLOCK_SIZE;
    const dist = Math.round(
      Math.hypot(gx - this.playerPos.x, gy - this.playerPos.y, gz - this.playerPos.z)
    );
    const dy = gy - this.playerPos.y;
    if (Math.abs(dy) > 3.5) {
      return { dist, hint: dy < 0 ? 'احفر للأسفل ⬇️' : 'اصعد للأعلى ⬆️' };
    }
    const angleToGem = Math.atan2(-(gx - this.playerPos.x), -(gz - this.playerPos.z));
    let rel = angleToGem - this.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 0.55) return { dist, hint: 'أمامك مباشرة ⬆️' };
    if (Math.abs(rel) > 2.55) return { dist, hint: 'خلفك ⬇️' };
    return { dist, hint: rel > 0 ? 'انعطف يساراً ⬅️' : 'انعطف يميناً ➡️' };
  }

  private emitHud(): void {
    const depthMeters = Math.max(
      0,
      Math.round((this.campPosGrid.y * BLOCK_SIZE - this.playerPos.y))
    );
    const maxDepthMeters = Math.round((this.campPosGrid.y - this.gemGrid.y) * BLOCK_SIZE);
    const gemInfo = this.getGemDirectionHintAr();

    const inventory: InventoryItem[] = [];
    this.inventoryMap.forEach((count, bt) => {
      if (count > 0) {
        inventory.push({
          blockType: bt,
          nameAr: BLOCK_CATALOG[bt].nameAr,
          count,
          unitValue: BLOCK_CATALOG[bt].value,
        });
      }
    });

    this.callbacks.onHudUpdate({
      screen: this.screen,
      gold: this.gold,
      depthMeters,
      maxDepthMeters,
      gemDistanceMeters: gemInfo.dist,
      gemDirectionHintAr: gemInfo.hint,
      gemFound: this.gemCollected,
      pickaxeTier: this.pickaxeTier,
      backpackTier: this.backpackTier,
      lanternTier: this.lanternTier,
      bootsTier: this.bootsTier,
      backpackCount: this.getBackpackCount(),
      backpackCapacity: this.getBackpackCapacity(),
      inventory,
      torchesLeft: this.torchesLeft,
      laddersLeft: this.laddersLeft,
      nearCamp: this.isNearCamp(),
      pointerLocked: this.pointerLocked,
      target: this.currentTarget,
      blocksMined: this.blocksMined,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      muted: caveAudio.isMuted(),
    });
  }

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
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (this.screen === 'playing') {
        this.elapsedSeconds += dt;
        this.updatePlayerPhysics(dt);

        if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
        if (this.mouseDigHeld && this.swingCooldown <= 0) {
          this.performSwingDig();
        }

        // Camera position + subtle walk bob + micro shake
        const bobOffset = Math.sin(this.walkBob) * 0.045;
        this.camera.position.set(
          this.playerPos.x + (Math.random() - 0.5) * this.shake,
          this.playerPos.y + 1.18 + bobOffset + (Math.random() - 0.5) * this.shake,
          this.playerPos.z + (Math.random() - 0.5) * this.shake
        );
        this.shake = THREE.MathUtils.damp(this.shake, 0, 14, dt);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

        // First-person Pickaxe swing animation
        if (this.swingAnim > 0) {
          this.swingAnim = Math.max(0, this.swingAnim - dt * 5.2);
          const s = Math.sin(this.swingAnim * Math.PI);
          this.pickaxeGroup.rotation.set(0.1 - s * 1.15, -0.25 + s * 0.25, 0.12 + s * 0.25);
          this.pickaxeGroup.position.set(0.42 - s * 0.1, -0.34 - s * 0.06, -0.58 - s * 0.12);
        } else {
          this.pickaxeGroup.rotation.set(0.1, -0.25, 0.12);
          this.pickaxeGroup.position.set(0.42, -0.34 + bobOffset * 0.35, -0.58);
        }
        this.lanternGroup.position.set(-0.46, -0.34 - bobOffset * 0.4, -0.52);

        this.viewModelGroup.visible = true;
        this.currentTarget = this.rayMarchTargetBlock();
        if (this.currentTarget) {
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
        // Atmospheric slow cinematic pan inside the cave entrance looking down into the shaft!
        this.titleAngle += dt * 0.22;
        this.viewModelGroup.visible = false;
        this.targetBox.visible = false;
        const cx = this.campPosGrid.x * BLOCK_SIZE;
        const cy = (this.campPosGrid.y + 1.2) * BLOCK_SIZE;
        const cz = this.campPosGrid.z * BLOCK_SIZE;
        this.camera.position.set(
          cx + Math.sin(this.titleAngle) * 3.8,
          cy + 1.2,
          cz + Math.cos(this.titleAngle) * 3.8
        );
        this.camera.lookAt(cx, cy - 3.5, cz - 3.5);
      }

      this.updateDynamicLightsAndParticles(dt);

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.066) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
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
