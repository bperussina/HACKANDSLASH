import * as THREE from 'three';
import { DELTA_CAP, FIXED_DT, MAX_SUBSTEPS, PIXEL_RATIO_CAP, TD } from '../core/Constants.ts';
import { Sfx } from './audio.ts';
import { lookFromId, unitById, type Mutation, type UnitDef } from './catalog.ts';
import { TdInput, type EmoteId, type TdCommand, type TdFrame } from './input.ts';
import { kindLabel, mapById, plannedWaves, type MapId } from './maps.ts';
import {
  activeBoss,
  createMatch,
  faceHero,
  moveHero,
  placeTower,
  sendWave,
  stepMatch,
  swingSword,
  type MatchState,
  type PlaceError,
} from './match.ts';
import {
  buildBattlefield,
  buildBooth,
  buildFigure,
  buildPedestal,
  buildTree,
  buildTruck,
  createBolts,
  disposeFigureAssets,
  isSharedGeo,
  kindOf,
  syncZombies,
  tickMaterials,
  TRUCK_HOPS,
  TRUCK_SEATS,
  type Battlefield,
  type BoltView,
} from './meshes.ts';
import {
  applyPayout,
  loadProfile,
  runPayout,
  saveProfile,
  tryRoll,
  type OwnedUnit,
  type Profile,
} from './profile.ts';
import { money, TdHud, type HudModel, type TrayCard } from './ui.ts';
import './td.css';

const PLACE_COPY: Record<PlaceError, string> = {
  closed: 'The fight is over.',
  bounds: 'That spot is off the map.',
  road: 'Put fighters on the grass, not the road.',
  occupied: 'Someone is already standing there.',
  cash: 'Not enough match money.',
  missing: 'Pick a fighter first.',
  already: 'That fighter is already out there.',
  full: 'The field is full.',
};

interface CrewMate {
  mesh: THREE.Group;
  want: boolean;
  t: number;
}

export class TdGame {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  private readonly input = new TdInput();
  private readonly audio = new Sfx();
  private readonly hud: TdHud;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly aim = new THREE.Vector3();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly camTo = new THREE.Vector3(8, 8, 12);
  private readonly lookTo = new THREE.Vector3();
  private readonly look = new THREE.Vector3(0, 1, 0);
  private readonly insideCam = new THREE.Vector3(0, 3.4, 6.2);
  private readonly insideLook = new THREE.Vector3(0, 0.9, 0.4);
  private readonly playerPos = { x: 0, z: 8 };
  private readonly ranks = new Uint8Array(TD.UNIT_COUNT);
  private renderer!: THREE.WebGLRenderer;
  private profile: Profile;
  private screen: HudModel['screen'] = 'yard';
  private players = 1;
  private mode: MapId = 'easy';
  private codexPage = 0;
  private paused = false;
  private departing = false;
  private departT = 0;
  private fade = 0;
  private shake = 0;
  private clock = 0;
  private lastFrame = 0;
  private acc = 0;
  private banked = false;
  private bailed = false;
  private selected: string | null = null;
  private hero: THREE.Group | null = null;
  private sword: THREE.Object3D | null = null;
  private swingLeft = 0;
  private emote: EmoteId | null = null;
  private emoteUntil = 0;
  private readonly bubbleWorld = new THREE.Vector3();
  private prompt = '';
  private ownedStamp = '';
  private trayStamp = '';
  private tray: TrayCard[] = [];
  private reveal: HudModel['reveal'] = null;
  private result: HudModel['result'] = null;
  private match: MatchState | null = null;
  private field: Battlefield | null = null;
  private bolts: BoltView | null = null;
  private truck!: ReturnType<typeof buildTruck>;
  private booth!: THREE.Group;
  private pedestal!: THREE.Group;
  private player!: THREE.Group;
  private preview: THREE.Group | null = null;
  private facing = 0;
  private readonly crew: CrewMate[] = [];
  private readonly towerMeshes = new Map<string, THREE.Group>();
  private readonly yard = new THREE.Group();
  private warnedEmpty = false;

