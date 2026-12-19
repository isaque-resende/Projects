// Éden: os animais, e Adão dá nome a cada um (Gn 2.19-20).
// "Havendo, pois, o SENHOR Deus formado da terra todo animal do campo e toda ave dos céus, os trouxe a Adão, para este
// ver como lhes chamaria" (Gn 2.19): quando ele chega perto, o animal que ainda não tem nome vem até ele e espera.
// O texto não diz que nomes Adão deu: o jogo mostra a palavra do hebraico bíblico para cada animal (rótulo: contexto).
// Lobo, ovelha, raposa e pomba convivem sem medo: a todos foi dada "toda a erva verde por mantimento" (Gn 1.30).
// Para os que o hebraico bíblico não nomeia (a zebra, o tucano), o jogo diz isso, e não inventa.
// Dar nome não dá prêmio nem ponto; depois do último, só a legenda de Gn 2.20.
import * as THREE from 'three';
import { E, CIRC, fala, rnd } from './estado.js';
import { gAni } from './modelos.js';
import { ator, anda, chao } from './gente.js';
import { terreno, distRio, distTrilha } from './cenario.js';
import { INT } from './interacoes.js';
import { LAY } from './estado.js';
import { CABECA } from './serpente.js';

// nome, modelo, altura (m), a palavra hebraica (transliterada e em hebraico) e o artigo
const LISTA = [
  ['o cavalo', 'cavalo', 1.65, 'sus', 'סוּס'],
  ['o boi', 'boi', 1.5, 'shor', 'שׁוֹר'],
  ['o jumento', 'jumento', 1.25, 'chamor', 'חֲמוֹר'],
  ['a ovelha', 'ovelha', 0.85, 'seh', 'שֶׂה'],
  ['a cabra', 'cabra', 0.8, 'ez', 'עֵז'],
  ['a gazela', 'gazela', 0.95, 'tsvi', 'צְבִי'],
  ['a cabra-montês', 'ibex', 1.0, "ya'el", 'יָעֵל'],
  ['o lobo', 'lobo', 0.85, "ze'ev", 'זְאֵב'],
  ['a raposa', 'raposa', 0.45, "shu'al", 'שׁוּעָל'],
  ['a pomba', 'pomba1', 0.28, 'yonah', 'יוֹנָה'],
  // os do Éden: onde moram (x, z), a velocidade natural do passo, a que distância param de Adão, e o contexto
  ['o leão', 'leao', 1.25, 'aryeh', 'אַרְיֵה', { em: [73, -1], nat: 0.95, longe: 2.4, nota: 'Aqui ele não é ameaça: a todo animal foi dada “toda a erva verde para mantimento” (Gn 1.30).' }],
  ['o elefante', 'elefante', 2.9, null, null, { em: [72, 11], nat: 1.0, longe: 4.4, nota: 'Contexto: o hebraico bíblico não traz uma palavra certa para o elefante; fala do marfim (1Rs 10.22).' }],
  ['a girafa', 'girafa', 4.2, null, null, { em: [83, -11], nat: 1.3, longe: 3.8, nota: 'Contexto: há quem veja a girafa no zemer (זֶמֶר) de Dt 14.5, mas o sentido da palavra é incerto.' }],
  ['a zebra', 'zebra', 1.5, null, null, { em: [68, 19], nat: 1.1, longe: 2.5 }],
  ['o tucano', 'tucano', 0.55, null, null, { em: [54, -6], nat: 0.33, longe: 1.6 }],
  ['o pavão', 'pavao', 1.6, 'tukkiyim', 'תֻּכִּיִּים', { em: [63, 3], nat: 0.5, longe: 2.2, fica: true, nota: 'Contexto: em 1Rs 10.22, as traduções antigas leem “pavões” em tukkiyim (תֻּכִּיִּים, plural); o sentido é discutido.' }],
  ['o flamingo', 'flamingo', 1.35, null, null, { agua: true, nat: 0.78, longe: 2.2, fica: true }],
];
// As alturas acima são as de hoje. Com Adão de 3,8 m (tradição), os animais crescem com ele, para guardar a proporção: o leão
// continua na altura da cintura de quem o chama. Os muito grandes crescem um pouco menos, para caberem nas trilhas.
const PORTE = { elefante: 1.9, girafa: 1.75, pavao: 1.8 }, porte = (m) => PORTE[m] || 2.15;
const [ECX, ECZ, ERX, ERZ] = LAY.eden, [GX, GZ, RJ] = LAY.jardim;
const livre = (x, z, f = 1.2) => Math.hypot((x - ECX) / ERX, (z - ECZ) / ERZ) < 0.88 && distRio(x, z) > 1.0 && distTrilha(x, z) < 2.6 && Math.abs(Math.hypot(x - GX, z - GZ) - RJ) > 3 && !CIRC.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + f);
function lugar(cx, cz, r, f) {
  for (let i = 0; i < 200; i++) { const a = rnd() * Math.PI * 2, d = rnd() * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (livre(x, z, f)) return new THREE.Vector3(x, terreno(x, z), z); }
  return new THREE.Vector3(cx, terreno(cx, cz), cz);
}

