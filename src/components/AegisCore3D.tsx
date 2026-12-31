import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const _targetVec = new THREE.Vector3(0, 0, 0);

function createBrushedMetalMaps(baseHex: string): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.22) * 8 + (Math.random() - 0.5) * 20;
    const alpha = 0.05 + Math.random() * 0.08;
    const tone = wave > 0 ? 255 : 0;
    cCtx.fillStyle = `rgba(${tone}, ${tone}, ${tone}, ${alpha})`;
    cCtx.fillRect(0, y, size, 1);

    const rVal = Math.max(24, Math.min(130, Math.round(58 + wave * 1.4)));
    rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
    rCtx.fillRect(0, y, size, 1);

    const bVal = Math.max(96, Math.min(164, Math.round(128 + wave * 1.1)));
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bCtx.fillRect(0, y, size, 1);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(4, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 1);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 1);

  return { colorMap, roughnessMap, bumpMap };
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(219, 234, 254, 0.92)');
  grad.addColorStop(0.22, 'rgba(59, 130, 246, 0.58)');
  grad.addColorStop(0.55, 'rgba(29, 78, 216, 0.16)');
  grad.addColorStop(1, 'rgba(7, 10, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Blue specular reflection pool beneath core
  const pool = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size * 0.44);
  pool.addColorStop(0, 'rgba(37, 99, 235, 0.34)');
  pool.addColorStop(0.35, 'rgba(29, 78, 216, 0.16)');
  pool.addColorStop(0.75, 'rgba(15, 23, 42, 0.08)');
  pool.addColorStop(1, 'rgba(7, 10, 16, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural tile seams faded toward edges
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let i = step; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Mask edges smoothly to transparent
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.48);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.65, 'rgba(255,255,255,0.65)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a precision CNC-machined gimbal ring with stepped chamfered profile using LatheGeometry.
 */
function createMachinedRingGeometry(
  innerRadius: number,
  outerRadius: number,
  halfHeight: number,
  bevel: number,
  radialSegments = 96,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerRadius + bevel, -halfHeight),
    new THREE.Vector2(outerRadius - bevel, -halfHeight),
    new THREE.Vector2(outerRadius, -halfHeight + bevel),
    new THREE.Vector2(outerRadius, -halfHeight * 0.25),
    new THREE.Vector2(outerRadius - bevel * 0.65, -halfHeight * 0.16),
    new THREE.Vector2(outerRadius - bevel * 0.65, halfHeight * 0.16),
    new THREE.Vector2(outerRadius, halfHeight * 0.25),
    new THREE.Vector2(outerRadius, halfHeight - bevel),
    new THREE.Vector2(outerRadius - bevel, halfHeight),
    new THREE.Vector2(innerRadius + bevel, halfHeight),
    new THREE.Vector2(innerRadius, halfHeight - bevel),
    new THREE.Vector2(innerRadius, -halfHeight + bevel),
    new THREE.Vector2(innerRadius + bevel, -halfHeight),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI / 2); // Align ring plane with XY so gimbal rotations read naturally
  geo.computeVertexNormals();
  return geo;
}

