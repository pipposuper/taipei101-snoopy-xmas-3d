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

    this.islands = new Map();
    this.adjacency = new Map();
    this.pickables = [];
    this.animatedProps = [];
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
          emissive: new THREE.Color(0x38bdf8),
          roughness: 0.2,
        }),
        1.85,
        0.25
      ),
      lampGlow: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          name: 'Mat_LampGlow',
          color: 0xfff8dc,
          emissive: new THREE.Color(0xffd770),
          roughness: 0.14,
        }),
        2.35,
        0.4
      ),
      neonPink: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffa6d8,
          emissive: new THREE.Color(0xff2e97),
          roughness: 0.18,
        }),
        2.35,
        0.42
      ),
      neonGold: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffe89e,
          emissive: new THREE.Color(0xffc324),
          roughness: 0.18,
          metalness: 0.35,
        }),
        2.25,
        0.38
      ),
      neonCoral: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xffbfa0,
          emissive: new THREE.Color(0xff6b2b),
          roughness: 0.2,
        }),
        2.1,
        0.35
      ),
      neonRed: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xff99a8,
          emissive: new THREE.Color(0xf43f5e),
          roughness: 0.2,
        }),
        2.1,
        0.35
      ),
      neonPurple: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0xe9d5ff,
          emissive: new THREE.Color(0xa855f7),
          roughness: 0.2,
        }),
        2.05,
        0.32
      ),
      neonGreen: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0x86efac,
          emissive: new THREE.Color(0x22c55e),
          roughness: 0.2,
        }),
        2.05,
        0.32
      ),
      neonBlue: this.env.registerEmissive(
        new THREE.MeshStandardMaterial({
          color: 0x93c5fd,
          emissive: new THREE.Color(0x3b82f6),
          roughness: 0.2,
        }),
        2.05,
        0.32
      ),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xd8e0ec,
        roughness: 0.14,
        metalness: 0.88,
      }),
      silverMetal: new THREE.MeshStandardMaterial({
        color: 0xc8d2df,
        roughness: 0.24,
        metalness: 0.78,
      }),
      goldMetal: new THREE.MeshStandardMaterial({
        color: 0xf6c957,
        emissive: new THREE.Color(0x7a520a),
        emissiveIntensity: 0.45,
        roughness: 0.24,
        metalness: 0.75,
      }),
      glass: new THREE.MeshStandardMaterial({
        name: 'Mat_Glass',
        color: 0x99d9f2,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        metalness: 0.25,
      }),
      white: new THREE.MeshStandardMaterial({
        color: 0xfffaf2,
        emissive: new THREE.Color(0xfff5e4),
        emissiveIntensity: 0.16,
        roughness: 0.34,
      }),
      snoopyWhite: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xfffdf8),
        emissiveIntensity: 0.36,
        roughness: 0.42,
      }),
      snoopyBlack: new THREE.MeshStandardMaterial({
        color: 0x16161a,
        roughness: 0.22,
        metalness: 0.08,
      }),
      snoopyBlush: new THREE.MeshStandardMaterial({
        color: 0xffa6b8,
        emissive: new THREE.Color(0xff7aa2),
        emissiveIntensity: 0.25,
        roughness: 0.55,
      }),
      snoopyRed: new THREE.MeshStandardMaterial({
        color: 0xef233c,
        emissive: new THREE.Color(0x7f111f),
        emissiveIntensity: 0.28,
        roughness: 0.32,
      }),
      woodstockYellow: new THREE.MeshStandardMaterial({
        color: 0xffe033,
        emissive: new THREE.Color(0xd99b00),
        emissiveIntensity: 0.38,
        roughness: 0.35,
      }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.78 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xc9966b, roughness: 0.68 }),
      pineGreen: new THREE.MeshStandardMaterial({ color: 0x1f6e4a, roughness: 0.72 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x73665e, roughness: 0.86 }),
      cobble: new THREE.MeshStandardMaterial({ color: 0xb7aca2, roughness: 0.82 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x222734, roughness: 0.4, metalness: 0.55 }),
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
      const labelY = Math.max(2.25, box.max.y + 0.42);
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

    // 6 corner warm fairy-light bollards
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

  // Non-selectable architectural backdrop: Taipei 101 + golden fairy-lit street trees with neon notes!
  _buildTaipei101Backdrop() {
    const pos = axialToWorld(0, -1);
    const bg = new THREE.Group();
    bg.position.copy(pos);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(HEX_R * 0.92, HEX_R * 0.88, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.78 })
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

    const tagEl = document.createElement('div');
    tagEl.className = 'backdrop-tag';
    tagEl.textContent = 'TAIPEI 101';
    const tagObj = new CSS2DObject(tagEl);
    tagObj.position.set(0, y + 2.15, 0);
    tower.add(tagObj);

    // Warm golden fairy-lit street trees with neon musical notes (matching ELLE photo 4!)
    const noteMats = [this.mats.neonPink, this.mats.neonGreen, this.mats.winCool, this.mats.neonGold];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const t = this._createFairyStreetTree(0.95, noteMats[i]);
      t.position.set(Math.cos(ang) * 1.32, 0, Math.sin(ang) * 1.32);
      tower.add(t);
    }

    bg.add(tower);
    this.scene.add(bg);
    this.env.addWaterRipple(pos.x, pos.z);
  }

  _buildSidewalkLightRibbon() {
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

    const podColors = [0xffb703, 0xff2e97];
    for (let i = 0; i < 2; i++) {
      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshBasicMaterial({ color: podColors[i] })
      );
      this.scene.add(pod);
      this.shuttlePods.push({ mesh: pod, t: i * 0.5, speed: 0.055, dir: 1 });
    }
  }

  // ==================== Character & Prop Helpers ====================

  _createSnoopy(scale = 1, pose = 'stand') {
    const g = new THREE.Group();

    // Plump huggable pear-shaped torso + cute oval black spot on back + tiny upturned tail
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), this.mats.snoopyWhite);
    belly.scale.set(0.95, 1.18, 0.94);
    belly.position.set(0, 0.205, 0);
    belly.castShadow = true;
    g.add(belly);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), this.mats.snoopyWhite);
    chest.position.set(0, 0.31, 0.01);
    g.add(chest);

    // Iconic oval black spot on Snoopy's back
    const backSpot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), this.mats.snoopyBlack);
    backSpot.scale.set(0.88, 1.15, 0.38);
    backSpot.position.set(0, 0.23, -0.115);
    g.add(backSpot);

    // Cute tiny upturned tail
    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.07, 5, 8),
      this.mats.snoopyWhite
    );
    tail.position.set(0, 0.14, -0.135);
    tail.rotation.x = -0.65;
    g.add(tail);

    // Snug vibrant red collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.022, 8, 18),
      this.mats.snoopyRed
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.365, 0.005);
    g.add(collar);

    // ==================== Iconic Adorable Snoopy Head ====================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.505, 0.01);

    // Smooth round cranium (back of head)
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), this.mats.snoopyWhite);
    cranium.scale.set(0.92, 1.04, 0.96);
    cranium.position.set(0, 0.01, -0.025);
    cranium.castShadow = true;
    headGroup.add(cranium);

    // Chubby plump rounded snout seamlessly extending forward (classic Snoopy peanut silhouette!)
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 16), this.mats.snoopyWhite);
    snout.scale.set(0.84, 0.78, 1.24);
    snout.position.set(0, -0.015, 0.115);
    snout.castShadow = true;
    headGroup.add(snout);

    // Soft round chin bridge under snout
    const cheekFill = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), this.mats.snoopyWhite);
    cheekFill.scale.set(0.95, 0.72, 0.95);
    cheekFill.position.set(0, -0.045, 0.055);
    headGroup.add(cheekFill);

    // Big glossy oval black nose right at the upturned snout tip!
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), this.mats.snoopyBlack);
    nose.scale.set(1.05, 0.88, 0.92);
    nose.position.set(0, 0.018, 0.268);
    headGroup.add(nose);

    // Cute expressive vertical-oval black eyes + tiny white specular highlights + rosy cheeks!
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), this.mats.snoopyBlack);
      eye.scale.set(0.75, 1.38, 0.6);
      eye.position.set(sx * 0.056, 0.068, 0.112);
      headGroup.add(eye);

      // Tiny bright eye sparkle
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), this.mats.snoopyWhite);
      glint.position.set(sx * 0.058, 0.078, 0.124);
      headGroup.add(glint);

      // Gentle soft happy eyebrow
      const brow = new THREE.Mesh(
        new THREE.TorusGeometry(0.022, 0.0042, 6, 10, Math.PI * 0.72),
        this.mats.snoopyBlack
      );
      brow.position.set(sx * 0.056, 0.114, 0.098);
      brow.rotation.z = sx * -0.15;
      headGroup.add(brow);

      // Subtle cute rosy blush
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), this.mats.snoopyBlush);
      blush.scale.set(1.2, 0.65, 0.35);
      blush.position.set(sx * 0.088, -0.012, 0.125);
      headGroup.add(blush);
    }

    // Sweet happy curved Peanuts smile tucked cleanly under snout!
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.075, -0.038, 0.135),
      new THREE.Vector3(0, -0.062, 0.175),
      new THREE.Vector3(0.075, -0.038, 0.135),
    ]);
    const smile = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 14, 0.0075, 6, false),
      this.mats.snoopyBlack
    );
    headGroup.add(smile);

    // Plush teardrop-shaped floppy black ears (narrow at top, chubby rounded bottom!)
    for (const sx of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(sx * 0.122, 0.02, -0.03);
      earGroup.rotation.z = sx * 0.24;
      earGroup.rotation.x = 0.08;

      const earUpper = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 12, 10),
        this.mats.snoopyBlack
      );
      earUpper.scale.set(0.58, 1.3, 0.85);
      earUpper.position.y = -0.04;
      earGroup.add(earUpper);

      const earLobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.066, 14, 12),
        this.mats.snoopyBlack
      );
      earLobe.scale.set(0.55, 1.15, 0.92);
      earLobe.position.set(sx * 0.012, -0.115, 0.005);
      earGroup.add(earLobe);

      headGroup.add(earGroup);
    }

    // ==================== Poses & Accessories ====================
    const makeCuteArm = (sx, rx, rz, py = 0.28, pz = 0.04) => {
      const arm = new THREE.Group();
      const limb = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.032, 0.105, 6, 10),
        this.mats.snoopyWhite
      );
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), this.mats.snoopyWhite);
      paw.position.y = -0.075;
      arm.add(limb, paw);
      arm.position.set(sx * 0.135, py, pz);
      arm.rotation.set(rx, 0, rz);
      return arm;
    };

    if (pose === 'happyDance') {
      // Iconic tilted-back joyful Snoopy Happy Dance!
      headGroup.rotation.x = -0.32;
      g.add(makeCuteArm(-1, 0.15, 1.05, 0.29, 0.03));
      g.add(makeCuteArm(1, 0.15, -1.05, 0.29, 0.03));
    } else if (pose === 'sax') {
      // Sitting on top of piano playing golden saxophone!
      headGroup.rotation.x = -0.08;
      g.add(makeCuteArm(-1, 1.05, 0.22, 0.28, 0.07));
      g.add(makeCuteArm(1, 1.05, -0.22, 0.28, 0.07));

      const saxBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.032, 0.24, 10),
        this.mats.goldMetal
      );
      saxBody.position.set(0.02, 0.31, 0.21);
      saxBody.rotation.x = 0.48;
      const saxBell = new THREE.Mesh(
        new THREE.ConeGeometry(0.058, 0.095, 12),
        this.mats.neonGold
      );
      saxBell.position.set(0.02, 0.23, 0.29);
      saxBell.rotation.x = -0.45;
      g.add(saxBody, saxBell);
    } else if (pose === 'skaterDJ') {
      // Cute black-and-yellow DJ headphones with bright pink ear cushion (matching ELLE photo 1!)
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.152, 0.02, 8, 18, Math.PI),
        this.mats.snoopyBlack
      );
      band.position.set(0, 0.025, -0.015);
      headGroup.add(band);
      for (const sx of [-0.15, 0.15]) {
        const cupOuter = new THREE.Mesh(
          new THREE.CylinderGeometry(0.072, 0.072, 0.044, 14),
          this.mats.woodstockYellow
        );
        cupOuter.rotation.z = Math.PI / 2;
        cupOuter.position.set(sx, 0.02, -0.015);
        const cupInner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.046, 0.046, 0.05, 12),
          this.mats.neonPink
        );
        cupInner.rotation.z = Math.PI / 2;
        cupInner.position.set(sx, 0.02, -0.015);
        headGroup.add(cupOuter, cupInner);
      }

      // Red roller skates with yellow wheels (one leg kicked back happily!)
      const makeSkate = () => {
        const sk = new THREE.Group();
        const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.09, 6, 10), this.mats.snoopyRed);
        boot.rotation.x = Math.PI / 2;
        boot.position.y = 0.01;
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.16), this.mats.snoopyBlack);
        plate.position.y = -0.032;
        sk.add(boot, plate);
        for (const wz of [-0.055, 0.055]) {
          const wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.028, 0.105, 10),
            this.mats.woodstockYellow
          );
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(0, -0.052, wz);
          sk.add(wheel);
        }
        return sk;
      };

      const frontSkate = makeSkate();
      frontSkate.position.set(-0.045, 0.06, 0.04);
      g.add(frontSkate);

      const backSkate = makeSkate();
      backSkate.position.set(0.085, 0.16, -0.14);
      backSkate.rotation.x = 0.62;
      g.add(backSkate);

      g.add(makeCuteArm(-1, 0.1, 0.85, 0.28, 0.04));
      g.add(makeCuteArm(1, 0.1, -0.85, 0.28, 0.04));
    } else {
      g.add(makeCuteArm(-1, 0.15, 0.35, 0.27, 0.03));
      g.add(makeCuteArm(1, 0.15, -0.35, 0.27, 0.03));
    }

    // Plump rounded cartoon beagle paws/feet (non-skating poses)
    if (pose !== 'skaterDJ') {
      for (const sx of [-0.068, 0.068]) {
        const foot = new THREE.Mesh(
          new THREE.SphereGeometry(0.058, 12, 10),
          this.mats.snoopyWhite
        );
        foot.scale.set(0.85, 0.62, 1.48);
        foot.position.set(sx, 0.038, 0.045);
        g.add(foot);
      }
    }

    g.add(headGroup);
    g.scale.setScalar(scale);
    return g;
  }

  _createWoodstock(scale = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 12, 10),
      this.mats.woodstockYellow
    );
    body.scale.set(0.95, 1.15, 0.92);
    body.position.y = 0.085;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      this.mats.woodstockYellow
    );
    head.scale.set(0.92, 0.96, 1.18);
    head.position.set(0, 0.185, 0.025);

    // Cute signature spiky tuft feathers on Woodstock's head!
    for (const [fx, fy, rz] of [
      [-0.02, 0.26, 0.35],
      [0.0, 0.275, 0.0],
      [0.02, 0.26, -0.35],
    ]) {
      const feather = new THREE.Mesh(
        new THREE.ConeGeometry(0.016, 0.06, 6),
        this.mats.woodstockYellow
      );
      feather.position.set(fx, fy, -0.01);
      feather.rotation.z = rz;
      g.add(feather);
    }

    // Tiny glossy eyes + cheerful beak
    for (const sx of [-0.032, 0.032]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), this.mats.snoopyBlack);
      eye.position.set(sx, 0.2, 0.095);
      g.add(eye);
    }

    const beak = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      this.mats.woodstockYellow
    );
    beak.scale.set(0.75, 0.65, 1.55);
    beak.position.set(0, 0.175, 0.115);

    g.add(body, head, beak);
    g.scale.setScalar(scale);
    return g;
  }

  _createPeanutsFriend(shirtColor, hairColor, scale = 1, pose = 'dance') {
    const g = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({
      color: shirtColor,
      emissive: new THREE.Color(shirtColor),
      emissiveIntensity: 0.22,
      roughness: 0.45,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xffe0c4,
      emissive: new THREE.Color(0xffcfa8),
      emissiveIntensity: 0.22,
      roughness: 0.52,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.132, 0.27, 12), shirtMat);
    torso.position.y = 0.19;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
    head.position.y = 0.43;
    head.castShadow = true;

    // Cute cartoon eyes, rosy cheeks & happy smile!
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), this.mats.snoopyBlack);
      eye.position.set(sx * 0.048, 0.445, 0.132);
      g.add(eye);

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), this.mats.snoopyBlush);
      cheek.scale.set(1.2, 0.65, 0.35);
      cheek.position.set(sx * 0.078, 0.41, 0.118);
      g.add(cheek);
    }

    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.395, 0.132),
      new THREE.Vector3(0, 0.378, 0.144),
      new THREE.Vector3(0.04, 0.395, 0.132),
    ]);
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(smileCurve, 10, 0.006, 5, false),
        this.mats.snoopyBlack
      )
    );

    if (hairColor !== null) {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.55 })
      );
      hair.position.y = 0.455;
      g.add(hair);
    } else {
      // Charlie Brown's iconic curly forehead squiggle + black shirt band!
      const curl = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.007, 6, 12, Math.PI * 1.4),
        this.mats.snoopyBlack
      );
      curl.position.set(0, 0.51, 0.132);
      g.add(curl);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.118, 0.126, 0.05, 12),
        this.mats.snoopyBlack
      );
      band.position.y = 0.17;
      g.add(band);
    }

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11, 5, 8), shirtMat);
      if (pose === 'piano') {
        arm.position.set(sx * 0.1, 0.25, 0.09);
        arm.rotation.x = Math.PI / 2.3;
      } else {
        arm.position.set(sx * 0.135, 0.28, 0.02);
        arm.rotation.z = sx * -0.68;
      }
      g.add(arm);
    }

    g.add(torso, head);
    g.scale.setScalar(scale);
    return g;
  }

  _createMusicNote(mat, scale = 1) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat);
    head.scale.set(1.2, 0.85, 0.7);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.32, 6), mat);
    stem.position.set(0.06, 0.16, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.03), mat);
    flag.position.set(0.125, 0.29, 0);
    flag.rotation.z = -0.35;
    g.add(head, stem, flag);
    g.scale.setScalar(scale);
    return g;
  }

  _createTrebleClef(mat, scale = 1) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0.06, 0.14, 0),
      new THREE.Vector3(-0.08, 0.26, 0),
      new THREE.Vector3(0.07, 0.44, 0),
      new THREE.Vector3(-0.02, 0.58, 0),
      new THREE.Vector3(0.0, -0.05, 0),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.026, 6, false), mat);
    mesh.scale.setScalar(scale);
    return mesh;
  }

  _createFairyStreetTree(height = 0.9, noteMat = null) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.065, height * 0.42, 6),
      this.mats.neonGold
    );
    trunk.position.y = height * 0.21;
    g.add(trunk);

    const canopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(height * 0.34, 1),
      new THREE.MeshStandardMaterial({
        color: 0x3b4d2b,
        emissive: new THREE.Color(0xd99b26),
        emissiveIntensity: 0.48,
        roughness: 0.8,
      })
    );
    canopy.position.y = height * 0.65;
    g.add(canopy);

    // Twinkling golden bulbs around canopy
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), this.mats.lampGlow);
      bulb.position.set(
        Math.cos(a) * height * 0.32,
        height * (0.55 + (i % 2) * 0.16),
        Math.sin(a) * height * 0.32
      );
      g.add(bulb);
    }

    if (noteMat) {
      const note = this._createMusicNote(noteMat, 0.65);
      note.position.set(0, height * 0.85, height * 0.28);
      g.add(note);
    }

    return g;
  }

  // ==================== 3 Photo-Faithful Snoopy Landmarks ====================

  _buildLandmark(group, data) {
    if (data.id === 'snoopy-piano') this._buildSnoopyPianoGazebo(group);
    else if (data.id === 'snoopy-disco') this._buildSnoopyDiscoBoombox(group);
    else if (data.id === 'snoopy-ball') this._buildSnoopyHappyDanceBall(group);
  }

  // 01. 史努比與明日之星 (ELLE Photo 2: Ornate Golden Filigree Dome Gazebo + Piano + Snoopy on top with Sax + Golden Fountain & Harp!)
  _buildSnoopyPianoGazebo(group) {
    const root = new THREE.Group();
    root.position.y = 0.2;

    // LEFT MAIN PLATFORM: Cobblestone-rimmed glowing golden gazebo base
    const gazeboGroup = new THREE.Group();
    gazeboGroup.position.set(-0.42, 0, 0.08);

    const stoneBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.16, 0.14, 28),
      this.mats.cobble
    );
    stoneBase.position.y = 0.07;
    stoneBase.receiveShadow = true;
    gazeboGroup.add(stoneBase);

    const goldFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.06, 0.03, 28),
      this.mats.winWarm
    );
    goldFloor.position.y = 0.145;
    gazeboGroup.add(goldFloor);

    // 6 Ornate Golden Fairy-Light Columns + Arch Ribs + Filigree Dome Cage
    const colR = 0.96;
    const colH = 1.48;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + Math.PI / 6;
      const cx = Math.cos(ang) * colR;
      const cz = Math.sin(ang) * colR;

      // Twin delicate filigree rods per pillar
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.038, colH, 8),
        this.mats.neonGold
      );
      col.position.set(cx, 0.15 + colH / 2, cz);
      gazeboGroup.add(col);

      // Dome meridian rib curving up to crown
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, 0.15 + colH, cz),
        new THREE.Vector3(cx * 0.72, 0.15 + colH + 0.48, cz * 0.72),
        new THREE.Vector3(0, 0.15 + colH + 0.72, 0),
      ]);
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(ribCurve, 16, 0.025, 6, false),
        this.mats.lampGlow
      );
      gazeboGroup.add(rib);
    }

    // Concentric golden filigree dome rings
    for (const [ry, rr] of [
      [0.15 + colH, colR],
      [0.15 + colH + 0.28, colR * 0.84],
      [0.15 + colH + 0.54, colR * 0.52],
    ]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rr, 0.028, 8, 32),
        this.mats.neonGold
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      gazeboGroup.add(ring);
    }

    // Golden finial crown atop dome
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.mats.lampGlow);
    finial.position.y = 0.15 + colH + 0.78;
    gazeboGroup.add(finial);

    // Dense twinkling golden fairy-light dome sparkle cloud
    const sparkPos = [];
    for (let i = 0; i < 90; i++) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * Math.PI * 0.5;
      const r = colR * Math.cos(v);
      sparkPos.push(Math.cos(u) * r, 0.15 + colH + Math.sin(v) * 0.72, Math.sin(u) * r);
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparkPos, 3));
    const sparkPts = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        color: 0xfff3b0,
        size: 0.09,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    gazeboGroup.add(sparkPts);

    // Swirling golden musical staff inside the gazebo dome!
    const domeStaff = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.65, 1.05, -0.35),
      new THREE.Vector3(0.0, 1.38, -0.58),
      new THREE.Vector3(0.62, 1.56, -0.1),
      new THREE.Vector3(0.28, 1.72, 0.45),
    ]);
    for (const dy of [-0.06, 0, 0.06]) {
      const ribbon = new THREE.Mesh(
        new THREE.TubeGeometry(domeStaff, 28, 0.014, 6, false),
        this.mats.lampGlow
      );
      ribbon.position.y = dy;
      gazeboGroup.add(ribbon);
    }

    // Champagne-white & gold Grand Piano centered inside the gazebo!
    const piano = new THREE.Group();
    piano.position.set(0.05, 0.16, 0.02);
    piano.rotation.y = -0.35;

    const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.84), this.mats.white);
    pBody.position.y = 0.36;
    pBody.castShadow = true;
    piano.add(pBody);

    const pTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16),
      this.mats.white
    );
    pTail.position.set(0, 0.36, -0.38);
    piano.add(pTail);

    // Gold trim molding around grand piano
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.035, 0.86), this.mats.neonGold);
    pTrim.position.y = 0.46;
    piano.add(pTrim);

    // Keys + empty white-and-gold interactive piano bench in front!
    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.16), this.mats.snoopyWhite);
    keys.position.set(0, 0.33, 0.46);
    piano.add(keys);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.22), this.mats.white);
    bench.position.set(0, 0.22, 0.72);
    const benchGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.02, 0.24), this.mats.neonGold);
    benchGlow.position.set(0, 0.19, 0.72);
    piano.add(bench, benchGlow);

    // 3 Piano legs
    for (const [lx, lz] of [
      [-0.25, 0.32],
      [0.25, 0.32],
      [0, -0.56],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.024, 0.28, 8),
        this.mats.white
      );
      leg.position.set(lx, 0.14, lz);
      piano.add(leg);
    }

    // Snoopy sitting ON TOP OF THE GRAND PIANO playing golden saxophone + Woodstock beside him!
    const snoopy = this._createSnoopy(1.02, 'sax');
    snoopy.position.set(-0.04, 0.47, -0.05);
    snoopy.rotation.y = 0.2;
    piano.add(snoopy);

    const ws = this._createWoodstock(1.15);
    ws.position.set(0.22, 0.48, 0.12);
    piano.add(ws);
    this.animatedProps.push({ type: 'bob', mesh: ws, baseY: 0.48, phase: 0.6, amp: 0.05 });

    gazeboGroup.add(piano);
    root.add(gazeboGroup);

    // RIGHT CONNECTED PLATFORM: Golden Fountain Basin + Swirling Musical Harp!
    const rightGroup = new THREE.Group();
    rightGroup.position.set(1.04, 0, -0.15);

    const rightStone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.72, 0.14, 20),
      this.mats.cobble
    );
    rightStone.position.y = 0.07;
    rightGroup.add(rightStone);

    const rightPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.03, 20),
      this.mats.winWarm
    );
    rightPool.position.y = 0.145;
    rightGroup.add(rightPool);

    // Golden balustrade railing connecting gazebo & fountain
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.04), this.mats.neonGold);
    rail.position.set(-0.56, 0.26, -0.18);
    rightGroup.add(rail);

    // Tiered Golden Fountain
    const fBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.16, 0.14, 14),
      this.mats.goldMetal
    );
    fBase.position.set(-0.18, 0.28, 0.12);
    const fMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.08, 0.12, 12),
      this.mats.neonGold
    );
    fMid.position.set(-0.18, 0.5, 0.12);
    const fStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.52, 8),
      this.mats.lampGlow
    );
    fStem.position.set(-0.18, 0.4, 0.12);
    rightGroup.add(fBase, fMid, fStem);

    // Tall Golden Harp wrapped in swirling illuminated musical staves!
    const harp = new THREE.Group();
    harp.position.set(0.26, 0.16, -0.05);
    harp.rotation.y = -0.3;

    const harpPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.042, 0.96, 8),
      this.mats.neonGold
    );
    harpPillar.position.set(-0.16, 0.48, 0);
    harp.add(harpPillar);

    const harpArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, 0.96, 0),
      new THREE.Vector3(0.06, 0.84, 0),
      new THREE.Vector3(0.24, 0.58, 0),
      new THREE.Vector3(0.02, 0.04, 0),
    ]);
    const harpFrame = new THREE.Mesh(
      new THREE.TubeGeometry(harpArchCurve, 20, 0.028, 6, false),
      this.mats.lampGlow
    );
    harp.add(harpFrame);

    // Glowing harp strings
    for (let s = 0; s < 4; s++) {
      const sx = -0.1 + s * 0.075;
      const sh = 0.72 - s * 0.12;
      const str = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, sh, 4),
        this.mats.lampGlow
      );
      str.position.set(sx, sh / 2 + 0.12, 0);
      harp.add(str);
    }

    // Swirling musical ribbon around harp
    const harpRibbon = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.28, 0.32, 0.15),
      new THREE.Vector3(0.26, 0.58, 0.22),
      new THREE.Vector3(0.18, 0.88, -0.18),
      new THREE.Vector3(-0.22, 1.05, -0.12),
    ]);
    harp.add(
      new THREE.Mesh(new THREE.TubeGeometry(harpRibbon, 24, 0.018, 6, false), this.mats.neonGold)
    );
    rightGroup.add(harp);

    root.add(rightGroup);

    // Golden urn planters with fairy-lit greenery flanking the gazebo
    for (const [ux, uz] of [
      [-1.48, 0.55],
      [-1.35, -0.68],
    ]) {
      const urn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.09, 0.22, 10),
        this.mats.goldMetal
      );
      urn.position.set(ux, 0.11, uz);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.mats.pineGreen);
      bush.position.set(ux, 0.28, uz);
      const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), this.mats.lampGlow);
      sparkle.position.set(ux, 0.42, uz);
      root.add(urn, bush, sparkle);
    }

    group.add(root);
  }

  // 02. 史努比的炫光派對 (ELLE Photo 1: Chrome Mirror Diamond Stage + Giant Silver Boombox + Rainbow EQ + Vinyl + Lightning + 4 Floor Disco Balls + Skating DJ Snoopy!)
  _buildSnoopyDiscoBoombox(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Diamond-oriented glossy chrome mirror stage platform edged in bright hot-pink neon!
    const stageSize = 2.02;
    const diamondStage = new THREE.Mesh(
      new THREE.BoxGeometry(stageSize, 0.14, stageSize),
      this.mats.chrome
    );
    diamondStage.rotation.y = Math.PI / 4;
    diamondStage.position.y = 0.07;
    diamondStage.receiveShadow = true;
    g.add(diamondStage);

    // Hot-pink neon border strip along all 4 edges of the diamond stage
    const borderGroup = new THREE.Group();
    borderGroup.rotation.y = Math.PI / 4;
    borderGroup.position.y = 0.11;
    for (const [bx, bz, w, d] of [
      [0, stageSize / 2 + 0.02, stageSize + 0.06, 0.045],
      [0, -stageSize / 2 - 0.02, stageSize + 0.06, 0.045],
      [stageSize / 2 + 0.02, 0, 0.045, stageSize + 0.06],
      [-stageSize / 2 - 0.02, 0, 0.045, stageSize + 0.06],
    ]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, d), this.mats.neonPink);
      edge.position.set(bx, 0, bz);
      borderGroup.add(edge);
    }
    g.add(borderGroup);

    // GIANT METALLIC SILVER 3D RETRO BOOMBOX!
    const boom = new THREE.Group();
    boom.position.set(0, 0.14, -0.34);

    const casing = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.98, 0.44), this.mats.silverMetal);
    casing.position.y = 0.5;
    casing.castShadow = true;
    boom.add(casing);

    // Boombox carrying handle with glowing hot-pink neon bar
    for (const hx of [-0.56, 0.56]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.24, 8),
        this.mats.chrome
      );
      post.position.set(hx, 1.08, 0);
      boom.add(post);
    }
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 0.07), this.mats.neonPink);
    handleBar.position.set(0, 1.18, 0);
    boom.add(handleBar);

    // Two oversized speakers rimmed in glowing Hot Pink + Cyan concentric neon rings!
    for (const sx of [-0.54, 0.54]) {
      const outerPink = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.026, 8, 24),
        this.mats.neonPink
      );
      outerPink.position.set(sx, 0.38, 0.23);
      boom.add(outerPink);

      const innerCyan = new THREE.Mesh(
        new THREE.TorusGeometry(0.235, 0.018, 8, 24),
        this.mats.winCool
      );
      innerCyan.position.set(sx, 0.38, 0.235);
      boom.add(innerCyan);

      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.22, 0.07, 18),
        this.mats.snoopyBlack
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 0.38, 0.2);
      boom.add(cone);

      // Upper silver control knob
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14),
        this.mats.darkMetal
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(sx, 0.82, 0.22);
      boom.add(knob);
    }

    // Center dark cassette deck + RAINBOW LED EQUALIZER BAR (red -> orange -> yellow -> green -> cyan -> blue)!
    const eqBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.05), this.mats.snoopyBlack);
    eqBack.position.set(0, 0.82, 0.22);
    boom.add(eqBack);

    const eqMats = [
      this.mats.neonRed,
      this.mats.neonCoral,
      this.mats.neonGold,
      this.mats.neonGreen,
      this.mats.winCool,
      this.mats.neonBlue,
    ];
    for (let b = 0; b < 6; b++) {
      const h = 0.07 + ((b * 2 + 1) % 4) * 0.025;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.085, h, 0.03), eqMats[b]);
      bar.position.set(-0.24 + b * 0.096, 0.78 + h / 2 - 0.02, 0.245);
      boom.add(bar);
    }

    const cassette = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.05), this.mats.darkMetal);
    cassette.position.set(0, 0.42, 0.22);
    boom.add(cassette);

    // GIANT BLACK VINYL RECORD rising behind the left side of the boombox (yellow/cyan neon rim!)
    const vinylGroup = new THREE.Group();
    vinylGroup.position.set(-0.56, 0.82, -0.26);
    const vinyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.05, 32),
      this.mats.snoopyBlack
    );
    vinyl.rotation.x = Math.PI / 2;
    const vinylRimY = new THREE.Mesh(
      new THREE.TorusGeometry(0.67, 0.026, 8, 32),
      this.mats.neonGold
    );
    const vinylRimC = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.018, 8, 28),
      this.mats.winCool
    );
    vinylRimC.position.z = 0.03;
    vinylGroup.add(vinyl, vinylRimY, vinylRimC);
    boom.add(vinylGroup);

    // JAGGED NEON LIGHTNING BOLT rising right above boombox handle!
    const boltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 1.56, 0.08),
      new THREE.Vector3(-0.14, 1.24, 0.08),
      new THREE.Vector3(0.06, 1.22, 0.08),
      new THREE.Vector3(-0.08, 0.92, 0.08),
    ]);
    const bolt = new THREE.Mesh(
      new THREE.TubeGeometry(boltCurve, 12, 0.042, 6, false),
      this.mats.neonGold
    );
    boom.add(bolt);

    // RADIATING DIAGONAL NEON TUBES + YELLOW SHOOTING STAR on the right!
    const rayMats = [this.mats.neonPink, this.mats.winCool, this.mats.neonGold, this.mats.neonPink, this.mats.winCool];
    for (let i = 0; i < 5; i++) {
      const ang = 0.28 + i * 0.22;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6),
        rayMats[i]
      );
      tube.position.set(0.68 + Math.cos(ang) * 0.42, 0.88 + Math.sin(ang) * 0.44, -0.14);
      tube.rotation.z = -(Math.PI / 2 - ang);
      boom.add(tube);
    }
    const shootStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.mats.neonGold);
    shootStar.position.set(1.06, 0.74, 0.08);
    boom.add(shootStar);
    this.animatedProps.push({ type: 'spinBob', mesh: shootStar, baseY: 0.74, speed: 2.0 });

    g.add(boom);

    // TWO MINI NEON RAINBOW ARCHES at front-left of boombox!
    const rainbowCols = [this.mats.neonGold, this.mats.neonPink, this.mats.winCool];
    for (const [rx, rz, sc] of [
      [-0.68, 0.16, 1.0],
      [-0.36, 0.24, 0.75],
    ]) {
      for (let r = 0; r < 3; r++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry((0.24 - r * 0.045) * sc, 0.016, 6, 18, Math.PI),
          rainbowCols[r]
        );
        arc.position.set(rx, 0.14, rz);
        g.add(arc);
      }
    }

    // FOUR FACETED SILVER DISCO BALLS ON STAGE FLOOR (2 on left, 2 on right — matching ELLE photo!)
    const discoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.55,
      roughness: 0.06,
      metalness: 0.96,
      flatShading: true,
    });
    for (const [dx, dz, dr, spd] of [
      [-0.98, 0.12, 0.2, 0.9],
      [-0.76, 0.42, 0.13, -1.2],
      [0.76, 0.36, 0.14, 1.1],
      [1.0, 0.08, 0.23, -0.85],
    ]) {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(dr, 1), discoMat);
      ball.position.set(dx, 0.14 + dr, dz);
      ball.castShadow = false;
      g.add(ball);
      this.animatedProps.push({ type: 'spin', mesh: ball, speed: spd });
    }

    // FOREGROUND PARTY STARS: Roller-Skating DJ Snoopy + Woodstock!
    const skaterSnoopy = this._createSnoopy(1.32, 'skaterDJ');
    skaterSnoopy.position.set(-0.02, 0.16, 0.44);
    skaterSnoopy.rotation.y = 0.22;
    g.add(skaterSnoopy);
    this.animatedProps.push({ type: 'bob', mesh: skaterSnoopy, baseY: 0.16, phase: 0.2, amp: 0.06 });

    const ws = this._createWoodstock(1.45);
    ws.position.set(0.42, 0.15, 0.62);
    ws.rotation.y = -0.35;
    g.add(ws);
    this.animatedProps.push({ type: 'bob', mesh: ws, baseY: 0.15, phase: 1.7, amp: 0.06 });

    group.add(g);
  }

  // 03. 史努比舞會 (ELLE Photo 3: Stepped Stage "Snoopy's Happy Dance" + Golden Heart & Taipei 101 Sunburst Arch + 5 Peanuts Friends + Giant Rainbow 5-Line Wings & Treble Clefs!)
  _buildSnoopyHappyDanceBall(group) {
    const g = new THREE.Group();
    g.position.y = 0.2;

    // Low rectangular golden-brown stage plinth + warm yellow front trim
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.16, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x6b4f2b, roughness: 0.65 })
    );
    plinth.position.set(0, 0.08, 0.12);
    plinth.receiveShadow = true;
    g.add(plinth);

    const frontGlowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.04, 0.03),
      this.mats.lampGlow
    );
    frontGlowStrip.position.set(0, 0.08, 0.59);
    g.add(frontGlowStrip);

    // Center round golden pedestal elevating Snoopy!
    const snoopyPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.2, 18),
      this.mats.goldMetal
    );
    snoopyPedestal.position.set(0, 0.26, 0.12);
    g.add(snoopyPedestal);

    // BACKDROP: Golden Taipei 101 Outline + Large Golden Marquee Heart + Semicircular Sunburst Arch!
    const backdrop = new THREE.Group();
    backdrop.position.set(0, 0.16, -0.26);

    // Semicircular double golden arch
    const outerArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.03, 8, 32, Math.PI),
      this.mats.neonGold
    );
    outerArch.position.y = 0.35;
    const innerArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.022, 8, 28, Math.PI),
      this.mats.lampGlow
    );
    innerArch.position.y = 0.35;
    backdrop.add(outerArch, innerArch);

    // Radiating Sunburst Light Rays tipped with golden stars!
    for (let i = 0; i < 9; i++) {
      const ang = 0.22 + (i / 8) * (Math.PI - 0.44);
      const rStart = 0.96;
      const rLen = i % 2 === 0 ? 0.46 : 0.3;
      const ray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, rLen, 6),
        this.mats.lampGlow
      );
      const midR = rStart + rLen / 2;
      ray.position.set(Math.cos(ang) * midR, 0.35 + Math.sin(ang) * midR, 0);
      ray.rotation.z = ang - Math.PI / 2;
      backdrop.add(ray);

      if (i % 2 === 0) {
        const tipR = rStart + rLen + 0.06;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), this.mats.neonGold);
        star.position.set(Math.cos(ang) * tipR, 0.35 + Math.sin(ang) * tipR, 0);
        backdrop.add(star);
      }
    }

    // Large Glowing Golden Marquee Heart right behind Snoopy!
    const heartPts = [];
    for (let i = 0; i <= 32; i++) {
      const t = (i / 32) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3) * 0.036;
      const hy =
        (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.036;
      heartPts.push(new THREE.Vector3(hx, hy + 0.52, 0.03));
    }
    const heartCurve = new THREE.CatmullRomCurve3(heartPts, true);
    const heartMesh = new THREE.Mesh(
      new THREE.TubeGeometry(heartCurve, 44, 0.032, 8, true),
      this.mats.lampGlow
    );
    backdrop.add(heartMesh);

    // Golden Taipei 101 Tower Outline rising behind the heart!
    for (let seg = 0; seg < 6; seg++) {
      const w = 0.2 - seg * 0.012;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.03), this.mats.neonGold);
      box.position.set(0, 0.72 + seg * 0.15, -0.04);
      backdrop.add(box);
    }
    const miniSpire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.025, 0.28, 6),
      this.mats.lampGlow
    );
    miniSpire.position.set(0, 1.72, -0.04);
    backdrop.add(miniSpire);

    // Flanking Golden Pavilion Silhouettes on left & right of arch
    for (const side of [-1, 1]) {
      const pav = new THREE.Group();
      pav.position.set(side * 1.15, 0.28, -0.02);
      const pFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.54, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0xffd770,
          emissive: new THREE.Color(0xffb703),
          emissiveIntensity: 0.9,
          wireframe: true,
        })
      );
      const pRoof = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.26, 4),
        this.mats.neonGold
      );
      pRoof.rotation.y = Math.PI / 4;
      pRoof.position.y = 0.4;
      pav.add(pFrame, pRoof);
      backdrop.add(pav);
    }

    g.add(backdrop);

    // SWEEPING RAINBOW 5-LINE ILLUMINATED MUSICAL STAFF WINGS (Blue, Green, Yellow, Orange, Red/Pink) + Golden Treble Clefs!
    const rainbowWingMats = [
      this.mats.neonBlue,
      this.mats.neonGreen,
      this.mats.neonGold,
      this.mats.neonCoral,
      this.mats.neonPink,
    ];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const yOff = i * 0.068;
        const wingCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.88, 0.26 + yOff, -0.22),
          new THREE.Vector3(side * 1.32, 0.36 + yOff, -0.14),
          new THREE.Vector3(side * 1.72, 0.62 + yOff, 0.05),
          new THREE.Vector3(side * 2.02, 0.56 + yOff, 0.24),
        ]);
        const line = new THREE.Mesh(
          new THREE.TubeGeometry(wingCurve, 26, 0.017, 6, false),
          rainbowWingMats[i]
        );
        g.add(line);
      }

      // Golden glowing Treble Clef at each wingtip!
      const clef = this._createTrebleClef(this.mats.lampGlow, 1.05);
      clef.position.set(side * 2.02, 0.42, 0.25);
      g.add(clef);

      // Glowing colored notes perched along the rainbow wing!
      const wingNote = this._createMusicNote(this.mats.neonGold, 0.72);
      wingNote.position.set(side * 1.62, 0.88, 0.02);
      g.add(wingNote);
      this.animatedProps.push({
        type: 'bob',
        mesh: wingNote,
        baseY: 0.88,
        phase: side > 0 ? 1.4 : 0.2,
        amp: 0.06,
      });
    }

    // ALL 5 PEANUTS CHARACTERS ON STAGE FROM LEFT TO RIGHT (exact match to ELLE Photo 3!):
    // 1. Schroeder (far left, blue shirt, blonde hair) kneeling at his RED toy grand piano!
    const redPiano = new THREE.Group();
    redPiano.position.set(-0.74, 0.16, 0.24);
    const rpBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.24), this.mats.snoopyRed);
    rpBody.position.y = 0.14;
    const rpKeys = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.08), this.mats.snoopyWhite);
    rpKeys.position.set(0, 0.16, 0.12);
    redPiano.add(rpBody, rpKeys);
    g.add(redPiano);

    const schroeder = this._createPeanutsFriend(0x2563eb, 0xfacc15, 0.82, 'piano');
    schroeder.position.set(-0.92, 0.16, 0.24);
    schroeder.rotation.y = Math.PI / 2;
    g.add(schroeder);

    // 2. Lucy (green dress, dark hair) dancing/clapping!
    const lucy = this._createPeanutsFriend(0x16a34a, 0x18171c, 0.94, 'dance');
    lucy.position.set(-0.42, 0.16, 0.22);
    lucy.rotation.y = 0.15;
    g.add(lucy);
    this.animatedProps.push({ type: 'bob', mesh: lucy, baseY: 0.16, phase: 0.9, amp: 0.05 });

    // 3. Snoopy elevated on center golden pedestal doing Happy Dance!
    const snoopy = this._createSnoopy(1.16, 'happyDance');
    snoopy.position.set(0, 0.36, 0.14);
    g.add(snoopy);
    this.animatedProps.push({ type: 'bob', mesh: snoopy, baseY: 0.36, phase: 0.0, amp: 0.08 });

    // 4. Charlie Brown (iconic yellow shirt, bald/blonde curl)
    const charlie = this._createPeanutsFriend(0xfacc15, null, 0.96, 'dance');
    charlie.position.set(0.44, 0.16, 0.22);
    charlie.rotation.y = -0.15;
    g.add(charlie);
    this.animatedProps.push({ type: 'bob', mesh: charlie, baseY: 0.16, phase: 1.8, amp: 0.06 });

    // 5. Linus (far right, red-and-black striped shirt, brown hair)
    const linus = this._createPeanutsFriend(0xdc2626, 0x4b2e19, 0.92, 'dance');
    linus.position.set(0.84, 0.16, 0.22);
    linus.rotation.y = -0.22;
    g.add(linus);
    this.animatedProps.push({ type: 'bob', mesh: linus, baseY: 0.16, phase: 2.6, amp: 0.05 });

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
        const amp = prop.amp ?? 0.07;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.2 + (prop.phase || 0)) * amp;
      } else if (prop.type === 'spinBob') {
        prop.mesh.rotation.y += dt * prop.speed;
        prop.mesh.position.y = prop.baseY + Math.sin(elapsed * 2.2) * 0.08;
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