  constructor(private readonly onExit: () => void) {
    this.profile = loadProfile();
    this.hud = new TdHud((command) => this.input.push(command));
    this.refreshRanks();
  }

  start(): void {
    const host = document.getElementById('game-container');
    if (!host) throw new Error('Missing #game-container');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(0x8ecae6, 1);
    host.appendChild(this.renderer.domElement);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();

    const hemi = new THREE.HemisphereLight(0xf7fbff, 0x6a5436, 0.95);
    const sun = new THREE.DirectionalLight(0xfff4dd, 1.25);
    sun.position.set(16, 28, 10);
    this.scene.add(hemi, sun);
    this.scene.background = new THREE.Color(0x8ecae6);
    this.buildYard();
    this.scene.add(this.yard);
    this.showFigure(unitById(0), 'normal');
    this.camera.position.set(7.2, 8.4, 18.2);
    this.look.set(0, 1.1, 8);
    this.camera.lookAt(this.look);

    document.body.append(this.hud.root);
    this.input.attach(this.renderer.domElement);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onHide);
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  destroy(): void {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onHide);
    this.input.detach();
    this.hud.destroy();
    this.dropMatch();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    disposeFigureAssets();
  }

  private buildYard(): void {
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.4, 40),
      new THREE.MeshLambertMaterial({ color: 0x67a84a }),
    );
    ground.position.y = -0.2;
    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.08, 18),
      new THREE.MeshLambertMaterial({ color: 0xcbb98a }),
    );
    lot.position.set(0, 0.02, 2);
    this.truck = buildTruck();
    this.truck.group.position.set(0, 0, -4);
    this.booth = buildBooth();
    this.booth.position.set(-9, 0, 5);
    this.pedestal = buildPedestal();
    this.pedestal.position.set(7.5, 0, 4);
    this.player = buildFigure(lookFromId(12), 'normal');
    this.player.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.yard.add(ground, lot, this.truck.group, this.booth, this.pedestal, this.player);
    for (let i = 0; i < 4; i += 1) {
      const mesh = buildFigure(lookFromId(40 + i * 80), 'normal');
      mesh.scale.multiplyScalar(0.62);
      mesh.visible = false;
      this.truck.group.add(mesh);
      this.crew.push({ mesh, want: false, t: 1 });
    }
    const spots = [
      [-14, -12], [14, -10], [-15, 8], [15, 10], [-8, -14], [10, -13], [16, 0], [-16, 2],
    ];
    for (const [x, z] of spots) {
      const tree = buildTree();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(0.8 + ((x + z) & 3) * 0.15);
      this.yard.add(tree);
    }
  }

  private frame = (time?: number): void => {
    const now = time ?? performance.now();
    if (this.lastFrame === 0) this.lastFrame = now;
    const delta = Math.min((now - this.lastFrame) / 1000, DELTA_CAP);
    this.lastFrame = now;
    this.clock += delta;
    const sample = this.input.sample();
    this.apply(sample);
    if (!document.hidden) this.simulate(sample, delta);
    this.syncCrew(delta);
    this.placeCamera(delta);
    if (this.preview) this.preview.rotation.y += delta * 0.7;
    tickMaterials(this.clock);
    if (this.field && this.match) syncZombies(this.field, this.match.zombies, this.clock);
    if (this.bolts) this.bolts.update(delta);
    this.door(delta);
    this.player.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.player.rotation.y = this.facing;
    this.poseHero(delta);
    if (this.departing) this.fade = Math.min(1, this.departT / 0.8);
    else this.fade = Math.max(0, this.fade - delta * 1.35);
    this.hud.sync(this.model());
    this.renderer.render(this.scene, this.camera);
  };

  private apply(sample: TdFrame): void {
    if (sample.pointerDown || sample.interact || sample.commands.length > 0) this.audio.unlock();
    for (const command of sample.commands) this.command(command);
    if (sample.digit && this.screen === 'match' && !this.paused) {
      const card = this.tray[sample.digit - 1];
      if (card) this.selected = this.selected === card.uid ? null : card.uid;
    }
    if (sample.interact && this.screen === 'yard') this.interact();
    if (sample.pointerDown && this.screen === 'yard') this.pickYard();
    if (sample.pointerDown && this.screen === 'match' && !this.paused) this.pickTile();
    if (sample.slash) this.trySlash();
  }

  private command(command: TdCommand): void {
    if (command.type === 'mute') {
      this.audio.muted = !this.audio.muted;
      this.hud.toast(this.audio.muted ? 'Sound off' : 'Sound on');
      return;
    }
    if (command.type === 'exit') {
      this.destroy();
      this.onExit();
      return;
    }
    if (command.type === 'roll') this.roll();
    else if (command.type === 'truck') this.enterTruck();
    else if (command.type === 'yard') this.toYard();
    else if (command.type === 'codex') {
      if (this.screen === 'match' || this.screen === 'result') return;
      this.screen = 'codex';
      this.audio.click();
    } else if (command.type === 'players') {
      this.players = Math.min(TD.MAX_PLAYERS, Math.max(TD.MIN_PLAYERS, Math.floor(command.count)));
      this.audio.click();
    } else if (command.type === 'mode') {
      this.mode = command.mode;
      this.audio.click();
    } else if (command.type === 'depart') this.depart();
    else if (command.type === 'close-reveal') {
      if (this.screen === 'reveal') this.screen = 'yard';
    } else if (command.type === 'preview') {
      const mutation = this.bestMutation(command.id);
      this.showFigure(unitById(command.id), mutation);
      this.audio.click();
    } else if (command.type === 'codex-page') {
      const pages = Math.ceil(TD.UNIT_COUNT / 20);
      this.codexPage = Math.min(pages - 1, Math.max(0, this.codexPage + command.page));
    } else if (command.type === 'select') {
      this.selected = this.selected === command.uid ? null : command.uid;
      this.audio.click();
    } else if (command.type === 'send') this.send();
    else if (command.type === 'slash') this.trySlash();
    else if (command.type === 'emote') this.playEmote(command.id);
    else if (command.type === 'pause') this.onPause();
    else if (command.type === 'resume') this.paused = false;
    else if (command.type === 'give-up') this.finish(true);
    else if (command.type === 'again') this.again();
  }

  private roll(): void {
    if (this.screen === 'match' || this.screen === 'result') return;
    const outcome = tryRoll(this.profile, Math.random);
    if (!outcome.ok) {
      this.hud.toast(`You need ${money(TD.ROLL_COST)}.`);
      this.audio.deny();
      return;
    }
    this.profile = outcome.profile;
    saveProfile(this.profile);
    this.refreshRanks();
    const mutation = outcome.unit.mutation;
    this.reveal = {
      name: outcome.def.name,
      role: outcome.def.roleLabel,
      mutation,
      cost: outcome.def.deployCost,
      power: powerText(mutation),
      look: outcome.def.look,
    };
    this.showFigure(outcome.def, mutation);
    this.screen = 'reveal';
    this.audio.roll(mutation);
  }

  private enterTruck(): void {
    if (this.screen === 'match' || this.screen === 'result' || this.departing) return;
    this.screen = 'truck';
    this.audio.click();
  }

  private toYard(): void {
    if (this.screen === 'match') return;
    if (this.screen === 'result') {
      this.dropMatch();
      this.result = null;
    }
    this.paused = false;
    this.departing = false;
    this.screen = 'yard';
    this.paintYardSky();
  }

  private depart(): void {
    if (this.screen !== 'truck' || this.departing) return;
    this.departing = true;
    this.departT = 0;
    this.warnedEmpty = false;
    this.audio.depart();
  }

  private trySlash(): void {
    if (!this.match || this.screen !== 'match' || this.paused) return;
    this.ndc.set(this.input.pointer.x, this.input.pointer.y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.ground, this.aim)) faceHero(this.match, this.aim.x, this.aim.z);
    const hits = swingSword(this.match);
    if (hits < 0) return;
    this.swingLeft = 0.28;
    this.audio.slash();
    if (hits > 0) this.hud.toast(hits === 1 ? 'Cut!' : `Cut ${hits}!`);
  }

  private playEmote(id: EmoteId): void {
    if (this.screen === 'codex' || this.screen === 'truck' || this.screen === 'result') return;
    this.emote = id;
    this.emoteUntil = this.clock + 1.7;
    this.audio.emote();
  }

  private poseHero(delta: number): void {
    const acting = this.emote !== null && this.clock < this.emoteUntil;
    const actor = this.screen === 'match' || this.screen === 'result' ? this.hero : this.player;
    if (this.hero && this.match && (this.screen === 'match' || this.screen === 'result')) {
      const hop = acting && this.emote === 'cheer' ? Math.abs(Math.sin(this.clock * 10)) * 0.35 : 0;
      const flex = acting && this.emote === 'flex' ? 1 + Math.sin(this.clock * 8) * 0.08 : 1;
      const laugh = acting && this.emote === 'laugh' ? Math.sin(this.clock * 16) * 0.12 : 0;
      this.hero.position.set(this.match.heroX, hop, this.match.heroZ);
      this.hero.rotation.x = laugh;
      this.hero.rotation.z = acting && this.emote === 'wave' ? Math.sin(this.clock * 14) * 0.18 : 0;
      this.hero.rotation.y = acting && this.emote === 'dance' ? this.clock * 6 : this.match.heroFacing;
      this.hero.scale.setScalar(1.7 * flex);
      if (this.sword) {
        const swing = this.swingLeft > 0 ? 1 - this.swingLeft / 0.28 : 0;
        this.sword.rotation.y = swing === 0 ? 0.35 : -1.5 + swing * 2.8;
        this.sword.rotation.z = swing === 0 ? -0.15 : -1 + swing * 1.5;
      }
    } else {
      this.player.position.y = acting && this.emote === 'cheer' ? Math.abs(Math.sin(this.clock * 10)) * 0.35 : 0;
      this.player.rotation.x = acting && this.emote === 'laugh' ? Math.sin(this.clock * 16) * 0.15 : 0;
      this.player.rotation.z = acting && this.emote === 'wave' ? Math.sin(this.clock * 14) * 0.2 : 0;
      this.player.scale.setScalar(acting && this.emote === 'flex' ? 1 + Math.sin(this.clock * 8) * 0.08 : 1);
      if (acting && this.emote === 'dance') this.player.rotation.y = this.clock * 6;
    }
    if (this.swingLeft > 0) this.swingLeft = Math.max(0, this.swingLeft - delta);
    if (!acting || !actor) {
      this.hud.placeBubble(null, 0, 0);
      return;
    }
    actor.getWorldPosition(this.bubbleWorld);
    this.bubbleWorld.y += 2.4;
    this.bubbleWorld.project(this.camera);
    const width = this.renderer.domElement.clientWidth;
    const height = this.renderer.domElement.clientHeight;
    this.hud.placeBubble(
      EMOTE_BUBBLE[this.emote ?? 'wave'],
      (this.bubbleWorld.x * 0.5 + 0.5) * width,
      (-this.bubbleWorld.y * 0.5 + 0.5) * height,
    );
  }

  private send(): void {
    if (!this.match || this.screen !== 'match' || this.paused) return;
    if (this.match.phase === 'build' && this.match.towers.length === 0 && !this.warnedEmpty) {
      this.warnedEmpty = true;
      this.hud.toast('No fighters out yet. Send anyway? Press again.');
      this.audio.deny();
      return;
    }
    if (sendWave(this.match)) this.audio.click();
  }

  private onPause(): void {
    if (this.screen === 'truck' || this.screen === 'codex' || this.screen === 'reveal') {
      this.screen = 'yard';
      return;
    }
    if (this.screen === 'result') this.toYard();
    else if (this.screen === 'match') this.paused = !this.paused;
  }

  private again(): void {
    if (this.screen !== 'result') return;
    this.dropMatch();
    this.result = null;
    this.openMatch();
  }

  private interact(): void {
    if (dist(this.playerPos.x, this.playerPos.z, 0, -2.2) < 3.4) this.enterTruck();
    else if (dist(this.playerPos.x, this.playerPos.z, -9, 5) < 2.8) this.roll();
  }

  private pickYard(): void {
    this.ndc.set(this.input.pointer.x, this.input.pointer.y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects([this.truck.group, this.booth], true);
    const kind = kindOf(hits[0]?.object ?? null);
    if (kind === 'truck') this.enterTruck();
    if (kind === 'booth') this.roll();
  }

  private pickTile(): void {
    if (!this.match || !this.field) return;
    this.ndc.set(this.input.pointer.x, this.input.pointer.y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.ground, this.aim);
    if (!hit) return;
    const tileX = Math.floor(this.aim.x / this.match.tile);
    const tileZ = Math.floor(this.aim.z / this.match.tile);
    if (!this.selected) {
      faceHero(this.match, this.aim.x, this.aim.z);
      this.trySlash();
      return;
    }
    const owned = this.profile.owned.find((unit) => unit.uid === this.selected);
    const error = placeTower(this.match, owned, tileX, tileZ);
    if (error) {
      this.hud.toast(PLACE_COPY[error]);
      this.audio.deny();
      return;
    }
    const tower = this.match.towers[this.match.towers.length - 1];
    if (!tower) return;
    const mesh = buildFigure(unitById(tower.defId).look, tower.mutation);
    mesh.position.set(tower.x, 0, tower.z);
    this.field.group.add(mesh);
    this.towerMeshes.set(tower.uid, mesh);
    this.selected = null;
    this.warnedEmpty = false;
    this.audio.place();
  }

  private simulate(sample: TdFrame, delta: number): void {
    const walking = this.screen === 'yard' || this.screen === 'reveal' || this.screen === 'codex';
    if (walking && !this.departing) this.movePlayer(sample, delta);
    if (this.departing) {
      this.departT += delta;
      if (this.departT >= 0.95) {
        this.departing = false;
        this.openMatch();
      }
    }
    if (this.screen !== 'match' || !this.match || this.paused) return;
    moveHero(this.match, sample.moveX, sample.moveZ, delta);
    this.acc += delta;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < MAX_SUBSTEPS) {
      stepMatch(this.match, FIXED_DT);
      if (this.match.shotCount > 0) this.audio.shot(this.clock);
      for (let i = 0; i < this.match.shotCount; i += 1) {
        const shot = this.match.shots[i];
        if (shot) this.bolts?.flash(shot.x, shot.z, shot.tx, shot.tz, shot.mutation);
      }
      this.acc -= FIXED_DT;
      steps += 1;
      if (this.match.phase === 'victory' || this.match.phase === 'defeat') {
        this.finish(false);
        break;
      }
    }
    this.aimHighlight();
  }

  private movePlayer(sample: TdFrame, delta: number): void {
    const length = Math.hypot(sample.moveX, sample.moveZ);
    if (length === 0) return;
    const dx = (sample.moveX / length) * TD.YARD_SPEED * delta;
    const dz = (sample.moveZ / length) * TD.YARD_SPEED * delta;
    this.facing = Math.atan2(sample.moveX, sample.moveZ);
    const nextX = clamp(this.playerPos.x + dx, -16, 16);
    const nextZ = clamp(this.playerPos.z + dz, -16, 16);
    if (!blocked(nextX, nextZ)) {
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;
      return;
    }
    if (!blocked(nextX, this.playerPos.z)) this.playerPos.x = nextX;
    if (!blocked(this.playerPos.x, nextZ)) this.playerPos.z = nextZ;
  }

  private openMatch(): void {
    this.dropMatch();
    const map = mapById(this.mode);
    this.match = createMatch(this.mode, this.players);
    this.field = buildBattlefield(map);
    this.bolts = createBolts();
    this.field.group.add(this.bolts.group);
    this.hero = buildFigure(lookFromId(12), 'normal');
    this.hero.scale.setScalar(1.7);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 1.7),
      new THREE.MeshStandardMaterial({
        color: 0xf7fbff,
        metalness: 0.72,
        roughness: 0.18,
        emissive: 0x9ecfff,
        emissiveIntensity: 0.35,
      }),
    );
    blade.position.set(0.58, 1.2, 0.62);
    blade.userData.ownMat = true;
    this.hero.add(blade);
    this.sword = blade;
    this.hero.position.set(this.match.heroX, 0, this.match.heroZ);
    this.field.group.add(this.hero);
    this.scene.add(this.field.group);
    this.yard.visible = false;
    this.selected = null;
    this.paused = false;
    this.banked = false;
    this.bailed = false;
    this.acc = 0;
    this.fade = 1;
    this.screen = 'match';
    this.scene.background = new THREE.Color(map.sky);
    this.scene.fog = map.fog ? new THREE.Fog(map.fog, 34, 108) : null;
    this.renderer.setClearColor(map.sky, 1);
  }

  private finish(bailed: boolean): void {
    if (!this.match || this.banked) return;
    this.banked = true;
    this.bailed = bailed;
    const won = !bailed && this.match.phase === 'victory';
    const amount = runPayout(this.match.mode, this.match.wavesCleared, won, bailed);
    this.profile = applyPayout(this.profile, this.match.mode, amount, this.match.wavesCleared, won);
    saveProfile(this.profile);
    this.result = resultCopy(this.match.mode, won, bailed, this.match.wavesCleared, amount);
    this.screen = 'result';
    this.paused = false;
    if (won || amount > 0) this.audio.win();
    else this.audio.lose();
  }

  private dropMatch(): void {
    if (this.field) {
      this.field.group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry && !isSharedGeo(mesh.geometry)) mesh.geometry.dispose();
        if (mesh.userData.ownMat && mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
      });
      this.scene.remove(this.field.group);
    }
    this.bolts?.dispose();
    this.field = null;
    this.bolts = null;
    this.match = null;
    this.towerMeshes.clear();
    this.hero = null;
    this.sword = null;
    this.swingLeft = 0;
    this.yard.visible = true;
  }

  private showFigure(def: UnitDef, mutation: Mutation): void {
    if (this.preview) this.pedestal.remove(this.preview);
    this.preview = buildFigure(def.look, mutation);
    this.preview.position.y = 0.82;
    this.pedestal.add(this.preview);
  }

  private syncCrew(delta: number): void {
    const boarding = this.screen === 'truck' || this.departing;
    let hopped = false;
    for (let i = 0; i < this.crew.length; i += 1) {
      const mate = this.crew[i]!;
      const seat = TRUCK_SEATS[i]!;
      const from = TRUCK_HOPS[i]!;
      const want = boarding && i < this.players;
      if (want !== mate.want) {
        mate.want = want;
        mate.t = 0;
        if (want) hopped = true;
      }
      if (mate.t < 1) mate.t = Math.min(1, mate.t + delta / 0.48);
      const progress = mate.want ? mate.t : 1 - mate.t;
      mate.mesh.visible = progress > 0.02;
      mate.mesh.position.set(
        from.x + (seat.x - from.x) * progress,
        from.y + (seat.y - from.y) * progress + Math.sin(Math.PI * progress) * 1.2,
        from.z + (seat.z - from.z) * progress,
      );
      mate.mesh.rotation.y = Math.PI;
    }
    if (hopped) this.audio.hop();
  }

  private door(delta: number): void {
    const open = this.screen === 'truck' && !this.departing;
    const target = open ? -1.7 : 0;
    this.truck.door.rotation.y += (target - this.truck.door.rotation.y) * Math.min(1, delta * 5);
  }

  private placeCamera(delta: number): void {
    if ((this.screen === 'match' || this.screen === 'result') && this.match) {
      const cx = (this.match.cols * this.match.tile) / 2;
      const cz = (this.match.rows * this.match.tile) / 2;
      const span = Math.max(this.match.cols, this.match.rows) * this.match.tile;
      const hx = this.match.heroX;
      const hz = this.match.heroZ;
      const lookX = cx + (hx - cx) * 0.62;
      const lookZ = cz + (hz - cz) * 0.62;
      const height = Math.max(11, span * 0.58);
      this.camTo.set(lookX + height * 0.12, height, lookZ + height * 0.7);
      this.lookTo.set(lookX, 0.8, lookZ);
    } else if (this.screen === 'truck' || this.departing) {
      this.truck.group.updateWorldMatrix(true, false);
      this.camTo.copy(this.insideCam).applyMatrix4(this.truck.group.matrixWorld);
      this.lookTo.copy(this.insideLook).applyMatrix4(this.truck.group.matrixWorld);
    } else if (this.screen === 'reveal' || this.screen === 'codex') {
      this.camTo.set(this.pedestal.position.x + 2.4, 2.8, this.pedestal.position.z + 4.4);
      this.lookTo.set(this.pedestal.position.x, 1.4, this.pedestal.position.z);
    } else {
      this.camTo.set(this.playerPos.x + 7.2, 8.4, this.playerPos.z + 10.2);
      this.lookTo.set(this.playerPos.x, 1.1, this.playerPos.z);
    }
    const blend = 1 - Math.exp(-delta * 5);
    this.camera.position.lerp(this.camTo, blend);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - delta);
      this.camera.position.x += Math.sin(this.shake * 90) * 0.16;
    }
    this.look.lerp(this.lookTo, blend);
    this.camera.lookAt(this.look);
  }

  private aimHighlight(): void {
    if (!this.match || !this.field || this.screen !== 'match' || this.paused) {
      if (this.field) this.field.highlight.visible = false;
      return;
    }
    this.ndc.set(this.input.pointer.x, this.input.pointer.y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.ground, this.aim);
    if (!hit) {
      this.field.highlight.visible = false;
      return;
    }
    const tileX = Math.floor(this.aim.x / this.match.tile);
    const tileZ = Math.floor(this.aim.z / this.match.tile);
    const inside = tileX >= 0 && tileZ >= 0 && tileX < this.match.cols && tileZ < this.match.rows;
    this.field.highlight.visible = inside && this.selected !== null;
    if (!inside) return;
    this.field.highlight.position.set((tileX + 0.5) * this.match.tile, 0.12, (tileZ + 0.5) * this.match.tile);
    const cell = this.match.grid[tileZ * this.match.cols + tileX] ?? 1;
    this.field.highlightMat.color.set(cell === 0 ? 0x7dffa8 : 0xff5d4a);
  }

  private model(): HudModel {
    this.prompt = '';
    if (this.screen === 'yard') {
      if (dist(this.playerPos.x, this.playerPos.z, 0, -2.2) < 3.4) this.prompt = 'E  ·  Get in the truck';
      else if (dist(this.playerPos.x, this.playerPos.z, -9, 5) < 2.8) this.prompt = 'E  ·  Roll a fighter';
    }
    this.rebuildTray();
    const match = this.match;
    const total = match ? plannedWaves(match.mode) : null;
    const waveNumber = match ? match.waveIndex + 1 : 1;
    const boss = match ? activeBoss(match) : null;
    return {
      screen: this.screen,
      bank: this.profile.bank,
      pityGold: this.profile.pity.sinceGold,
      pityGalaxy: this.profile.pity.sinceGalaxy,
      players: this.players,
      mode: this.mode,
      bestEndless: this.profile.bestEndless,
      prompt: this.prompt,
      fade: this.fade,
      paused: this.paused,
      codexPage: this.codexPage,
      ownedStamp: this.ownedStamp,
      ranks: this.ranks,
      reveal: this.reveal,
      tray: this.tray,
      trayStamp: this.trayStamp,
      selectedUid: this.selected,
      match: match
        ? {
            cash: match.cash,
            waveLabel: total ? `Wave ${waveNumber} / ${total}` : `Wave ${waveNumber}`,
            status:
              match.phase === 'combat' && match.current
                ? kindLabel(match.current.kind)
                : 'WASD to run. Slash to cut zombies.',
            sendLabel: match.phase === 'build' ? 'Send wave' : 'They are coming',
            canSend: this.screen === 'match' && !this.paused && match.phase === 'build',
            boss: boss ? { name: boss.name, hp: boss.hp, max: boss.maxHp } : null,
          }
        : null,
      result: this.result,
    };
  }

  private rebuildTray(): void {
    const placed = new Set(this.match?.towers.map((tower) => tower.uid) ?? []);
    const cash = this.match?.cash ?? 0;
    const stamp = `${this.ownedStamp}|${[...placed].join()}`;
    if (stamp !== this.trayStamp) {
      this.trayStamp = stamp;
      this.tray = this.collectTray(placed);
    }
    for (const card of this.tray) card.affordable = cash >= card.cost;
  }

  private collectTray(placed: Set<string>): TrayCard[] {
    const next: TrayCard[] = [];
    for (const unit of this.profile.owned) {
      if (placed.has(unit.uid)) continue;
      const def = unitById(unit.defId);
      next.push({
        uid: unit.uid,
        name: def.name,
        role: def.roleLabel,
        cost: def.deployCost,
        mutation: unit.mutation,
        look: def.look,
        affordable: true,
      });
    }
    next.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    return next;
  }

  private bestMutation(id: number): Mutation {
    let best: Mutation = 'normal';
    for (const unit of this.profile.owned) {
      if (unit.defId !== id) continue;
      if (unit.mutation === 'galaxy') return 'galaxy';
      if (unit.mutation === 'gold') best = 'gold';
    }
    return best;
  }

  private refreshRanks(): void {
    this.ranks.fill(0);
    for (const unit of this.profile.owned) this.keepRank(unit);
    this.ownedStamp = `${this.profile.rolls}|${this.profile.owned.length}|${this.profile.bank}`;
    this.trayStamp = '';
  }

  private keepRank(unit: OwnedUnit): void {
    const rank = unit.mutation === 'galaxy' ? 3 : unit.mutation === 'gold' ? 2 : 1;
    if (rank > (this.ranks[unit.defId] ?? 0)) this.ranks[unit.defId] = rank;
  }

  private paintYardSky(): void {
    this.scene.background = new THREE.Color(0x8ecae6);
    this.scene.fog = null;
    this.renderer.setClearColor(0x8ecae6, 1);
  }

  private onResize = (): void => {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  };

  private onHide = (): void => {
    if (!document.hidden) this.lastFrame = 0;
  };
}