export function AegisCore3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 540;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.35, 1.35, 6.25);

    // Studio HDR-style procedural environment map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.035);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Cinematic warm/cool studio softbox lighting rig
    const hemiLight = new THREE.HemisphereLight(0xc7dcff, 0x0b1220, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 3.2);
    keyLight.position.set(4.8, 5.8, 4.6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const coolRim = new THREE.DirectionalLight(0x60a5fa, 2.5);
    coolRim.position.set(-4.8, 2.4, -3.8);
    scene.add(coolRim);

    const warmRim = new THREE.DirectionalLight(0xfde68a, 0.85);
    warmRim.position.set(3.8, -1.6, -3.4);
    scene.add(warmRim);

    const coreLight = new THREE.PointLight(0x3b82f6, 7.5, 9.5, 2);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xe0ecff, 5.2, 5.5, 2.2);
      topSoftbox.position.set(-2.4, 3.8, 3.5);
      topSoftbox.lookAt(0, 0, 0);
      scene.add(topSoftbox);

      const sideSoftbox = new THREE.RectAreaLight(0xfff3e0, 2.8, 3.2, 1.8);
      sideSoftbox.position.set(4.2, 1.2, 2.8);
      sideSoftbox.lookAt(0, 0, 0);
      scene.add(sideSoftbox);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const titaniumMaps = createBrushedMetalMaps('#b8c2ce');
    const obsidianMaps = createBrushedMetalMaps('#1c2432');
    for (const m of [titaniumMaps, obsidianMaps]) {
      m.colorMap.anisotropy = maxAniso;
      m.roughnessMap.anisotropy = maxAniso;
      m.bumpMap.anisotropy = maxAniso;
    }

    // Physical PBR Materials
    const brushedTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xd5dde8,
      map: titaniumMaps.colorMap,
      roughnessMap: titaniumMaps.roughnessMap,
      bumpMap: titaniumMaps.bumpMap,
      bumpScale: 0.008,
      metalness: 0.96,
      roughness: 0.2,
      anisotropy: 0.8,
      clearcoat: 0.25,
      clearcoatRoughness: 0.18,
    });

    const obsidianSteelMat = new THREE.MeshPhysicalMaterial({
      color: 0x171e2b,
      map: obsidianMaps.colorMap,
      roughnessMap: obsidianMaps.roughnessMap,
      bumpMap: obsidianMaps.bumpMap,
      bumpScale: 0.006,
      metalness: 0.88,
      roughness: 0.32,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
    });

    const mirrorChromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef2f7,
      metalness: 1.0,
      roughness: 0.09,
      clearcoat: 0.4,
    });

    const sapphireOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      metalness: 0.05,
      roughness: 0.05,
      flatShading: true,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.65 : 1,
      ior: 1.77,
      thickness: 1.8,
      attenuationColor: new THREE.Color(0x1d4ed8),
      attenuationDistance: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.48,
      depthWrite: false,
    });

    const sapphireInnerMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x2563eb,
      emissiveIntensity: 2.2,
      metalness: 0.2,
      roughness: 0.15,
      flatShading: true,
    });

    const disposables: Array<{ dispose: () => void }> = [
      envTarget,
      titaniumMaps.colorMap,
      titaniumMaps.roughnessMap,
      titaniumMaps.bumpMap,
      obsidianMaps.colorMap,
      obsidianMaps.roughnessMap,
      obsidianMaps.bumpMap,
      brushedTitaniumMat,
      obsidianSteelMat,
      mirrorChromeMat,
      sapphireOuterMat,
      sapphireInnerMat,
    ];

    // ─── Precision Nested Mechanical Gimbal Assembly ───
    const assembly = new THREE.Group();
    scene.add(assembly);

    const makeTrunnionPin = (length: number, radius: number) => {
      const group = new THREE.Group();
      const shaftGeo = new THREE.CylinderGeometry(radius, radius, length, 16);
      const collarGeo = new THREE.CylinderGeometry(radius * 1.9, radius * 1.9, length * 0.26, 20);
      const capGeo = new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, length * 0.14, 6);
      disposables.push(shaftGeo, collarGeo, capGeo);

      const shaft = new THREE.Mesh(shaftGeo, mirrorChromeMat);
      group.add(shaft);
      const collar = new THREE.Mesh(collarGeo, obsidianSteelMat);
      collar.position.y = 0;
      group.add(collar);
      const cap = new THREE.Mesh(capGeo, brushedTitaniumMat);
      cap.position.y = length * 0.42;
      group.add(cap);
      return group;
    };

    // 1. Equatorial Horizon Ring (Horizontal CNC machined cradle)
    const outerRingGroup = new THREE.Group();
    outerRingGroup.rotation.x = Math.PI / 2;
    const outerGeo = createMachinedRingGeometry(1.76, 1.96, 0.14, 0.025, 112);
    const outerMesh = new THREE.Mesh(outerGeo, brushedTitaniumMat);
    outerMesh.castShadow = !isSoftwareGl;
    outerRingGroup.add(outerMesh);
    disposables.push(outerGeo);

    const outerTrimGeo = new THREE.TorusGeometry(1.97, 0.012, 12, 112);
    const outerTrim = new THREE.Mesh(outerTrimGeo, mirrorChromeMat);
    outerRingGroup.add(outerTrim);
    disposables.push(outerTrimGeo);

    // 4 machined bolt bosses around outer equatorial ring
    const bossGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.19, 12);
    const bossInst = new THREE.InstancedMesh(bossGeo, obsidianSteelMat, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 1.86, Math.sin(a) * 1.86, 0.06);
      dummy.rotation.set(Math.PI / 2, 0, a);
      dummy.updateMatrix();
      bossInst.setMatrixAt(i, dummy.matrix);
    }
    bossInst.instanceMatrix.needsUpdate = true;
    bossInst.computeBoundingSphere();
    outerRingGroup.add(bossInst);
    disposables.push(bossGeo);
    assembly.add(outerRingGroup);

    // 2. Vertical Meridian Gimbal (Mounted inside Equatorial Ring via X-axis trunnions)
    const gimbalAGroup = new THREE.Group();
    const gimbalAGeo = createMachinedRingGeometry(1.48, 1.66, 0.13, 0.022, 104);
    const gimbalAMesh = new THREE.Mesh(gimbalAGeo, obsidianSteelMat);
    gimbalAMesh.castShadow = !isSoftwareGl;
    gimbalAGroup.add(gimbalAMesh);
    disposables.push(gimbalAGeo);

    const gimbalAChromeGeo = new THREE.TorusGeometry(1.67, 0.012, 12, 104);
    const gimbalAChrome = new THREE.Mesh(gimbalAChromeGeo, brushedTitaniumMat);
    gimbalAGroup.add(gimbalAChrome);
    disposables.push(gimbalAChromeGeo);

    // Pivot pins along X linking Outer -> Gimbal A
    for (const dir of [-1, 1]) {
      const pin = makeTrunnionPin(0.24, 0.036);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(dir * 1.71, 0, 0);
      gimbalAGroup.add(pin);
    }
    assembly.add(gimbalAGroup);

    // 3. Intermediate Titanium Gimbal (Nested inside Gimbal A via Y-axis trunnions)
    const gimbalBGroup = new THREE.Group();
    const gimbalBGeo = createMachinedRingGeometry(1.19, 1.36, 0.11, 0.02, 96);
    const gimbalBMesh = new THREE.Mesh(gimbalBGeo, brushedTitaniumMat);
    gimbalBMesh.castShadow = !isSoftwareGl;
    gimbalBGroup.add(gimbalBMesh);
    disposables.push(gimbalBGeo);

    for (const dir of [-1, 1]) {
      const pin = makeTrunnionPin(0.24, 0.032);
      pin.position.set(0, dir * 1.42, 0);
      gimbalBGroup.add(pin);
    }
    gimbalAGroup.add(gimbalBGroup);

    // 4. Inner Obsidian Guard Ring (Nested inside Gimbal B via X-axis trunnions)
    const gimbalCGroup = new THREE.Group();
    const gimbalCGeo = createMachinedRingGeometry(0.92, 1.06, 0.088, 0.016, 84);
    const gimbalCMesh = new THREE.Mesh(gimbalCGeo, obsidianSteelMat);
    gimbalCGroup.add(gimbalCMesh);
    disposables.push(gimbalCGeo);

    for (const dir of [-1, 1]) {
      const pin = makeTrunnionPin(0.22, 0.028);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(dir * 1.12, 0, 0);
      gimbalCGroup.add(pin);
    }
    gimbalBGroup.add(gimbalCGroup);

    // 5. Faceted Optical Sapphire Core + Inner Radiant Heart + Soft Halo Sprite
    const coreGroup = new THREE.Group();
    const outerCrystalGeo = new THREE.IcosahedronGeometry(0.6, 1);
    const outerCrystal = new THREE.Mesh(outerCrystalGeo, sapphireOuterMat);
    outerCrystal.renderOrder = 2;
    coreGroup.add(outerCrystal);
    disposables.push(outerCrystalGeo);

    const facetWireGeo = new THREE.EdgesGeometry(outerCrystalGeo, 12);
    const facetWireMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.36,
    });
    const facetWire = new THREE.LineSegments(facetWireGeo, facetWireMat);
    coreGroup.add(facetWire);
    disposables.push(facetWireGeo, facetWireMat);

    const innerCrystalGeo = new THREE.OctahedronGeometry(0.28, 1);
    const innerCrystal = new THREE.Mesh(innerCrystalGeo, sapphireInnerMat);
    coreGroup.add(innerCrystal);
    disposables.push(innerCrystalGeo);

    const glowTex = createGlowSpriteTexture();
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.85,
    });
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.scale.set(2.1, 2.1, 1);
    coreGroup.add(glowSprite);
    disposables.push(glowTex, glowMat);
    assembly.add(coreGroup);

    // Grounded architectural dark reflective floor disc catching cobalt reflection
    const floorTex = createStudioFloorTexture();
    const floorGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const floorMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const floorPlane = new THREE.Mesh(floorGeo, floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -2.28;
    scene.add(floorPlane);
    disposables.push(floorTex, floorGeo, floorMat);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth drag-to-orbit with scroll-friendly zoom disabled
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.target.copy(_targetVec);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();

      // Subtle weightless hover & coordinated horological gimbal kinematics
      assembly.position.y = Math.sin(elapsed * 0.75) * 0.085;
      assembly.rotation.y = elapsed * 0.14;

      gimbalAGroup.rotation.x = Math.sin(elapsed * 0.38) * 0.28 + 0.18;
      gimbalBGroup.rotation.y = elapsed * 0.32;
      gimbalCGroup.rotation.x = -elapsed * 0.45;

      coreGroup.rotation.y = -elapsed * 0.55;
      coreGroup.rotation.z = elapsed * 0.24;

      const pulse = 1 + Math.sin(elapsed * 1.9) * 0.06;
      glowSprite.scale.set(2.05 * pulse, 2.05 * pulse, 1);
      coreLight.intensity = 7.0 + Math.sin(elapsed * 1.9) * 0.9;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="relative w-full h-full min-h-[420px] flex items-center justify-center">
        <img
          src="/src/assets/images/devpost_thumbnail_1798723506732.jpg"
          alt="AegisFlow titanium and sapphire core"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover rounded-2xl"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[420px] lg:min-h-[580px]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D AegisFlow titanium and sapphire gyroscope core"
      />
    </div>
  );
}
