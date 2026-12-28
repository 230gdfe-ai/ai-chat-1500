import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createSnowflakeTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // Soft outer glow
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.7, 'rgba(224, 242, 254, 0.32)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle 6-point crystal star in the center
  ctx.save();
  ctx.translate(half, half);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -17);
    ctx.moveTo(0, -10);
    ctx.lineTo(-4, -13);
    ctx.moveTo(0, -10);
    ctx.lineTo(4, -13);
    ctx.stroke();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export default function SnowBackground3D({ theme }) {
  const containerRef = useRef(null);
  const themeRefs = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      return undefined;
    }

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 400;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'jivo-snow-canvas';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 40);
    camera.position.set(0, 0.85, 7.2);
    camera.lookAt(0, -0.45, 0);

    // Lighting for sculpted 3D snowdrifts
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(3.5, 6.5, 5.0);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-4.0, 2.5, -3.0);
    scene.add(rimLight);

    // 3D Snowdrift terrain mesh at the bottom
    const terrainWidth = 12.5;
    const terrainDepth = 7.2;
    const segX = 48;
    const segZ = 22;
    const cols = segX + 1;
    const rows = segZ + 1;
    const terrainYBase = -2.65;
    const terrainZCenter = -0.6;

    const driftGeo = new THREE.PlaneGeometry(terrainWidth, terrainDepth, segX, segZ);
    driftGeo.rotateX(-Math.PI / 2);

    const baseHeights = new Float32Array(cols * rows);
    const accumHeights = new Float32Array(cols * rows);
    const posAttr = driftGeo.attributes.position;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const x = posAttr.getX(idx);
        const z = posAttr.getZ(idx);

        // Organic initial low snow mounds (slightly higher toward edges & back)
        const wave1 = Math.sin(x * 0.65 + 0.4) * 0.16;
        const wave2 = Math.cos(x * 1.15 - z * 0.55) * 0.1;
        const sideLift = Math.pow(Math.abs(x) / (terrainWidth * 0.5), 1.8) * 0.34;
        const backLift = Math.max(0, -z / (terrainDepth * 0.5)) * 0.28;
        const h = Math.max(0.05, 0.18 + wave1 + wave2 + sideLift + backLift);

        baseHeights[idx] = h;
        accumHeights[idx] = 0;
        posAttr.setY(idx, h);
      }
    }
    driftGeo.computeVertexNormals();

    const driftMat = new THREE.MeshStandardMaterial({
      color: 0xe2eefc,
      roughness: 0.86,
      metalness: 0.04,
    });

    const driftMesh = new THREE.Mesh(driftGeo, driftMat);
    driftMesh.position.set(0, terrainYBase, terrainZCenter);
    scene.add(driftMesh);

    // Falling 3D snowflakes
    const flakeCount = 240;
    const flakePositions = new Float32Array(flakeCount * 3);
    const flakeSpeeds = new Float32Array(flakeCount);
    const flakePhases = new Float32Array(flakeCount);
    const flakeSwayAmp = new Float32Array(flakeCount);

    const resetFlake = (i, randomY = false) => {
      flakePositions[i * 3] = (Math.random() - 0.5) * 10.6;
      flakePositions[i * 3 + 1] = randomY
        ? -2.0 + Math.random() * 6.5
        : 3.4 + Math.random() * 1.8;
      flakePositions[i * 3 + 2] = -3.4 + Math.random() * 5.6;
      flakeSpeeds[i] = 0.72 + Math.random() * 0.95;
      flakePhases[i] = Math.random() * Math.PI * 2;
      flakeSwayAmp[i] = 0.18 + Math.random() * 0.32;
    };

    for (let i = 0; i < flakeCount; i += 1) {
      resetFlake(i, true);
    }

    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3));

    const flakeTexture = createSnowflakeTexture();
    const flakeMat = new THREE.PointsMaterial({
      color: 0xf0f9ff,
      size: 0.34,
      map: flakeTexture,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const snowPoints = new THREE.Points(flakeGeo, flakeMat);
    scene.add(snowPoints);

    // Save references for reactive theme updates
    themeRefs.current = {
      driftMat,
      flakeMat,
      hemiLight,
      dirLight,
      rimLight,
    };

    const applyThemeColors = (currentTheme) => {
      if (currentTheme === 'light') {
        driftMat.color.setHex(0xffffff);
        flakeMat.color.setHex(0x60a5fa);
        flakeMat.opacity = 0.78;
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0x93c5fd);
        hemiLight.intensity = 1.15;
        dirLight.color.setHex(0xffffff);
        dirLight.intensity = 1.1;
        rimLight.color.setHex(0x60a5fa);
        rimLight.intensity = 0.85;
      } else {
        driftMat.color.setHex(0xdbeafe);
        flakeMat.color.setHex(0xf8fafc);
        flakeMat.opacity = 0.92;
        hemiLight.color.setHex(0xe0f2fe);
        hemiLight.groundColor.setHex(0x1e3a5f);
        hemiLight.intensity = 1.05;
        dirLight.color.setHex(0xf0f9ff);
        dirLight.intensity = 1.35;
        rimLight.color.setHex(0x60a5fa);
        rimLight.intensity = 0.7;
      }
    };

    applyThemeColors(theme);

    // Deposit snow onto nearest terrain vertices with soft radius
    const maxExtraHeight = 1.25;
    let terrainDirty = false;
    let frameCounter = 0;

    const depositSnow = (worldX, worldZ) => {
      const localX = worldX;
      const localZ = worldZ - terrainZCenter;
      const u = (localX + terrainWidth * 0.5) / terrainWidth;
      const v = (localZ + terrainDepth * 0.5) / terrainDepth;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;

      const centerC = Math.round(u * segX);
      const centerR = Math.round(v * segZ);
      const radius = 2;

      for (let dr = -radius; dr <= radius; dr += 1) {
        const r = centerR + dr;
        if (r < 0 || r >= rows) continue;
        for (let dc = -radius; dc <= radius; dc += 1) {
          const c = centerC + dc;
          if (c < 0 || c >= cols) continue;
          const distSq = dr * dr + dc * dc;
          if (distSq > radius * radius) continue;

          const idx = r * cols + c;
          const falloff = Math.exp(-distSq * 0.45);
          const nextAccum = Math.min(maxExtraHeight, accumHeights[idx] + 0.018 * falloff);
          if (nextAccum !== accumHeights[idx]) {
            accumHeights[idx] = nextAccum;
            posAttr.setY(idx, baseHeights[idx] + nextAccum);
            terrainDirty = true;
          }
        }
      }
    };

    const getSurfaceYAt = (worldX, worldZ) => {
      const u = THREE.MathUtils.clamp((worldX + terrainWidth * 0.5) / terrainWidth, 0, 1);
      const v = THREE.MathUtils.clamp(
        (worldZ - terrainZCenter + terrainDepth * 0.5) / terrainDepth,
        0,
        1
      );
      const c = Math.round(u * segX);
      const r = Math.round(v * segZ);
      const idx = r * cols + c;
      return terrainYBase + baseHeights[idx] + accumHeights[idx];
    };

    let lastTime = performance.now();
    let elapsed = 0;

    const animate = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      frameCounter += 1;

      const arr = flakeGeo.attributes.position.array;
      for (let i = 0; i < flakeCount; i += 1) {
        const i3 = i * 3;
        arr[i3 + 1] -= flakeSpeeds[i] * dt;
        arr[i3] += Math.sin(elapsed * 1.15 + flakePhases[i]) * flakeSwayAmp[i] * dt;
        arr[i3 + 2] += Math.cos(elapsed * 0.8 + flakePhases[i]) * 0.08 * dt;

        const surfaceY = getSurfaceYAt(arr[i3], arr[i3 + 2]);
        if (arr[i3 + 1] <= surfaceY) {
          depositSnow(arr[i3], arr[i3 + 2]);
          resetFlake(i, false);
        }
      }
      flakeGeo.attributes.position.needsUpdate = true;

      if (terrainDirty && frameCounter % 4 === 0) {
        posAttr.needsUpdate = true;
        driftGeo.computeVertexNormals();
        terrainDirty = false;
      }

      // Subtle breathing camera parallax for stronger 3D depth
      camera.position.x = Math.sin(elapsed * 0.25) * 0.22;
      camera.lookAt(0, -0.45, 0);

      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(animate);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = container.clientWidth || 380;
      const nextH = container.clientHeight || 400;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      renderer.setAnimationLoop(null);

      scene.remove(snowPoints);
      scene.remove(driftMesh);

      flakeGeo.dispose();
      flakeTexture.dispose();
      flakeMat.dispose();
      driftGeo.dispose();
      driftMat.dispose();

      renderer.dispose();
      renderer.forceContextLoss();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      themeRefs.current = null;
    };
  }, []);

  // React to light/dark theme switches without resetting accumulated snowdrifts
  useEffect(() => {
    const refs = themeRefs.current;
    if (!refs) return;
    if (theme === 'light') {
      refs.driftMat.color.setHex(0xffffff);
      refs.flakeMat.color.setHex(0x60a5fa);
      refs.flakeMat.opacity = 0.78;
      refs.hemiLight.color.setHex(0xffffff);
      refs.hemiLight.groundColor.setHex(0x93c5fd);
      refs.hemiLight.intensity = 1.15;
      refs.dirLight.color.setHex(0xffffff);
      refs.dirLight.intensity = 1.1;
      refs.rimLight.color.setHex(0x60a5fa);
      refs.rimLight.intensity = 0.85;
    } else {
      refs.driftMat.color.setHex(0xdbeafe);
      refs.flakeMat.color.setHex(0xf8fafc);
      refs.flakeMat.opacity = 0.92;
      refs.hemiLight.color.setHex(0xe0f2fe);
      refs.hemiLight.groundColor.setHex(0x1e3a5f);
      refs.hemiLight.intensity = 1.05;
      refs.dirLight.color.setHex(0xf0f9ff);
      refs.dirLight.intensity = 1.35;
      refs.rimLight.color.setHex(0x60a5fa);
      refs.rimLight.intensity = 0.7;
    }
  }, [theme]);

  return <div ref={containerRef} className="jivo-snow-bg" aria-hidden="true" />;
}
