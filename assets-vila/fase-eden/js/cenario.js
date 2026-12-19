// Éden: o cenário que vem do Blender (o terreno e a água do rio, em eden_cenario.glb), as árvores, as parreiras, os
// arbustos e as pedras do layout, as flores (instanciadas), os frutos das duas árvores do meio e o sol da manhã.
import * as THREE from 'three';
import { poePertos } from '../../limpo-motor/layout.js';
import { suaviza, mapaAltura, texturizaChao } from '../../limpo-motor/terreno.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, texChao, LAY, V3, rnd } from './estado.js';
import { gCen, gFlores, KIT } from './modelos.js';

// ---------- terreno e água ----------
let TERRENO = null, AGUA = null;
gCen.scene.traverse((o) => {
  if (!o.isMesh) return;
  if (o.name.startsWith('Eden_Terreno')) { o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); TERRENO = o; o.receiveShadow = true; }
  else if (o.name.startsWith('Eden_Agua')) {
    // a água: azul-esverdeada, lisa e com um brilho que corre devagar (main.js anima)
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.material = new THREE.MeshStandardMaterial({ color: 0x5f9fb0, roughness: 0.18, metalness: 0.1, emissive: 0x16424c, emissiveIntensity: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
    o.receiveShadow = true; AGUA = o;
  }
});
scene.add(gCen.scene);
suaviza(TERRENO, true);
const TX = { grama: texChao('../fase-betfage/tex/grama.webp?v=1'), terra: texChao('../fase-betfage/tex/terra.webp?v=1') };
texturizaChao(TERRENO, TX, false);
const terreno = mapaAltura(TERRENO, 0.35, { suave: true });

// ---------- o rio: os cursos, para saber onde há água (os animais não nascem dentro dela) ----------
const CURSOS = Object.entries(LAY.rios).map(([n, pts]) => ({ n, pts, w: LAY.meias[n] }));
function distRio(x, z) {
  let m = 1e9;
  for (const c of CURSOS) for (const [px, pz, pw] of c.pts) { const d = Math.hypot(px - x, pz - z) - (pw ?? c.w); if (d < m) m = d; }
  return m;
}

// ---------- a vegetação, em canteiros ----------
// Uma InstancedMesh por peça e por canteiro (um quadrado do mapa): o que está fora da vista ou longe demais nem é
// desenhado. É o que deixa a mata densa e leve para o celular.
const CANTEIROS = [], ARVS = [], DUAS = {};
const [vx, , vz] = LAY.vida, [cx, , cz] = LAY.ciencia;
const das2 = (o) => Math.hypot(o.p[0] - vx, o.p[2] - vz) < 0.5 || Math.hypot(o.p[0] - cx, o.p[2] - cz) < 0.5;
const COR = new THREE.Color();
// itens: [{ p, r, k }]; raiz: a peça do kit; lado: o tamanho do canteiro; alcance: até onde se vê; tinta(i): a cor de cada um
function planta(raiz, itens, { lado = 22, alcance = 90, sombra = false, alta = false, tinta = null }) {
  const cel = new Map();
  for (const o of itens) { const k = Math.floor(o.p[0] / lado) + ',' + Math.floor(o.p[2] / lado); if (!cel.has(k)) cel.set(k, []); cel.get(k).push(o); }
  raiz.updateMatrixWorld(true);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), inv = raiz.matrixWorld.clone().invert();
  raiz.traverse((mm) => {
    if (!mm.isMesh) return;
    const dentro = inv.clone().multiply(mm.matrixWorld);
    for (const lista of cel.values()) {
      const inst = new THREE.InstancedMesh(mm.geometry, mm.material, lista.length);
      lista.forEach((o, i) => {
        q.setFromEuler(new THREE.Euler(raiz.rotation.x, raiz.rotation.y + o.r, raiz.rotation.z)); s.copy(raiz.scale).multiplyScalar(o.k);
        inst.setMatrixAt(i, m4.compose(p.set(...o.p), q, s).multiply(dentro));
        if (tinta) inst.setColorAt(i, tinta(COR));
      });
      inst.castShadow = sombra; inst.receiveShadow = true; inst.name = raiz.name; inst.computeBoundingSphere(); scene.add(inst);
      CANTEIROS.push({ inst, c: inst.boundingSphere.center, r: inst.boundingSphere.radius, alcance, alta });
    }
  });
}
// verdes um pouco diferentes de uma árvore para a outra (mais vivos que os do kit, feitos para terra seca)
const verde = (c) => { const k = 1.12 + rnd() * 0.3, q = rnd() * 0.16; return c.setRGB(k * (0.96 + q), k * 1.05, k * (0.9 - q * 0.5)); };
{
  const g = {}; for (const o of LAY.objetos) if (!das2(o)) (g[o.glb + '|' + o.no] ||= []).push(o);
  for (const lista of Object.values(g)) {
    const o = lista[0], raiz = KIT[o.glb]?.[o.no]; if (!raiz) continue;
    const baixa = /^(Esteva|Tomilho|Lentisco1|Rocha)/.test(o.no);
    planta(raiz, lista, baixa ? { lado: 24, alcance: 54, tinta: o.no.startsWith('Rocha') ? null : verde } : { lado: 30, alcance: 80, sombra: true, alta: true, tinta: verde });
  }
}
poePertos(scene, LAY.objetos.filter(das2), KIT, (o, n) => { ARVS.push(n); DUAS[Math.hypot(o.p[0] - vx, o.p[2] - vz) < 0.5 ? 'vida' : 'ciencia'] = n; });
// as árvores perto do jogador (o que a câmera evita); os arbustos e as flores não contam
let PERTO = [];
const arvoresPerto = () => PERTO;
// a cada poucos quadros: mostra só os canteiros ao alcance da câmera
let vez = 0;
function canteirosPasso(cam, pj, tudo = false) {
  if (vez++ % 8 && !tudo) return;
  const mais = Math.max(0, cam.distanceTo(pj) - 21);      // (com o zoom afastado, vê-se mais longe)
  for (const k of CANTEIROS) k.inst.visible = tudo || Math.hypot(k.c.x - cam.x, k.c.z - cam.z) - k.r < k.alcance + mais;
  PERTO = [...ARVS.flatMap((n) => { const l = []; n.traverse((m) => { if (m.isMesh) l.push(m); }); return l; }),
    ...CANTEIROS.filter((k) => k.alta && Math.hypot(k.c.x - pj.x, k.c.z - pj.z) - k.r < 14).map((k) => k.inst)];
}

