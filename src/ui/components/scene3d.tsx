import { useEffect, useRef } from "preact/hooks";

/** Fixed full-screen 3D scene. Scrolling the page flies the camera from the shoreline up the glowing path to the safe house.
 *  Lazy-loaded. No WebGL -> CSS sunset gradient (set on body). Reduced motion -> one still frame, no scroll flight. */
export function Scene3D() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop = () => {};
    let dead = false;
    (async () => {
      try {
        const probe = document.createElement("canvas");
        if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("no-webgl");
        const THREE = await import("three");
        if (dead) return;
        const el = host.current!;
        const reduce = () => document.documentElement.dataset.motion === "reduce";

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        el.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0xffb48a, 40, 100);
        const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);

        // ---------- terrain height function (shared by terrain, path, trees, house) ----------
        const hill = (x: number, z: number, cx: number, cz: number, r: number, a: number) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
        const H = (x: number, z: number) =>
          hill(x, z, 3, -9, 6, 5.4) + hill(x, z, -9, -6, 5, 2.8) + hill(x, z, 11, -3, 4, 1.8) + hill(x, z, -2, -19, 10, 3.4) + hill(x, z, -14, 2, 4, 1.2)
          + 0.95 - 0.011 * x * x - 0.24 * Math.max(z, 0);

        // ---------- sky ----------
        const sunDir = new THREE.Vector3(-0.45, 0.16, -1).normalize();
        const sky = new THREE.Mesh(
          new THREE.SphereGeometry(120, 32, 16),
          new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: { sunDir: { value: sunDir } },
            vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
            fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
              void main(){
                float h = vDir.y;
                vec3 horizon = vec3(1.0,0.71,0.54), mid = vec3(1.0,0.35,0.55), top = vec3(0.30,0.14,0.74);
                vec3 c = mix(horizon, mid, smoothstep(0.0,0.28,h));
                c = mix(c, top, smoothstep(0.22,0.85,h));
                float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
                c += vec3(1.0,0.78,0.35) * pow(sd, 18.0) * 0.55;
                c += vec3(1.0,0.95,0.7) * smoothstep(0.9982, 0.9994, sd) * 1.6;
                if (h < 0.0) c = horizon;
                gl_FragColor = vec4(c, 1.0);
              }`,
          }),
        );
        sky.renderOrder = -2; scene.add(sky);

        // ---------- water (wave shader) ----------
        const waterGeo = new THREE.PlaneGeometry(160, 160, 170, 170); waterGeo.rotateX(-Math.PI / 2);
        const waterMat = new THREE.ShaderMaterial({
          transparent: false,
          uniforms: { t: { value: 0 } },
          vertexShader: `uniform float t; varying vec3 vW;
            void main(){ vec3 p = position;
              p.y += sin(p.x*0.55 + t*1.1)*0.07 + sin(p.z*0.8 + t*1.45)*0.06 + sin((p.x+p.z)*1.7 + t*2.2)*0.025;
              vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: `uniform float t; varying vec3 vW;
            void main(){
              float d = smoothstep(2.0, 30.0, length(vW.xz - vec2(2.0,-6.0)));
              vec3 shallow = vec3(0.20,0.90,0.82), deep = vec3(0.10,0.34,0.88);
              vec3 c = mix(shallow, deep, d);
              float sp = pow(max(0.0, sin(vW.x*2.6 + t*1.1) * sin(vW.z*2.9 + t*1.4)), 14.0) * 0.55;
              float band = pow(max(0.0, sin(vW.z*0.9 - t*0.8 + sin(vW.x*0.4)*2.0)), 18.0) * 0.18;
              vec3 view = normalize(cameraPosition - vW);
              float f = pow(1.0 - clamp(view.y, 0.0, 1.0), 3.0);
              c = mix(c, vec3(1.0,0.66,0.52), f * 0.75) + sp + band;
              float fogF = smoothstep(26.0, 78.0, length(vW - cameraPosition));
              c = mix(c, vec3(1.0,0.71,0.54), fogF);
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        const water = new THREE.Mesh(waterGeo, waterMat); water.position.y = 0; scene.add(water);

        // ---------- land ----------
        const N = 140, SX = 64, SZ = 52;
        const tg = new THREE.PlaneGeometry(SX, SZ, N, N); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -14);
        const pos = tg.attributes.position!; const cols = new Float32Array(pos.count * 3);
        const cSand = new THREE.Color(0xffe27a), cMint = new THREE.Color(0x14f0b0), cLime = new THREE.Color(0x6ff03a), cSun = new THREE.Color(0xffe03a), cRock = new THREE.Color(0xff8a5b);
        const tmp = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i); const y = H(x, z); pos.setY(i, y);
          if (y < 0.2) tmp.copy(cSand); else if (y < 1.6) tmp.copy(cSand).lerp(cMint, (y - 0.2) / 1.4); else if (y < 3.8) tmp.copy(cMint).lerp(cLime, (y - 1.6) / 2.2); else tmp.copy(cLime).lerp(cSun, Math.min(1, (y - 3.8) / 2.4));
          if (y > 5.6) tmp.lerp(cRock, Math.min(0.28, (y - 5.6) / 4));
          cols.set([tmp.r, tmp.g, tmp.b], i * 3);
        }
        tg.setAttribute("color", new THREE.BufferAttribute(cols, 3)); tg.computeVertexNormals();
        const land = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 })); scene.add(land);

        // ---------- lights ----------
        scene.add(new THREE.HemisphereLight(0xfff4ee, 0x9ff5d8, 2.3));
        const sun = new THREE.DirectionalLight(0xfff6d8, 2.4); sun.position.set(-12, 20, 16); scene.add(sun);
        const rim = new THREE.DirectionalLight(0xff8fb0, 1.1); rim.position.set(14, 6, -10); scene.add(rim);

        // ---------- the glowing path (flat ribbon following the terrain) ----------
        const wp = [[-2.5, 4.5], [-4.2, 1.5], [-0.8, -0.8], [3.2, -2.6], [0.4, -5.2], [4.4, -6.8], [3.0, -9.0]].map(([x, z]) => new THREE.Vector3(x!, 0, z!));
        const curve = new THREE.CatmullRomCurve3(wp, false, "centripetal");
        const SEG = 220, ribbonPos: number[] = [], ribbonIdx: number[] = [], pathPts: { x: number; z: number }[] = [];
        for (let i = 0; i <= SEG; i++) {
          const u = i / SEG, p = curve.getPoint(u), tg2 = curve.getTangent(u);
          const nx = -tg2.z, nz = tg2.x, len = Math.hypot(nx, nz) || 1, w = 0.26;
          const lx = p.x + (nx / len) * w, lz = p.z + (nz / len) * w, rx = p.x - (nx / len) * w, rz = p.z - (nz / len) * w;
          ribbonPos.push(lx, Math.max(H(lx, lz), 0.1) + 0.06, lz, rx, Math.max(H(rx, rz), 0.1) + 0.06, rz);
          pathPts.push({ x: p.x, z: p.z });
          if (i < SEG) { const a = i * 2; ribbonIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(ribbonPos, 3)); rg.setIndex(ribbonIdx);
        const ribbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffd23c, side: THREE.DoubleSide, fog: false })); scene.add(ribbon);
        const glowRibbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        glowRibbon.scale.set(1.0, 1.0, 1.0); glowRibbon.position.y = 0.04; scene.add(glowRibbon);

        const pulses: import("three").Mesh[] = [];
        for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); scene.add(m); pulses.push(m); }
        const ptAt = (u0: number) => { const u = Math.min(0.999, Math.max(0, ((u0 % 1) + 1) % 1)); const p = curve.getPoint(u); return new THREE.Vector3(p.x, Math.max(H(p.x, p.z), 0.1) + 0.3, p.z); };

        // ---------- safe house + beacon ----------
        const sx = 3.0, sz = -9.0, sy = H(sx, sz);
        const std = (color: number, o: Record<string, unknown> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
        const house = new THREE.Group(); house.position.set(sx + 0.9, sy, sz - 0.3); house.rotation.y = -0.5; scene.add(house);
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.2), std(0xfff1c9)); body.position.y = 0.5;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.85, 4), std(0xff4d5e)); roof.rotation.y = Math.PI / 4; roof.position.y = 1.4;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.06), std(0x5b3df5)); door.position.set(0, 0.3, 0.62);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.06), new THREE.MeshBasicMaterial({ color: 0xffe27a, fog: false })); win.position.set(0.45, 0.62, 0.62);
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), std(0x5b3df5)); chim.position.set(-0.4, 1.7, 0);
        house.add(body, roof, door, win, chim);
        const tower = new THREE.Group(); tower.position.set(sx - 0.9, sy, sz - 0.2); scene.add(tower);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 16), std(0xffffff)); pole.position.y = 1.2;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.4, 16), std(0xff4d5e)); band.position.y = 1.4;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })); lamp.position.y = 2.6;
        tower.add(pole, band, lamp);
        const beams = new THREE.Group(); beams.position.set(0, 2.6, 0); tower.add(beams);
        for (const dir of [1, -1]) {
          const b = new THREE.Mesh(new THREE.ConeGeometry(1.1, 9, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
          b.rotation.z = Math.PI / 2 * dir; b.position.x = 4.5 * dir; beams.add(b);
        }
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.y = 2.6; tower.add(halo);

        // ---------- trees (instanced low-poly cones) ----------
        const TREES = 90; const treeM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 1.25, 7), new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), TREES);
        const palette = [0x0fa37f, 0x14c9a4, 0xff7a59, 0xffc93c, 0x7c4dff].map((c) => new THREE.Color(c));
        let n = 0; const dummy = new THREE.Object3D(); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let tries = 0; tries < 900 && n < TREES; tries++) {
          const x = -16 + rnd() * 32, z = -24 + rnd() * 29, y = H(x, z);
          if (y < 0.55 || Math.hypot(x - sx, z - sz) < 2.4) continue;
          if (pathPts.some((p) => Math.hypot(p.x - x, p.z - z) < 1.0)) continue;
          const s = 0.7 + rnd() * 0.9; dummy.position.set(x, y + 0.55 * s, z); dummy.scale.set(s, s * (0.9 + rnd() * 0.6), s); dummy.rotation.y = rnd() * 6; dummy.updateMatrix();
          treeM.setMatrixAt(n, dummy.matrix); treeM.setColorAt(n, palette[Math.floor(rnd() * palette.length)]!); n++;
        }
        treeM.count = n; scene.add(treeM);

        // ---------- clouds + fireflies ----------
        const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9e6, emissiveIntensity: 0.7, roughness: 1, fog: false });
        const clouds: import("three").Group[] = [];
        for (let i = 0; i < 7; i++) {
          const g = new THREE.Group();
          for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.9 + rnd() * 0.8, 18, 12), cloudMat); s.position.set(k * 1.1 - 1.6, rnd() * 0.4, rnd() * 0.6); s.scale.y = 0.62; g.add(s); }
          g.position.set(-30 + i * 9 + rnd() * 4, 10 + rnd() * 5, -22 - rnd() * 14); scene.add(g); clouds.push(g);
        }
        const FF = 60, ffGeo = new THREE.BufferGeometry(), ffBase: number[] = [];
        for (let i = 0; i < FF; i++) { const x = -8 + rnd() * 18, z = -14 + rnd() * 16; ffBase.push(x, H(x, z) + 0.6 + rnd() * 2.2, z); }
        ffGeo.setAttribute("position", new THREE.Float32BufferAttribute(ffBase.slice(), 3));
        const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: 0xfff3a0, size: 0.14, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(fireflies);

        // ---------- camera flight ----------
        const camPts = [[0.5, 2.3, 10.5], [-4.5, 3.4, 4.0], [-1.5, 5.4, -0.5], [7.0, 8.4, 0.5], [9.5, 10.2, 2.5]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!));
        const lookPts = [[1.0, 2.0, -6.0], [0.0, 2.5, -4.0], [2.0, 4.6, -6.5], [3.2, 6.2, -9.0], [3.4, 6.6, -9.2]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!));
        const camCurve = new THREE.CatmullRomCurve3(camPts, false, "catmullrom", 0.4), lookCurve = new THREE.CatmullRomCurve3(lookPts, false, "catmullrom", 0.4);
        let sTarget = 0, s = 0, px = 0, py = 0;
        const readScroll = () => { const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); sTarget = Math.min(1, Math.max(0, scrollY / max)); };
        const pointer = (e: PointerEvent) => { px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; };
        const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); readScroll(); };
        resize(); addEventListener("resize", resize); addEventListener("scroll", readScroll, { passive: true }); addEventListener("pointermove", pointer, { passive: true });

        const t0 = performance.now(); let raf = 0; const look = new THREE.Vector3();
        const frame = (now: number) => {
          const t = Math.max(0, (now - t0) / 1000), still = reduce();
          if (!still) s += (sTarget - s) * 0.06; else s = 0;
          camera.position.copy(camCurve.getPoint(s)); look.copy(lookCurve.getPoint(s));
          if (!still) { camera.position.x += px * 0.5; camera.position.y -= py * 0.3; }
          camera.lookAt(look);
          waterMat.uniforms.t!.value = still ? 0 : t;
          if (!still) {
            beams.rotation.y = t * 0.9; halo.scale.setScalar(1 + Math.sin(t * 2.2) * 0.12);
            pulses.forEach((m, i) => { const u = ((t * 0.07 + i / pulses.length) % 1); m.position.copy(ptAt(u)); m.scale.setScalar(0.8 + Math.sin(t * 5 + i) * 0.25); });
            clouds.forEach((c, i) => { c.position.x += 0.004 + i * 0.0006; if (c.position.x > 38) c.position.x = -38; });
            const fp = ffGeo.attributes.position!; for (let i = 0; i < FF; i++) { fp.setY(i, ffBase[i * 3 + 1]! + Math.sin(t * 0.8 + i) * 0.25); fp.setX(i, ffBase[i * 3]! + Math.cos(t * 0.5 + i * 2) * 0.3); } fp.needsUpdate = true;
          } else pulses.forEach((m, i) => m.position.copy(ptAt(i / pulses.length)));
          renderer.render(scene, camera);
          if (!still) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);

        stop = () => {
          cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("scroll", readScroll); removeEventListener("pointermove", pointer);
          scene.traverse((o) => { const m = o as import("three").Mesh; m.geometry?.dispose?.(); const mm = m.material as import("three").Material | undefined; mm?.dispose?.(); });
          renderer.dispose(); renderer.domElement.remove();
        };
      } catch { /* CSS gradient on <body> is the fallback */ }
    })();
    return () => { dead = true; stop(); };
  }, []);

  return <div class="scene3d" ref={host} aria-hidden="true" />;
}
