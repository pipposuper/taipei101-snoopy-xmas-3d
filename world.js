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

    this.islands = new Map(); // id -> { data, pos, group, labelEl, labelObj, highlightRing, maxY }
    this.adjacency = new Map(); // id -> Set(neighborId)
    this.pickables = [];
    this.animatedProps = [];
    this.discoTiles = [];
    this.shuttlePods = [];
    this.viaductCurve = null;

    this._initSharedMaterials();
    this._buildAllIslands();
    this._buildBridges();
    this._buildTaipei101Backdrop();
    this._buildSidewalkLightRibbon();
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
        2.15,
        0.38
      ),
      neonGold: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffe596,
          emissive: new THREE.Color(0xffb703),
          roughness: 0.2,
          metalness: 0.35,
        }),
        2.1,
        0.35
      ),
      neonCoral: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffbfa8,
          emissive: new THREE.Color(0xf97316),
          roughness: 0.2,
        }),
        2.0,
        0.32
      ),
      neonPurple: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xe9d5ff,
          emissive: new THREE.Color(0xa855f7),
          roughness: 0.2,
        }),
        2.0,
        0.3
      ),
      neonMint: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xa7f3d0,
          emissive: new THREE.Color(0x10b981),
          roughness: 0.2,
        }),
        1.85,
        0.26
      ),
      glass: new THREE.MeshStandardMaterial({
        name: 'Mat_Glass',
        color: 0x99d9f2,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        metalness: 0.25,
      }),
      white: new THREE.MeshStandardMaterial({ color: 0xfdfaf6, roughness: 0.34 }),
      snoopyWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
      snoopyBlack: new THREE.MeshStandardMaterial({ color: 0x1c1b20, roughness: 0.38 }),
      snoopyRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
      woodstockYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.78 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xc9966b, roughness: 0.68 }),
      pineGreen: new THREE.MeshStandardMaterial({ color: 0x1c6b48, roughness: 0.72 }),
      goldMetal: new THREE.MeshStandardMaterial({ color: 0xf5c451, roughness: 0.24, metalness: 0.75 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x6f6058, roughness: 0.88 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.42, metalness: 0.55 }),
    };
  }

  _buildAllIslands() {
    for (const data of ISLANDS) {
      this.adjacency.set(data.id, new Set());
      const pos = axialToWorld(data.q, data.r);
      const group = new THREE.Group();
      group.name = `Island_${data.id}`;
      group.position.copy(pos);

      this._buildHexPlatform(group, data);
      this._buildLandmark(group, data);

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

      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.islandId = data.id;
          this.pickables.push(obj);
        }
      });

      this.scene.add(group);
      this.env.addWaterRipple(pos.x, pos.z);

      const box = new THREE.Box3().setFromObject(group);
      const labelY = Math.max(2.1, box.max.y + 0.42);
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

    const trimGeo = new THREE.CylinderGeometry(HEX_R * 1.015, HEX_R * 1.01, 0.06, 6);
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(data.accentColor),
      roughness: 0.4,
      metalness: 0.2,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = -0.02;
    group.add(trim);

    const baseGeo = new THREE.CylinderGeometry(HEX_R * 0.96, HEX_R * 0.56, 0.72, 6);
    const base = new THREE.Mesh(baseGeo, this.mats.stone);
    base.position.y = -0.4;
    group.add(base);

    // 6 corner glowing bollards
    const bollardGeo = new THREE.CylinderGeometry(0.032, 0.042, 0.2, 6);
    const bulbGeo = new THREE.SphereGeometry(0.06, 8, 8);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const bx = Math.sin(angle) * (HEX_R - 0.14);
      const bz = Math.cos(angle) * (HEX_R - 0.14);
      const post = new THREE.Mesh(bollardGeo, this.mats.darkMetal);
      post.position.set(bx, 0.3, bz);
      group.add(post);

      const bulb = new THREE.Mesh(bulbGeo, this.mats.lampGlow);
      bulb.position.set(bx, 0.42, bz);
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
        const span = dir.length() - HEX_R * Math.sqrt(3) + 0.18;

        const bridge = new THREE.Group();
        bridge.position.set(mid.x, 0.18, mid.z);
        bridge.rotation.y = Math.atan2(dir.x, dir.z);

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.08, Math.max(0.55, span)),
          this.mats.woodLight
        );
        deck.receiveShadow = true;
        deck.castShadow = true;
        bridge.add(deck);

        for (const sx of [-0.25, 0.25]) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, 0.13, Math.max(0.52, span)),
            this.mats.wood
          );
          rail.position.set(sx, 0.095, 0);
          bridge.add(rail);

          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), this.mats.lampGlow);
          orb.position.set(sx, 0.2, 0);
          bridge.add(orb);
        }

        this.scene.add(bridge);
      }
    }
  }

  // Non-selectable architectural backdrop: Taipei 101 Tower rising behind the 1F Xinyi & Songzhi corner!
  _buildTaipei101Backdrop() {
    const pos = axialToWorld(0, -1); // (-2.03, 0, -3.51) — real north-west corner behind the L-shaped 1F sidewalk
    const bg = new THREE.Group();
    bg.position.copy(pos);

    // Subtle hexagonal plaza plinth (non-clickable architectural context)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(HEX_R * 0.92, HEX_R * 0.88, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0x263246, roughness: 0.78 })
    );
    plinth.position.y = 0.06;
    plinth.receiveShadow = true;
    bg.add(plinth);

    const under = new THREE.Mesh(
      new THREE.CylinderGeometry(HEX_R * 0.86, HEX_R * 0.52, 0.68, 6),
      this.mats.stone
    );
    under.position.y = -0.38;
    bg.add(under);

    // Iconic 8-tier Taipei 101 Tower
    const tower = new THREE.Group();
    tower.position.y = 0.17;

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.08, 0.72, 4),
      new THREE.MeshStandardMaterial({ color: 0x355c6b, roughness: 0.32, metalness: 0.38 })
    );
    podium.rotation.y = Math.PI / 4;
    podium.position.y = 0.36;
    podium.castShadow = true;
    tower.add(podium);

    const segMat = new THREE.MeshStandardMaterial({
      color: 0x2a6170,
      roughness: 0.26,
      metalness: 0.45,
    });

    let y = 0.72;
    for (let i = 0; i < 8; i++) {
      const bottomR = 0.56 - i * 0.014;
      const topR = 0.66 - i * 0.014;
      const h = 0.45;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(topR, bottomR, h, 4), segMat);
      seg.rotation.y = Math.PI / 4;
      seg.position.y = y + h / 2;
      seg.castShadow = true;
      tower.add(seg);

      const glowBand = new THREE.Mesh(
        new THREE.CylinderGeometry(topR + 0.025, topR + 0.01, 0.055, 4),
        i % 2 === 0 ? this.mats.winWarm : this.mats.winCool
      );
      glowBand.rotation.y = Math.PI / 4;
      glowBand.position.y = y + h - 0.03;
      tower.add(glowBand);

      y += h;
    }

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

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.mats.neonGold);
    beacon.position.y = y + 1.65;
    tower.add(beacon);
    this.animatedProps.push({ type: 'spinBob', mesh: beacon, baseY: y + 1.65, speed: 1.5 });

    // Subtle architectural label ("TAIPEI 101" non-interactive watermark tag)
    const tagEl = document.createElement('div');
    tagEl.className = 'backdrop-tag';
    tagEl.textContent = 'TAIPEI 101';
    const tagObj = new CSS2DObject(tagEl);
    tagObj.position.set(0, y + 2.15, 0);
    tower.add(tagObj);

    // Sidewalk fairy-light trees around Taipei 101 base
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const t = this._createXmasTree(0.75, 0.28);
      t.position.set(Math.cos(ang) * 1.32, 0, Math.sin(ang) * 1.32);
      tower.add(t);
    }

    bg.add(tower);
    this.scene.add(bg);
    this.env.addWaterRipple(pos.x, pos.z);
  }

  _buildSidewalkLightRibbon() {
    // Festive golden light ribbon curving along 1F Xinyi Rd -> Songzhi Rd outer sidewalk
    const pts = [
      new THREE.Vector3(-6.4, 0.42, 2.35),
      new THREE.Vector3(-2.6, 0.42, 2.55),
      new THREE.Vector3(1.6, 0.42, 2.15),
      new THREE.Vector3(4.15, 0.42, -0.35),
      new THREE.Vector3(4.35, 0.42, -4.45),
    ];
    this.viaductCurve = new THREE.CatmullRomCurve3(pts);

    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(this.viaductCurve, 56, 0.08, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xd6c7b8, roughness: 0.55 })
    );
    this.scene.add(rail);

    const strip = new THREE.Mesh(
      new THREE.TubeGeometry(this.viaductCurve, 56, 0.035, 6, false),
      this.mats.neonGold
    );
    strip.position.y = 0.08;
    this.scene.add(strip);

    for (let i = 0; i <= 6; i++) {
      const p = this.viaductCurve.getPoint(i / 6);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.85, 8),
        this.mats.stone
      );
      pillar.position.set(p.x, 0.0, p.z);
      this.scene.add(pillar);
    }

    // 2 glowing holiday light orbs gliding gently along the sidewalk ribbon
    const podColors = [0xffb703, 0xff4fa3];
    for (let i = 0; i < 2; i++) {
      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 10),
        new THREE.MeshBasicMaterial({ color: podColors[i] })
      );
      this.scene.add(pod);
      this.shuttlePods.push({ mesh: pod, t: i * 0.5, speed: 0.055, dir: 1 });
    }
  }

  // ==================== Cute Characters & Props ====================

  _createSnoopy(scale = 1, pose = 'stand') {
    const g = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.16, 6, 10),
      this.mats.snoopyWhite
    );
    body.position.y = 0.22;
    body.castShadow = true;
    g.add(body);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.022, 6, 12),
      this.mats.snoopyRed
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.35;
    g.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), this.mats.snoopyWhite);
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

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), this.mats.snoopyBlack);
    nose.position.set(0, 0.47, 0.21);
    g.add(nose);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.12, 5, 8),
        this.mats.snoopyBlack
      );
      ear.position.set(sx * 0.125, 0.43, -0.02);
      ear.rotation.z = sx * 0.22;
      g.add(ear);
    }

    for (const sx of [-0.06, 0.06]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.15), this.mats.snoopyWhite);
      foot.position.set(sx, 0.04, 0.03);
      g.add(foot);
    }

    if (pose === 'dj') {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.022, 6, 14, Math.PI),
        this.mats.neonPink
      );
      band.position.set(0, 0.48, 0);
      g.add(band);
      for (const sx of [-0.145, 0.145]) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.058, 0.042, 10),
          this.mats.neonPink
        );
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, 0.48, 0);
        g.add(cup);
      }
    } else if (pose === 'piano') {
      // Arms raised forward to play four-hand piano duet!
      for (const sx of [-0.11, 0.11]) {
        const arm = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.03, 0.12, 4, 6),
          this.mats.snoopyWhite
        );
        arm.rotation.x = Math.PI / 2.4;
        arm.position.set(sx, 0.28, 0.1);
        g.add(arm);
      }
    }

    g.scale.setScalar(scale);
    return g;
  }

  _createWoodstock(scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), this.mats.woodstockYellow);
    body.position.y = 0.08;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), this.mats.woodstockYellow);
    head.position.set(0, 0.17, 0.02);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), this.mats.woodstockYellow);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.17, 0.09);
    g.add(body, head, beak);
    g.scale.setScalar(scale);
    return g;
  }

  _createPeanutsFriend(shirtColor, hairColor, scale = 1) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.135, 0.27, 10),
      new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.48 })
    );
    torso.position.y = 0.19;
    torso.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.55 })
    );
    head.position.y = 0.44;
    head.castShadow = true;

    if (hairColor !== null) {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.6 })
      );
      hair.position.y = 0.46;
      g.add(hair);
    }

    // Raised joyful dancing arms
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.028, 0.11, 4, 6),
        new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 })
      );
      arm.position.set(sx * 0.13, 0.28, 0.02);
      arm.rotation.z = sx * -0.65;
      g.add(arm);
    }

    g.add(torso, head);
    g.scale.setScalar(scale);
    return g;
  }

  _createMusicNote(mat, scale = 1) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mat);
    head.scale.set(1.2, 0.85, 0.7);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), mat);
    stem.position.set(0.065, 0.17, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.058, 0.03), mat);
    flag.position.set(0.135, 0.31, 0);
    flag.rotation.z = -0.35;
    g.add(head, stem, flag);
    g.scale.setScalar(scale);
    return g;
  }

  _createXmasTree(height = 1.0, radius = 0.38) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.18, radius * 0.24, height * 0.22, 6),
      this.mats.wood
    );
    trunk.position.y = height * 0.11;
    g.add(trunk);

    for (let i = 0; i < 3; i++) {
      const t = i / 3;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(radius * (1 - t * 0.28), height * 0.42, 7),
        this.mats.pineGreen
      );
      cone.position.y = height * (0.34 + i * 0.24);
      cone.castShadow = true;
      g.add(cone);

      for (let b = 0; b < 4; b++) {
        const ang = (b * Math.PI) / 2 + i * 0.7;
        const r = radius * (0.95 - t * 0.28) * 0.85;
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 6, 6),
          (b + i) % 2 === 0 ? this.mats.lampGlow : this.mats.neonCoral
        );
        bulb.position.set(Math.cos(ang) * r, height * (0.24 + i * 0.24), Math.sin(ang) * r);
        g.add(bulb);
      }
    }

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), this.mats.neonGold);
    star.position.y = height * 1.04;
    g.add(star);
    return g;
  }

  // ==================== 3 Hero Snoopy Landmarks ====================

  _buildLandmark(group, data) {
    if (data.id === 'snoopy-piano') this._buildSnoopyPiano(group);
    else if (data.id === 'snoopy-disco') this._buildSnoopyDisco(group);
    else if (data.id === 'snoopy-ball') this._buildSnoopyBall(group);
  }

  // 01. 史努比與明日之星 (1F 信義路側)
  _buildSnoopyPiano(group) {
    const stage = new THREE.Group();
    stage.position.y = 0.2;

    // Illuminated cream-white circular stage + golden halo
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48, 1.56, 0.14, 28),
      this.mats.white
    );
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    stage.add(plinth);

    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.04, 8, 36),
      this.mats.neonGold
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.14;
    stage.add(plinthRing);

    // Center Pure-White Grand Piano
    const piano = new THREE.Group();
    piano.position.set(0, 0.14, -0.06);
    piano.rotation.y = 0.22;

    const pBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 1.24), this.mats.white);
    pBody.position.y = 0.52;
    pBody.castShadow = true;
    piano.add(pBody);

    const pTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.53, 0.53, 0.28, 18),
      this.mats.white
    );
    pTail.position.set(0, 0.52, -0.56);
    piano.add(pTail);

    // Glossy lifted grand piano lid + brass prop stick
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 1.38), this.mats.white);
    lid.position.set(-0.2, 1.0, -0.18);
    lid.rotation.z = 0.56;
    piano.add(lid);

    const propStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.52, 6),
      this.mats.goldMetal
    );
    propStick.position.set(0.24, 0.85, -0.2);
    propStick.rotation.z = -0.22;
    piano.add(propStick);

    // Piano keys (white + black keys)
    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.055, 0.24), this.mats.snoopyWhite);
    keys.position.set(0, 0.48, 0.68);
    piano.add(keys);

    for (let k = -4; k <= 4; k++) {
      if (k === 0 || k === 3) continue;
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.13), this.mats.snoopyBlack);
      bk.position.set(k * 0.095, 0.52, 0.63);
      piano.add(bk);
    }

    // 3 Grand piano legs + brass pedals
    for (const [lx, lz] of [
      [-0.42, 0.48],
      [0.42, 0.48],
      [0, -0.84],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.032, 0.4, 8),
        this.mats.white
      );
      leg.position.set(lx, 0.2, lz);
      piano.add(leg);
    }

    // Wide Piano Duet Bench: Snoopy sits on left, EMPTY RIGHT SEAT reserved for visitor "四手聯彈"!
    const benchSeat = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.075, 0.32),
      this.mats.white
    );
    benchSeat.position.set(0, 0.34, 1.02);
    benchSeat.castShadow = true;
    piano.add(benchSeat);

    for (const [bx, bz] of [
      [-0.38, 0.9],
      [0.38, 0.9],
      [-0.38, 1.14],
      [0.38, 1.14],
    ]) {
      const bLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.02, 0.34, 6),
        this.mats.white
      );
      bLeg.position.set(bx, 0.17, bz);
      piano.add(bLeg);
    }

    // Subtle warm golden glow cushion marking the interactive empty photo seat!
    const photoSeatGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.025, 0.24),
      this.mats.neonGold
    );
    photoSeatGlow.position.set(0.22, 0.39, 1.02);
    piano.add(photoSeatGlow);

    // Snoopy seated on left side of the duet bench playing piano!
    const snoopy = this._createSnoopy(1.32, 'piano');
    snoopy.position.set(-0.24, 0.22, 1.02);
    snoopy.rotation.y = Math.PI;
    piano.add(snoopy);

    // Woodstock perched joyfully on the open piano
    const woodstock = this._createWoodstock(1.45);
    woodstock.position.set(-0.22, 0.82, -0.35);
    piano.add(woodstock);
    this.animatedProps.push({ type: 'bob', mesh: woodstock, baseY: 0.82, phase: 0.5, amp: 0.06 });

    stage.add(piano);

    // Dramatic 5-Line Golden Illuminated Musical Staff curving overhead!
    const staffCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.25, 0.55, -0.35),
      new THREE.Vector3(-0.78, 1.68, -1.05),
      new THREE.Vector3(0.35, 2.38, -0.78),
      new THREE.Vector3(1.32, 1.65, 0.05),
    ]);
    for (let s = -2; s <= 2; s++) {
      const ribbon = new THREE.Mesh(
        new THREE.TubeGeometry(staffCurve, 42, 0.022, 6, false),
        this.mats.neonGold
      );
      ribbon.position.y = s * 0.095;
      stage.add(ribbon);
    }

    // Floating illuminated golden music notes dancing along the staff
    for (let i = 0; i < 5; i++) {
      const pt = staffCurve.getPoint(0.14 + i * 0.19);
      const note = this._createMusicNote(
        i % 2 === 0 ? this.mats.neonGold : this.mats.lampGlow,
        1.0
      );
      note.position.set(pt.x, pt.y + 0.12, pt.z);
      stage.add(note);
      this.animatedProps.push({
        type: 'bob',
        mesh: note,
        baseY: pt.y + 0.12,
        phase: i * 1.25,
        amp: 0.09,
      });
    }

    group.add(stage);
  }

  // 02. 史努比的炫光派對 (1F 信義路側)
  _buildSnoopyDisco(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Dark stage deck + neon magenta ring
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.56, 0.12, 24),
      this.mats.darkMetal
    );
    floor.position.y = 0.06;
    g.add(floor);

    const floorNeon = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.045, 8, 32),
      this.mats.neonPink
    );
    floorNeon.rotation.x = Math.PI / 2;
    floorNeon.position.y = 0.13;
    g.add(floorNeon);

    // Vibrant Glowing Multi-Color Checkerboard LED Dance Floor!
    const tilePalette = [
      this.mats.neonPink,
      this.mats.winCool,
      this.mats.neonGold,
      this.mats.neonPurple,
      this.mats.neonMint,
    ];
    for (let r = -2; r <= 1; r++) {
      for (let c = -2; c <= 1; c++) {
        const tx = (c + 0.5) * 0.44;
        const tz = (r + 0.5) * 0.44 + 0.12;
        if (Math.hypot(tx, tz) > 1.25) continue;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.39, 0.03, 0.39),
          tilePalette[(Math.abs(r * 3 + c * 2)) % tilePalette.length]
        );
        tile.position.set(tx, 0.13, tz);
        g.add(tile);
      }
    }

    // Street-style Giant Retro Boombox backdrop
    const boombox = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.9, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.35, metalness: 0.4 })
    );
    boombox.position.set(0, 0.6, -0.68);
    boombox.castShadow = true;
    g.add(boombox);

    for (const sx of [-0.48, 0.48]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.038, 8, 20), this.mats.winCool);
      rim.position.set(sx, 0.58, -0.45);
      g.add(rim);

      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.25, 0.08, 16),
        this.mats.snoopyBlack
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 0.58, -0.47);
      g.add(cone);
    }

    // Oversized street vinyl records flanking the stage
    for (const sx of [-1.08, 1.08]) {
      const vinyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.05, 22),
        this.mats.snoopyBlack
      );
      vinyl.rotation.x = Math.PI / 2;
      vinyl.position.set(sx, 0.56, -0.42);
      g.add(vinyl);

      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.068, 14),
        sx < 0 ? this.mats.neonPink : this.mats.neonGold
      );
      label.rotation.x = Math.PI / 2;
      label.position.set(sx, 0.56, -0.42);
      g.add(label);
    }

    // DJ Console + Turntable
    const djDesk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.44), this.mats.neonPink);
    djDesk.position.set(0, 0.34, 0.24);
    g.add(djDesk);

    // Party Stars: DJ Snoopy + Woodstock!
    const djSnoopy = this._createSnoopy(1.42, 'dj');
    djSnoopy.position.set(-0.08, 0.15, -0.1);
    g.add(djSnoopy);
    this.animatedProps.push({ type: 'bob', mesh: djSnoopy, baseY: 0.15, phase: 0.3, amp: 0.06 });

    const partyWoodstock = this._createWoodstock(1.65);
    partyWoodstock.position.set(0.42, 0.56, 0.24);
    g.add(partyWoodstock);
    this.animatedProps.push({
      type: 'bob',
      mesh: partyWoodstock,
      baseY: 0.56,
      phase: 1.8,
      amp: 0.08,
    });

    // Overhead neon arch + Large Spinning Mirrored Disco Ball (castShadow = false)
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.24, 0.05, 8, 28, Math.PI),
      this.mats.winCool
    );
    arch.position.set(0, 1.15, 0);
    g.add(arch);

    const discoGroup = new THREE.Group();
    discoGroup.position.set(0, 2.02, 0);

    const discoBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.35, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0x93c5fd),
        emissiveIntensity: 0.85,
        roughness: 0.06,
        metalness: 0.96,
        flatShading: true,
      })
    );
    discoBall.castShadow = false;
    discoGroup.add(discoBall);

    // Rotating party light beams radiating from Disco Ball
    const beamCols = [0xff4fa3, 0x38bdf8, 0xfacc15, 0xa855f7];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 1.35, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: beamCols[i],
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.set(Math.cos(ang) * 0.45, -0.52, Math.sin(ang) * 0.45);
      beam.rotation.z = Math.cos(ang) * -0.58;
      beam.rotation.x = Math.sin(ang) * 0.58;
      beam.castShadow = false;
      discoGroup.add(beam);
    }

    g.add(discoGroup);
    this.animatedProps.push({ type: 'spin', mesh: discoGroup, speed: 1.4 });

    group.add(g);
  }

  // 03. 史努比舞會 (1F 松智路側・靠近 Apple Store 與威秀方向)
  _buildSnoopyBall(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Grand circular festive stage
    const stageBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.48, 0.24, 24),
      this.mats.snoopyRed
    );
    stageBase.position.y = 0.12;
    stageBase.receiveShadow = true;
    g.add(stageBase);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.045, 8, 32),
      this.mats.neonGold
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.24;
    g.add(goldRim);

    // MASSIVE Symmetrical Twin Wing-Shaped Colorful Musical Staff Light Sculptures!
    const wingMats = [
      this.mats.neonGold,
      this.mats.neonCoral,
      this.mats.neonPink,
      this.mats.winCool,
      this.mats.neonPurple,
    ];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const wingCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.12, 0.42 + i * 0.13, -0.52),
          new THREE.Vector3(side * (0.86 + i * 0.12), 1.18 + i * 0.24, -0.68),
          new THREE.Vector3(side * (1.58 + i * 0.12), 1.85 + i * 0.2, -0.18),
          new THREE.Vector3(side * (1.82 + i * 0.08), 1.48 + i * 0.18, 0.35),
        ]);
        const ribbon = new THREE.Mesh(
          new THREE.TubeGeometry(wingCurve, 32, 0.036, 6, false),
          wingMats[i]
        );
        g.add(ribbon);

        // Glowing music note mounted along each wing feather
        if (i % 2 === 0) {
          const pt = wingCurve.getPoint(0.68);
          const note = this._createMusicNote(wingMats[i], 0.92);
          note.position.set(pt.x, pt.y + 0.1, pt.z);
          g.add(note);
          this.animatedProps.push({
            type: 'bob',
            mesh: note,
            baseY: pt.y + 0.1,
            phase: i + (side > 0 ? 1.5 : 0),
            amp: 0.08,
          });
        }
      }
    }

    // Center Stage Cast: Snoopy + Charlie Brown + Lucy + Linus dancing together!
    const snoopy = this._createSnoopy(1.4, 'stand');
    snoopy.position.set(0, 0.24, 0.22);
    g.add(snoopy);
    this.animatedProps.push({ type: 'bob', mesh: snoopy, baseY: 0.24, phase: 0.0, amp: 0.09 });

    // Charlie Brown (iconic yellow shirt)
    const charlie = this._createPeanutsFriend(0xfacc15, null, 1.12);
    charlie.position.set(-0.56, 0.24, 0.08);
    charlie.rotation.y = 0.28;
    g.add(charlie);
    this.animatedProps.push({ type: 'bob', mesh: charlie, baseY: 0.24, phase: 1.2, amp: 0.07 });

    // Lucy (iconic blue dress & dark hair)
    const lucy = this._createPeanutsFriend(0x3b82f6, 0x1e1b24, 1.1);
    lucy.position.set(0.56, 0.24, 0.08);
    lucy.rotation.y = -0.28;
    g.add(lucy);
    this.animatedProps.push({ type: 'bob', mesh: lucy, baseY: 0.24, phase: 2.3, amp: 0.07 });

    // Linus (red sweater & brown hair)
    const linus = this._createPeanutsFriend(0xef4444, 0x5c3a21, 1.04);
    linus.position.set(-0.28, 0.24, -0.26);
    g.add(linus);
    this.animatedProps.push({ type: 'bob', mesh: linus, baseY: 0.24, phase: 3.1, amp: 0.06 });

    // Woodstock fluttering above Snoopy
    const ws = this._createWoodstock(1.35);
    ws.position.set(0.28, 1.05, 0.15);
    g.add(ws);
    this.animatedProps.push({ type: 'bob', mesh: ws, baseY: 1.05, phase: 0.8, amp: 0.1 });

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
        const amp = prop.amp ?? 0.08;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.2 + (prop.phase || 0)) * amp;
      } else if (prop.type === 'spinBob') {
        prop.mesh.rotation.y += dt * prop.speed;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.2) * 0.09;
      }
    }

    if (this.viaductCurve) {
      for (const pod of this.shuttlePods) {
        pod.t = (pod.t + dt * pod.speed * pod.dir + 1) % 1;
        const pos = this.viaductCurve.getPointAt(pod.t);
        pod.mesh.position.set(pos.x, pos.y + 0.14, pos.z);
      }
    }
  }
}
