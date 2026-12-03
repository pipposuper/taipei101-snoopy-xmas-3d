import * as THREE from 'three';

export const TIME_PRESETS = {
  dawn: {
    key: 'dawn',
    label: '清晨',
    clock: '06:00',
    zenith: 0x3b4d7a,
    horizon: 0xf4a886,
    ground: 0xd99b82,
    fog: 0xe9b7a2,
    sunColor: 0xffc699,
    sunIntensity: 1.55,
    sunPos: new THREE.Vector3(-18, 12, 10),
    hemiSky: 0xffd5b8,
    hemiGround: 0x5c5368,
    hemiIntensity: 0.95,
    waterColor: 0x5c859e,
    emissiveFactor: 0.35,
    starOpacity: 0.2,
    snowOpacity: 0.35,
    exposure: 1.05,
  },
  day: {
    key: 'day',
    label: '白天',
    clock: '12:00',
    zenith: 0x5696d8,
    horizon: 0xdbeeff,
    ground: 0xc2d8e8,
    fog: 0xd8e8f5,
    sunColor: 0xfff8eb,
    sunIntensity: 2.15,
    sunPos: new THREE.Vector3(14, 26, 16),
    hemiSky: 0xdff2ff,
    hemiGround: 0x8e7c70,
    hemiIntensity: 1.15,
    waterColor: 0x4ca1b8,
    emissiveFactor: 0.12,
    starOpacity: 0.0,
    snowOpacity: 0.25,
    exposure: 1.08,
  },
  dusk: {
    key: 'dusk',
    label: '黃昏',
    clock: '18:00',
    zenith: 0x222952,
    horizon: 0xe97856,
    ground: 0x5a3b5c,
    fog: 0x8c5666,
    sunColor: 0xff9357,
    sunIntensity: 1.45,
    sunPos: new THREE.Vector3(20, 9, -12),
    hemiSky: 0xffaa82,
    hemiGround: 0x362a47,
    hemiIntensity: 0.85,
    waterColor: 0x2e4c6b,
    emissiveFactor: 0.82,
    starOpacity: 0.55,
    snowOpacity: 0.65,
    exposure: 1.08,
  },
  night: {
    key: 'night',
    label: '夜晚',
    clock: '21:00',
    zenith: 0x070d1f,
    horizon: 0x1a2a4c,
    ground: 0x0c1324,
    fog: 0x121e38,
    sunColor: 0x9ec5ff,
    sunIntensity: 1.05,
    sunPos: new THREE.Vector3(-12, 22, 14),
    hemiSky: 0x4e6aa8,
    hemiGround: 0x271e30,
    hemiIntensity: 0.92,
    waterColor: 0x0d213d,
    emissiveFactor: 1.0,
    starOpacity: 0.95,
    snowOpacity: 0.85,
    exposure: 1.18,
  },
};

