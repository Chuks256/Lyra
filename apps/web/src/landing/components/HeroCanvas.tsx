import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { usePrefersReducedMotion } from '../hooks';

/**
 * Floating particle field around a central glowing orb.
 * Nodes orbit the center representing agents/models connecting to Lyra.
 */
export function HeroCanvas() {
  const mountRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const W = mount.clientWidth;
    const H = mount.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 100);
    camera.position.z = 5.5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    // ── Central orb ──────────────────────────────────────────────
    const orbGeo = new THREE.SphereGeometry(0.55, 48, 48);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    scene.add(orb);

    // Orb inner glow ring
    const ringGeo = new THREE.TorusGeometry(0.72, 0.012, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x0071e3, transparent: true, opacity: 0.5 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    scene.add(ring);

    const ring2Geo = new THREE.TorusGeometry(0.9, 0.007, 16, 100);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x0071e3, transparent: true, opacity: 0.2 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = Math.PI / 3;
    scene.add(ring2);

    // ── Orbiting nodes (agents/models) ───────────────────────────
    const NODE_COUNT = 6;
    const nodes: { mesh: THREE.Mesh; angle: number; radius: number; speed: number; y: number }[] = [];

    const nodeColors = [0x0071e3, 0x34c759, 0xff9f0a, 0xbf5af2, 0xff375f, 0x5ac8fa];

    for (let i = 0; i < NODE_COUNT; i++) {
      const geo = new THREE.SphereGeometry(0.07 + Math.random() * 0.05, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: nodeColors[i % nodeColors.length],
        roughness: 0.3,
        metalness: 0.1,
        emissive: nodeColors[i % nodeColors.length],
        emissiveIntensity: 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      nodes.push({
        mesh,
        angle: (i / NODE_COUNT) * Math.PI * 2,
        radius: 1.4 + Math.random() * 0.6,
        speed: 0.003 + Math.random() * 0.004,
        y: (Math.random() - 0.5) * 1.2,
      });
    }

    // ── Connection lines (nodes → orb) ───────────────────────────
    const lineMats = nodes.map(() =>
      new THREE.LineBasicMaterial({ color: 0x0071e3, transparent: true, opacity: 0.15 })
    );
    const lines = nodes.map((_, i) => {
      const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)];
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geo, lineMats[i]);
      scene.add(line);
      return { line, geo };
    });

    // ── Particle field ────────────────────────────────────────────
    const PARTICLE_COUNT = 320;
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pPositions[i * 3]     = (Math.random() - 0.5) * 10;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xaaaaaa, size: 0.025, transparent: true, opacity: 0.5 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // ── Lights ────────────────────────────────────────────────────
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const point = new THREE.PointLight(0x0071e3, 2.5, 8);
    point.position.set(2, 2, 3);
    scene.add(point);
    const point2 = new THREE.PointLight(0xffffff, 1.5, 6);
    point2.position.set(-2, -1, 2);
    scene.add(point2);

    // ── Mouse parallax ────────────────────────────────────────────
    let mouseX = 0, mouseY = 0;
    const onMouse = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMouse);

    // ── Resize ────────────────────────────────────────────────────
    const onResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ── Animation loop ────────────────────────────────────────────
    let frameId = 0;
    let t = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      t += reduced ? 0 : 0.008;

      // Orb breathe
      const breathe = 1 + Math.sin(t * 1.2) * 0.025;
      orb.scale.setScalar(breathe);

      // Rings rotate
      ring.rotation.z = t * 0.4;
      ring2.rotation.z = -t * 0.25;
      ring2.rotation.y = t * 0.15;

      // Nodes orbit
      nodes.forEach((n, i) => {
        n.angle += n.speed;
        n.mesh.position.set(
          Math.cos(n.angle) * n.radius,
          n.y + Math.sin(t * 0.5 + i) * 0.15,
          Math.sin(n.angle) * n.radius * 0.4,
        );

        // Update connection line
        const pts = [new THREE.Vector3(0, 0, 0), n.mesh.position.clone()];
        lines[i].geo.setFromPoints(pts);
        lines[i].geo.computeBoundingSphere();
      });

      // Particles slow drift
      particles.rotation.y = t * 0.015;
      particles.rotation.x = t * 0.008;

      // Camera mouse parallax
      camera.position.x += (mouseX * 0.4 - camera.position.x) * 0.05;
      camera.position.y += (mouseY * 0.3 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, [reduced]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        maxWidth: 560,
        height: 340,
        margin: '32px auto 0',
        borderRadius: 16,
        overflow: 'hidden',
        position: 'relative',
      }}
      aria-hidden
    />
  );
}
