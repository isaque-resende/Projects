// Éden: a fauna que só enfeita (não entra na lista de nomes): as araras no ar, as borboletas nas flores, os peixes que
// saltam no remanso, e os companheiros dos que têm nome (flamingos, zebras, girafas, elefantes, outro leão).
import * as THREE from 'three';
import { scene, rnd, LAY, E } from './estado.js';
import { gAni } from './modelos.js';
import { ator, anda, chao } from './gente.js';
import { terreno, distRio, AGUA } from './cenario.js';
import { margem, lugar, saiDaFrente, CORPO, porte } from './animais.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [LX, LZ, LR] = LAY.lago, FAUNA = { araras: [], borboletas: [], peixes: [], companhia: [] };

// ---------- araras: voltas largas em torno de onde Adão está, acima das copas ----------
const CEU = V3(LAY.clareira[0], 0, LAY.clareira[1]);
for (let i = 0; i < 5; i++) {
  const st = ator(gAni.arara, 0.35, CEU.x, CEU.z, 0, 'Voar'), par = i < 2 ? 0 : i < 4 ? 1 : 2;
  st.o.rotation.order = 'YXZ';
  FAUNA.araras.push({ st, r: 11 + par * 4.5, h: 6.6 + par * 1.3 + (i % 2) * 0.5, f: par * 2.2 + (i % 2) * 0.16, v: (par === 1 ? -1 : 1) * 5.2, troca: rnd() * 4, fora: (i % 2) * 1.4 });
}
// ---------- borboletas: de flor em flor, perto de Adão ----------
for (let i = 0; i < 9; i++) { const st = ator(gAni.borboleta, 0.022, CEU.x, CEU.z, 0, 'Voar'); st.o.traverse((m) => { if (m.isMesh) m.castShadow = false; }); FAUNA.borboletas.push({ st, flor: null, t: rnd() * 10, espera: 0 }); }
const florPerto = (x, z, r) => { for (let k = 0; k < 60; k++) { const f = LAY.plantas[Math.floor(rnd() * LAY.plantas.length)]; if (Math.hypot(f[1] - x, f[3] - z) < r) return V3(f[1], f[2] + 0.75 + rnd() * 0.5, f[3]); } return null; };
// ---------- peixes ----------
const aneis = [], gAnel = new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2);
for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(gAnel, new THREE.MeshBasicMaterial({ color: 0xeaf6f7, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.t = 9; scene.add(m); aneis.push(m); }
const gotas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.028, 0), new THREE.MeshBasicMaterial({ color: 0xe2f2f5 }), 40), GOT = []; gotas.frustumCulled = false; scene.add(gotas);
for (let i = 0; i < 40; i++) GOT.push({ p: V3(0, -50, 0), v: V3(), t: 9 });
let iA = 0, iG = 0;
function respinga(p, forca) {
  for (const a of [0, 0.22]) { const m = aneis[iA++ % aneis.length]; m.position.copy(p).setY(p.y + 0.03); m.t = -a; m.visible = true; }
  for (let i = 0; i < forca; i++) { const g = GOT[iG++ % 40], a = rnd() * 6.28, s = 0.4 + rnd() * 0.8; g.p.copy(p); g.v.set(Math.cos(a) * s, 1.4 + rnd() * 1.4, Math.sin(a) * s); g.t = 0; g.y = p.y; }
}
const RC = new THREE.Raycaster();
const nivel = (x, z) => { RC.set(V3(x, 40, z), V3(0, -1, 0)); const h = AGUA && RC.intersectObject(AGUA, true)[0]; return h ? h.point.y : null; };
for (let i = 0; i < 4; i++) { const st = ator(gAni.peixe, 0.34, LX, LZ, 0, 'Nadar'); st.o.rotation.order = 'YXZ'; st.o.visible = false; FAUNA.peixes.push({ st, espera: 0.6 + i * 1.1, no: false, v: V3() }); }
function salta(P) {
  for (let k = 0; k < 30; k++) {
    const a = rnd() * 6.28, d = rnd() * LR * 0.75, x = LX + Math.cos(a) * d, z = LZ + Math.sin(a) * d, r = rnd() * 6.28, L = 1.1 + rnd() * 0.8;
    if (distRio(x, z) > -0.9 || distRio(x + Math.sin(r) * L, z + Math.cos(r) * L) > -0.7) continue;
    const y = nivel(x, z); if (y === null) return;
    const vy = 3.6 + rnd() * 0.9, T = 2 * vy / 9.8; P.y = y; P.st.o.position.set(x, y - 0.14, z); P.st.o.rotation.set(0, r, 0); P.v.set(Math.sin(r) * L / T, vy, Math.cos(r) * L / T); P.no = true; P.st.o.visible = true; respinga(V3(x, y, z), 4); return;
  }
}
// ---------- companhia: mais dois flamingos na água e outra zebra ----------
for (let i = 0; i < 2; i++) { const p = margem(1.0), st = ator(gAni.flamingo, (1.25 + i * 0.16) * porte('flamingo'), p.x, p.z, rnd() * 6.28, 'Comer'); st.alt = 0.78 * porte('flamingo') / 0.72; FAUNA.companhia.push({ st, alvo: null, espera: 4 + rnd() * 8, agua: true, raio: 0.3, vel: 0.6 }); }
// (e os que pastam pela terra do Éden, fora do jardim)
for (const [m, alto, nat, x, z, f] of [['zebra', 1.4, 1.1, 68, 19, 1.2], ['girafa', 3.9, 1.3, 14, -38, 2.2], ['girafa', 3.2, 1.3, 20, -42, 1.8], ['zebra', 1.5, 1.1, 16, 34, 1.2], ['zebra', 1.4, 1.1, 22, 37, 1.2], ['elefante', 2.7, 1.0, -6, 2, 2.2], ['elefante', 1.5, 0.8, -3, 6, 1.4], ['leao', 1.2, 0.95, 98, -24, 1.2]]) {
  const G = porte(m), p = lugar(x, z, 9, f * 1.5), st = ator(gAni[m], alto * G, p.x, p.z, rnd() * 6.28, 'Comer'); st.alt = nat * G / 0.72; FAUNA.companhia.push({ st, casa: p, f, raio: (CORPO[m] || 0.45) * G * Math.min(1, alto / 2), alvo: null, espera: rnd() * 8, vel: nat * 0.8 * Math.sqrt(G) });
}

