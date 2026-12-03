import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { ISLANDS } from './data.js';

export const HEX_R = 2.02;
export const HEX_SPACING = 2.34; // > HEX_R leaves luminous water canals between islands

export function axialToWorld(q, r) {
  const x = HEX_SPACING * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SPACING * 1.5 * r;
  return new THREE.Vector3(x, 0, z);
}

export function hexDist(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export class WorldBuilder {
  constructor(scene, env) {
    this.scene = scene;
    this.env = env;

    this.islands = new Map(); // id -> { data, pos, group, labelEl, labelObj, highlightRing, baseHeight }
    this.adjacency = new Map(); // id -> Set(neighborId)
    this.pickables = [];
    this.animatedProps = [];
    this.shuttlePods = [];
    this.viaductCurve = null;

    this._initSharedMaterials();
    this._buildAllIslands();
    this._buildBridges();
    this._buildXinyiLightViaduct();
  }

  _initSharedMaterials() {
    this.mats = {
      winWarm: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          name: 'Mat_WinWarm',
          color: 0xffe4b3,
          emissive: new THREE.Color(0xffbe55),
          roughness: 0.25,
        }),
        1.9,
        0.22
      ),
      winCool: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          name: 'Mat_WinCool',
          color: 0xbceeff,
          emissive: new THREE.Color(0x58c7ff),
          roughness: 0.2,
        }),
        1.65,
        0.18
      ),
      lampGlow: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          name: 'Mat_LampGlow',
          color: 0xfff7d6,
          emissive: new THREE.Color(0xffd369),
          roughness: 0.15,
        }),
        2.3,
        0.35
      ),
      neonPink: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffb3da,
          emissive: new THREE.Color(0xff4fa3),
          roughness: 0.2,
        }),
        2.1,
        0.35
      ),
      neonGold: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffe596,
          emissive: new THREE.Color(0xffb703),
          roughness: 0.2,
          metalness: 0.35,
        }),
        2.0,
        0.3
      ),
      neonCoral: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffbfa8,
          emissive: new THREE.Color(0xf97316),
          roughness: 0.2,
        }),
        1.95,
        0.28
      ),
      neonPurple: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xe9d5ff,
          emissive: new THREE.Color(0xa855f7),
          roughness: 0.2,
        }),
        1.95,
        0.25
      ),
      neonMint: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xa7f3d0,
          emissive: new THREE.Color(0x10b981),
          roughness: 0.2,
        }),
        1.8,
        0.22
      ),
      glass: new THREE.MeshStandardMaterial({
        name: 'Mat_Glass',
        color: 0x99d9f2,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        metalness: 0.25,
      }),
      white: new THREE.MeshStandardMaterial({ color: 0xfdfaf6, roughness: 0.38 }),
      snoopyWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 }),
      snoopyBlack: new THREE.MeshStandardMaterial({ color: 0x1c1b20, roughness: 0.4 }),
      snoopyRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
      woodstockYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.78 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xc9966b, roughness: 0.7 }),
      pineGreen: new THREE.MeshStandardMaterial({ color: 0x1c6b48, roughness: 0.72 }),
      silverPine: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.35, metalness: 0.18 }),
      goldMetal: new THREE.MeshStandardMaterial({ color: 0xf5c451, roughness: 0.25, metalness: 0.72 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x6f6058, roughness: 0.88 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x2c3340, roughness: 0.45, metalness: 0.55 }),
    };
  }

  _buildAllIslands() {
    for (const data of ISLANDS) {
      this.adjacency.set(data.id, new Set());
      const pos = axialToWorld(data.q, data.r);
      const group = new THREE.Group();
      group.name = `Island_${data.id}`;
      group.position.copy(pos);

      // 1. Hex Base Deck + Tapered Rock Underside + Brass Trim
      this._buildHexPlatform(group, data);

      // 2. Bespoke Landmark
      this._buildLandmark(group, data);

      // 3. Selection Highlight Hex Ring
      const ringGeo = new THREE.RingGeometry(HEX_R * 0.99, HEX_R * 1.07, 6);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(data.accentColor),
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const highlightRing = new THREE.Mesh(ringGeo, ringMat);
      highlightRing.position.y = 0.21;
      group.add(highlightRing);

      // Bind islandId to all children for raycasting
      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.islandId = data.id;
          this.pickables.push(obj);
        }
      });

      this.scene.add(group);
      this.env.addWaterRipple(pos.x, pos.z);

      // Compute dynamic label Y from Box3
      const box = new THREE.Box3().setFromObject(group);
      const labelY = Math.max(1.65, box.max.y + 0.42);
      const { el, obj } = this._createIslandLabel(data, labelY);
      group.add(obj);

      this.islands.set(data.id, {
        data,
        pos,
        group,
        labelEl: el,
        labelObj: obj,
        highlightRing,
        maxY: box.max.y,
      });
    }
  }

  _buildHexPlatform(group, data) {
    // Upper deck
    const deckGeo = new THREE.CylinderGeometry(HEX_R, HEX_R * 0.98, 0.24, 6);
    const deckMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(data.deckColor),
      roughness: 0.72,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.08;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // Accent trim band
    const trimGeo = new THREE.CylinderGeometry(HEX_R * 1.015, HEX_R * 1.01, 0.06, 6);
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(data.accentColor),
      roughness: 0.4,
      metalness: 0.2,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = -0.02;
    group.add(trim);

    // Tapered floating rock underside
    const baseGeo = new THREE.CylinderGeometry(HEX_R * 0.96, HEX_R * 0.56, 0.72, 6);
    const base = new THREE.Mesh(baseGeo, this.mats.stone);
    base.position.y = -0.4;
    group.add(base);

    // 6 corner warm fairy-light bollards around hex perimeter
    const bollardGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.18, 6);
    const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const bx = Math.sin(angle) * (HEX_R - 0.14);
      const bz = Math.cos(angle) * (HEX_R - 0.14);
      const post = new THREE.Mesh(bollardGeo, this.mats.darkMetal);
      post.position.set(bx, 0.29, bz);
      group.add(post);

      const bulb = new THREE.Mesh(bulbGeo, this.mats.lampGlow);
      bulb.position.set(bx, 0.4, bz);
      group.add(bulb);
    }
  }

  _createIslandLabel(data, y) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'island-pill';
    el.dataset.islandId = data.id;
    el.style.setProperty('--pill-accent', data.accentColor);
    el.innerHTML = `<span class="pill-num">${data.num}</span><span class="pill-name">${data.name}</span>`;

    const obj = new CSS2DObject(el);
    obj.position.set(0, y, 0);
    return { el, obj };
  }

  _buildBridges() {
    const list = ISLANDS;
    const built = new Set();

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (hexDist(a, b) !== 1) continue;

        this.adjacency.get(a.id).add(b.id);
        this.adjacency.get(b.id).add(a.id);

        const key = `${a.id}|${b.id}`;
        if (built.has(key)) continue;
        built.add(key);

        const pA = axialToWorld(a.q, a.r);
        const pB = axialToWorld(b.q, b.r);
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        const dir = pB.clone().sub(pA);
        const span = dir.length() - HEX_R * Math.sqrt(3) + 0.16;

        const bridge = new THREE.Group();
        bridge.position.set(mid.x, 0.18, mid.z);
        bridge.rotation.y = Math.atan2(dir.x, dir.z);

        // Wooden plank deck
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.08, Math.max(0.5, span)),
          this.mats.woodLight
        );
        deck.receiveShadow = true;
        deck.castShadow = true;
        bridge.add(deck);

        // Twin handrails + warm glow orbs
        for (const sx of [-0.21, 0.21]) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.12, Math.max(0.48, span)),
            this.mats.wood
          );
          rail.position.set(sx, 0.09, 0);
          bridge.add(rail);

          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.04, 6, 6),
            this.mats.lampGlow
          );
          orb.position.set(sx, 0.19, 0);
          bridge.add(orb);
        }

        this.scene.add(bridge);
      }
    }
  }

  _buildXinyiLightViaduct() {
    // Festive elevated skyway framing the outer southern/eastern promenade (信義-松智星光高架廊)
    const pts = [
      new THREE.Vector3(-8.4, 1.35, 5.8),
      new THREE.Vector3(-4.2, 1.35, 6.2),
      new THREE.Vector3(1.5, 1.35, 6.4),
      new THREE.Vector3(6.6, 1.35, 4.9),
      new THREE.Vector3(9.4, 1.35, 1.4),
      new THREE.Vector3(9.0, 1.35, -3.2),
      new THREE.Vector3(6.8, 1.35, -6.2),
    ];
    this.viaductCurve = new THREE.CatmullRomCurve3(pts);

    const railGeo = new THREE.TubeGeometry(this.viaductCurve, 72, 0.14, 8, false);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd6c7b8,
      roughness: 0.55,
      metalness: 0.2,
    });
    const viaduct = new THREE.Mesh(railGeo, railMat);
    viaduct.castShadow = true;
    viaduct.receiveShadow = true;
    this.scene.add(viaduct);

    // Golden LED light strip along the viaduct
    const stripGeo = new THREE.TubeGeometry(this.viaductCurve, 72, 0.04, 6, false);
    const strip = new THREE.Mesh(stripGeo, this.mats.neonGold);
    strip.position.y = 0.15;
    this.scene.add(strip);

    // Support pillars down into water
    for (let i = 0; i <= 8; i++) {
      const p = this.viaductCurve.getPoint(i / 8);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, p.y + 0.45, 8),
        this.mats.stone
      );
      pillar.position.set(p.x, (p.y - 0.45) / 2, p.z);
      this.scene.add(pillar);
    }

    // Animated festive Christmas shuttle pods gliding along the light corridor
    const podColors = [0xe85d3f, 0xf59e0b, 0x38bdf8, 0xec4899];
    for (let i = 0; i < 4; i++) {
      const pod = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.18, 0.46),
        new THREE.MeshStandardMaterial({ color: podColors[i], roughness: 0.3 })
      );
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.1, 0.34),
        this.mats.winWarm
      );
      cabin.position.y = 0.04;
      pod.add(body, cabin);
      this.scene.add(pod);
      this.shuttlePods.push({
        mesh: pod,
        t: i / 4,
        speed: 0.032 + (i % 2) * 0.008,
        dir: i % 2 === 0 ? 1 : -1,
      });
    }
  }

  // ==================== Cute Procedural Characters & Props ====================

  _createSnoopy(scale = 1, pose = 'stand') {
    const g = new THREE.Group();

    // Torso
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.16, 6, 10),
      this.mats.snoopyWhite
    );
    body.position.y = 0.22;
    body.castShadow = true;
    g.add(body);

    // Red collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.022, 6, 12),
      this.mats.snoopyRed
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.35;
    g.add(collar);

    // Head + iconic long beagle snout
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10),
      this.mats.snoopyWhite
    );
    head.position.set(0, 0.47, 0);
    head.castShadow = true;
    g.add(head);

    const snout = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.11, 6, 10),
      this.mats.snoopyWhite
    );
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.45, 0.12);
    g.add(snout);

    // Black button nose
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      this.mats.snoopyBlack
    );
    nose.position.set(0, 0.47, 0.21);
    g.add(nose);

    // Floppy black ears
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.12, 5, 8),
        this.mats.snoopyBlack
      );
      ear.position.set(sx * 0.125, 0.43, -0.02);
      ear.rotation.z = sx * 0.22;
      g.add(ear);
    }

    // Feet
    for (const sx of [-0.06, 0.06]) {
      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.05, 0.15),
        this.mats.snoopyWhite
      );
      foot.position.set(sx, 0.04, 0.03);
      g.add(foot);
    }

    if (pose === 'dj') {
      // Headphones!
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.02, 6, 14, Math.PI),
        this.mats.neonPink
      );
      band.position.set(0, 0.48, 0);
      g.add(band);
      for (const sx of [-0.145, 0.145]) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10),
          this.mats.neonPink
        );
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, 0.48, 0);
        g.add(cup);
      }
    } else if (pose === 'sax') {
      // Golden saxophone
      const sax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.042, 0.22, 8),
        this.mats.goldMetal
      );
      sax.position.set(0.04, 0.34, 0.17);
      sax.rotation.x = 0.4;
      g.add(sax);
    } else if (pose === 'lie') {
      g.rotation.x = -Math.PI / 2;
    }

    g.scale.setScalar(scale);
    return g;
  }

  _createWoodstock(scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 8),
      this.mats.woodstockYellow
    );
    body.position.y = 0.08;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 8),
      this.mats.woodstockYellow
    );
    head.position.set(0, 0.17, 0.02);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.025, 0.07, 6),
      this.mats.woodstockYellow
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.17, 0.09);
    g.add(body, head, beak);
    g.scale.setScalar(scale);
    return g;
  }

  _createMusicNote(mat, scale = 1) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mat);
    head.scale.set(1.2, 0.85, 0.7);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), mat);
    stem.position.set(0.065, 0.16, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.03), mat);
    flag.position.set(0.13, 0.29, 0);
    flag.rotation.z = -0.35;
    g.add(head, stem, flag);
    g.scale.setScalar(scale);
    return g;
  }

  _createXmasTree(height = 1.2, radius = 0.45, silver = false) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.18, radius * 0.24, height * 0.22, 6),
      this.mats.wood
    );
    trunk.position.y = height * 0.11;
    g.add(trunk);

    const leafMat = silver ? this.mats.silverPine : this.mats.pineGreen;
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(radius * (1 - t * 0.28), height * 0.42, 7),
        leafMat
      );
      cone.position.y = height * (0.34 + i * 0.24);
      cone.castShadow = true;
      g.add(cone);

      // Tiny fairy lights around each tier
      for (let b = 0; b < 4; b++) {
        const ang = (b * Math.PI) / 2 + i * 0.7;
        const r = radius * (0.95 - t * 0.28) * 0.85;
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.04, 6, 6),
          (b + i) % 2 === 0 ? this.mats.lampGlow : this.mats.neonCoral
        );
        bulb.position.set(Math.cos(ang) * r, height * (0.24 + i * 0.24), Math.sin(ang) * r);
        g.add(bulb);
      }
    }

    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      this.mats.neonGold
    );
    star.position.y = height * 1.04;
    g.add(star);
    return g;
  }

  // ==================== 14 Bespoke Landmarks ====================

  _buildLandmark(group, data) {
    const builders = {
      'taipei-101-tower': () => this._buildTaipei101(group),
      'snoopy-piano': () => this._buildSnoopyPiano(group),
      'snoopy-disco': () => this._buildSnoopyDisco(group),
      'snoopy-ball': () => this._buildSnoopyBall(group),
      'snoopy-xinyi-arch': () => this._buildXinyiArch(group),
      'snoopy-melody-ave': () => this._buildMelodyAve(group),
      'fountain-plaza': () => this._buildFountainPlaza(group),
      'mrt-exit4': () => this._buildMrtExit4(group),
      'xinyi-skywalk': () => this._buildXinyiSkywalk(group),
      'mall-4f-castle': () => this._build4FCastle(group),
      'mall-1f-atrium': () => this._build1FAtrium(group),
      'peanuts-popup': () => this._buildPeanutsPopup(group),
      'obs-89f-forest': () => this._build89FForest(group),
      'obs-101f-garden': () => this._build101FGarden(group),
    };
    (builders[data.id] || (() => {}))();
  }

  _buildTaipei101(group) {
    const tower = new THREE.Group();
    tower.position.y = 0.2;

    // Podium base
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 1.05, 0.72, 4),
      new THREE.MeshStandardMaterial({ color: 0x3b6978, roughness: 0.3, metalness: 0.35 })
    );
    podium.rotation.y = Math.PI / 4;
    podium.position.y = 0.36;
    podium.castShadow = true;
    tower.add(podium);

    // 8 Iconic Pagoda Bamboo-Box Segments!
    const segMat = new THREE.MeshStandardMaterial({
      color: 0x2d6a78,
      roughness: 0.25,
      metalness: 0.45,
    });
    let y = 0.72;
    for (let i = 0; i < 8; i++) {
      const bottomR = 0.56 - i * 0.015;
      const topR = 0.66 - i * 0.015;
      const h = 0.44;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(topR, bottomR, h, 4), segMat);
      seg.rotation.y = Math.PI / 4;
      seg.position.y = y + h / 2;
      seg.castShadow = true;
      tower.add(seg);

      // Glowing holiday cornice strip at top of each bamboo tier
      const glowBand = new THREE.Mesh(
        new THREE.CylinderGeometry(topR + 0.025, topR + 0.01, 0.06, 4),
        i % 2 === 0 ? this.mats.winWarm : this.mats.winCool
      );
      glowBand.rotation.y = Math.PI / 4;
      glowBand.position.y = y + h - 0.03;
      tower.add(glowBand);

      y += h;
    }

    // Upper observatory crown + needle spire
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.42, 0.55, 4),
      this.mats.winWarm
    );
    crown.rotation.y = Math.PI / 4;
    crown.position.y = y + 0.27;
    tower.add(crown);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.09, 1.05, 8),
      this.mats.goldMetal
    );
    spire.position.y = y + 1.05;
    tower.add(spire);

    // Animated pulsing Christmas star beacon at the very tip
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      this.mats.neonGold
    );
    beacon.position.y = y + 1.65;
    tower.add(beacon);
    this.animatedProps.push({ type: 'spinBob', mesh: beacon, baseY: y + 1.65, speed: 1.6 });

    // Surrounding mini holiday trees
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const t = this._createXmasTree(0.75, 0.28);
      t.position.set(Math.cos(ang) * 1.32, 0, Math.sin(ang) * 1.32);
      tower.add(t);
    }

    group.add(tower);
  }

  _buildSnoopyPiano(group) {
    const stage = new THREE.Group();
    stage.position.y = 0.2;

    // Circular illuminated stage plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.46, 0.14, 24),
      this.mats.white
    );
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    stage.add(plinth);

    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.035, 8, 32),
      this.mats.neonGold
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.13;
    stage.add(plinthRing);

    // Pure-white Grand Piano
    const piano = new THREE.Group();
    piano.position.set(-0.15, 0.14, -0.08);
    piano.rotation.y = 0.32;

    const pBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.26, 1.15),
      this.mats.white
    );
    pBody.position.y = 0.48;
    pBody.castShadow = true;
    piano.add(pBody);

    const pCurve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.26, 16),
      this.mats.white
    );
    pCurve.position.set(0, 0.48, -0.52);
    piano.add(pCurve);

    // Lifted glossy lid
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.04, 1.25),
      this.mats.white
    );
    lid.position.set(-0.18, 0.9, -0.18);
    lid.rotation.z = 0.56;
    piano.add(lid);

    // Keyboard strip (white + black keys)
    const keys = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.05, 0.22),
      this.mats.snoopyWhite
    );
    keys.position.set(0, 0.44, 0.62);
    piano.add(keys);

    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.05, 0.12),
        this.mats.snoopyBlack
      );
      bk.position.set(k * 0.1, 0.48, 0.58);
      piano.add(bk);
    }

    // 3 Piano legs
    for (const [lx, lz] of [
      [-0.36, 0.45],
      [0.36, 0.45],
      [0, -0.78],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.03, 0.38, 8),
        this.mats.white
      );
      leg.position.set(lx, 0.19, lz);
      piano.add(leg);
    }

    // Interactive empty piano bench for visitors!
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.07, 0.26),
      this.mats.woodLight
    );
    bench.position.set(0, 0.3, 0.95);
    piano.add(bench);
    stage.add(piano);

    // Snoopy playing saxophone + Woodstock perched on piano!
    const snoopy = this._createSnoopy(1.38, 'sax');
    snoopy.position.set(0.68, 0.14, 0.35);
    snoopy.rotation.y = -0.5;
    stage.add(snoopy);

    const woodstock = this._createWoodstock(1.4);
    woodstock.position.set(-0.22, 0.78, -0.35);
    stage.add(woodstock);

    // Sweeping golden musical staff ribbons rising behind the piano
    const staffCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.95, 0.5, -0.5),
      new THREE.Vector3(-0.6, 1.45, -0.95),
      new THREE.Vector3(0.35, 2.05, -0.65),
      new THREE.Vector3(1.15, 1.55, 0.1),
    ]);
    for (const dy of [-0.14, 0, 0.14]) {
      const ribbon = new THREE.Mesh(
        new THREE.TubeGeometry(staffCurve, 36, 0.025, 6, false),
        this.mats.neonGold
      );
      ribbon.position.y = dy;
      stage.add(ribbon);
    }

    // Floating glowing notes along the staff
    for (let i = 0; i < 4; i++) {
      const pt = staffCurve.getPoint(0.2 + i * 0.22);
      const note = this._createMusicNote(
        i % 2 === 0 ? this.mats.neonGold : this.mats.neonCoral,
        0.95
      );
      note.position.set(pt.x, pt.y + 0.15, pt.z);
      stage.add(note);
      this.animatedProps.push({
        type: 'bob',
        mesh: note,
        baseY: pt.y + 0.15,
        phase: i * 1.4,
      });
    }

    group.add(stage);
  }

  _buildSnoopyDisco(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Retro neon checkerboard dance floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.48, 0.12, 16),
      this.mats.darkMetal
    );
    floor.position.y = 0.06;
    g.add(floor);

    const floorNeon = new THREE.Mesh(
      new THREE.TorusGeometry(1.44, 0.04, 8, 28),
      this.mats.neonPink
    );
    floorNeon.rotation.x = Math.PI / 2;
    floorNeon.position.y = 0.13;
    g.add(floorNeon);

    // Giant Boombox backdrop
    const boombox = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.85, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.35, metalness: 0.4 })
    );
    boombox.position.set(0, 0.56, -0.58);
    boombox.castShadow = true;
    g.add(boombox);

    // Boombox glowing speaker cones
    for (const sx of [-0.46, 0.46]) {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.035, 8, 18),
        this.mats.winCool
      );
      rim.position.set(sx, 0.54, -0.35);
      g.add(rim);

      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.23, 0.08, 14),
        this.mats.snoopyBlack
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 0.54, -0.37);
      g.add(cone);
    }

    // Giant vinyl records flanking the stage
    for (const sx of [-1.02, 1.02]) {
      const vinyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.05, 20),
        this.mats.snoopyBlack
      );
      vinyl.rotation.x = Math.PI / 2;
      vinyl.position.set(sx, 0.52, -0.35);
      g.add(vinyl);
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.065, 14),
        sx < 0 ? this.mats.neonPink : this.mats.neonGold
      );
      label.rotation.x = Math.PI / 2;
      label.position.set(sx, 0.52, -0.35);
      g.add(label);
    }

    // DJ Console desk + turntables
    const djDesk = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.44),
      this.mats.neonPink
    );
    djDesk.position.set(0, 0.33, 0.25);
    g.add(djDesk);

    // DJ Snoopy with headphones!
    const djSnoopy = this._createSnoopy(1.38, 'dj');
    djSnoopy.position.set(0, 0.14, -0.06);
    g.add(djSnoopy);

    // Overhead arch & rotating Mirrored Disco Ball (castShadow = false)
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.045, 8, 24, Math.PI),
      this.mats.winCool
    );
    arch.position.set(0, 1.02, 0);
    g.add(arch);

    const discoBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0x93c5fd),
        emissiveIntensity: 0.7,
        roughness: 0.08,
        metalness: 0.95,
        flatShading: true,
      })
    );
    discoBall.position.set(0, 1.85, 0);
    discoBall.castShadow = false;
    g.add(discoBall);
    this.animatedProps.push({ type: 'spin', mesh: discoBall, speed: 1.35 });

    group.add(g);
  }

  _buildSnoopyBall(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Festive red-gold circular dance stage
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.32, 0.22, 20),
      this.mats.snoopyRed
    );
    stage.position.y = 0.11;
    stage.receiveShadow = true;
    g.add(stage);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.04, 8, 28),
      this.mats.neonGold
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.22;
    g.add(goldRim);

    // Twin Wing-Shaped Colorful Musical Staff Arches!
    const wingColors = [this.mats.neonGold, this.mats.neonCoral, this.mats.neonPink, this.mats.winCool];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const wingCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.15, 0.35 + i * 0.12, -0.45),
          new THREE.Vector3(side * (0.78 + i * 0.1), 1.05 + i * 0.22, -0.58),
          new THREE.Vector3(side * (1.42 + i * 0.08), 1.55 + i * 0.18, -0.15),
        ]);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(wingCurve, 24, 0.032, 6, false),
          wingColors[i]
        );
        g.add(tube);
      }
    }

    // Snoopy & dancing friends on stage
    const snoopy = this._createSnoopy(1.35, 'stand');
    snoopy.position.set(0, 0.22, 0.12);
    g.add(snoopy);
    this.animatedProps.push({ type: 'bob', mesh: snoopy, baseY: 0.22, phase: 0.2, amp: 0.08 });

    // Charlie Brown & Lucy stylized cute companions
    const friendSpecs = [
      { x: -0.58, z: 0.18, shirt: 0xfacc15 },
      { x: 0.58, z: 0.18, shirt: 0x3b82f6 },
    ];
    for (const f of friendSpecs) {
      const fg = new THREE.Group();
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: f.shirt, roughness: 0.5 })
      );
      torso.position.y = 0.18;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.55 })
      );
      head.position.y = 0.42;
      fg.add(torso, head);
      fg.position.set(f.x, 0.22, f.z);
      g.add(fg);
    }

    group.add(g);
  }

  _buildXinyiArch(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Triple glowing musical light tunnel arches
    for (let i = -1; i <= 1; i++) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.06, 10, 28, Math.PI),
        i === 0 ? this.mats.neonGold : this.mats.neonCoral
      );
      arch.position.set(0, 0.1, i * 0.62);
      g.add(arch);
    }

    // Central illuminated Treble Clef sculpture
    const clefCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.35, 0),
      new THREE.Vector3(0.22, 0.72, 0),
      new THREE.Vector3(-0.2, 1.15, 0),
      new THREE.Vector3(0.18, 1.68, 0),
      new THREE.Vector3(-0.04, 1.98, 0),
      new THREE.Vector3(-0.02, 0.18, 0),
    ]);
    const clef = new THREE.Mesh(
      new THREE.TubeGeometry(clefCurve, 40, 0.055, 8, false),
      this.mats.lampGlow
    );
    g.add(clef);
    this.animatedProps.push({ type: 'spin', mesh: clef, speed: 0.55 });

    // Glowing floating music notes flanking the tunnel
    for (const [nx, nz, idx] of [
      [-1.05, 0.45, 0],
      [1.05, -0.45, 1],
    ]) {
      const note = this._createMusicNote(this.mats.neonGold, 1.1);
      note.position.set(nx, 0.95, nz);
      g.add(note);
      this.animatedProps.push({ type: 'bob', mesh: note, baseY: 0.95, phase: idx * 2 });
    }

    group.add(g);
  }

  _buildMelodyAve(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Avenue path
    const path = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.06, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.8 })
    );
    path.position.y = 0.03;
    g.add(path);

    // Double row of twinkling fairy-light trees
    for (const sx of [-0.92, 0.92]) {
      for (const sz of [-0.82, 0.0, 0.82]) {
        const tree = this._createXmasTree(0.92, 0.32);
        tree.position.set(sx, 0, sz);
        g.add(tree);
      }
    }

    // Overhead floating melody garland
    const garland = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.035, 8, 24, Math.PI),
      this.mats.neonGold
    );
    garland.position.set(0, 0.72, 0);
    g.add(garland);

    const note = this._createMusicNote(this.mats.neonCoral, 1.15);
    note.position.set(0, 1.55, 0);
    g.add(note);
    this.animatedProps.push({ type: 'bob', mesh: note, baseY: 1.55, phase: 1.1 });

    // Warm holiday chalet kiosk
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.52, 0.52),
      this.mats.woodLight
    );
    kiosk.position.set(0, 0.28, -0.82);
    const kWin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.55), this.mats.winWarm);
    kWin.position.set(0, 0.32, -0.82);
    g.add(kiosk, kWin);

    group.add(g);
  }

  _buildFountainPlaza(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Circular stone basin + glowing turquoise water pool
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.28, 0.22, 24),
      this.mats.white
    );
    basin.position.y = 0.11;
    g.add(basin);

    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(1.04, 1.04, 0.18, 24),
      this.mats.winCool
    );
    pool.position.y = 0.15;
    g.add(pool);

    // Tiered glowing water jets
    const jet1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.36, 0.72, 14),
      this.mats.glass
    );
    jet1.position.y = 0.58;
    const crownRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.04, 8, 24),
      this.mats.winCool
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 0.72;
    g.add(jet1, crownRing);
    this.animatedProps.push({ type: 'pulse', mesh: crownRing, baseScale: 1.0, speed: 2.2 });

    // Floating treble note above fountain
    const topNote = this._createMusicNote(this.mats.neonGold, 1.05);
    topNote.position.set(0, 1.18, 0);
    g.add(topNote);
    this.animatedProps.push({ type: 'spinBob', mesh: topNote, baseY: 1.18, speed: 1.4 });

    // Perimeter festive trees
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + 0.4;
      const t = this._createXmasTree(0.75, 0.26);
      t.position.set(Math.cos(ang) * 1.4, 0, Math.sin(ang) * 1.4);
      g.add(t);
    }

    group.add(g);
  }

  _buildMrtExit4(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Glass-and-steel MRT Exit 4 canopy
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.65, 0.85),
      this.mats.glass
    );
    canopy.position.set(-0.25, 0.34, -0.35);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.08, 0.96),
      this.mats.darkMetal
    );
    roof.position.set(-0.25, 0.69, -0.35);
    roof.rotation.x = -0.14;
    const redLine = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.07, 0.08),
      this.mats.snoopyRed
    );
    redLine.position.set(-0.25, 0.63, 0.12);
    g.add(canopy, roof, redLine);

    // Iconic Taipei 101 Red LOVE Sculpture (2x2 stacked red letter blocks!)
    const loveGroup = new THREE.Group();
    loveGroup.position.set(0.62, 0, 0.48);
    loveGroup.rotation.y = -0.45;
    const lovePedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.14, 0.34),
      this.mats.white
    );
    lovePedestal.position.y = 0.07;
    loveGroup.add(lovePedestal);

    const blockCoords = [
      [-0.17, 0.34],
      [0.17, 0.34],
      [-0.17, 0.68],
      [0.17, 0.68],
    ];
    for (let i = 0; i < 4; i++) {
      const [bx, by] = blockCoords[i];
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.16),
        this.mats.snoopyRed
      );
      block.position.set(bx, by, 0);
      if (i === 3) block.rotation.z = -0.22; // Tilted iconic 'O'
      block.castShadow = true;
      loveGroup.add(block);
    }
    g.add(loveGroup);

    // Warm holiday signpost
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 1.05, 8),
      this.mats.darkMetal
    );
    post.position.set(-0.85, 0.52, 0.62);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      this.mats.lampGlow
    );
    lantern.position.set(-0.85, 1.08, 0.62);
    g.add(post, lantern);

    group.add(g);
  }

  _buildXinyiSkywalk(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Elevated glass pedestrian skywalk gallery
    for (const px of [-0.75, 0.75]) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.12, 0.85, 8),
        this.mats.darkMetal
      );
      pillar.position.set(px, 0.42, 0);
      g.add(pillar);
    }

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.12, 0.78),
      this.mats.white
    );
    deck.position.y = 0.88;
    deck.castShadow = true;
    g.add(deck);

    // Glass side railings + glowing golden cascading fairy lights
    for (const sz of [-0.36, 0.36]) {
      const glassWall = new THREE.Mesh(
        new THREE.BoxGeometry(2.32, 0.44, 0.04),
        this.mats.glass
      );
      glassWall.position.set(0, 1.15, sz);
      g.add(glassWall);

      const lightRail = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.05, 0.05),
        this.mats.neonGold
      );
      lightRail.position.set(0, 1.38, sz);
      g.add(lightRail);
    }

    // Overhead illuminated skywalk ribs
    for (let rx = -0.9; rx <= 0.91; rx += 0.45) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.032, 6, 16, Math.PI),
        this.mats.lampGlow
      );
      rib.rotation.y = Math.PI / 2;
      rib.position.set(rx, 1.22, 0);
      g.add(rib);
    }

    group.add(g);
  }

  _build4FCastle(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // 8m Mechanical Christmas Tree with rotating luminous ornament rings!
    const tree = this._createXmasTree(1.95, 0.65);
    tree.position.set(-0.35, 0, -0.2);
    g.add(tree);

    // Rotating mechanical gear/ornament ring (castShadow = false)
    const mechRing = new THREE.Group();
    mechRing.position.set(-0.35, 0.92, -0.2);
    const ringTorus = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.03, 8, 24),
      this.mats.neonGold
    );
    ringTorus.rotation.x = Math.PI / 2;
    mechRing.add(ringTorus);
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 8),
        i % 2 === 0 ? this.mats.neonPink : this.mats.winCool
      );
      orb.position.set(Math.cos(ang) * 0.58, 0, Math.sin(ang) * 0.58);
      mechRing.add(orb);
    }
    g.add(mechRing);
    this.animatedProps.push({ type: 'spin', mesh: mechRing, speed: 0.9 });

    // 7m Magic Castle Ship!
    const ship = new THREE.Group();
    ship.position.set(0.68, 0, 0.35);
    ship.rotation.y = -0.4;
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.32, 0.28, 6),
      this.mats.wood
    );
    hull.scale.set(1.35, 1, 0.72);
    hull.position.y = 0.16;
    ship.add(hull);

    // Twin fairy-tale turrets on the ship
    for (const tx of [-0.26, 0.26]) {
      const turret = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.58, 8),
        this.mats.white
      );
      turret.position.set(tx, 0.52, 0);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.32, 8),
        this.mats.snoopyRed
      );
      roof.position.set(tx, 0.96, 0);
      ship.add(turret, roof);
    }

    // Glowing sail
    const sail = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.65, 0.42),
      this.mats.winWarm
    );
    sail.position.set(0, 0.78, 0);
    ship.add(sail);
    g.add(ship);

    // Cute pastel animal spirits around the plaza
    for (const [ax, az, col] of [
      [0.25, 0.95, 0xfda4af],
      [-0.85, 0.75, 0xfde047],
      [-0.15, 1.05, 0x93c5fd],
    ]) {
      const spirit = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.08, 0.1, 6, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      spirit.position.set(ax, 0.14, az);
      g.add(spirit);
    }

    group.add(g);
  }

  _build1FAtrium(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Grand gold holiday lobby columns + chandelier arch
    for (const sx of [-0.95, 0.95]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 1.45, 10),
        this.mats.goldMetal
      );
      col.position.set(sx, 0.72, -0.45);
      g.add(col);
    }
    const chandelier = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.05, 8, 24, Math.PI),
      this.mats.lampGlow
    );
    chandelier.position.set(0, 1.38, -0.45);
    g.add(chandelier);

    // Luxury red-gold Christmas tree
    const tree = this._createXmasTree(1.48, 0.52);
    tree.position.set(0, 0, -0.35);
    g.add(tree);

    // Giant wrapped Christmas gift mountain
    const gifts = [
      { x: -0.62, y: 0.2, z: 0.42, s: 0.4, c: 0xdc2626 },
      { x: 0.56, y: 0.18, z: 0.48, s: 0.36, c: 0x15803d },
      { x: 0.0, y: 0.16, z: 0.78, s: 0.32, c: 0xeab308 },
      { x: -0.45, y: 0.52, z: 0.42, s: 0.24, c: 0xf59e0b },
    ];
    for (const gf of gifts) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(gf.s, gf.s, gf.s),
        new THREE.MeshStandardMaterial({ color: gf.c, roughness: 0.35 })
      );
      box.position.set(gf.x, gf.y, gf.z);
      box.castShadow = true;
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(gf.s + 0.03, gf.s + 0.03, gf.s * 0.2),
        this.mats.goldMetal
      );
      ribbon.position.copy(box.position);
      g.add(box, ribbon);
    }

    group.add(g);
  }

  _buildPeanutsPopup(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Iconic Snoopy Red Doghouse Chalet!
    const house = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.85, 1.35),
      this.mats.snoopyRed
    );
    walls.position.y = 0.425;
    walls.castShadow = true;
    house.add(walls);

    // Pitched red roof with snow frosting!
    const roofGeo = new THREE.ConeGeometry(0.98, 0.68, 4);
    const roof = new THREE.Mesh(roofGeo, this.mats.snoopyRed);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.0, 1.0, 1.18);
    roof.position.y = 1.18;
    house.add(roof);

    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.86, 0.42, 4),
      this.mats.white
    );
    snowCap.rotation.y = Math.PI / 4;
    snowCap.scale.set(1.0, 1.0, 1.15);
    snowCap.position.y = 1.34;
    house.add(snowCap);

    // Warm arched doorway + Christmas wreath
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.56, 0.08),
      this.mats.winWarm
    );
    door.position.set(0, 0.28, 0.66);
    house.add(door);

    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.04, 6, 14),
      this.mats.pineGreen
    );
    wreath.position.set(0, 0.78, 0.7);
    house.add(wreath);

    // Snoopy lounging famously on top of his red roof!
    const roofSnoopy = this._createSnoopy(1.15, 'lie');
    roofSnoopy.position.set(0, 1.62, 0.12);
    house.add(roofSnoopy);

    // Woodstock buddy next to him
    const ws = this._createWoodstock(1.3);
    ws.position.set(0.32, 1.48, 0.25);
    house.add(ws);

    g.add(house);

    // Mini glowing holiday trees on sides
    for (const sx of [-1.08, 1.08]) {
      const t = this._createXmasTree(0.75, 0.26);
      t.position.set(sx, 0, 0.35);
      g.add(t);
    }

    group.add(g);
  }

  _build89FForest(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Blue starry observatory deck overlay
    const starDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.58, 1.62, 0.08, 6),
      new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        emissive: new THREE.Color(0x1d4ed8),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    starDeck.position.y = 0.04;
    g.add(starDeck);

    // Silver-white frosted Christmas tree
    const silverTree = this._createXmasTree(1.75, 0.56, true);
    silverTree.position.set(-0.48, 0.05, -0.22);
    g.add(silverTree);

    // Giant Luminous Golden Crescent Moon!
    const moon = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.11, 10, 24, Math.PI * 1.25),
      this.mats.neonGold
    );
    moon.position.set(0.58, 1.08, -0.1);
    moon.rotation.z = -0.85;
    g.add(moon);
    this.animatedProps.push({ type: 'bob', mesh: moon, baseY: 1.08, phase: 0.6, amp: 0.08 });

    // Floating fluffy white clouds
    for (const [cx, cy, cz, ph] of [
      [-0.82, 1.72, 0.45, 0.2],
      [0.85, 1.88, -0.58, 2.1],
      [0.12, 2.08, -0.68, 4.0],
    ]) {
      const cloud = new THREE.Group();
      for (const ox of [-0.18, 0, 0.18]) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(ox === 0 ? 0.22 : 0.16, 10, 10),
          this.mats.white
        );
        puff.position.x = ox;
        cloud.add(puff);
      }
      cloud.position.set(cx, cy, cz);
      g.add(cloud);
      this.animatedProps.push({ type: 'bob', mesh: cloud, baseY: cy, phase: ph, amp: 0.09 });
    }

    // Cute white Polar Bear figure
    const bear = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 6, 10), this.mats.white);
    bBody.rotation.z = Math.PI / 2;
    bBody.position.y = 0.22;
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), this.mats.white);
    bHead.position.set(0.22, 0.3, 0);
    bear.add(bBody, bHead);
    bear.position.set(0.28, 0.05, 0.72);
    bear.rotation.y = -0.5;
    g.add(bear);

    group.add(g);
  }

  _build101FGarden(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Glass conservatory pavilion ring
    const glassPavilion = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.18, 0.92, 8, 1, true),
      this.mats.glass
    );
    glassPavilion.position.y = 0.46;
    g.add(glassPavilion);

    // Purple & white orchid flower arches
    const arch1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.07, 8, 24, Math.PI),
      this.mats.neonPurple
    );
    arch1.position.y = 0.88;
    const arch2 = arch1.clone();
    arch2.rotation.y = Math.PI / 2;
    g.add(arch1, arch2);

    // Floating golden light orbs & candle pedestals inside the secret garden
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        i % 2 === 0 ? this.mats.lampGlow : this.mats.neonPurple
      );
      const oy = 0.72 + (i % 3) * 0.28;
      orb.position.set(Math.cos(ang) * 0.68, oy, Math.sin(ang) * 0.68);
      g.add(orb);
      this.animatedProps.push({ type: 'bob', mesh: orb, baseY: oy, phase: i * 1.1, amp: 0.07 });
    }

    // Center white-orchid floral sculpture
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.32, 0.48, 10),
      this.mats.white
    );
    pedestal.position.y = 0.24;
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      this.mats.neonPurple
    );
    bloom.position.y = 0.78;
    g.add(pedestal, bloom);
    this.animatedProps.push({ type: 'spin', mesh: bloom, speed: 0.65 });

    group.add(g);
  }

  // ==================== Selection & Animation Updates ====================

  setSelectedIsland(islandId) {
    for (const [id, item] of this.islands.entries()) {
      const active = id === islandId;
      item.highlightRing.material.opacity = active ? 0.92 : 0.0;
      item.labelEl.classList.toggle('active', active);
    }
  }

  setCategoryFilter(categoryKey, query = '') {
    const q = query.trim().toLowerCase();
    for (const item of this.islands.values()) {
      const d = item.data;
      const catMatch = categoryKey === 'all' || d.category === categoryKey;
      const textMatch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q);
      const visible = catMatch && textMatch;
      item.labelEl.classList.toggle('dimmed', !visible);
    }
  }

  update(dt, elapsed) {
    for (const prop of this.animatedProps) {
      if (prop.type === 'spin') {
        prop.mesh.rotation.y += dt * prop.speed;
      } else if (prop.type === 'bob') {
        const amp = prop.amp ?? 0.1;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.0 + (prop.phase || 0)) * amp;
      } else if (prop.type === 'spinBob') {
        prop.mesh.rotation.y += dt * prop.speed;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.2) * 0.09;
      } else if (prop.type === 'pulse') {
        const sc = prop.baseScale + Math.sin(elapsed * prop.speed) * 0.14;
        prop.mesh.scale.set(sc, sc, 1);
      }
    }

    // Move festive light shuttles along elevated viaduct
    if (this.viaductCurve) {
      for (const pod of this.shuttlePods) {
        pod.t = (pod.t + dt * pod.speed * pod.dir + 1) % 1;
        const pos = this.viaductCurve.getPointAt(pod.t);
        const tangent = this.viaductCurve.getTangentAt(pod.t);
        pod.mesh.position.set(pos.x, pos.y + 0.24, pos.z);
        const lookTarget = pos.clone().add(tangent.multiplyScalar(pod.dir));
        pod.mesh.lookAt(lookTarget.x, pos.y + 0.24, lookTarget.z);
      }
    }
  }
}