// na beira do remanso, com os pés na água rasa
const [LX, LZ, LR] = LAY.lago;
function margem(fundo = 0.8) {
  for (let i = 0; i < 400; i++) { const a = rnd() * Math.PI * 2, d = LR - 2 + rnd() * 3, x = LX + Math.cos(a) * d, z = LZ + Math.sin(a) * d, q = distRio(x, z); if (q < -0.15 && q > -fundo) return new THREE.Vector3(x, terreno(x, z), z); }
  return new THREE.Vector3(LX + LR - 0.6, terreno(LX + LR - 0.6, LZ), LZ);
}

const ANIMAIS = [];
let primeira = true;
for (const [i, [nome, modelo, alto, heb, hebr, X = {}]] of LISTA.entries()) {
  // metade dentro do jardim, metade nos campos do Éden, logo fora da orla (os do campo vêm quando Adão sai)
  const a = (i / LISTA.length) * Math.PI * 2 + 0.3, rr = i % 2 ? RJ * 0.55 : RJ + 11, casa = X.agua ? margem(0.9) : X.em ? lugar(...X.em, 5, X.longe > 3 ? 3 : 1.8) : lugar(GX + Math.cos(a) * rr, GZ + Math.sin(a) * rr, 9);
  const G = porte(modelo), st = ator(gAni[modelo], alto * G, casa.x, casa.z, rnd() * 6.28, rnd() < 0.5 ? 'Comer' : 'Parado');
  const A = { st, nome, modelo, heb, hebr, casa, alvo: null, espera: 1 + rnd() * 4, nomeado: false, vel: (X.nat ? X.nat * 0.85 : alto > 1.2 ? 0.9 : 0.6) * Math.sqrt(G), longe: (X.longe || 2.0) * Math.pow(G, 0.7) + 0.6, fica: !!X.fica, agua: !!X.agua };
  if (X.nat) st.alt = X.nat * G / 0.72;      // (o ritmo do passo, para o pé não deslizar)
  ANIMAIS.push(A);
  A.it = INT.pessoa(nome, st, () => {
    const L = [];
    if (primeira) L.push('“E tudo o que Adão chamou a toda a alma vivente, isso foi o seu nome.” (Gn 2.19)');
    if (!heb || X.nota?.startsWith('Contexto')) {
      L.push('Adão olha para ' + nome + ' e lhe dá um nome.');
      L.push(X.nota || 'Contexto: o hebraico bíblico não tem uma palavra conhecida para ' + nome.replace(/^(o|a) /, '') + '. O texto não diz que nomes Adão deu.');
      return L;
    }
    L.push('Adão olha para ' + nome + ' e lhe dá um nome: “' + heb[0].toUpperCase() + heb.slice(1) + '”.');
    L.push('Contexto: ' + heb + ' (' + hebr + ') é a palavra do hebraico bíblico para ' + nome.replace(/^(o|a) /, '') + '. O texto não diz que nomes Adão deu.');
    if (X.nota) L.push(X.nota);
    return L;
  }, { r: A.longe + 0.7, verbo: 'dar nome', titulo: '', quando: () => !A.nomeado, fim: () => {
    primeira = false; A.nomeado = true; E.nomeados++; A.espera = 2; A.alvo = null;
    if (E.aoNomear) E.aoNomear(E.nomeados);      // (a cena da mulher: cenas.js)
    if (E.nomeados === LISTA.length) setTimeout(() => {
      fala('“E Adão pôs os nomes a todo o gado, e às aves dos céus, e a todo animal do campo…” (Gn 2.20)');
      setTimeout(() => fala(''), 11000);
    }, 600);
  } });
  A.it.vira = true;      // (fica virado para Adão depois)
}

