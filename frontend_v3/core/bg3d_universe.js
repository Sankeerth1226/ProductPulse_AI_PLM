// ProductPulse v3.1 — Deep Space AI Data Universe 3D Background Engine (Three.js)
window.PPUniverseBG = (function () {
  let renderer = null;
  let scene = null;
  let camera = null;
  let animId = null;
  let isMounted = false;
  let isPausedHidden = false;
  let currentRoute = '/';
  let targetMouseX = 0, targetMouseY = 0;

  // Scene layer groups for per-page intensity adaptation
  const layers = {
    particles: null,
    networkGroup: null,
    geoGroup: null,
    gridPlane: null,
    streamsGroup: null,
    pulseRing: null
  };

  // Reusable simulation arrays
  let nodeMeshes = [];
  let nodeVels = [];
  let edgePairs = [];
  let edgePositions = null;
  let edgeLineGeo = null;
  let pulseMeshes = [];
  let streamPositions = null;
  let streamGeo = null;
  let geoItems = [];
  let particleGeo = null;
  let particleBaseY = null;

  // Per-page 3D intensity & visual treatment profile (same palette, tailored intensity)
  const routeProfiles = {
    '/':             { pOp: 0.72, netOp: 0.34, geoOp: 0.42, gridOp: 0.16, streamOp: 0.30, speed: 1.00, streamDir: 1 },
    '/data-hub':     { pOp: 0.55, netOp: 0.22, geoOp: 0.26, gridOp: 0.12, streamOp: 0.62, speed: 1.15, streamDir: 1 },
    '/database':     { pOp: 0.45, netOp: 0.42, geoOp: 0.22, gridOp: 0.34, streamOp: 0.18, speed: 0.80, streamDir: 1 },
    '/data-manager': { pOp: 0.28, netOp: 0.10, geoOp: 0.10, gridOp: 0.18, streamOp: 0.08, speed: 0.45, streamDir: 1 },
    '/data-quality': { pOp: 0.40, netOp: 0.24, geoOp: 0.44, gridOp: 0.16, streamOp: 0.14, speed: 0.70, streamDir: 1 },
    '/analytics':    { pOp: 0.50, netOp: 0.38, geoOp: 0.28, gridOp: 0.36, streamOp: 0.24, speed: 0.85, streamDir: 1 },
    '/lifecycle':    { pOp: 0.48, netOp: 0.26, geoOp: 0.24, gridOp: 0.14, streamOp: 0.55, speed: 0.90, streamDir: 0 },
    '/vault':        { pOp: 0.42, netOp: 0.22, geoOp: 0.52, gridOp: 0.16, streamOp: 0.16, speed: 0.75, streamDir: 1 },
    '/ai-assistant': { pOp: 0.46, netOp: 0.50, geoOp: 0.20, gridOp: 0.10, streamOp: 0.22, speed: 0.85, streamDir: 1 },
    '/reports':      { pOp: 0.24, netOp: 0.08, geoOp: 0.08, gridOp: 0.22, streamOp: 0.06, speed: 0.40, streamDir: 1 },
    '/settings':     { pOp: 0.18, netOp: 0.05, geoOp: 0.05, gridOp: 0.08, streamOp: 0.04, speed: 0.25, streamDir: 1 }
  };

  let curProfile = { ...routeProfiles['/'] };
  let targetProfile = { ...routeProfiles['/'] };

  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(234, 246, 255, 1)');
    g.addColorStop(0.28, 'rgba(0, 217, 255, 0.75)');
    g.addColorStop(0.65, 'rgba(57, 123, 255, 0.22)');
    g.addColorStop(1, 'rgba(7, 17, 31, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function isMotionDisabled() {
    return document.body.classList.contains('reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches && !PPStore.state.settings.animations);
  }

  function init() {
    if (isMounted || typeof THREE === 'undefined') return;
    const canvas = document.getElementById('pp-universe-canvas');
    if (!canvas) return;

    const isLowPower = window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !isLowPower, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPower ? 1.25 : 1.75));
      renderer.setSize(window.innerWidth, window.innerHeight);
    } catch (_) {
      // Static CSS Deep Space fallback remains active
      return;
    }

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07111f, 0.024);

    camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 140);
    camera.position.set(0, 0.5, 22);

    const glowTex = makeGlowTexture();

    // Subtle volumetric lighting
    scene.add(new THREE.AmbientLight(0x8057ff, 0.32));
    const keyLight = new THREE.PointLight(0x00d9ff, 1.8, 60);
    keyLight.position.set(14, 10, 14);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x8057ff, 1.6, 60);
    rimLight.position.set(-16, -8, 10);
    scene.add(rimLight);

    // A. FLOATING 3D PARTICLES (Depth-layered)
    const pCount = isLowPower ? 140 : 320;
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    particleBaseY = new Float32Array(pCount);
    const palette = [
      new THREE.Color(0x00d9ff),
      new THREE.Color(0x397bff),
      new THREE.Color(0x8057ff),
      new THREE.Color(0xeaf6ff)
    ];
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 56;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 34;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 36 - 6;
      particleBaseY[i] = pPos[i * 3 + 1];
      const c = palette[i % palette.length];
      pCol[i * 3] = c.r;
      pCol[i * 3 + 1] = c.g;
      pCol[i * 3 + 2] = c.b;
    }
    particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const particleMat = new THREE.PointsMaterial({
      size: isLowPower ? 0.42 : 0.52,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: curProfile.pOp,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    layers.particles = new THREE.Points(particleGeo, particleMat);
    scene.add(layers.particles);

    // B. CONNECTED DIGITAL DATA NETWORK + LIGHT PULSES
    layers.networkGroup = new THREE.Group();
    const nodeCount = isLowPower ? 18 : 34;
    const sharedNodeGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const sharedNodeMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.72 });
    nodeMeshes = [];
    nodeVels = [];
    for (let i = 0; i < nodeCount; i++) {
      const m = new THREE.Mesh(sharedNodeGeo, sharedNodeMat);
      // Keep nodes distributed across background depth
      m.position.set(
        (Math.random() - 0.5) * 38,
        (Math.random() - 0.5) * 22,
        -4 - Math.random() * 18
      );
      layers.networkGroup.add(m);
      nodeMeshes.push(m);
      nodeVels.push({
        x: (Math.random() - 0.5) * 0.012,
        y: (Math.random() - 0.5) * 0.010,
        z: (Math.random() - 0.5) * 0.008
      });
    }

    // Precompute stable nearest-neighbor pairs for lightweight O(E) line updates
    edgePairs = [];
    for (let i = 0; i < nodeCount; i++) {
      let links = 0;
      for (let j = i + 1; j < nodeCount && links < 3; j++) {
        if (nodeMeshes[i].position.distanceTo(nodeMeshes[j].position) < 11.5) {
          edgePairs.push([i, j]);
          links++;
        }
      }
    }
    edgePositions = new Float32Array(edgePairs.length * 6);
    edgeLineGeo = new THREE.BufferGeometry();
    edgeLineGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x397bff, transparent: true, opacity: curProfile.netOp });
    const edgeLines = new THREE.LineSegments(edgeLineGeo, edgeMat);
    layers.networkGroup.add(edgeLines);
    layers.networkGroup.userData.edgeMat = edgeMat;
    layers.networkGroup.userData.nodeMat = sharedNodeMat;

    // Travelling light pulses along network connections
    const pulseCount = Math.min(isLowPower ? 6 : 14, edgePairs.length);
    const pulseGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.88 });
    pulseMeshes = [];
    for (let i = 0; i < pulseCount; i++) {
      const pm = new THREE.Mesh(pulseGeo, pulseMat);
      pm.userData = { edgeIdx: i % edgePairs.length, t: Math.random(), speed: 0.004 + Math.random() * 0.005 };
      layers.networkGroup.add(pm);
      pulseMeshes.push(pm);
    }
    scene.add(layers.networkGroup);

    // C. 3D GEOMETRIC STRUCTURES (Glass spheres, wireframe cubes, holographic rings)
    layers.geoGroup = new THREE.Group();
    const wireCubeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 2.6, 2.6));
    const wireMatCyan = new THREE.LineBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.28 });
    const wireMatViolet = new THREE.LineBasicMaterial({ color: 0x8057ff, transparent: true, opacity: 0.28 });
    const glassMat = new THREE.MeshPhongMaterial({
      color: 0x397bff,
      emissive: 0x0b1730,
      shininess: 110,
      transparent: true,
      opacity: 0.14
    });

    const placements = [
      { type: 'cube', pos: [-16, 7, -10], scale: 1.1 },
      { type: 'sphere', pos: [17, -6, -12], scale: 1.4 },
      { type: 'ring', pos: [15, 8, -14], scale: 1.2 },
      { type: 'cube', pos: [-14, -8, -13], scale: 0.9 },
      { type: 'octa', pos: [0, 10, -18], scale: 1.3 }
    ];
    geoItems = [];
    placements.forEach((p, idx) => {
      let obj;
      if (p.type === 'cube') {
        obj = new THREE.LineSegments(wireCubeGeo, idx % 2 === 0 ? wireMatCyan : wireMatViolet);
      } else if (p.type === 'sphere') {
        obj = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 20), glassMat);
      } else if (p.type === 'ring') {
        obj = new THREE.Mesh(
          new THREE.TorusGeometry(2.3, 0.035, 12, 64),
          new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.30 })
        );
      } else {
        obj = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(2.0, 0)), wireMatViolet);
      }
      obj.position.set(p.pos[0], p.pos[1], p.pos[2]);
      obj.scale.setScalar(p.scale);
      obj.userData = { rx: 0.002 + idx * 0.0005, ry: 0.003 + idx * 0.0004, baseY: p.pos[1], phase: idx * 1.4 };
      layers.geoGroup.add(obj);
      geoItems.push(obj);
    });
    scene.add(layers.geoGroup);

    // D. SUBTLE PERSPECTIVE DIGITAL GRID
    const gridHelper = new THREE.GridHelper(70, 28, 0x00d9ff, 0x162d57);
    gridHelper.position.set(0, -10.5, -10);
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = curProfile.gridOp;
    layers.gridPlane = gridHelper;
    scene.add(gridHelper);

    // E. DATA-FLOW STREAMS & OCCASIONAL ENERGY PULSE RING
    const streamCount = isLowPower ? 36 : 80;
    streamPositions = new Float32Array(streamCount * 3);
    for (let i = 0; i < streamCount; i++) {
      streamPositions[i * 3] = (Math.random() - 0.5) * 44;
      streamPositions[i * 3 + 1] = (Math.random() - 0.5) * 26;
      streamPositions[i * 3 + 2] = -5 - Math.random() * 14;
    }
    streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPositions, 3));
    const streamMat = new THREE.PointsMaterial({
      size: 0.36,
      map: glowTex,
      color: 0x00d9ff,
      transparent: true,
      opacity: curProfile.streamOp,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    layers.streamsGroup = new THREE.Points(streamGeo, streamMat);
    scene.add(layers.streamsGroup);

    const pulseRingGeo = new THREE.RingGeometry(1.2, 1.32, 64);
    const pulseRingMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.0 });
    layers.pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
    layers.pulseRing.position.set(0, 0, -16);
    scene.add(layers.pulseRing);

    // Pointer parallax & subtle cursor glow
    const cursorGlow = document.getElementById('bg-cursor-glow');
    window.addEventListener('pointermove', (e) => {
      targetMouseX = ((e.clientX / window.innerWidth) - 0.5) * 2.2;
      targetMouseY = -((e.clientY / window.innerHeight) - 0.5) * 1.4;
      if (cursorGlow && !isMotionDisabled()) {
        cursorGlow.style.transform = `translate3d(${e.clientX - 240}px, ${e.clientY - 240}px, 0)`;
      }
    }, { passive: true });

    window.addEventListener('resize', () => {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }, { passive: true });

    // Pause automatically when browser tab is hidden
    document.addEventListener('visibilitychange', () => {
      isPausedHidden = document.hidden;
      if (!isPausedHidden && isMounted && !animId) loop();
    });

    isMounted = true;
    loop();
  }

  let clock = 0;
  function loop() {
    if (!isMounted || isPausedHidden) { animId = null; return; }
    animId = requestAnimationFrame(loop);

    const disabled = isMotionDisabled();
    // Smoothly interpolate route profile intensities
    const lerpK = 0.05;
    curProfile.pOp += (targetProfile.pOp - curProfile.pOp) * lerpK;
    curProfile.netOp += (targetProfile.netOp - curProfile.netOp) * lerpK;
    curProfile.geoOp += (targetProfile.geoOp - curProfile.geoOp) * lerpK;
    curProfile.gridOp += (targetProfile.gridOp - curProfile.gridOp) * lerpK;
    curProfile.streamOp += (targetProfile.streamOp - curProfile.streamOp) * lerpK;
    curProfile.speed += (targetProfile.speed - curProfile.speed) * lerpK;

    if (layers.particles) layers.particles.material.opacity = curProfile.pOp;
    if (layers.networkGroup) {
      layers.networkGroup.userData.edgeMat.opacity = curProfile.netOp;
      layers.networkGroup.userData.nodeMat.opacity = Math.min(0.8, curProfile.netOp * 2.1);
    }
    if (layers.geoGroup) {
      layers.geoGroup.visible = curProfile.geoOp > 0.03;
      layers.geoGroup.children.forEach(ch => {
        if (ch.material) ch.material.opacity = curProfile.geoOp * 0.65;
      });
    }
    if (layers.gridPlane) layers.gridPlane.material.opacity = curProfile.gridOp;
    if (layers.streamsGroup) layers.streamsGroup.material.opacity = curProfile.streamOp;

    if (!disabled) {
      const modeMult = document.body.getAttribute("data-motion") === "balanced" ? 0.42 : 1.0;
      clock += 0.012 * curProfile.speed * modeMult;

      // Subtle camera parallax + breathing
      camera.position.x += (targetMouseX - camera.position.x) * 0.03;
      camera.position.y += (0.5 + targetMouseY - camera.position.y) * 0.03;
      camera.lookAt(0, 0, -8);

      // Float particles
      const pAttr = particleGeo.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        pAttr.array[i * 3 + 1] = particleBaseY[i] + Math.sin(clock * 0.8 + i * 0.37) * 0.45;
      }
      pAttr.needsUpdate = true;
      layers.particles.rotation.y += 0.00035 * curProfile.speed;

      // Drift network nodes & update edges
      for (let i = 0; i < nodeMeshes.length; i++) {
        const m = nodeMeshes[i];
        const v = nodeVels[i];
        m.position.x += v.x * curProfile.speed;
        m.position.y += v.y * curProfile.speed;
        if (Math.abs(m.position.x) > 20) v.x *= -1;
        if (Math.abs(m.position.y) > 12) v.y *= -1;
      }
      for (let e = 0; e < edgePairs.length; e++) {
        const a = nodeMeshes[edgePairs[e][0]].position;
        const b = nodeMeshes[edgePairs[e][1]].position;
        const off = e * 6;
        edgePositions[off] = a.x; edgePositions[off + 1] = a.y; edgePositions[off + 2] = a.z;
        edgePositions[off + 3] = b.x; edgePositions[off + 4] = b.y; edgePositions[off + 5] = b.z;
      }
      edgeLineGeo.attributes.position.needsUpdate = true;

      // Travel pulses along network lines
      for (let i = 0; i < pulseMeshes.length; i++) {
        const pm = pulseMeshes[i];
        pm.userData.t += pm.userData.speed * curProfile.speed;
        if (pm.userData.t > 1) {
          pm.userData.t = 0;
          pm.userData.edgeIdx = (pm.userData.edgeIdx + 1) % edgePairs.length;
        }
        const pair = edgePairs[pm.userData.edgeIdx];
        if (pair) {
          const a = nodeMeshes[pair[0]].position;
          const b = nodeMeshes[pair[1]].position;
          pm.position.lerpVectors(a, b, pm.userData.t);
        }
      }

      // Rotate geometric structures gently
      for (let i = 0; i < geoItems.length; i++) {
        const g = geoItems[i];
        g.rotation.x += g.userData.rx * curProfile.speed;
        g.rotation.y += g.userData.ry * curProfile.speed;
        g.position.y = g.userData.baseY + Math.sin(clock * 0.7 + g.userData.phase) * 0.55;
      }

      // Data-flow streams (upward on Data Hub, horizontal timeline trails on Lifecycle)
      const sAttr = streamGeo.attributes.position;
      const horizontal = targetProfile.streamDir === 0;
      for (let i = 0; i < sAttr.count; i++) {
        if (horizontal) {
          sAttr.array[i * 3] += 0.055 * curProfile.speed;
          if (sAttr.array[i * 3] > 22) sAttr.array[i * 3] = -22;
        } else {
          sAttr.array[i * 3 + 1] += 0.045 * curProfile.speed;
          if (sAttr.array[i * 3 + 1] > 14) sAttr.array[i * 3 + 1] = -14;
        }
      }
      sAttr.needsUpdate = true;

      // Soft periodic energy pulse ring
      const pulsePhase = (clock * 0.16) % 1;
      const scale = 1 + pulsePhase * 12;
      layers.pulseRing.scale.setScalar(scale);
      layers.pulseRing.material.opacity = Math.sin(pulsePhase * Math.PI) * 0.12 * curProfile.netOp * 2.5;
    }

    renderer.render(scene, camera);
  }

  function setRoute(path) {
    currentRoute = path || '/';
    targetProfile = routeProfiles[currentRoute] || routeProfiles['/'];
  }

  return { init, setRoute };
})();
