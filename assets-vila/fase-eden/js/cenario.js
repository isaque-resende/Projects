// Éden: o cenário que vem do Blender (o terreno e a água do rio, em eden_cenario.glb), as árvores, as parreiras, os
// arbustos e as pedras do layout, as flores (instanciadas), os frutos das duas árvores do meio e o sol da manhã.
import * as THREE from 'three';
import { instanciaLonge, poePertos } from '../../limpo-motor/layout.js';
import { suaviza, mapaAltura, texturizaChao } from '../../limpo-motor/terreno.js';
import { CIMA } from '../../limpo-motor/atores.js';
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
  for (const c of CURSOS) for (const [px, pz] of c.pts) { const d = Math.hypot(px - x, pz - z) - c.w; if (d < m) m = d; }
  return m;
}

// ---------- árvores, parreiras, arbustos e pedras do layout ----------
instanciaLonge(scene, LAY.objetos, KIT);
const ARVS = [], DUAS = {};
const [vx, , vz] = LAY.vida, [cx, , cz] = LAY.ciencia;
poePertos(scene, LAY.objetos, KIT, (o, n) => {
  if (/^(Rocha|Flor)/.test(o.no)) return;
  const b = new THREE.Box3().setFromObject(n), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
  ARVS.push({ n, c, r: Math.max(t.x, t.z) * 0.5, y0: b.min.y + t.y * 0.3, y1: b.max.y, op: 1, mats: null });
  if (Math.hypot(o.p[0] - vx, o.p[2] - vz) < 0.5) DUAS.vida = n;
  if (Math.hypot(o.p[0] - cx, o.p[2] - cz) < 0.5) DUAS.ciencia = n;
});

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
frutos(DUAS.vida, 0xf2c94c, 0.55, 70);
frutos(DUAS.ciencia, 0xc8502c, 0.12, 55);

// ---------- flores (instanciadas) ----------
{
  const PL = {}; for (const n of gFlores.scene.children) PL[n.name] = n;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), loc = new THREE.Matrix4();
  for (const [nome, raiz] of Object.entries(PL)) {
    const lista = LAY.plantas.filter((e) => e[0] === nome); if (!lista.length) continue;
    raiz.position.set(0, 0, 0); raiz.updateMatrixWorld(true);
    raiz.traverse((mm) => {
      if (!mm.isMesh) return;
      loc.copy(mm.matrixWorld);
      const inst = new THREE.InstancedMesh(mm.geometry, mm.material, lista.length);
      lista.forEach(([, x, y, z, r, k], i) => { q.setFromAxisAngle(CIMA, r); s.setScalar(k); inst.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s).multiply(loc)); });
      inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; scene.add(inst);
    });
  }
}

// ---------- o sol da manhã: do leste, alto o bastante para o jardim inteiro ter luz ----------
const SOL_DIR = V3(0.75, 0.6, -0.28).normalize();

export { terreno, TERRENO, AGUA, ARVS, DUAS, FRUTOS, SOL_DIR, distRio };
