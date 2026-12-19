// Éden: os animais, e Adão dá nome a cada um (Gn 2.19-20).
// "Havendo, pois, o SENHOR Deus formado da terra todo animal do campo e toda ave dos céus, os trouxe a Adão, para este
// ver como lhes chamaria" (Gn 2.19): quando ele chega perto, o animal que ainda não tem nome vem até ele e espera.
// O texto não diz que nomes Adão deu: o jogo mostra a palavra do hebraico bíblico para cada animal (rótulo: contexto).
// Lobo, ovelha, raposa e pomba convivem sem medo: a todos foi dada "toda a erva verde por mantimento" (Gn 1.30).
// Dar nome não dá prêmio nem ponto; depois do último, só a legenda de Gn 2.20.
import * as THREE from 'three';
import { E, CIRC, fala, rnd } from './estado.js';
import { gAni } from './modelos.js';
import { ator, anda, chao } from './gente.js';
import { terreno, distRio, distTrilha } from './cenario.js';
import { INT } from './interacoes.js';
import { LAY } from './estado.js';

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
];
const [ECX, ECZ, ERX, ERZ] = LAY.eden, [GX, GZ, RJ] = LAY.jardim;
const livre = (x, z) => Math.hypot((x - ECX) / ERX, (z - ECZ) / ERZ) < 0.88 && distRio(x, z) > 1.0 && distTrilha(x, z) < 2.6 && Math.abs(Math.hypot(x - GX, z - GZ) - RJ) > 3 && !CIRC.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.2);
function lugar(cx, cz, r) {
  for (let i = 0; i < 200; i++) { const a = rnd() * Math.PI * 2, d = rnd() * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (livre(x, z)) return new THREE.Vector3(x, terreno(x, z), z); }
  return new THREE.Vector3(cx, terreno(cx, cz), cz);
}

const ANIMAIS = [];
let primeira = true;
for (const [i, [nome, modelo, alto, heb, hebr]] of LISTA.entries()) {
  // metade dentro do jardim, metade nos campos do Éden, logo fora da orla (os do campo vêm quando Adão sai)
  const a = (i / LISTA.length) * Math.PI * 2 + 0.3, rr = i % 2 ? RJ * 0.55 : RJ + 11, casa = lugar(GX + Math.cos(a) * rr, GZ + Math.sin(a) * rr, 9);
  const st = ator(gAni[modelo], alto, casa.x, casa.z, rnd() * 6.28, rnd() < 0.5 ? 'Comer' : 'Parado');
  const A = { st, nome, heb, hebr, casa, alvo: null, espera: 1 + rnd() * 4, nomeado: false, vel: alto > 1.2 ? 0.9 : 0.6 };
  ANIMAIS.push(A);
  A.it = INT.pessoa(nome, st, () => {
    const L = [];
    if (primeira) L.push('“E tudo o que Adão chamou a toda a alma vivente, isso foi o seu nome.” (Gn 2.19)');
    L.push('Adão olha para ' + nome + ' e lhe dá um nome: “' + heb[0].toUpperCase() + heb.slice(1) + '”.');
    L.push('Contexto: ' + heb + ' (' + hebr + ') é a palavra do hebraico bíblico para ' + nome.replace(/^(o|a) /, '') + '. O texto não diz que nomes Adão deu.');
    return L;
  }, { r: 2.6, verbo: 'dar nome', titulo: '', quando: () => !A.nomeado, fim: () => {
    primeira = false; A.nomeado = true; E.nomeados++; A.espera = 2; A.alvo = null;
    if (E.nomeados === LISTA.length) setTimeout(() => {
      fala('“E Adão pôs os nomes a todo o gado, e às aves dos céus, e a todo animal do campo; mas para o homem não se achava adjutora que estivesse como diante dele.” (Gn 2.20)');
      setTimeout(() => fala(''), 11000);
    }, 600);
  } });
  A.it.vira = true;      // (fica virado para Adão depois)
}

// ---------- o passo dos animais ----------
// pastam e andam devagar perto de casa; o que ainda não tem nome, quando Adão chega perto, vem até ele e espera
// (e ninguém atravessa tronco: quem encosta num é posto para o lado)
function desvia(o) { for (const c of CIRC) { const x = o.position.x - c.x, z = o.position.z - c.z, d = Math.hypot(x, z), r = c.r + 0.35; if (d < r && d > 1e-3) { o.position.x = c.x + x / d * r; o.position.z = c.z + z / d * r; } } }
function animaisPasso(dt, pj, rumo = 0) {
  for (const A of ANIMAIS) {
    desvia(A.st.o);
    const o = A.st.o, d = Math.hypot(pj.x - o.position.x, pj.z - o.position.z);
    if (!A.nomeado && d < 8 && !E.cine) {
      // para ao lado e um pouco à frente dele, do lado em que já está (por trás, tapava Adão da câmera)
      let l = Math.atan2(o.position.x - pj.x, o.position.z - pj.z) - rumo; l = Math.atan2(Math.sin(l), Math.cos(l));
      const g = rumo + (l < 0 ? -1 : 1) * 1.05, alvo = new THREE.Vector3(pj.x + Math.sin(g) * 2.0, 0, pj.z + Math.cos(g) * 2.0);
      if (Math.hypot(alvo.x - o.position.x, alvo.z - o.position.z) > 0.35 && d > 1.2) anda(A.st, alvo, dt, A.vel * 1.5);
      else { A.st.toca('Parado'); const ang = Math.atan2(pj.x - o.position.x, pj.z - o.position.z); let k = ang - o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); o.rotation.y += k * Math.min(1, dt * 4); }
      continue;
    }
    if (A.espera > 0) { A.espera -= dt; continue; }
    if (!A.alvo) { A.alvo = lugar(A.casa.x, A.casa.z, 5); }
    if (anda(A.st, A.alvo, dt, A.vel)) { A.alvo = null; A.espera = 3 + rnd() * 6; A.st.toca(rnd() < 0.6 ? 'Comer' : 'Parado'); }
    chao(A.st);
  }
}

export { ANIMAIS, animaisPasso };
