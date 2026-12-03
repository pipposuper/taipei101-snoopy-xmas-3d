import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { CATEGORIES, FLOWS, ISLANDS } from './data.js';
import { EnvironmentSystem } from './environment.js';
import { WorldBuilder } from './world.js';
import { SimulationSystem } from './simulation.js';
import { AudioController } from './audio.js';

const OVERVIEW_CAM = {
  pos: new THREE.Vector3(0.5, 14.5, 19.8),
  target: new THREE.Vector3(0.1, 0.7, 0.8),
};

const TOPDOWN_CAM = {
  pos: new THREE.Vector3(0.2, 24.5, 4.5),
  target: new THREE.Vector3(0.2, 0.2, 0.5),
};

const TOUR_ORDER = [
  'snoopy-piano',
  'snoopy-disco',
  'peanuts-popup',
  'snoopy-xinyi-arch',
  'snoopy-ball',
  'snoopy-melody-ave',
  'mall-4f-castle',
  'obs-89f-forest',
  'obs-101f-garden',
  'taipei-101-tower',
];

class App {
  constructor() {
    this.state = {
      selectedIslandId: null,
      selectedFlowId: null,
      category: 'all',
      search: '',
      tab: 'islands',
      tourActive: false,
      tourIndex: 0,
    };

    this.camFlight = null;
    this.tourTimer = null;
    this.pointerDownPos = { x: 0, y: 0 };

    this._initScene();
    this._initSystems();
    this._bindUI();
    this._renderSidebar();
    this._pushLog('歡迎來到台北 101 史努比《夢想樂章》3D 耶誕導覽！', '#f59e0b');
    this._pushLog('點選任一座六角浮島即可飛入近看燈飾與聆聽導覽。', '#e85d3f');

    this.clock = new THREE.Clock();
    this._animate();

    // Hide loading overlay after initial frame settles
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.getElementById('loading-overlay')?.classList.add('done');
        // Deep-link support: #island=<id>
        const hash = window.location.hash;
        if (hash.startsWith('#island=')) {
          const targetId = decodeURIComponent(hash.slice('#island='.length));
          if (this.world.islands.has(targetId)) {
            this.selectIsland(targetId);
          }
        }
      });
    });
  }

  _initScene() {
    const wrap = document.getElementById('canvas-wrap');
    const labelsHost = document.getElementById('labels');
    const width = wrap.clientWidth;
    const height = wrap.clientHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 240);
    this.camera.position.copy(OVERVIEW_CAM.pos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    wrap.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(width, height);
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.top = '0';
    this.labelRenderer.domElement.style.left = '0';
    labelsHost.appendChild(this.labelRenderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.455;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 36;
    this.controls.target.copy(OVERVIEW_CAM.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Cancel flight if user drags manually
      this.camFlight = null;
    });

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    window.addEventListener('resize', () => this._onResize());
  }

  _initSystems() {
    this.env = new EnvironmentSystem(this.scene, this.renderer);
    this.env.setTimeOfDay('night');

    this.world = new WorldBuilder(this.scene, this.env);
    this.sim = new SimulationSystem(this.scene, this.world, (msg, col) => this._pushLog(msg, col));

    this.audio = new AudioController((status) => {
      const bgmBtn = document.getElementById('btn-bgm');
      const narBtn = document.getElementById('btn-narration');
      if (bgmBtn) {
        bgmBtn.classList.toggle('playing', !!status.bgmPlaying);
        bgmBtn.textContent = status.bgmPlaying ? '♪ 配樂播放中' : '♪ 耶誕配樂';
      }
      if (narBtn) {
        narBtn.classList.toggle('speaking', !!status.isSpeaking);
        narBtn.textContent = status.isSpeaking ? '⏹ 停止語音導覽' : '🔊 播放語音導覽';
      }
    });

    // Attach click events to CSS2D island pills
    for (const [id, item] of this.world.islands.entries()) {
      item.labelEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this._stopTour();
        this.selectIsland(id);
      });
    }
  }

  _bindUI() {
    // Time-of-day buttons
    document.querySelectorAll('.time-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.time;
        this.env.setTimeOfDay(key);
        document.querySelectorAll('.time-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this._pushLog(`切換光影時段：${btn.textContent.trim()}`, '#f59e0b');
      });
    });

    // BGM Toggle
    document.getElementById('btn-bgm')?.addEventListener('click', () => {
      const playing = this.audio.toggleBgm();
      this._pushLog(playing ? '已開啟耶誕音樂盒背景配樂' : '已暫停背景配樂', '#f59e0b');
    });

    // Camera Presets
    document.getElementById('btn-overview')?.addEventListener('click', () => {
      this._stopTour();
      this.resetOverview();
    });

    document.getElementById('btn-topdown')?.addEventListener('click', () => {
      this._stopTour();
      this.flyTo(TOPDOWN_CAM.pos, TOPDOWN_CAM.target);
    });

    document.getElementById('btn-tour')?.addEventListener('click', () => {
      if (this.state.tourActive) {
        this._stopTour();
      } else {
        this._startTour();
      }
    });

    // Share link button
    document.getElementById('btn-share')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-share');
      const url = window.location.href;
      const title = '台北 101 史努比《夢想樂章》耶誕燈飾｜3D 互動導覽';
      try {
        if (navigator.share) {
          await navigator.share({ title, url });
          return;
        }
        await navigator.clipboard.writeText(url);
        if (btn) {
          const orig = btn.textContent;
          btn.textContent = '✓ 已複製連結';
          setTimeout(() => (btn.textContent = orig), 2200);
        }
        this._pushLog('已複製導覽頁分享連結，可直接傳送給親友！', '#22c55e');
      } catch {
        this._pushLog(`分享網址：${url}`, '#f59e0b');
      }
    });

    // Esc shortcut
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this._stopTour();
        this.resetOverview();
      }
    });

    // Close detail drawer
    document.getElementById('btn-close-detail')?.addEventListener('click', () => {
      this._stopTour();
      this.closeDetail();
    });

    // Narration play/stop
    document.getElementById('btn-narration')?.addEventListener('click', () => {
      if (this.audio.isSpeaking) {
        this.audio.stopNarration();
      } else if (this.state.selectedIslandId) {
        const island = this.world.islands.get(this.state.selectedIslandId)?.data;
        if (island) this.audio.playNarration(island);
      }
    });

    // Next island button
    document.getElementById('btn-next-island')?.addEventListener('click', () => {
      const idx = ISLANDS.findIndex((i) => i.id === this.state.selectedIslandId);
      const next = ISLANDS[(idx + 1) % ISLANDS.length];
      this.selectIsland(next.id);
    });

    // Collapsible City Log
    document.getElementById('btn-toggle-log')?.addEventListener('click', () => {
      const box = document.getElementById('city-log');
      const chev = document.getElementById('log-chevron');
      box.classList.toggle('collapsed');
      if (chev) chev.textContent = box.classList.contains('collapsed') ? '▸' : '▾';
    });

    // Category filter pills
    const pillHost = document.getElementById('category-pills');
    for (const cat of CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-pill${cat.key === 'all' ? ' active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        this.state.category = cat.key;
        pillHost.querySelectorAll('.cat-pill').forEach((b) => b.classList.toggle('active', b === btn));
        this.world.setCategoryFilter(this.state.category, this.state.search);
        this._renderSidebar();
      });
      pillHost.appendChild(btn);
    }

    // Search input
    document.getElementById('search-input')?.addEventListener('input', (e) => {
      this.state.search = e.target.value;
      this.world.setCategoryFilter(this.state.category, this.state.search);
      this._renderSidebar();
    });

    // Tabs (地標總覽 / 賞燈動線)
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.tab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderSidebar();
      });
    });

    // 3D Scene Raycasting
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Dragged camera

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.world.pickables, false);
      if (hits.length > 0) {
        const islandId = hits[0].object.userData.islandId;
        if (islandId) {
          this._stopTour();
          this.selectIsland(islandId);
        }
      }
    });
  }

  _startTour() {
    this.state.tourActive = true;
    const btn = document.getElementById('btn-tour');
    if (btn) btn.textContent = '⏹ 停止導覽';
    this._pushLog('啟動自動導覽：依序巡禮史努比《夢想樂章》與 101 必拍亮點！', '#e85d3f');

    const step = () => {
      if (!this.state.tourActive) return;
      const id = TOUR_ORDER[this.state.tourIndex % TOUR_ORDER.length];
      this.state.tourIndex++;
      this.selectIsland(id);
      this.tourTimer = window.setTimeout(step, 5200);
    };
    step();
  }

  _stopTour() {
    if (!this.state.tourActive) return;
    this.state.tourActive = false;
    if (this.tourTimer) {
      clearTimeout(this.tourTimer);
      this.tourTimer = null;
    }
    const btn = document.getElementById('btn-tour');
    if (btn) btn.textContent = '▶ 自動導覽';
  }

  selectIsland(islandId) {
    const item = this.world.islands.get(islandId);
    if (!item) return;

    this.state.selectedIslandId = islandId;
    this.state.selectedFlowId = null;
    this.audio.stopNarration();

    this.world.setSelectedIsland(islandId);
    this.sim.highlightForIsland(islandId);

    // Fly camera gently toward island with nice elevated angle
    const target = item.pos.clone();
    target.y = Math.min(2.2, item.maxY * 0.45);
    const camOffset =
      islandId === 'taipei-101-tower'
        ? new THREE.Vector3(4.8, 6.2, 7.6)
        : new THREE.Vector3(3.4, 4.1, 5.4);
    this.flyTo(item.pos.clone().add(camOffset), target);

    this._openDetailDrawer(item.data);
    if (window.history?.replaceState) {
      window.history.replaceState(null, '', `#island=${encodeURIComponent(islandId)}`);
    }
    this._renderSidebar();
  }

  selectFlow(flowId) {
    const flow = FLOWS.find((f) => f.id === flowId);
    if (!flow) return;

    this.state.selectedFlowId = flowId;
    this.state.selectedIslandId = null;
    this.world.setSelectedIsland(null);
    this.sim.highlightFlow(flowId);
    this.closeDetail(false);

    const a = this.world.islands.get(flow.from);
    const b = this.world.islands.get(flow.to);
    if (a && b) {
      const mid = a.pos.clone().add(b.pos).multiplyScalar(0.5);
      mid.y = 0.8;
      this.flyTo(mid.clone().add(new THREE.Vector3(3.2, 6.8, 8.8)), mid);
    }

    this._pushLog(`檢視動線 ${flow.id}：${flow.title}`, flow.color);
    this._renderSidebar();
  }

  resetOverview() {
    this.state.selectedIslandId = null;
    this.state.selectedFlowId = null;
    this.world.setSelectedIsland(null);
    this.sim.clearHighlights();
    this.closeDetail(true);
    this.flyTo(OVERVIEW_CAM.pos, OVERVIEW_CAM.target);
    this._renderSidebar();
  }

  closeDetail(clearSelection = true) {
    this.audio.stopNarration();
    document.getElementById('detail-drawer')?.classList.add('hidden');
    if (clearSelection) {
      this.state.selectedIslandId = null;
      this.world.setSelectedIsland(null);
      this.sim.clearHighlights();
      this._renderSidebar();
    }
  }

  _openDetailDrawer(data) {
    const drawer = document.getElementById('detail-drawer');
    document.getElementById('detail-num').textContent = data.num;
    document.getElementById('detail-num').style.background = data.accentColor;
    document.getElementById('detail-cat').textContent = data.category;
    document.getElementById('detail-name').textContent = data.name;
    document.getElementById('detail-subtitle').textContent = data.subtitle;
    document.getElementById('detail-district').textContent = `📍 ${data.district}`;
    document.getElementById('detail-transit').textContent = `🚶 ${data.transit}`;
    document.getElementById('detail-summary').textContent = data.summary;

    const itemsHost = document.getElementById('detail-items');
    itemsHost.innerHTML = '';
    for (const it of data.items) {
      const card = document.createElement('div');
      card.className = 'highlight-card';
      card.innerHTML = `
        <div class="highlight-head">
          <span class="highlight-title">${it.title}</span>
          <span class="highlight-tag">${it.tag}</span>
        </div>
        <p class="highlight-desc">${it.desc}</p>
      `;
      itemsHost.appendChild(card);
    }

    const relatedFlows = FLOWS.filter((f) => f.from === data.id || f.to === data.id);
    const flowsWrap = document.getElementById('detail-flows-wrap');
    const flowsHost = document.getElementById('detail-flows');
    flowsHost.innerHTML = '';
    flowsWrap.style.display = relatedFlows.length ? 'block' : 'none';

    for (const fl of relatedFlows) {
      const otherId = fl.from === data.id ? fl.to : fl.from;
      const other = ISLANDS.find((i) => i.id === otherId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-flow-btn';
      btn.innerHTML = `<span><strong>${fl.id}</strong> ${fl.title}</span><span>→ ${other?.name || ''}</span>`;
      btn.addEventListener('click', () => {
        if (otherId) this.selectIsland(otherId);
      });
      flowsHost.appendChild(btn);
    }

    drawer.classList.remove('hidden');
    // Auto-collapse City Log so it never overlaps the detail drawer
    const logBox = document.getElementById('city-log');
    const chev = document.getElementById('log-chevron');
    if (logBox && !logBox.classList.contains('collapsed')) {
      logBox.classList.add('collapsed');
      if (chev) chev.textContent = '▸';
    }
  }

  _renderSidebar() {
    const list = document.getElementById('sidebar-list');
    const q = this.state.search.trim().toLowerCase();
    list.innerHTML = '';

    if (this.state.tab === 'islands') {
      const filtered = ISLANDS.filter((d) => {
        const catOk = this.state.category === 'all' || d.category === this.state.category;
        const textOk =
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.subtitle.toLowerCase().includes(q) ||
          d.district.toLowerCase().includes(q) ||
          d.summary.toLowerCase().includes(q);
        return catOk && textOk;
      });

      document.getElementById('count-islands').textContent = filtered.length;

      if (!filtered.length) {
        list.innerHTML = '<div class="empty-state">找不到符合條件的展區，試試清除搜尋關鍵字。</div>';
        return;
      }

      for (const d of filtered) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `index-card${this.state.selectedIslandId === d.id ? ' active' : ''}`;
        btn.innerHTML = `
          <div class="card-top">
            <span class="card-badge">
              <i class="card-dot" style="background:${d.accentColor}"></i>
              ${d.num} · ${d.category}
            </span>
            <span class="card-badge">${d.district.split('・')[0]}</span>
          </div>
          <div class="card-title">${d.name}</div>
          <div class="card-sub">${d.subtitle}</div>
        `;
        btn.addEventListener('click', () => {
          this._stopTour();
          this.selectIsland(d.id);
        });
        list.appendChild(btn);
      }
    } else {
      const filtered = FLOWS.filter((f) => {
        if (!q) return true;
        return (
          f.title.toLowerCase().includes(q) ||
          f.desc.toLowerCase().includes(q) ||
          f.resource.toLowerCase().includes(q)
        );
      });
      document.getElementById('count-flows').textContent = filtered.length;

      for (const f of filtered) {
        const fromName = ISLANDS.find((i) => i.id === f.from)?.name || f.from;
        const toName = ISLANDS.find((i) => i.id === f.to)?.name || f.to;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `index-card${this.state.selectedFlowId === f.id ? ' active' : ''}`;
        btn.innerHTML = `
          <div class="card-top">
            <span class="card-badge">
              <i class="card-dot" style="background:${f.color}"></i>
              ${f.id} · ${f.resource}
            </span>
          </div>
          <div class="card-title">${f.title}</div>
          <div class="card-sub">${fromName} → ${toName}</div>
        `;
        btn.addEventListener('click', () => {
          this._stopTour();
          this.selectFlow(f.id);
        });
        list.appendChild(btn);
      }
    }
  }

  _pushLog(message, accentColor = '#db6a41') {
    const host = document.getElementById('log-list');
    if (!host) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    const li = document.createElement('li');
    li.className = 'log-item';
    li.innerHTML = `<span class="log-time" style="color:${accentColor}">${hh}:${mm}:${ss}</span><span>${message}</span>`;
    host.prepend(li);
    while (host.children.length > 16) {
      host.removeChild(host.lastChild);
    }
  }

  flyTo(pos, target) {
    this.camFlight = {
      startPos: this.camera.position.clone(),
      endPos: pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: target.clone(),
      progress: 0,
      duration: 0.95,
    };
  }

  _onResize() {
    const wrap = document.getElementById('canvas-wrap');
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.camFlight) {
      this.camFlight.progress += dt / this.camFlight.duration;
      const p = Math.min(1, this.camFlight.progress);
      // Cubic ease-out
      const ease = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(this.camFlight.startPos, this.camFlight.endPos, ease);
      this.controls.target.lerpVectors(this.camFlight.startTarget, this.camFlight.endTarget, ease);
      if (p >= 1) this.camFlight = null;
    }

    this.controls.update();
    this.env.update(dt, elapsed);
    this.world.update(dt, elapsed);
    this.sim.update(dt);

    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }
}

new App();