// ---------- os frutos das duas árvores do meio ----------
// O texto não diz que fruto era (nem maçã, nem figo): o jogo põe frutos redondos e sem espécie. Os da árvore da vida,
// dourados e com um brilho suave; os da árvore da ciência, de um vermelho-âmbar, "agradável aos olhos" (Gn 3.6).
const FRUTOS = [];
function frutos(arv, cor, brilho, n) {
  if (!arv) return;
  arv.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(arv), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
  const copa = []; arv.traverse((m) => { if (m.isMesh) copa.push(m); });
  const RC = new THREE.Raycaster(), geo = new THREE.IcosahedronGeometry(0.1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: brilho, roughness: 0.5, flatShading: true });
  const inst = new THREE.InstancedMesh(geo, mat, n); let k = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  const centro = c.clone().setY(b.min.y + t.y * 0.62);
  for (let i = 0; i < n * 6 && k < n; i++) {
    const a = rnd() * Math.PI * 2, e = -0.35 + rnd() * 1.0;      // de lado e um pouco de cima: os frutos ficam na casca da copa
    const d = V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    RC.set(centro.clone().addScaledVector(d, Math.max(t.x, t.y, t.z)), d.clone().negate()); RC.far = Math.max(t.x, t.y, t.z) * 2;
    const h = RC.intersectObjects(copa, false)[0];
    if (!h || h.point.y < b.min.y + t.y * 0.35) continue;
    const p = h.point.clone().addScaledVector(d, 0.04); s.setScalar(0.85 + rnd() * 0.3);
    inst.setMatrixAt(k++, m4.compose(p, q, s));
  }
  inst.count = k; inst.castShadow = true; scene.add(inst); FRUTOS.push(inst);
}
// (a da vida já vem com os frutos: só ganham o brilho)
DUAS.vida?.traverse((m) => { if (m.isMesh && /_fruto/.test(m.material.name)) { m.material.emissive.set(0xffc860); m.material.emissiveMap = m.material.map; FRUTOS.push(m); } });
frutos(DUAS.ciencia, 0xc8502c, 0.12, 55);

