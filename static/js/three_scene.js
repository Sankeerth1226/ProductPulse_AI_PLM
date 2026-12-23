/**
 * ProductPulse Three.js 3D Engine
 * 1) Full-viewport animated particle starfield
 * 2) Hero 3D Product Lifecycle Core + floating geometric data objects + orbiting stage nodes
 */
(function () {
  if (typeof THREE === "undefined") return;

  // --- 1. Background WebGL Particle Starfield ---
  const bgCanvas = document.getElementById("bg-particles-canvas");
  if (bgCanvas) {
    const bgScene = new THREE.Scene();
    const bgCam = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    bgCam.position.z = 42;

    const bgRenderer = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: true, antialias: true });
    bgRenderer.setSize(window.innerWidth, window.innerHeight);
    bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const particleCount = 900;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color(0x00f5ff),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0x8b5cf6),
      new THREE.Color(0xa855f7),
    ];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 120;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const pMat = new THREE.PointsMaterial({
      size: 0.32,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    const starField = new THREE.Points(pGeo, pMat);
    bgScene.add(starField);

    let mouseX = 0;
    let mouseY = 0;
    window.addEventListener("mousemove", (e) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    });

    function animateBg() {
      requestAnimationFrame(animateBg);
      starField.rotation.y += 0.00055;
      starField.rotation.x += 0.00025;
      bgCam.position.x += (mouseX * 3.5 - bgCam.position.x) * 0.03;
      bgCam.position.y += (-mouseY * 2.5 - bgCam.position.y) * 0.03;
      bgCam.lookAt(bgScene.position);
      bgRenderer.render(bgScene, bgCam);
    }
    animateBg();

    window.addEventListener("resize", () => {
      bgCam.aspect = window.innerWidth / window.innerHeight;
      bgCam.updateProjectionMatrix();
      bgRenderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // --- 2. Hero 3D Product Lifecycle Model + Floating Data Objects ---
  const heroCanvas = document.getElementById("hero-3d-canvas");
  if (heroCanvas) {
    const container = heroCanvas.parentElement;
    const width = container.clientWidth || 520;
    const height = container.clientHeight || 410;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.5, 9.2);

    const renderer = new THREE.WebGLRenderer({ canvas: heroCanvas, alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Lighting
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const cyanLight = new THREE.PointLight(0x00f5ff, 2.2, 25);
    cyanLight.position.set(5, 5, 6);
    scene.add(cyanLight);
    const violetLight = new THREE.PointLight(0xa855f7, 2.0, 25);
    violetLight.position.set(-5, -4, 5);
    scene.add(violetLight);

    // Central Rotating 3D Product Core
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const outerGeo = new THREE.IcosahedronGeometry(1.85, 1);
    const outerWire = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({ color: 0x00f5ff, wireframe: true, transparent: true, opacity: 0.65 })
    );
    coreGroup.add(outerWire);

    const innerGeo = new THREE.OctahedronGeometry(1.12, 0);
    const innerCore = new THREE.Mesh(
      innerGeo,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.75,
        metalness: 0.65,
        roughness: 0.2,
      })
    );
    coreGroup.add(innerCore);

    // Tilted Orbital Rings
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.75, 0.032, 16, 90),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    ring1.rotation.y = 0.3;
    coreGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.25, 0.025, 16, 90),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.62 })
    );
    ring2.rotation.x = -Math.PI / 3.2;
    ring2.rotation.z = 0.5;
    coreGroup.add(ring2);

    // 4 Orbiting Lifecycle Stage Nodes (Intro, Growth, Maturity, Decline)
    const stageColors = [0x00f5ff, 0x10b981, 0x8b5cf6, 0xf43f5e];
    const stageNodes = stageColors.map((hex, i) => {
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 20, 20),
        new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.8 })
      );
      node.userData = { angle: (i * Math.PI) / 2, radius: 2.75 + (i % 2) * 0.5, speed: 0.011 + i * 0.002 };
      scene.add(node);
      return node;
    });

    // Floating Geometric Data Objects
    const floaters = [];
    const floaterGeos = [
      new THREE.BoxGeometry(0.36, 0.36, 0.36),
      new THREE.TetrahedronGeometry(0.3),
      new THREE.OctahedronGeometry(0.28),
    ];
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(
        floaterGeos[i % floaterGeos.length],
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x00f5ff : 0xa855f7,
          wireframe: true,
          transparent: true,
          opacity: 0.55,
        })
      );
      mesh.position.set(
        (Math.random() - 0.5) * 8.2,
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 3.5 - 1.0
      );
      mesh.userData = {
        baseY: mesh.position.y,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: 0.008 + Math.random() * 0.014,
      };
      scene.add(mesh);
      floaters.push(mesh);
    }

    // Pulse boost hook triggered when Python analytics computes
    let speedBoost = 1.0;
    window.trigger3DPulse = function () {
      speedBoost = 4.2;
    };

    let targetRotX = 0;
    let targetRotY = 0;
    container.addEventListener("mousemove", (e) => {
      const rect = container.getBoundingClientRect();
      targetRotY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.9;
      targetRotX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.6;
    });

    const clock = new THREE.Clock();
    function animateHero() {
      requestAnimationFrame(animateHero);
      const t = clock.getElapsedTime();
      speedBoost += (1.0 - speedBoost) * 0.03;

      outerWire.rotation.y += 0.005 * speedBoost;
      outerWire.rotation.x += 0.0025 * speedBoost;
      innerCore.rotation.y -= 0.009 * speedBoost;
      innerCore.rotation.z += 0.006 * speedBoost;
      ring1.rotation.z += 0.006 * speedBoost;
      ring2.rotation.z -= 0.005 * speedBoost;

      coreGroup.rotation.y += (targetRotY - coreGroup.rotation.y) * 0.05;
      coreGroup.rotation.x += (targetRotX - coreGroup.rotation.x) * 0.05;

      stageNodes.forEach((n, idx) => {
        n.userData.angle += n.userData.speed * speedBoost;
        n.position.x = Math.cos(n.userData.angle) * n.userData.radius;
        n.position.z = Math.sin(n.userData.angle) * n.userData.radius * 0.7;
        n.position.y = Math.sin(n.userData.angle * 2 + idx) * 0.9;
      });

      floaters.forEach((f) => {
        f.rotation.x += f.userData.rotSpeed * speedBoost;
        f.rotation.y += f.userData.rotSpeed * speedBoost;
        f.position.y = f.userData.baseY + Math.sin(t * 1.3 + f.userData.phase) * 0.28;
      });

      renderer.render(scene, camera);
    }
    animateHero();

    window.addEventListener("resize", () => {
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 410;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
  }
})();