const EMOTE_BUBBLE: Record<EmoteId, string> = {
  wave: 'Hey!',
  dance: 'Yeah!',
  laugh: 'Ha ha!',
  flex: 'Strong!',
  cheer: 'Woo!',
};

function powerText(mutation: Mutation): string {
  if (mutation === 'galaxy') return `Galaxy · ${TD.GALAXY_POWER}× power`;
  if (mutation === 'gold') return `Gold · ${TD.GOLD_POWER}× power`;
  return 'Normal fighter';
}

function resultCopy(mode: MapId, won: boolean, bailed: boolean, waves: number, amount: number): { title: string; detail: string } {
  if (mode === 'endless') {
    const title = waves > 0 ? `${waves} ${waves === 1 ? 'wave' : 'waves'} finished` : 'Endless ended';
    const detail = amount > 0 ? `You earned ${money(amount)}.` : 'Finish a wave to get paid.';
    return { title, detail };
  }
  const name = mapById(mode).name;
  if (won) return { title: `${name} is clear`, detail: `You earned ${money(amount)}.` };
  if (bailed) return { title: 'You left the fight', detail: 'You earn $0.' };
  return { title: 'The zombies reached the truck', detail: 'You earn $0.' };
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function blocked(x: number, z: number): boolean {
  const radius = 0.45;
  const boxes = [
    { minX: -1.25, maxX: 1.25, minZ: -6.5, maxZ: -1.9 },
    { minX: -9.9, maxX: -8.1, minZ: 4.2, maxZ: 5.8 },
    { minX: 6.6, maxX: 8.6, minZ: 3.2, maxZ: 4.9 },
  ];
  return boxes.some((box) => x > box.minX - radius && x < box.maxX + radius && z > box.minZ - radius && z < box.maxZ + radius);
}
