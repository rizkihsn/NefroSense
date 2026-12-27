import * as THREE from './vendor/three.module.min.js';

const canvas = document.getElementById('gl');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
camera.position.z = 9;

// ---------- bentuk ginjal prosedural ----------
function shape(d, out = new THREE.Vector3()) {
  const { x, y, z } = d;
  const hilum = Math.exp(-(y * y) / 0.1) * Math.max(0, x) ** 3;
  const fold = 0.028 * Math.sin(7 * x + 3 * y) * Math.sin(8 * y - 4 * z) * Math.sin(6 * z + 2 * x);
  const r = 1 + fold;
  return out.set((x * 1.0 + 0.34 * y * y - 0.62 * hilum - 0.14) * r, y * 1.5 * r, z * 0.72 * r);
}
function normalAt(d) {
  const a = new THREE.Vector3(0, 1, 0).cross(d);
  if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
  a.normalize();
  const b = d.clone().cross(a), e = 0.004;
  const p = shape(d);
  const pa = shape(d.clone().addScaledVector(a, e).normalize()).sub(p);
  const pb = shape(d.clone().addScaledVector(b, e).normalize()).sub(p);
  return pa.cross(pb).normalize();
}

const geo = new THREE.IcosahedronGeometry(1, 40);
const pos = geo.attributes.position, nor = geo.attributes.normal;
const center = new Float32Array(pos.count * 3), rnd = new Float32Array(pos.count);
const v = new THREE.Vector3();
for (let i = 0; i < pos.count; i++) {
  v.fromBufferAttribute(pos, i).normalize();
  const n = normalAt(v);
  shape(v, v);
  pos.setXYZ(i, v.x, v.y, v.z);
  nor.setXYZ(i, n.x, n.y, n.z);
}
for (let i = 0; i < pos.count; i += 3) {
  const c = [0, 1, 2].reduce((s, k) => s.add(new THREE.Vector3().fromBufferAttribute(pos, i + k)), new THREE.Vector3()).divideScalar(3);
  const r = Math.random();
  for (let k = 0; k < 3; k++) { c.toArray(center, (i + k) * 3); rnd[i + k] = r; }
}
geo.setAttribute('center', new THREE.BufferAttribute(center, 3));
geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));