export class EnvironmentSystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.emissiveRegistry = [];
    this.ripples = [];
    this.currentPreset = TIME_PRESETS.night;
    this.targetPreset = TIME_PRESETS.night;
    this.lerpState = {
      zenith: new THREE.Color(this.currentPreset.zenith),
      horizon: new THREE.Color(this.currentPreset.horizon),
      ground: new THREE.Color(this.currentPreset.ground),
      fog: new THREE.Color(this.currentPreset.fog),
      sunColor: new THREE.Color(this.currentPreset.sunColor),
      sunIntensity: this.currentPreset.sunIntensity,
      sunPos: this.currentPreset.sunPos.clone(),
      hemiSky: new THREE.Color(this.currentPreset.hemiSky),
      hemiGround: new THREE.Color(this.currentPreset.hemiGround),
      hemiIntensity: this.currentPreset.hemiIntensity,
      waterColor: new THREE.Color(this.currentPreset.waterColor),
      emissiveFactor: this.currentPreset.emissiveFactor,
      starOpacity: this.currentPreset.starOpacity,
      snowOpacity: this.currentPreset.snowOpacity,
      exposure: this.currentPreset.exposure,
    };

    this._initFogAndLights();
    this._initSkyDome();
    this._initStarfield();
    this._initWater();
    this._initWinterStardust();
  }

  _initFogAndLights() {
    this.scene.fog = new THREE.FogExp2(this.lerpState.fog.getHex(), 0.0115);

    this.hemiLight = new THREE.HemisphereLight(
      this.lerpState.hemiSky,
      this.lerpState.hemiGround,
      this.lerpState.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      this.lerpState.sunColor,
      this.lerpState.sunIntensity
    );
    this.sunLight.position.copy(this.lerpState.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    const d = 17;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Warm festive bounce light from Taipei 101 center
    this.festiveGlow = new THREE.PointLight(0xffc978, 1.8, 32, 1.4);
    this.festiveGlow.position.set(0, 6.5, 2.5);
    this.scene.add(this.festiveGlow);
  }

  _initSkyDome() {
    const geo = new THREE.SphereGeometry(120, 32, 24);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: this.lerpState.zenith.clone() },
        uHorizon: { value: this.lerpState.horizon.clone() },
        uGround: { value: this.lerpState.ground.clone() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.7));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(geo, this.skyMat);
    this.scene.add(this.skyDome);
  }

  _initStarfield() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0xfff4d6),
      new THREE.Color(0xcce4ff),
      new THREE.Color(0xffd29d),
    ];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 82 + Math.random() * 14;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 4;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starMat = new THREE.PointsMaterial({
      size: 0.72,
      vertexColors: true,
      transparent: true,
      opacity: this.lerpState.starOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(geo, this.starMat);
    this.scene.add(this.stars);
  }

  _initWater() {
    const waterGeo = new THREE.CircleGeometry(95, 64);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({
      color: this.lerpState.waterColor.clone(),
      roughness: 0.22,
      metalness: 0.35,
    });
    this.water = new THREE.Mesh(waterGeo, this.waterMat);
    this.water.position.y = -0.34;
    this.water.receiveShadow = true;
    this.scene.add(this.water);

    // Subtle concentric luminous horizon ring in water
    const ringGeo = new THREE.RingGeometry(15.5, 15.85, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd78c,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.horizonRing = new THREE.Mesh(ringGeo, ringMat);
    this.horizonRing.position.y = -0.31;
    this.scene.add(this.horizonRing);
  }

  addWaterRipple(x, z) {
    const geo = new THREE.RingGeometry(2.04, 2.18, 6);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, -0.315, z);
    mesh.userData.phase = Math.random() * Math.PI * 2;
    this.scene.add(mesh);
    this.ripples.push(mesh);
  }

  _initWinterStardust() {
    const count = 260;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    const snowCols = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xfff1c9),
      new THREE.Color(0xdbeafe),
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 32;
      positions[i * 3 + 1] = Math.random() * 14 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      speeds[i] = 0.28 + Math.random() * 0.42;
      phases[i] = Math.random() * Math.PI * 2;
      const c = snowCols[i % snowCols.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.snowGeo = geo;
    this.snowSpeeds = speeds;
    this.snowPhases = phases;

    this.snowMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: this.lerpState.snowOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snow = new THREE.Points(geo, this.snowMat);
    this.scene.add(this.snow);
  }

  registerEmissive(material, maxIntensity = 1.6, minIntensity = 0.12) {
    this.emissiveRegistry.push({ material, maxIntensity, minIntensity });
    const f = this.lerpState.emissiveFactor;
    material.emissiveIntensity = minIntensity + (maxIntensity - minIntensity) * f;
    return material;
  }

  setTimeOfDay(presetKey) {
    const preset = TIME_PRESETS[presetKey];
    if (!preset) return;
    this.targetPreset = preset;
    this.currentPreset = preset;
    document.body.dataset.theme = presetKey === 'night' ? 'night' : 'day';
  }

  update(dt, elapsed) {
    const t = Math.min(1, dt * 3.2);
    const dst = this.targetPreset;
    const cur = this.lerpState;

    cur.zenith.lerp(new THREE.Color(dst.zenith), t);
    cur.horizon.lerp(new THREE.Color(dst.horizon), t);
    cur.ground.lerp(new THREE.Color(dst.ground), t);
    cur.fog.lerp(new THREE.Color(dst.fog), t);
    cur.sunColor.lerp(new THREE.Color(dst.sunColor), t);
    cur.hemiSky.lerp(new THREE.Color(dst.hemiSky), t);
    cur.hemiGround.lerp(new THREE.Color(dst.hemiGround), t);
    cur.waterColor.lerp(new THREE.Color(dst.waterColor), t);

    cur.sunIntensity += (dst.sunIntensity - cur.sunIntensity) * t;
    cur.hemiIntensity += (dst.hemiIntensity - cur.hemiIntensity) * t;
    cur.emissiveFactor += (dst.emissiveFactor - cur.emissiveFactor) * t;
    cur.starOpacity += (dst.starOpacity - cur.starOpacity) * t;
    cur.snowOpacity += (dst.snowOpacity - cur.snowOpacity) * t;
    cur.exposure += (dst.exposure - cur.exposure) * t;
    cur.sunPos.lerp(dst.sunPos, t);

    this.skyMat.uniforms.uZenith.value.copy(cur.zenith);
    this.skyMat.uniforms.uHorizon.value.copy(cur.horizon);
    this.skyMat.uniforms.uGround.value.copy(cur.ground);
    this.scene.fog.color.copy(cur.fog);

    this.sunLight.color.copy(cur.sunColor);
    this.sunLight.intensity = cur.sunIntensity;
    this.sunLight.position.copy(cur.sunPos);

    this.hemiLight.color.copy(cur.hemiSky);
    this.hemiLight.groundColor.copy(cur.hemiGround);
    this.hemiLight.intensity = cur.hemiIntensity;

    this.waterMat.color.copy(cur.waterColor);
    this.starMat.opacity = cur.starOpacity;
    this.snowMat.opacity = cur.snowOpacity;
    this.renderer.toneMappingExposure = cur.exposure;

    this.festiveGlow.intensity = 0.4 + cur.emissiveFactor * 2.1;

    // Gentle emissive twinkle
    const twinkle = 0.94 + Math.sin(elapsed * 2.4) * 0.06;
    for (const entry of this.emissiveRegistry) {
      const targetVal =
        entry.minIntensity +
        (entry.maxIntensity - entry.minIntensity) * cur.emissiveFactor;
      entry.material.emissiveIntensity = targetVal * twinkle;
    }

    // Water ripples
    for (const r of this.ripples) {
      const wave = ((elapsed * 0.45 + r.userData.phase) % 1 + 1) % 1;
      const sc = 1.0 + wave * 0.18;
      r.scale.set(sc, 1, sc);
      r.material.opacity = (1 - wave) * (0.14 + cur.emissiveFactor * 0.14);
    }

    // Winter stardust / snow drift
    const pos = this.snowGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - this.snowSpeeds[i] * dt;
      let x = pos.getX(i) + Math.sin(elapsed * 0.9 + this.snowPhases[i]) * 0.16 * dt;
      if (y < 0.1) {
        y = 13.5 + Math.random() * 2;
        x = (Math.random() - 0.5) * 32;
      }
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;

    this.stars.rotation.y = elapsed * 0.006;
  }
}