// ---------- flores, em massas ----------
for (const raiz of gFlores.scene.children) {
  const lista = LAY.plantas.filter((e) => e[0] === raiz.name).map(([, x, y, z, r, k]) => ({ p: [x, y, z], r, k })); if (!lista.length) continue;
  raiz.position.set(0, 0, 0); planta(raiz, lista, { lado: 22, alcance: 52 });
}

// ---------- capim: tufos no chão todo, menos nas trilhas e na água (a textura é do usuário, tingida de verde) ----------
const TRI = LAY.trilhas.flat(), GT = new Map();
for (const [x, z] of TRI) { const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); if (!GT.has(k)) GT.set(k, []); GT.get(k).push([x, z]); }
function distTrilha(x, z) {
  let m = 9; const i = Math.floor(x / 4), k = Math.floor(z / 4);
  for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const [tx, tz] of GT.get(a + ',' + b) || []) m = Math.min(m, Math.hypot(tx - x, tz - z));
  return m;
}
const GR = new Map(); for (const c of CURSOS) for (const [x, z] of c.pts) { const k = Math.floor(x / 5) + ',' + Math.floor(z / 5); if (!GR.has(k)) GR.set(k, []); GR.get(k).push([x, z, c.w]); }
const naAgua = (x, z) => { const i = Math.floor(x / 5), k = Math.floor(z / 5); for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const [rx, rz, w] of GR.get(a + ',' + b) || []) if (Math.hypot(rx - x, rz - z) < w + 0.35) return true; return false; };
{
  const a = new THREE.PlaneGeometry(0.85, 0.62); a.translate(0, 0.28, 0); a.rotateX(0.42);      // três folhas abertas para fora: de cima, duas cruzadas viravam um x
  const geo = mergeGeometries([0, 1, 2].map((i) => a.clone().rotateY(i * 2.0944))), n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const t = new THREE.TextureLoader().load('../discipulo/tex/capim_tufo.webp'); t.colorSpace = THREE.SRGBColorSpace;
  const raiz = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 })); raiz.name = 'Capim';
  const [jx, jz, jr] = LAY.jardim, [ex, ez, erx, erz] = LAY.eden, L = [];
  const tenta = (x, z) => { const d = distTrilha(x, z); if (d < 1.0 || (d < 1.6 && rnd() < 0.5) || naAgua(x, z)) return; L.push({ p: [x, terreno(x, z) - 0.04, z], r: rnd() * Math.PI, k: 0.85 + rnd() * 0.85 }); };
  for (let i = 0; i < 6200; i++) { const g = rnd() * 6.2832, r = Math.sqrt(rnd()) * (jr + 4); tenta(jx + Math.cos(g) * r, jz + Math.sin(g) * r); }
  for (let i = 0; i < 6000; i++) { const g = rnd() * 6.2832, r = Math.sqrt(rnd()); const x = ex + Math.cos(g) * r * erx, z = ez + Math.sin(g) * r * erz; if (Math.hypot(x - jx, z - jz) > jr + 4) tenta(x, z); }
  planta(raiz, L, { lado: 16, alcance: 44, tinta: (c) => { const v = 0.75 + rnd() * 0.35; return c.setRGB(v * 0.62, v * 0.98, v * 0.36); } });
}

// ---------- o sol da manhã: do leste, alto o bastante para o jardim inteiro ter luz ----------
const SOL_DIR = V3(0.75, 0.6, -0.28).normalize();

export { terreno, TERRENO, AGUA, DUAS, FRUTOS, SOL_DIR, distRio, distTrilha, arvoresPerto, canteirosPasso };