const solidU = { time: { value: 0 }, mouse: { value: new THREE.Vector3(9, 9, 9) }, alpha: { value: 1 } };
const solid = new THREE.Mesh(geo, new THREE.ShaderMaterial({
  uniforms: solidU, transparent: true, side: THREE.DoubleSide,
  vertexShader: `
    attribute vec3 center; attribute float rnd; uniform float time; uniform vec3 mouse;
    varying vec3 vN; varying vec3 vP; varying float vW;
    void main(){
      float edge = dot(center, normalize(vec3(-.75,.65,.25))) + .16*sin(center.x*9.+center.z*7.) + .12*sin(center.y*11.);
      float w = smoothstep(.72, 1.35, edge);
      w = max(w, smoothstep(.6, .0, distance(center, mouse)) * .7);
      float life = fract(rnd + time*.07);
      vec3 p = mix(position, center, w*.45);
      p += normalize(center) * w * (rnd*.35 + life*.75);
      p += vec3(-.35,.5,0.) * w * life + .06*w*vec3(sin(time+rnd*40.), cos(time*1.3+rnd*30.), sin(time*.7+rnd*20.));
      vW = w; vN = normalize(normalMatrix*normal);
      vec4 mv = modelViewMatrix*vec4(p,1.); vP = mv.xyz; gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: `
    uniform float alpha; varying vec3 vN; varying vec3 vP; varying float vW;
    void main(){
      vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), e = normalize(-vP);
      float d = max(dot(n, normalize(vec3(.5,.8,.6))), 0.);
      float s = pow(max(dot(reflect(-normalize(vec3(.4,.7,.8)), n), e), 0.), 24.);
      float rim = pow(1. - max(dot(n,e),0.), 2.5);
      vec3 c = vec3(.10,.025,.24) + vec3(.40,.12,.70)*d + vec3(1.,.75,.9)*s*.45 + vec3(1.,.36,.30)*rim*.75;
      c = mix(c, vec3(1.,.78,.2) + s, smoothstep(.02,.35,vW));
      gl_FragColor = vec4(c, alpha);
    }`,
}));

const organ = new THREE.Group();
organ.add(solid);
const tubes = [];
function tube(points, radius, color) {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 60, radius, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, transparent: true }));
  organ.add(m); tubes.push(m);
}
tube([[0.3, 0.15, 0], [0.75, 0.32, 0.1], [1.3, 0.38, 0], [1.9, 0.55, -0.1]], 0.1, 0xc92f45);
tube([[0.3, -0.05, 0.1], [0.8, 0.02, 0.22], [1.35, 0.08, 0.1], [1.9, 0.1, 0]], 0.13, 0x3b55c9);
tube([[0.3, -0.25, 0], [0.75, -0.55, 0.05], [0.7, -1.35, 0], [0.9, -2.3, 0]], 0.085, 0xe5bf8a);
scene.add(organ, new THREE.HemisphereLight(0xffffff, 0x221144, 2.2));
const sun = new THREE.DirectionalLight(0xffe0c0, 1.5); sun.position.set(3, 4, 5); scene.add(sun);

// ---------- ginjal titik cahaya ----------
function points(positions, colors, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const u = { size: { value: size }, alpha: { value: 1 }, time: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, mixT: { value: 0 } };
  return new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: `uniform float size; uniform float time; uniform vec3 tint; uniform float mixT; varying vec3 vC;
      void main(){ vC = mix(color, tint*(color.r*.5+.5), mixT);
        vec3 p = position + .012*sin(vec3(time*1.7) + position.yzx*13.);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = size*(9./-mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float alpha; varying vec3 vC;
      void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(vC, alpha*smoothstep(.5,.1,d)); }`,
  }));
}
const N = 16000, pp = new Float32Array(N * 3), pc = new Float32Array(N * 3);
const palette = [0xff9c3a, 0xffc867, 0xffffff, 0x9b7bff, 0x37c9a5].map((h) => new THREE.Color(h));
for (let i = 0; i < N; i++) {
  v.randomDirection(); const d = v.clone(); shape(d, v);
  v.multiplyScalar(0.97 + Math.random() * 0.06).toArray(pp, i * 3);
  const rim = 1 - Math.abs(normalAt(d).z);
  const k = Math.random() < rim ? (Math.random() < 0.7 ? 0 : 1) : 1 + Math.floor(Math.random() * 4);
  palette[k].toArray(pc, i * 3);
}
const cloud = points(pp, pc, 3.2);
scene.add(cloud);

const M = 700, cp = new Float32Array(M * 3), cc = new Float32Array(M * 3);
for (let i = 0; i < M; i++) {
  cp.set([(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 12, (Math.random() - 0.7) * 9], i * 3);
  new THREE.Color([0x2fd3a5, 0xffc53d, 0x8b5cf6, 0x5ab0ff][i % 4]).toArray(cc, i * 3);
}
const dust = points(cp, cc, 4.5);
scene.add(dust);

// ---------- balok: gugusan di lorong -> membentuk ginjal ----------
const B = 660, box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 }), B);
const cubes = [];
const clusters = [[-4.6, -1.9, 0, 0xffc22e], [3.9, 1.9, -1, 0xffc22e], [2.9, -0.4, -1.5, 0x20c4a2], [0.3, -2.5, 0, 0x20c4a2], [-3.6, 2.1, -2, 0x7c4dff], [5, -2.2, -1, 0xffc22e]];
for (let i = 0; i < B; i++) {
  const [cx, cy, cz, col] = clusters[i % clusters.length];
  const j = Math.floor(i / clusters.length);
  const a = new THREE.Vector3(cx + ((j % 6) - 2.5) * 0.25, cy + ((Math.floor(j / 6) % 5) - 2) * 0.25, cz + (Math.floor(j / 30) - 1.5) * 0.25);
  v.randomDirection(); const d = v.clone(); shape(d, v);
  const k = v.clone().multiplyScalar(0.55 + 0.45 * Math.cbrt(Math.random()));
  cubes.push({ a, k, s: 0.13 + Math.random() * 0.09, col: new THREE.Color(col), r: Math.random() * 6 });
}
scene.add(box);

const lines = [];
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * Math.PI * 2;
  lines.push(Math.cos(a) * 0.5, Math.sin(a) * 0.35, -6, Math.cos(a) * 11, Math.sin(a) * 7, 2);
}
const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
const rays = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x8890a0, transparent: true }));
scene.add(rays);

// ---------- koreografi scroll ----------
const sections = [...document.querySelectorAll('main > section')];
// urutan: hero, metode, kenalan, awan, cerita, data, prediksi, akhir
const K = {
  bg: ['#06140f', '#050507', '#08060a', '#090505', '#07060b', '#060509', '#06070c', '#04030a'],
  solid: [1, 0, 0, 0, 0, 0, 0, 1], sx: [0.9, 0, 0, 0, 0, 0, 0, 0], sy: [0.3, 0, 0, 0, 0, 0, 0, 1.45], ss: [1.2, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
  cloud: [0, 0, 0, 1, 1, 0.12, 0.28, 0], cx: [0, 0, 0, 0, 2.5, 3.5, 4.3, 0], cy: [0, 0, 0, 0, 0, 0, -1, 0], cs: [0.5, 0.7, 1, 1.55, 1.45, 1.2, 1, 0.6],
  cubes: [0, 1, 1, 0, 0, 0, 0, 0], form: [0, 0, 1, 1, 1, 1, 1, 1], rays: [0, 0.35, 0, 0, 0, 0, 0, 0], dust: [1, 0.3, 0.45, 0.8, 0.5, 0.25, 0.2, 0.9],
};
const lerp = THREE.MathUtils.lerp;
const value = (key, s) => { const i = Math.floor(s), j = Math.min(i + 1, K[key].length - 1); return lerp(K[key][i], K[key][j], THREE.MathUtils.smoothstep(s - i, 0, 1)); };
function progress() {
  const y = scrollY;
  let i = 0;
  while (i < sections.length - 1 && y >= sections[i + 1].offsetTop) i++;
  if (i === sections.length - 1) return i;
  const a = sections[i].offsetTop, b = sections[i + 1].offsetTop;
  const inside = (y - a) / (b - a);
  return i + THREE.MathUtils.clamp((inside - 0.3) / 0.7, 0, 1); // tahan dulu, lalu transisi
}

const mouse = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
addEventListener('pointermove', (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2));
let verdict = null;
addEventListener('verdict', (e) => { verdict = e.detail; });

let narrow = false, wide = 1;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  narrow = innerWidth < 861;
  wide = Math.min(1, camera.aspect / 1.75);
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock(), dummy = new THREE.Object3D(), bgA = new THREE.Color(), bgB = new THREE.Color();
let s = progress();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = calm ? 0 : clock.elapsedTime;
  s += (progress() - s) * (calm ? 1 : 1 - Math.exp(-dt * 6));
  s = THREE.MathUtils.clamp(s, 0, sections.length - 1);
  const i = Math.floor(s), j = Math.min(i + 1, sections.length - 1);
  document.body.style.backgroundColor = '#' + bgA.set(K.bg[i]).lerp(bgB.set(K.bg[j]), s - i).getHexString();
  const scale = narrow ? 0.62 : 1, lift = narrow ? 1.1 : 0;

  const so = value('solid', s);
  organ.visible = so > 0.02;
  organ.position.set(value('sx', s) * wide * (narrow ? 0 : 1), value('sy', s) + lift * 0.6, 0);
  organ.scale.setScalar(value('ss', s) * scale);
  organ.rotation.set(0.08, Math.sin(t * 0.35) * 0.35 + mouse.x * (Math.abs(mouse.x) <= 1 ? 0.2 : 0), -0.18);
  solidU.alpha.value = so; solidU.time.value = t;
  tubes.forEach((m) => { m.material.opacity = so; });
  organ.updateMatrixWorld();
  ray.setFromCamera(mouse, camera);
  const hit = ray.ray.closestPointToPoint(organ.position, new THREE.Vector3());
  solidU.mouse.value.copy(organ.worldToLocal(hit));

  const cl = value('cloud', s);
  cloud.visible = cl > 0.02;
  cloud.position.set(value('cx', s) * wide * (narrow ? 0 : 1), value('cy', s) + lift, 0);
  cloud.scale.setScalar(value('cs', s) * scale);
  cloud.rotation.set(0.05, Math.sin(t * 0.25) * 0.6, -0.15);
  const u = cloud.material.uniforms;
  u.alpha.value = cl * (narrow && s > 4.5 ? 0.45 : 1); u.time.value = t;
  if (verdict !== null) u.tint.value.set(verdict ? 0xff4a3d : 0x2fe0a8);
  u.mixT.value += ((verdict !== null && s > 5.5 && s < 6.8 ? 1 : 0) - u.mixT.value) * 0.08;

  const cu = value('cubes', s), form = value('form', s);
  box.visible = cu > 0.02;
  if (box.visible) {
    cubes.forEach((c, n) => {
      dummy.position.copy(c.k).multiplyScalar(1.25 * scale);
      dummy.position.x += -2.6 * wide * (narrow ? 0 : 1); dummy.position.y += lift;
      dummy.position.lerpVectors(c.a, dummy.position, form);
      if (form < 0.5) dummy.position.x *= Math.max(wide, 0.45);
      dummy.position.y += Math.sin(t + c.r) * 0.05;
      dummy.rotation.set(0, form * Math.sin(t * 0.4 + c.r) * 0.5, 0);
      dummy.scale.setScalar(c.s * cu * (narrow ? 0.75 : 1) * (0.7 + 0.3 * cu) * (form < 0.5 ? 1.25 : 1));
      dummy.updateMatrix();
      box.setMatrixAt(n, dummy.matrix);
      box.setColorAt(n, form > 0.5 ? c.col.clone().lerp(new THREE.Color(0xffc22e), (form - 0.5) * 2) : c.col);
    });
    box.instanceMatrix.needsUpdate = true; box.instanceColor.needsUpdate = true;
  }
  rays.material.opacity = value('rays', s); rays.visible = rays.material.opacity > 0.02;
  dust.material.uniforms.alpha.value = value('dust', s);
  dust.position.y = ((s * 1.3 + t * 0.05) % 4) - 2;
  dust.rotation.z = t * 0.01;
  renderer.render(scene, camera);
});
