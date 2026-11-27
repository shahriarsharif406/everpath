import { useEffect, useRef } from "preact/hooks";

/** Fixed full-screen 3D scene: a rocky headland after the storm, dusk light breaking through clouds, a lantern-lit path
 *  winding up to a lighthouse (the "ever path" to safety). Procedural, no external assets, lazy-loaded.
 *  Scroll flies the camera toward the lighthouse. No WebGL -> CSS dusk gradient on <body>. Reduced motion -> one still frame. */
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
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        el.appendChild(renderer.domElement);

        const HORIZON = 0xe0a07a;
        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(HORIZON, 0.0125);
        const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
        const sunDir = new THREE.Vector3(-0.42, 0.11, -1).normalize();

        // ---------- noise + terrain height ----------
        const hash = (x: number, y: number) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
        const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
        const vnoise = (x: number, y: number) => {
          const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
          return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
        };
        const fbm = (x: number, y: number) => { let a = 0.5, s = 0, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; };
        const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, a: number) => a * Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
        const H = (x: number, z: number) => {
          const base = bump(x, z, 7, -16, 10, 11, 10.5) + bump(x, z, -3, -11, 8, 7, 4.2) + bump(x, z, 16, -9, 5, 6, 3.4) + bump(x, z, -9, -6, 2.6, 2.6, 2.8)
            + bump(x, z, -38, -48, 14, 10, 9) + bump(x, z, 44, -52, 16, 10, 12) + bump(x, z, 0, -74, 44, 10, 6.5);
          const rough = (fbm(x * 0.16 + 3, z * 0.16) - 0.5) * 3.4 * Math.min(1, base / 3) + (fbm(x * 0.8, z * 0.8) - 0.5) * 0.9 * Math.min(1, base / 2);
          return base + rough - 2.0 - 0.22 * Math.max(z + 2, 0);
        };

        // ---------- shared sky shader code ----------
        const NOISE_GLSL = `
          float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
          float fb(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }`;
        const SKY_GLSL = `
          uniform vec3 sunDir; uniform float t;
          vec3 skyBase(vec3 d){
            float h = max(d.y, 0.0);
            vec3 horizon = vec3(1.0,0.60,0.36), mid = vec3(0.62,0.44,0.58), top = vec3(0.06,0.14,0.30);
            vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.14, 0.85, h));
            float sd = max(dot(normalize(d), normalize(sunDir)), 0.0);
            c += vec3(1.0,0.5,0.18) * pow(sd, 6.0) * 0.55 + vec3(1.0,0.78,0.45) * pow(sd, 60.0) * 0.9 + vec3(1.0,0.95,0.8) * smoothstep(0.9992, 0.9998, sd) * 2.0;
            return c;
          }
          vec3 skyClouds(vec3 d){
            vec3 c = skyBase(d); float h = d.y; if (h < 0.0) return c;
            vec2 p = d.xz / (h + 0.22) * 1.5 + vec2(t * 0.012, 0.0);
            float dn = fb(p), dl = fb(p + normalize(sunDir.xz) * 0.22);
            float cover = smoothstep(0.44, 0.72, dn) * smoothstep(0.0, 0.10, h);
            float lit = clamp(0.5 + (dn - dl) * 4.0, 0.0, 1.0);
            float sd = max(dot(normalize(d), normalize(sunDir)), 0.0);
            vec3 dark = vec3(0.13,0.16,0.25), warm = vec3(1.0,0.60,0.34);
            vec3 cc = mix(dark, warm, lit * (0.45 + 0.55 * pow(sd, 1.5)));
            cc += vec3(1.0,0.7,0.4) * pow(sd, 12.0) * 0.35 * (1.0 - smoothstep(0.5,0.8,dn));
            return mix(c, cc, cover * 0.94);
          }`;
        const sky = new THREE.Mesh(
          new THREE.SphereGeometry(300, 40, 20),
          new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: sunDir }, t: { value: 0 } },
            vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
            fragmentShader: `varying vec3 vDir; ${NOISE_GLSL} ${SKY_GLSL} void main(){ gl_FragColor = vec4(skyClouds(normalize(vDir)), 1.0); }`,
          }),
        );
        sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
        const skyU = (sky.material as import("three").ShaderMaterial).uniforms;

        // ---------- terrain (smooth shaded, colour from slope + height) ----------
        const SX = 160, SZ = 120, NX = 240, NZ = 180;
        const tg = new THREE.PlaneGeometry(SX, SZ, NX, NZ); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -34);
        const pos = tg.attributes.position!;
        for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)));
        tg.computeVertexNormals();
        const nor = tg.attributes.normal!, cols = new Float32Array(pos.count * 3), tmp = new THREE.Color();
        const cRock = new THREE.Color(0x5d5852), cRock2 = new THREE.Color(0x7d7468), cGrass = new THREE.Color(0x3f5f2a), cGrass2 = new THREE.Color(0x6b8a38), cDry = new THREE.Color(0x9b8d52), cSand = new THREE.Color(0xc6b088), cWet = new THREE.Color(0x35383a);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nor.getY(i), n1 = fbm(x * 0.5, z * 0.5), n2 = fbm(x * 2.1 + 9, z * 2.1);
          tmp.copy(cGrass).lerp(cGrass2, n1).lerp(cDry, Math.max(0, n2 - 0.55) * 1.4);
          const rockAmt = Math.min(1, Math.max(0, (slope - 0.16) / 0.2));
          tmp.lerp(new THREE.Color().copy(cRock).lerp(cRock2, n2), rockAmt);
          if (y < 0.75) tmp.lerp(cSand, Math.max(0, 1 - slope * 5) * Math.min(1, (0.75 - y) / 0.5) * 0.9);
          if (y < 0.35) tmp.lerp(cWet, Math.min(1, (0.35 - y) / 0.5) * 0.8);
          tmp.multiplyScalar(0.86 + n2 * 0.28);
          cols.set([tmp.r, tmp.g, tmp.b], i * 3);
        }
        tg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
        scene.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 })));

        // ---------- sea ----------
        const FX0 = -80, FX1 = 80, FZ0 = -95, FZ1 = 25, FW = 320, FH = 240, fd = new Uint8Array(FW * FH * 4);
        for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
          const x = FX0 + (i / (FW - 1)) * (FX1 - FX0), z = FZ0 + (j / (FH - 1)) * (FZ1 - FZ0), h = H(x, z);
          const narrow = Math.exp(-((h - 0.05) ** 2) / 0.14), wide = Math.exp(-(Math.max(h, 0) ** 2) / 5 - (Math.min(h, 0) ** 2) / 9);
          const k = (j * FW + i) * 4; fd[k] = Math.min(255, narrow * 255); fd[k + 1] = Math.min(255, wide * 255); fd[k + 2] = 0; fd[k + 3] = 255;
        }
        const foamTex = new THREE.DataTexture(fd, FW, FH, THREE.RGBAFormat); foamTex.magFilter = THREE.LinearFilter; foamTex.minFilter = THREE.LinearFilter; foamTex.needsUpdate = true;
        const waterGeo = new THREE.PlaneGeometry(400, 400, 120, 120); waterGeo.rotateX(-Math.PI / 2); waterGeo.translate(0, 0, -60);
        const waterMat = new THREE.ShaderMaterial({
          uniforms: { t: { value: 0 }, sunDir: { value: sunDir }, foam: { value: foamTex }, fogC: { value: new THREE.Color(HORIZON) } },
          vertexShader: `uniform float t; varying vec3 vW;
            void main(){ vec3 p = position; p.y += sin(p.x*0.35 + t*0.9)*0.06 + sin(p.z*0.5 + t*1.2)*0.05;
              vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: `uniform float t; uniform vec3 sunDir; uniform sampler2D foam; uniform vec3 fogC; varying vec3 vW;
            ${NOISE_GLSL}
            vec3 skyLite(vec3 d){ float h = max(d.y, 0.0);
              vec3 horizon = vec3(1.0,0.60,0.36), mid = vec3(0.50,0.38,0.52), top = vec3(0.07,0.15,0.30);
              vec3 c = mix(horizon, mid, smoothstep(0.0, 0.3, h)); c = mix(c, top, smoothstep(0.2, 0.9, h));
              float sd = max(dot(normalize(d), normalize(sunDir)), 0.0); c += vec3(1.0,0.5,0.2) * pow(sd, 6.0) * 0.6; return c; }
            void main(){
              vec2 p = vW.xz;
              float dx = 0.0, dz = 0.0;
              dx += cos(p.x*0.9 + p.y*0.3 + t*1.1)*0.09; dz += cos(p.x*0.3 + p.y*0.9 + t*1.3)*0.09;
              dx += cos(p.x*2.2 - p.y*1.4 + t*1.9)*0.045; dz += cos(-p.x*1.4 + p.y*2.4 + t*1.7)*0.045;
              dx += (vn(p*3.1 + t*0.6) - 0.5)*0.10; dz += (vn(p*3.1 + 7.0 - t*0.5) - 0.5)*0.10;
              vec3 n = normalize(vec3(-dx, 1.0, -dz));
              vec3 v = normalize(cameraPosition - vW);
              float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
              vec3 r = reflect(-v, n); r.y = abs(r.y);
              vec3 refl = skyLite(r);
              vec2 uv = vec2((vW.x - (${FX0.toFixed(1)})) / ${(FX1 - FX0).toFixed(1)}, (vW.z - (${FZ0.toFixed(1)})) / ${(FZ1 - FZ0).toFixed(1)});
              vec4 m = texture2D(foam, uv);
              float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
              vec3 deep = vec3(0.015,0.12,0.17), shallow = vec3(0.10,0.40,0.42);
              vec3 body = mix(deep, shallow, m.g * inside);
              vec3 c = mix(body, refl, fres * 0.92);
              float sd = max(dot(r, normalize(sunDir)), 0.0);
              c += vec3(1.0,0.72,0.4) * (pow(sd, 260.0) * 7.0 + pow(sd, 36.0) * 0.45);
              float fm = m.r * inside * (0.55 + 0.45 * sin(t*1.3 + vn(p*0.8)*9.0)) * smoothstep(0.30, 0.70, vn(p*2.4 + t*0.15) + 0.25);
              c = mix(c, vec3(0.96,0.93,0.88), clamp(fm, 0.0, 1.0) * 0.85);
              float fogF = 1.0 - exp(-pow(length(vW - cameraPosition) * 0.0125, 2.0));
              c = mix(c, fogC, clamp(fogF, 0.0, 1.0));
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        scene.add(new THREE.Mesh(waterGeo, waterMat));

        // ---------- lights ----------
        scene.add(new THREE.HemisphereLight(0xffc99a, 0x3a4a52, 2.0));
        const sun = new THREE.DirectionalLight(0xffa860, 3.2); sun.position.copy(sunDir).multiplyScalar(60); scene.add(sun);
        const fill = new THREE.DirectionalLight(0x8fa8d8, 0.9); fill.position.set(18, 22, 14); scene.add(fill);

        // ---------- lighthouse + keeper's house ----------
        const LX = 7.6, LZ = -16.4, LY = H(LX, LZ);
        const std = (color: number, o: Record<string, unknown> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });
        const lh = new THREE.Group(); lh.position.set(LX, LY - 0.15, LZ); scene.add(lh);
        const TH = 5.4;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.86, TH, 32), std(0xf3efe6)); tower.position.y = TH / 2; lh.add(tower);
        for (const [y0, y1] of [[0.12, 0.34], [0.5, 0.72]] as const) {
          const r = (u: number) => 0.86 + (0.5 - 0.86) * u;
          const band = new THREE.Mesh(new THREE.CylinderGeometry(r(y1) + 0.012, r(y0) + 0.012, (y1 - y0) * TH, 32), std(0xc4262e)); band.position.y = ((y0 + y1) / 2) * TH; lh.add(band);
        }
        const gal = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.62, 0.16, 32), std(0x2a2d33)); gal.position.y = TH + 0.08; lh.add(gal);
        const rail = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.02, 8, 40), std(0x20232a)); rail.rotation.x = Math.PI / 2; rail.position.y = TH + 0.5; lh.add(rail);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.78, 24), new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false })); lantern.position.y = TH + 0.55; lh.add(lantern);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 24), std(0xa3232b)); roof.position.y = TH + 1.2; lh.add(roof);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), std(0x20232a)); finial.position.y = TH + 1.5; lh.add(finial);
        const keeper = new THREE.Group(); keeper.position.set(-1.7, 0.05, 0.9); keeper.rotation.y = 0.5; lh.add(keeper);
        const kb = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 1.1), std(0xf0e9da)); kb.position.y = 0.42; keeper.add(kb);
        const kr = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.6, 4), std(0x7d2a25)); kr.rotation.y = Math.PI / 4; kr.scale.set(1.0, 1, 0.68); kr.position.y = 1.15; keeper.add(kr);
        for (const wx of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.05), new THREE.MeshBasicMaterial({ color: 0xffcf7a, fog: false })); w.position.set(wx, 0.5, 0.56); keeper.add(w); }
        const lampPos = new THREE.Vector3(LX, LY - 0.15 + TH + 0.55, LZ);
        const beams = new THREE.Group(); beams.position.copy(lampPos); scene.add(beams);
        const beamMat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
          vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
          fragmentShader: "varying vec2 vUv; void main(){ float a = pow(clamp(vUv.y, 0.0, 1.0), 1.6) * 0.34; gl_FragColor = vec4(vec3(1.0,0.86,0.55) * a, a); }",
        });
        for (const dir of [1, -1]) { const g = new THREE.ConeGeometry(2.4, 30, 24, 1, true); g.translate(0, -15, 0); g.rotateZ((Math.PI / 2) * dir); beams.add(new THREE.Mesh(g, beamMat)); }
        const halo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffc977, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        halo.position.copy(lampPos); scene.add(halo);

        // ---------- the lantern-lit path up to the lighthouse ----------
        const toward = new THREE.Vector2(-0.55, 1).normalize(); let sx = LX, sz = LZ;
        for (let k = 0; k < 400 && H(sx, sz) > 0.7; k++) { sx += toward.x * 0.1; sz += toward.y * 0.1; }
        const wp: import("three").Vector3[] = [], NW = 8;
        for (let i = 0; i <= NW; i++) {
          const u = i / NW, bx = lerp(sx, LX - 1.2, u), bz = lerp(sz, LZ + 1.6, u), pxn = -toward.y, pzn = toward.x;
          const off = Math.sin(u * Math.PI * 2.6 + 0.4) * 2.0 * (1 - u * 0.5) * Math.sin(Math.min(1, u * 6) * Math.PI / 2);
          wp.push(new THREE.Vector3(bx + pxn * off, 0, bz + pzn * off));
        }
        const curve = new THREE.CatmullRomCurve3(wp, false, "centripetal");
        const SEG = 260, rp: number[] = [], ri: number[] = [];
        const yAt = (x: number, z: number) => Math.max(H(x, z), 0.25) + 0.07;
        for (let i = 0; i <= SEG; i++) {
          const u = i / SEG, p = curve.getPoint(u), tn = curve.getTangent(u), nx = -tn.z, nz = tn.x, len = Math.hypot(nx, nz) || 1, w = 0.2;
          const lx = p.x + (nx / len) * w, lz = p.z + (nz / len) * w, rx = p.x - (nx / len) * w, rz = p.z - (nz / len) * w;
          rp.push(lx, yAt(lx, lz), lz, rx, yAt(rx, rz), rz); if (i < SEG) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri);
        scene.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffbf5e, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
        const glow = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        glow.position.y = 0.05; glow.scale.set(1.02, 1, 1.02); scene.add(glow);
        const lanternDots: import("three").Mesh[] = [];
        for (let i = 1; i < 11; i++) { const p = curve.getPoint(i / 11), m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false })); m.position.set(p.x, yAt(p.x, p.z) + 0.35, p.z); scene.add(m); lanternDots.push(m);
          const g = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.position.copy(m.position); scene.add(g); }
        const pathPts: { x: number; z: number }[] = []; for (let i = 0; i <= 60; i++) { const p = curve.getPoint(i / 60); pathPts.push({ x: p.x, z: p.z }); }

        // ---------- pines, bushes, rocks (instanced) ----------
        let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), d = new THREE.Object3D();
        const NT = 140, pineA = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 1.5, 9), new THREE.MeshStandardMaterial({ roughness: 0.9 }), NT), pineB = new THREE.InstancedMesh(new THREE.ConeGeometry(0.4, 1.2, 9), new THREE.MeshStandardMaterial({ roughness: 0.9 }), NT);
        const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), NT);
        const greens = [0x1f3d28, 0x264a2e, 0x2e5230, 0x1b3524].map((c) => new THREE.Color(c)); let nt = 0;
        const okSpot = (x: number, z: number, minH: number, maxSlope = 0.35) => { const y = H(x, z); if (y < minH) return -1; const e = 0.5, sl = Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e); if (sl > maxSlope) return -1; if (Math.hypot(x - LX, z - LZ) < 3.2) return -1; if (pathPts.some((q) => Math.hypot(q.x - x, q.z - z) < 1.1)) return -1; return y; };
        for (let tr = 0; tr < 3000 && nt < NT; tr++) {
          const x = -18 + rnd() * 44, z = -34 + rnd() * 36, y = okSpot(x, z, 1.4, 0.42); if (y < 0) continue; if (fbm(x * 0.12, z * 0.12) < 0.45) continue;
          const s = 0.7 + rnd() * 0.9, rot = rnd() * 6;
          d.position.set(x, y + 0.35 * s, z); d.scale.set(s, s, s); d.rotation.set(0, rot, 0); d.updateMatrix(); trunk.setMatrixAt(nt, d.matrix);
          d.position.set(x, y + 1.25 * s, z); d.updateMatrix(); pineA.setMatrixAt(nt, d.matrix);
          d.position.set(x, y + 2.0 * s, z); d.scale.set(s * 0.8, s * 0.9, s * 0.8); d.updateMatrix(); pineB.setMatrixAt(nt, d.matrix);
          const c = greens[Math.floor(rnd() * greens.length)]!; pineA.setColorAt(nt, c); pineB.setColorAt(nt, c); nt++;
        }
        pineA.count = pineB.count = trunk.count = nt; scene.add(pineA, pineB, trunk);
        const NB = 90, bushG = new THREE.IcosahedronGeometry(0.5, 1), bush = new THREE.InstancedMesh(bushG, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), NB); let nb = 0;
        for (let tr = 0; tr < 2500 && nb < NB; tr++) {
          const x = -16 + rnd() * 40, z = -32 + rnd() * 34, y = okSpot(x, z, 1.0, 0.5); if (y < 0) continue;
          const s = 0.35 + rnd() * 0.7; d.position.set(x, y + 0.15 * s, z); d.scale.set(s * (1 + rnd() * 0.6), s * 0.7, s); d.rotation.set(0, rnd() * 6, 0); d.updateMatrix(); bush.setMatrixAt(nb, d.matrix);
          bush.setColorAt(nb, new THREE.Color().setHSL(0.22 + rnd() * 0.08, 0.35, 0.18 + rnd() * 0.1)); nb++;
        }
        bush.count = nb; scene.add(bush);
        const NR = 110, rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), NR); let nr = 0;
        for (let tr = 0; tr < 4000 && nr < NR; tr++) {
          const x = -22 + rnd() * 50, z = -36 + rnd() * 44, y = H(x, z); if (y < -0.1 || y > 3.2 || Math.hypot(x - LX, z - LZ) < 2.5) continue; if (pathPts.some((q) => Math.hypot(q.x - x, q.z - z) < 0.8)) continue;
          const s = 0.2 + rnd() * rnd() * 1.6; d.position.set(x, y + 0.1 * s, z); d.scale.set(s * (0.8 + rnd() * 0.8), s * 0.65, s); d.rotation.set(rnd(), rnd() * 6, rnd() * 0.4); d.updateMatrix(); rock.setMatrixAt(nr, d.matrix);
          rock.setColorAt(nr, new THREE.Color().setHSL(0.08, 0.06, 0.2 + rnd() * 0.16)); nr++;
        }
        rock.count = nr; scene.add(rock);

        // ---------- gulls: body, head, beak, tail, two-segment wings (arm + hand with dark tips) ----------
        const gullWhite = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8, side: THREE.DoubleSide });
        const gullGrey = new THREE.MeshStandardMaterial({ color: 0xa9b1ba, roughness: 0.85, side: THREE.DoubleSide });
        const gullTip = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.9, side: THREE.DoubleSide });
        const beakMat = new THREE.MeshStandardMaterial({ color: 0xf0b324, roughness: 0.6 });
        const tri = (pts: number[][]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setIndex(pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); g.computeVertexNormals(); return g; };
        // right wing in local space (x outward, z forward); the left wing is the mirror image
        const armGeo = tri([[0, 0, 0.16], [0.5, 0, 0.1], [0.5, 0, -0.14], [0, 0, -0.2]]);
        const handGeo = tri([[0, 0, 0.1], [0.62, 0, -0.18], [0.5, 0, -0.17], [0, 0, -0.14]]);
        const tipGeo = tri([[0.42, 0, -0.04], [0.8, 0, -0.26], [0.56, 0, -0.17]]);
        const makeWing = (side: number) => {
          const shoulder = new THREE.Group(), elbow = new THREE.Group(); elbow.position.x = 0.5 * side; shoulder.add(elbow);
          const arm = new THREE.Mesh(armGeo, gullWhite), hand = new THREE.Mesh(handGeo, gullGrey), tip = new THREE.Mesh(tipGeo, gullTip);
          if (side < 0) { arm.scale.x = hand.scale.x = tip.scale.x = -1; }
          shoulder.add(arm); hand.position.x = 0; elbow.add(hand, tip); hand.position.x = 0; tip.position.x = 0; return { shoulder, elbow };
        };
        const makeGull = () => {
          const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), gullWhite); body.scale.set(0.8, 0.75, 2.0); g.add(body);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), gullWhite); head.position.set(0, 0.04, 0.34); g.add(head);
          const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.17, 8), beakMat); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.02, 0.5); g.add(beak);
          const tail = new THREE.Mesh(tri([[-0.1, 0, -0.28], [0.1, 0, -0.28], [0.06, 0, -0.62], [-0.06, 0, -0.62]]), gullWhite); g.add(tail);
          const R = makeWing(1), L = makeWing(-1); R.shoulder.position.set(0.06, 0.05, 0.08); L.shoulder.position.set(-0.06, 0.05, 0.08); g.add(R.shoulder, L.shoulder);
          g.scale.setScalar(0.72); g.rotation.order = "YXZ"; scene.add(g); return { g, R, L };
        };
        const gulls = Array.from({ length: 5 }, (_, i) => ({ ...makeGull(), r: 5.5 + i * 1.9, h: 8 + (i % 3) * 1.7, ph: i * 1.3, sp: (0.14 + i * 0.025) * (i % 2 ? -1 : 1), flapRate: 4.2 + i * 0.35 }));
        const poseGull = (o: (typeof gulls)[number], t: number, i: number) => {
          const a = t * o.sp + o.ph, cx = LX, cz = LZ + 2, rx = o.r, rz = o.r * 0.8;
          o.g.position.set(cx + Math.cos(a) * rx, o.h + Math.sin(t * 0.6 + i) * 0.35, cz + Math.sin(a) * rz);
          const dir = Math.sign(o.sp) || 1, tx = -Math.sin(a) * rx * dir, tz = Math.cos(a) * rz * dir;
          o.g.rotation.y = Math.atan2(tx, tz); o.g.rotation.z = dir > 0 ? 0.3 : -0.3; o.g.rotation.x = 0.04 + Math.sin(t * 0.9 + i) * 0.04;
          const soar = Math.max(0, Math.sin(t * 0.35 + o.ph * 2)), amp = 0.12 + 0.5 * (1 - soar * 0.85), ph = t * o.flapRate + i;
          const f = Math.sin(ph) * amp, lag = Math.sin(ph - 0.9) * amp * 0.8;
          o.R.shoulder.rotation.z = 0.08 + f; o.L.shoulder.rotation.z = -(0.08 + f); o.R.elbow.rotation.z = lag * 0.9 + 0.18; o.L.elbow.rotation.z = -(lag * 0.9 + 0.18);
        };

        // ---------- camera flight ----------
        const camPts = [[-8.5, 3.0, 13.5], [-6, 3.6, 6], [-3, 5.8, -2], [2.5, 8.8, -9], [4.5, 10.6, -11.5]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!));
        const lookPts = [[4.2, 6.4, -14.5], [5.2, 7.2, -15], [6.4, 8.8, -15.8], [7.4, 11.4, -16.4], [7.6, 12.2, -16.4]].map(([x, y, z]) => new THREE.Vector3(x!, y!, z!));
        const camCurve = new THREE.CatmullRomCurve3(camPts, false, "catmullrom", 0.4), lookCurve = new THREE.CatmullRomCurve3(lookPts, false, "catmullrom", 0.4);
        let sTarget = 0, s = 0, px = 0, py = 0;
        const readScroll = () => { const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); sTarget = Math.min(1, Math.max(0, scrollY / max)); };
        const pointer = (e: PointerEvent) => { px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; };
        const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 52; camera.updateProjectionMatrix(); readScroll(); };
        resize(); addEventListener("resize", resize); addEventListener("scroll", readScroll, { passive: true }); addEventListener("pointermove", pointer, { passive: true });

        const t0 = performance.now(); let raf = 0; const look = new THREE.Vector3();
        const frame = (now: number) => {
          const t = Math.max(0, (now - t0) / 1000), still = reduce();
          if (!still) s += (sTarget - s) * 0.06; else s = 0;
          camera.position.copy(camCurve.getPoint(s)); look.copy(lookCurve.getPoint(s));
          if (!still) { camera.position.x += px * 0.5; camera.position.y -= py * 0.25; }
          camera.lookAt(look);
          const tt = still ? 0 : t; waterMat.uniforms.t!.value = tt; skyU.t!.value = tt;
          if (!still) {
            beams.rotation.y = t * 0.7; halo.scale.setScalar(1 + Math.sin(t * 2.0) * 0.1);
            lanternDots.forEach((m, i) => m.scale.setScalar(0.9 + Math.sin(t * 2.4 + i * 0.9) * 0.18));
            gulls.forEach((o, i) => poseGull(o, t, i));
          } else gulls.forEach((o, i) => poseGull(o, 0, i));
          renderer.render(scene, camera);
          if (!still) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);

        stop = () => {
          cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("scroll", readScroll); removeEventListener("pointermove", pointer);
          scene.traverse((o) => { const m = o as import("three").Mesh; m.geometry?.dispose?.(); const mm = m.material as import("three").Material | undefined; mm?.dispose?.(); });
          foamTex.dispose(); renderer.dispose(); renderer.domElement.remove();
        };
      } catch { /* CSS gradient on <body> is the fallback */ }
    })();
    return () => { dead = true; stop(); };
  }, []);

  return <div class="scene3d" ref={host} aria-hidden="true" />;
}
