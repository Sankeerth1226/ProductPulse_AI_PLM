// ProductPulse v3.1 — Enhanced Homepage 3D Holographic AI Data Core (Mounts ONLY on Dashboard)
window.PPHero3D = (function () {
  let animId = null;
  let renderer = null;
  let resizeHandler = null;
  let pointerHandler = null;
  let visHandler = null;

  function unmount() {
    if (animId) { cancelAnimationFrame(animId); animId = null; }
    if (resizeHandler) { window.removeEventListener('resize', resizeHandler); resizeHandler = null; }
    if (pointerHandler) { window.removeEventListener('pointermove', pointerHandler); pointerHandler = null; }
    if (visHandler) { document.removeEventListener('visibilitychange', visHandler); visHandler = null; }
    if (renderer) {
      try { renderer.dispose(); } catch (_) {}
      renderer = null;
    }
  }

  function mount(containerId) {
    unmount();
    const el = document.getElementById(containerId);
    if (!el || typeof THREE === 'undefined') return;
    el.innerHTML = '';

    const width = el.clientWidth || 460;
    const height = el.clientHeight || 310;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 6.2);

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(width, height);
      el.appendChild(renderer.domElement);
    } catch (_) {
      el.innerHTML = '<div class="flex items-center justify-center h-full text-xs text-cyan-300 font-mono-code">3D WebGL Core Ready</div>';
      return;
    }

    const group = new THREE.Group();
    scene.add(group);

    // 1. Inner Glowing Core Crystal
    const coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.92, 0),
      new THREE.MeshPhongMaterial({
        color: 0x00d9ff,
        emissive: 0x397bff,
        emissiveIntensity: 0.65,
        shininess: 120,
        transparent: true,
        opacity: 0.92
      })
    );
    group.add(coreMesh);

    // 2. Translucent Glass Outer Sphere Shell
    const glassShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 28, 28),
      new THREE.MeshPhongMaterial({
        color: 0x397bff,
        emissive: 0x0b1730,
        shininess: 130,
        transparent: true,
        opacity: 0.18
      })
    );
    group.add(glassShell);

    // 3. Holographic Wireframe Geodesic Cage
    const wireMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.62, 1),
      new THREE.MeshBasicMaterial({ color: 0x00d9ff, wireframe: true, transparent: true, opacity: 0.42 })
    );
    group.add(wireMesh);

    // 4. Three Rotating Transparent Holographic Rings
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.025, 16, 100),
      new THREE.MeshBasicMaterial({ color: 0x8057ff, transparent: true, opacity: 0.78 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    group.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.48, 0.016, 16, 100),
      new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.55 })
    );
    ring2.rotation.x = -Math.PI / 3.2;
    ring2.rotation.y = Math.PI / 5;
    group.add(ring2);

    const ring3 = new THREE.Mesh(
      new THREE.TorusGeometry(1.86, 0.014, 14, 80),
      new THREE.MeshBasicMaterial({ color: 0x397bff, transparent: true, opacity: 0.45 })
    );
    ring3.rotation.y = Math.PI / 2.4;
    group.add(ring3);

    // 5. 4 Orbital Lifecycle Data Nodes + Dynamic Connected Network Lines
    const nodeColors = [0x00d9ff, 0x397bff, 0x8057ff, 0xeaf6ff];
    const nodes = nodeColors.map((col, idx) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 16),
        new THREE.MeshBasicMaterial({ color: col })
      );
      m.userData = { angle: (idx * Math.PI) / 2 };
      group.add(m);
      return m;
    });

    const netPositions = new Float32Array(6 * 6); // 6 pairs connecting 4 nodes
    const netGeo = new THREE.BufferGeometry();
    netGeo.setAttribute('position', new THREE.BufferAttribute(netPositions, 3));
    const netLines = new THREE.LineSegments(
      netGeo,
      new THREE.LineBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.42 })
    );
    group.add(netLines);

    // 6. Subtle Animated Digital Floor Grid inside Hero Frame
    const floorGrid = new THREE.GridHelper(10, 14, 0x00d9ff, 0x162d57);
    floorGrid.position.y = -2.35;
    floorGrid.material.transparent = true;
    floorGrid.material.opacity = 0.28;
    scene.add(floorGrid);

    // 7. Ambient Hero Data Particles
    const pCount = 110;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 8.5;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x00d9ff, size: 0.048, transparent: true, opacity: 0.7 })
    );
    scene.add(particles);

    // Cyan & Violet Illumination
    const l1 = new THREE.PointLight(0x00d9ff, 2.5, 22);
    l1.position.set(4, 3, 5);
    scene.add(l1);
    const l2 = new THREE.PointLight(0x8057ff, 2.2, 22);
    l2.position.set(-4, -3, 3);
    scene.add(l2);
    scene.add(new THREE.AmbientLight(0xeaf6ff, 0.42));

    let targetX = 0, targetY = 0;
    pointerHandler = (e) => {
      targetX = ((e.clientX / window.innerWidth) - 0.5) * 0.5;
      targetY = ((e.clientY / window.innerHeight) - 0.5) * 0.35;
    };
    window.addEventListener('pointermove', pointerHandler, { passive: true });

    resizeHandler = () => {
      if (!el || !renderer) return;
      const w = el.clientWidth || 460;
      const h = el.clientHeight || 310;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', resizeHandler, { passive: true });

    visHandler = () => {
      if (!document.hidden && renderer && !animId) animate();
    };
    document.addEventListener('visibilitychange', visHandler);

    const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    let t = 0;
    function animate() {
      if (document.hidden || !renderer) { animId = null; return; }
      animId = requestAnimationFrame(animate);
      const reduced = document.body.classList.contains('reduced-motion');
      const speed = reduced ? 0.0008 : 0.0085;
      t += speed;
      coreMesh.rotation.y += speed * 1.45;
      coreMesh.rotation.x += speed * 0.72;
      wireMesh.rotation.y -= speed * 0.75;
      ring1.rotation.z += speed * 0.9;
      ring2.rotation.z -= speed * 0.65;
      ring3.rotation.x += speed * 0.5;
      particles.rotation.y += speed * 0.2;
      floorGrid.rotation.y += speed * 0.08;

      nodes.forEach((n, idx) => {
        const a = n.userData.angle + t * 1.15;
        n.position.set(Math.cos(a) * 2.15, Math.sin(a) * 0.9, Math.sin(a) * 1.55 * (idx % 2 === 0 ? 1 : -1));
      });
      for (let i = 0; i < pairs.length; i++) {
        const a = nodes[pairs[i][0]].position;
        const b = nodes[pairs[i][1]].position;
        const off = i * 6;
        netPositions[off] = a.x; netPositions[off + 1] = a.y; netPositions[off + 2] = a.z;
        netPositions[off + 3] = b.x; netPositions[off + 4] = b.y; netPositions[off + 5] = b.z;
      }
      netGeo.attributes.position.needsUpdate = true;

      group.rotation.y += (targetX - group.rotation.y) * 0.045;
      group.rotation.x += (targetY - group.rotation.x) * 0.045;
      renderer.render(scene, camera);
    }
    animate();
  }

  return { mount, unmount };
})();
