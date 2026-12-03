import * as THREE from 'three';
import { FLOWS, ISLANDS } from './data.js';
import { createChibiVisitor, animateChibiWalk } from './characters.js';

const ACTIONS = [
  '帶著相機漫步抵達',
  '提著史努比禮物袋前往',
  '邊哼耶誕旋律走進',
  '與好友相約打卡',
  '沿星光木橋來到',
];

export class SimulationSystem {
  constructor(scene, world, onLog) {
    this.scene = scene;
    this.world = world;
    this.onLog = onLog || (() => {});

    this.flowArcs = new Map(); // flowId -> { data, mesh, mat, curve, pulseDot }
    this.walkers = [];
    this.activeFlowId = null;
    this.activeIslandId = null;
    this.logCooldown = 0;

    this._buildFlowArcs();
    this._spawnWalkers(12);
  }

  findShortestPath(startId, endId) {
    if (startId === endId) return [startId];
    const queue = [[startId]];
    const visited = new Set([startId]);

    while (queue.length > 0) {
      const path = queue.shift();
      const node = path[path.length - 1];
      const neighbors = this.world.adjacency.get(node);
      if (!neighbors) continue;

      for (const next of neighbors) {
        if (next === endId) return [...path, next];
        if (!visited.has(next)) {
          visited.add(next);
          queue.push([...path, next]);
        }
      }
    }
    return [startId, endId];
  }

  _buildFlowArcs() {
    for (const flow of FLOWS) {
      const fromIsland = this.world.islands.get(flow.from);
      const toIsland = this.world.islands.get(flow.to);
      if (!fromIsland || !toIsland) continue;

      const p1 = fromIsland.pos.clone();
      const p2 = toIsland.pos.clone();
      const dist = p1.distanceTo(p2);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.y = Math.min(3.8, 1.55 + dist * 0.24);

      const startPt = p1.clone();
      startPt.y = 0.65;
      const endPt = p2.clone();
      endPt.y = 0.65;

      const curve = new THREE.CatmullRomCurve3([startPt, mid, endPt]);
      const geo = new THREE.TubeGeometry(curve, 36, 0.048, 8, false);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(flow.color),
        emissive: new THREE.Color(flow.color),
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.34,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.scene.add(mesh);

      // Luminous traveling spark bead along arc
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(flow.color) })
      );
      this.scene.add(spark);

      this.flowArcs.set(flow.id, {
        data: flow,
        mesh,
        mat,
        curve,
        spark,
        sparkT: Math.random(),
      });
    }
  }

  _spawnWalkers(count) {
    const ids = ISLANDS.map((i) => i.id);
    for (let i = 0; i < count; i++) {
      const startId = ids[i % ids.length];
      const endId = ids[(i * 5 + 3) % ids.length];
      const chibi = createChibiVisitor(i);
      const startPos = this.world.islands.get(startId).pos;
      chibi.root.position.set(startPos.x, 0.22, startPos.z);
      this.scene.add(chibi.root);

      const walker = {
        chibi,
        path: this.findShortestPath(startId, endId),
        segmentIndex: 0,
        progress: Math.random() * 0.4,
        speed: 0.42 + Math.random() * 0.24,
        walkPhase: Math.random() * Math.PI * 2,
        offsetX: (Math.random() - 0.5) * 0.45,
        offsetZ: (Math.random() - 0.5) * 0.45,
      };
      this.walkers.push(walker);
    }
  }

  _pickNextTrip(walker) {
    const currentId = walker.path[walker.path.length - 1];
    const ids = ISLANDS.map((i) => i.id).filter((id) => id !== currentId);
    const nextId = ids[Math.floor(Math.random() * ids.length)];
    walker.path = this.findShortestPath(currentId, nextId);
    walker.segmentIndex = 0;
    walker.progress = 0;

    if (this.logCooldown <= 0) {
      const target = this.world.islands.get(nextId)?.data;
      if (target) {
        const action = ACTIONS[Math.floor(Math.random() * ACTIONS.length)];
        this.onLog(`${walker.chibi.name} ${action}【${target.name}】`, target.accentColor);
        this.logCooldown = 3.8;
      }
    }
  }

  highlightFlow(flowId) {
    this.activeFlowId = flowId;
    this.activeIslandId = null;
    this._refreshArcOpacity();
  }

  highlightForIsland(islandId) {
    this.activeIslandId = islandId;
    this.activeFlowId = null;
    this._refreshArcOpacity();
  }

  clearHighlights() {
    this.activeFlowId = null;
    this.activeIslandId = null;
    this._refreshArcOpacity();
  }

  _refreshArcOpacity() {
    for (const [id, arc] of this.flowArcs.entries()) {
      let emphasized = false;
      let dimmed = false;
      if (this.activeFlowId) {
        emphasized = id === this.activeFlowId;
        dimmed = !emphasized;
      } else if (this.activeIslandId) {
        emphasized =
          arc.data.from === this.activeIslandId || arc.data.to === this.activeIslandId;
        dimmed = !emphasized;
      }

      arc.mat.opacity = emphasized ? 0.92 : dimmed ? 0.1 : 0.34;
      arc.mat.emissiveIntensity = emphasized ? 1.55 : dimmed ? 0.25 : 0.75;
      arc.spark.visible = !dimmed;
      arc.spark.scale.setScalar(emphasized ? 1.35 : 0.9);
    }
  }

  update(dt) {
    this.logCooldown = Math.max(0, this.logCooldown - dt);

    // Animate flow spark beads
    for (const arc of this.flowArcs.values()) {
      arc.sparkT = (arc.sparkT + dt * 0.28) % 1;
      const pt = arc.curve.getPointAt(arc.sparkT);
      arc.spark.position.copy(pt);
    }

    // Animate chibi walkers along shortest-path bridge routes
    for (const w of this.walkers) {
      if (w.path.length < 2) {
        this._pickNextTrip(w);
        continue;
      }

      const fromNode = this.world.islands.get(w.path[w.segmentIndex]);
      const toNode = this.world.islands.get(w.path[w.segmentIndex + 1]);
      if (!fromNode || !toNode) {
        this._pickNextTrip(w);
        continue;
      }

      const pA = fromNode.pos.clone();
      const pB = toNode.pos.clone();
      pA.x += w.offsetX * 0.4;
      pA.z += w.offsetZ * 0.4;
      pB.x += w.offsetX * 0.4;
      pB.z += w.offsetZ * 0.4;

      const dist = Math.max(0.1, pA.distanceTo(pB));
      w.progress += (w.speed * dt) / dist;

      if (w.progress >= 1) {
        w.segmentIndex++;
        w.progress = 0;
        if (w.segmentIndex >= w.path.length - 1) {
          this._pickNextTrip(w);
          continue;
        }
      }

      const pos = pA.lerp(pB, w.progress);
      w.chibi.root.position.set(pos.x, 0.22, pos.z);
      w.chibi.root.lookAt(pB.x, 0.22, pB.z);
      w.walkPhase += dt * 9.5;
      animateChibiWalk(w.chibi, w.walkPhase);
    }
  }
}