// ---------- o passo dos animais ----------
// pastam e andam devagar perto de casa; o que ainda não tem nome, quando Adão chega perto, vem até ele e espera
// (e ninguém atravessa tronco: quem encosta num é posto para o lado)
function desvia(o) { for (const c of CIRC) { const x = o.position.x - c.x, z = o.position.z - c.z, d = Math.hypot(x, z), r = c.r + 0.35; if (d < r && d > 1e-3) { o.position.x = c.x + x / d * r; o.position.z = c.z + z / d * r; } } }
// ninguém para entre Adão e a câmera: quem está nesse corredor sai para o lado
const CORPO = { elefante: 1.9, girafa: 1.5, boi: 0.9, cavalo: 0.9, zebra: 0.9, leao: 0.8 };
function saiDaFrente(st, raio, pj, cam, dt) {
  if (E.cine || !cam) return false;
  const o = st.o.position, dx = cam.x - pj.x, dz = cam.z - pj.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  // (a câmera olha de cima: só tapa Adão quem está a poucos passos dele, conforme o tamanho)
  const t = (o.x - pj.x) * ux + (o.z - pj.z) * uz, q = (o.x - pj.x) * -uz + (o.z - pj.z) * ux, meia = raio + 0.7;
  if (t < 0.3 || t > raio * 3.2 + 0.2 || Math.abs(q) > meia) return false;
  const s = q < 0 ? -1 : 1; anda(st, new THREE.Vector3(o.x - uz * s * 2, 0, o.z + ux * s * 2), dt, 1.6); return true;
}
function animaisPasso(dt, pj, rumo = 0, cam = null) {
  for (const A of ANIMAIS) {
    desvia(A.st.o);
    const corpo = (CORPO[A.modelo] || 0.45) * porte(A.modelo), naArvore = Math.hypot(pj.x - CABECA.x, pj.z - CABECA.z) < 9;
    if (saiDaFrente(A.st, corpo, pj, cam, dt) || (naArvore && saiDaFrente(A.st, corpo + 1.5, CABECA, cam, dt))) { A.alvo = null; A.espera = 2; A.parar = true; continue; }
    if (A.parar) { A.parar = false; A.st.toca('Parado'); }
    const o = A.st.o, d = Math.hypot(pj.x - o.position.x, pj.z - o.position.z);
    o.visible = E.cine || d < 70;
    if (A.fica && !A.nomeado && d < 6 && !E.cine) {      // o pavão e o flamingo não saem do lugar: só se viram para ele
      A.st.toca('Parado'); let k = Math.atan2(pj.x - o.position.x, pj.z - o.position.z) - o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); o.rotation.y += k * Math.min(1, dt * 1.6); continue;
    }
    if (!A.fica && !A.nomeado && d < Math.max(9.5, A.longe + 4) && !E.cine) {
      // para ao lado e um pouco à frente dele, do lado em que já está (por trás, tapava Adão da câmera)
      let l = Math.atan2(o.position.x - pj.x, o.position.z - pj.z) - rumo; l = Math.atan2(Math.sin(l), Math.cos(l));
      // (mas não do lado da câmera, onde ele taparia Adão)
      const lc = (s) => cam ? (Math.sin(rumo + s * 1.05) * (cam.x - pj.x) + Math.cos(rumo + s * 1.05) * (cam.z - pj.z)) / (Math.hypot(cam.x - pj.x, cam.z - pj.z) || 1) : 0;
      const s0 = l < 0 ? -1 : 1, s1 = lc(s0) > 0.45 && lc(-s0) < lc(s0) - 0.3 ? -s0 : s0, g = rumo + s1 * 1.05, alvo = new THREE.Vector3(pj.x + Math.sin(g) * A.longe, 0, pj.z + Math.cos(g) * A.longe);
      if (Math.hypot(alvo.x - o.position.x, alvo.z - o.position.z) > 0.35 && d > A.longe * 0.6 && !(A.preso > 0.8)) {
        const x = o.position.x, z = o.position.z; anda(A.st, alvo, dt, A.vel * 1.5); desvia(o);
        // barrado por um tronco: para onde está, em vez de andar no lugar (e tenta de novo quando Adão se afasta)
        A.preso = Math.hypot(o.position.x - x, o.position.z - z) < A.vel * dt * 0.5 ? (A.preso || 0) + dt : 0; A.px = pj.x; A.pz = pj.z;
      }
      else { A.st.toca('Parado'); const ang = Math.atan2(pj.x - o.position.x, pj.z - o.position.z); let k = ang - o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); o.rotation.y += k * Math.min(1, dt * 4); }
      if (A.preso > 0.8 && Math.hypot(pj.x - A.px, pj.z - A.pz) > 1.5) A.preso = 0;
      continue;
    }
    if (A.espera > 0) { A.espera -= dt; continue; }
    if (!A.alvo) { A.alvo = A.agua ? margem() : lugar(A.casa.x, A.casa.z, A.fica ? 3 : 5); }
    if (anda(A.st, A.alvo, dt, A.vel)) { A.alvo = null; A.espera = 3 + rnd() * 6; A.st.toca(rnd() < 0.6 ? 'Comer' : 'Parado'); }
    chao(A.st);
  }
}

export { ANIMAIS, animaisPasso, margem, lugar, saiDaFrente, CORPO, porte };