const m4 = new THREE.Matrix4(); let rel = 0;
function faunaPasso(dt, pj, cam) {
  rel += dt;
  CEU.lerp(pj, Math.min(1, dt * 0.25));
  for (const A of FAUNA.araras) { if (cam) A.st.o.visible = A.st.o.position.distanceTo(cam) > (E.cine ? 19 : 10);      // (nenhuma passa rente à lente)
    const o = A.st.o, w = A.v / A.r; A.f += w * dt;
    const r = A.r + A.fora, x = CEU.x + Math.cos(A.f) * r, z = CEU.z + Math.sin(A.f) * r * 0.8, y = Math.max(terreno(CEU.x, CEU.z), terreno(x, z)) + A.h + Math.sin(rel * 0.7 + A.f) * 0.5;
    const s = Math.sign(w); o.position.set(x, o.position.y + (y - o.position.y) * Math.min(1, dt * 1.5), z);
    o.rotation.set(0, Math.atan2(-Math.sin(A.f) * s, Math.cos(A.f) * 0.8 * s), s * 0.35);
    if ((A.troca -= dt) < 0) { A.troca = 2 + rnd() * 3.5; A.st.toca(A.st.atual === 'Voar' && rnd() < 0.6 ? 'Planar' : 'Voar'); }
  }
  for (const B of FAUNA.borboletas) {
    const o = B.st.o; B.t += dt;
    if (!B.flor || Math.hypot(o.position.x - pj.x, o.position.z - pj.z) > 15) { B.flor = florPerto(pj.x, pj.z, 12); if (!B.flor) { o.visible = false; continue; } o.position.copy(B.flor); }
    o.visible = !E.cine;
    const d = B.flor.clone().sub(o.position);
    if (d.length() < 0.25 && (B.espera -= dt) < 0) { B.flor = florPerto(o.position.x, o.position.z, 4) || B.flor; B.espera = 1 + rnd() * 3; }
    const v = Math.min(1.1, 0.3 + d.length()); d.normalize();
    o.position.addScaledVector(d, v * dt); o.position.x += Math.sin(B.t * 3.1) * 0.35 * dt; o.position.y += Math.sin(B.t * 5.3) * 0.5 * dt; o.position.z += Math.cos(B.t * 2.7) * 0.35 * dt;
    let k = Math.atan2(d.x, d.z) + Math.sin(B.t * 2.3) * 0.7 - o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); o.rotation.y += k * Math.min(1, dt * 3);
  }
  const perto = Math.hypot(pj.x - LX, pj.z - LZ) < 45 && !E.cine;
  for (const P of FAUNA.peixes) {
    const o = P.st.o;
    if (P.no) {
      P.v.y -= 9.8 * dt; o.position.addScaledVector(P.v, dt); o.rotation.x = -Math.atan2(P.v.y, Math.hypot(P.v.x, P.v.z)) * 0.85;
      if (P.v.y < 0 && o.position.y < P.y - 0.1) { P.no = false; o.visible = false; P.espera = 1.5 + rnd() * 5; respinga(V3(o.position.x, P.y, o.position.z), 8); }
    } else if (perto && (P.espera -= dt) < 0) { P.espera = 2; salta(P); }
  }
  for (const m of aneis) if (m.visible) { m.t += dt; const k = m.t / 1.5; if (k > 1) m.visible = false; else { m.scale.setScalar(0.1 + Math.max(0, k) * 1.1); m.material.opacity = k < 0 ? 0 : 0.6 * (1 - k); } }
  GOT.forEach((g, i) => { if (g.t < 2) { g.t += dt; g.v.y -= 9.8 * dt; g.p.addScaledVector(g.v, dt); if (g.p.y < g.y) { g.p.y = -50; g.t = 9; } } gotas.setMatrixAt(i, m4.makeTranslation(g.p.x, g.p.y, g.p.z)); }); gotas.instanceMatrix.needsUpdate = true;
  for (const C of FAUNA.companhia) {
    C.st.o.visible = E.cine || Math.hypot(C.st.o.position.x - pj.x, C.st.o.position.z - pj.z) < 70;
    if (saiDaFrente(C.st, C.raio, pj, cam, dt)) { C.alvo = null; C.espera = 2; C.parar = true; continue; }
    if (C.parar) { C.parar = false; C.st.toca('Parado'); }
    if (C.espera > 0) { C.espera -= dt; continue; }
    if (!C.alvo) { C.alvo = C.agua ? margem(1.0) : lugar(C.casa.x, C.casa.z, 5, C.f); }
    if (anda(C.st, C.alvo, dt, C.vel)) { C.alvo = null; C.espera = 5 + rnd() * 9; C.st.toca(rnd() < 0.6 ? 'Comer' : 'Parado'); }
    chao(C.st);
  }
}

export { FAUNA, faunaPasso };
