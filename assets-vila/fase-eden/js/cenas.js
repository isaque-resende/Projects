// Éden: as cenas, com a câmera de cinema (limpo-motor/cine.js). O roteiro está em fase-eden/roteiro.md.
//  0. A estrada de Emaús: "começando por Moisés…" (Lc 24.27), na tela escura (Jesus não aparece no Éden).
//  1. O sétimo dia (Gn 2.1-3): o jardim visto de longe, só o texto citado, sem mecânica.
//  2. O jardim (Gn 2.8): a câmera desce até Adão, envolto em luz (tradição, rotulada na tela).
//  3. A mulher (Gn 2.18-25): o sono, a luz, ela é trazida a Adão, e as palavras dele, só as do texto. De Deus, só a luz.
import * as THREE from 'three';
import { pos, lerpAng } from '../../limpo-motor/atores.js';
import { criaCine } from '../../limpo-motor/cine.js';
import { scene, E, fala, fade, LAY, DE } from './estado.js';
import { terreno, arvoresPerto } from './cenario.js';
import { jog, camera, CAM, AURA } from './jogador.js';
import { MULHER } from './mulher.js';
import { ANIMAIS, CORPO, porte } from './animais.js';
import { anda, chao } from './gente.js';
import { clarao } from './veste.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CINE = criaCine({ camera, E, chao: (x, z) => terreno(x, z), obstaculos: arvoresPerto, deOnde: () => ({ alvo: CAM.olho.clone(), pos: camera.position.clone() }), fovCena: 36 });
const CENA = { fase: '', t: 0 };
const cab = (st, dy = 0) => () => { const h = st.cab || (st.cab = st.o.getObjectByName('Head')); const p = h ? pos(h) : st.o.position.clone().setY(st.o.position.y + 1.5); p.y += dy; return p; };
const [kx, kz] = LAY.clareira, CLAREIRA = V3(kx, terreno(kx, kz) + 1, kz), EDEN = V3(LAY.eden[0] - 10, terreno(LAY.eden[0] - 10, LAY.eden[1]) + 1, LAY.eden[1]);      // (no chão da clareira: a 4 m, o alvo ficava dentro da copa, e a lente entrava nela)

// ---------- 0. a estrada de Emaús, na tela escura ----------
const ESTRADA = [
  [0.0, 'A estrada de Emaús, domingo à tarde.'],
  [3.4, '“E, começando por Moisés e por todos os profetas, explicava-lhes o que dele se achava em todas as Escrituras.” (Lc 24.27)'],
];
function abertura() {
  CENA.fase = 'estrada'; E.fora = true;
  fade.style.opacity = 1;
  for (const [t, txt] of ESTRADA) setTimeout(() => { if (CENA.fase === 'estrada') fade.textContent = txt; }, t * 1000);
  setTimeout(() => { if (CENA.fase !== 'estrada') return; fade.style.opacity = 0; setTimeout(() => { fade.textContent = ''; }, 900); E.fora = false; setimo(); }, 10500);
}

// ---------- 1 e 2. o sétimo dia, e o jardim ----------
const NEVOA = { near: 0, far: 0 };
function setimo() {
  CENA.fase = 'setimo';
  NEVOA.near = scene.fog.near; NEVOA.far = scene.fog.far; scene.fog.near = 260; scene.fog.far = 900;      // (os planos de longe mostram o Éden inteiro: com a névoa do jogo, ficavam lavados)
  CINE.roda([
    { alvo: () => EDEN, dist: 150, el: 24, yaw: 215, corte: true, fixo: true, k: 1, kd: 1, dur: 6.0, aoEntrar: () => fala('“Assim os céus, e a terra, e todo o seu exército foram acabados.” (Gn 2.1)') },
    { alvo: () => EDEN.clone().lerp(CLAREIRA, 0.6), dist: 105, el: 19, yaw: 236, fixo: true, k: 0.5, kd: 0.4, dur: 8.0, aoEntrar: () => fala('“E, havendo Deus acabado no dia sétimo a sua obra, que tinha feito, descansou no sétimo dia de toda a sua obra, que tinha feito.” (Gn 2.2)') },
    { alvo: () => CLAREIRA, dist: 58, el: 17, yaw: 262, fixo: true, k: 0.5, kd: 0.4, dur: 7.5, aoEntrar: () => fala('“E abençoou Deus o dia sétimo e o santificou; porque nele descansou de toda a sua obra, que Deus criara e fizera.” (Gn 2.3)') },
    // (do sudeste e do alto, como a câmera do jogo: é o lado em que o mapa não deixa nada tapar as trilhas)
    { alvo: cab(jog, -1.2), dist: 23, el: 30, yaw: 62, corte: true, k: 2, kd: 1, titulo: 'O jardim no Éden', dur: 6.5,
      aoEntrar: () => fala('“E plantou o SENHOR Deus um jardim no Éden, da banda do Oriente; e pôs ali o homem que tinha formado.” (Gn 2.8)') },
    { alvo: cab(jog, -0.9), dist: 14, el: 31, yaw: 40, k: 1.2, kd: 0.8, dur: 7.5,
      aoEntrar: () => fala('Tradição: a luz em volta de Adão vem de Ellen G. White (Patriarcas e Profetas, cap. 2, p. 45): antes da queda, uma veste de luz os cobria. O texto diz que estavam nus e não se envergonhavam (Gn 2.25). A grande estatura dele também é tradição (mesma página; História da Redenção, p. 21).') },
  ], () => fimAbertura(), { aoPular: () => fimAbertura() });
}
function fimAbertura() {
  fala(''); CENA.fase = 'livre';
  if (NEVOA.far) { scene.fog.near = NEVOA.near; scene.fog.far = NEVOA.far; NEVOA.far = 0; }
  setTimeout(() => { if (CENA.fase === 'livre' && !E.cine) { fala('“E tomou o SENHOR Deus o homem e o pôs no jardim do Éden para o lavrar e o guardar.” (Gn 2.15)'); setTimeout(() => fala(''), 8000); } }, 1500);
}

// ---------- 3. a mulher ----------
// Começa depois do sexto animal que recebe nome (adaptação: no texto, são todos; os que faltam ainda se pode nomear depois).
const QUANTOS = 6, TR = LAY.trilhas[0].map(([x, z]) => V3(x, terreno(x, z), z)), perto = (x, z) => TR.reduce((m, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(m.x - x, m.z - z) ? p : m)).clone();
const LEITO = perto(81.5, 1.8), LUGAR = perto(90.5, 2.8), RUMO = Math.atan2(LUGAR.x - LEITO.x, LUGAR.z - LEITO.z);      // (na trilha larga, onde nada tapa a câmera)
const CLARAO = clarao(scene), _Y = V3(0, 1, 0), _X = V3(1, 0, 0), AURA0 = AURA.intensity;
const M = { vira: null, deita: 0, luz: 0, luzAlvo: 0, anda: false };
const deita = () => {      // de costas no chão, com a cabeça para o lado oposto ao da mulher
  jog.o.position.set(LEITO.x + Math.sin(RUMO) * 1.9, terreno(LEITO.x, LEITO.z) + 0.30, LEITO.z + Math.cos(RUMO) * 1.9);
  jog.o.quaternion.setFromAxisAngle(_Y, RUMO).multiply(new THREE.Quaternion().setFromAxisAngle(_X, -Math.PI / 2));
};
const levanta = () => { M.deita = 0; jog.o.rotation.set(0, RUMO, 0); jog.o.position.set(LEITO.x, terreno(LEITO.x, LEITO.z), LEITO.z); };
const meioDeles = () => jog.o.position.clone().lerp(MULHER.o.position, 0.5).add(V3(0, 1.9, 0));
const LEGENDA = { v21: '“Então, o SENHOR Deus fez cair um sono pesado sobre Adão, e este adormeceu; e tomou uma das suas costelas e cerrou a carne em seu lugar.” (Gn 2.21)' };
function cenaMulher() {
  if (E.mulher || CENA.fase === 'mulher') return;
  CENA.fase = 'mulher'; E.alvoToque = null; fala('');
  // ninguém no meio da cena: os animais que estão na trilha voltam para casa, ou esperam na beira
  const abre = () => { for (const A of ANIMAIS) { const o = A.st.o.position, r = (CORPO[A.modelo] || 0.45) * porte(A.modelo); let q = 1e9; for (let k = -0.3; k <= 1.3; k += 0.1) q = Math.min(q, Math.hypot(o.x - (LEITO.x + (LUGAR.x - LEITO.x) * k), o.z - (LEITO.z + (LUGAR.z - LEITO.z) * k))); if (q < r + 4.5) { const s = r + 5.5, n = V3(Math.cos(RUMO), 0, -Math.sin(RUMO)); const lado = n.x + n.z < 0 ? 1 : -1; o.x = LEITO.x + (o.x - LEITO.x) * 0.6 + n.x * lado * s; o.z = LEITO.z + n.z * lado * s + (LUGAR.z - LEITO.z) * 0.5; chao(A.st); } A.alvo = null; A.espera = 60; A.st.toca('Parado'); if (A.fica) A.st.o.rotation.y = Math.atan2(LEITO.x - o.x, LEITO.z - o.z); } };
  const falas = (t) => () => fala(t), leito = () => V3(LEITO.x, terreno(LEITO.x, LEITO.z) + 0.6, LEITO.z), la = () => V3(LUGAR.x, terreno(LUGAR.x, LUGAR.z) + 1.8, LUGAR.z);
  abre(); levanta();      // (a cena toda é na encruzilhada, aonde quer que ele estivesse: ali nada tapa a câmera)
  CINE.roda([
    { alvo: cab(jog, -1.2), dist: 24, el: 38, yaw: 45, corte: true, fixo: true, k: 1.5, kd: 1, dur: 8.5, aoEntrar: falas('“E Adão pôs os nomes a todo o gado, e às aves dos céus, e a todo animal do campo; mas para o homem não se achava adjutora que estivesse como diante dele.” (Gn 2.20)') },
    { alvo: leito, dist: 17, el: 40, yaw: 38, corte: true, fixo: true, k: 0.6, kd: 0.5, titulo: 'O sono de Adão', dur: 5.5, aoEntrar: () => { abre(); M.deita = 1; fala(LEGENDA.v21); } },
    { alvo: leito, dist: 13, el: 44, yaw: 52, fixo: true, k: 0.5, kd: 0.4, dur: 6.0, aoEntrar: () => { M.onde = leito; M.luzAlvo = 0.55; } },
    { alvo: la, dist: 19, el: 33, yaw: 48, corte: true, fixo: true, k: 0.6, kd: 0.5, dur: 3.6, aoEntrar: () => { M.onde = la; M.luz = 0.1; M.luzAlvo = 1.1; fala('“E da costela que o SENHOR Deus tomou do homem formou uma mulher…” (Gn 2.22)'); } },
    { alvo: la, dist: 15, el: 31, yaw: 42, fixo: true, k: 0.6, kd: 0.6, dur: 5.4, aoEntrar: () => { const o = MULHER.o; o.visible = true; o.position.copy(LUGAR); o.rotation.y = 0.5; chao(MULHER); MULHER.toca('Parado'); M.luzAlvo = 0; } },
    { alvo: meioDeles, dist: 24, el: 34, yaw: 45, corte: true, fixo: true, k: 1.4, kd: 0.8, titulo: 'A mulher', dur: 6.8, aoEntrar: () => { levanta(); M.luz = M.luzAlvo = 0; M.anda = true; fala('“…e trouxe-a a Adão.” (Gn 2.22)'); } },
    { alvo: meioDeles, dist: 15, el: 32, yaw: 40, fixo: true, k: 1.2, kd: 0.9, dur: 9.5, aoEntrar: () => { CENA.clipe = 'Conversando'; fala('“E disse Adão: Esta é agora osso dos meus ossos e carne da minha carne; esta será chamada varoa, porquanto do varão foi tomada.” (Gn 2.23)'); } },
    { alvo: meioDeles, dist: 15, el: 31, yaw: 48, fixo: true, k: 0.6, kd: 0.5, dur: 8.0, aoEntrar: () => { CENA.clipe = ''; M.vira = 0.7; fala('“Portanto, deixará o varão o seu pai e a sua mãe e apegar-se-á à sua mulher, e serão ambos uma carne.” (Gn 2.24)'); } },
    { alvo: meioDeles, dist: 26, el: 32, yaw: 45, fixo: true, k: 0.6, kd: 0.5, dur: 7.0, aoEntrar: falas('“E ambos estavam nus, o homem e a sua mulher; e não se envergonhavam.” (Gn 2.25)') },
  ], fimMulher);
}
function fimMulher() {      // (vale também para quem pula a cena)
  fala(''); CENA.fase = 'livre'; CENA.clipe = ''; M.anda = false; M.vira = null; M.luz = M.luzAlvo = 0; CLARAO.visible = false; AURA.intensity = AURA0;
  if (M.deita || Math.hypot(jog.o.position.x - LEITO.x, jog.o.position.z - LEITO.z) > 0.5) levanta();
  const o = MULHER.o; o.visible = true; if (Math.hypot(o.position.x - LEITO.x, o.position.z - LEITO.z) > 3.5) o.position.set(LEITO.x + Math.sin(RUMO) * 2.6, 0, LEITO.z + Math.cos(RUMO) * 2.6);
  o.rotation.y = RUMO + Math.PI; chao(MULHER); E.mulher = true;
  for (const A of ANIMAIS) if (A.espera > 10) A.espera = 1 + Math.random() * 4;
}
E.aoNomear = (n) => { if (n >= QUANTOS && !E.mulher) setTimeout(cenaMulher, 900); };

if (DE === 'mulher') { CENA.fase = 'livre'; fade.style.opacity = 0; fade.textContent = ''; setTimeout(cenaMulher, 1200); }      // ?de=mulher: direto na cena
else if (DE === 'jardim') { CENA.fase = 'livre'; fade.style.opacity = 0; fade.textContent = ''; }
else abertura();

function cenasPasso(dt) {
  CENA.t += dt;
  if (CENA.fase !== 'mulher') return;
  if (M.deita) deita();
  if (M.anda) { const f = V3(Math.sin(RUMO), 0, Math.cos(RUMO)), alvo = LEITO.clone().addScaledVector(f, 2.5); if (anda(MULHER, alvo, dt, 1.75)) { M.anda = false; MULHER.toca('Parado'); } }
  if (M.vira !== null) for (const [st, g] of [[jog, 0.25], [MULHER, -0.25]]) lerpAng(st.o, M.vira + g, Math.min(1, dt * 1.4));      // os dois, lado a lado, voltados para quem olha
  // a luz: cresce e se apaga em volta de quem está ali (não é figura de ninguém)
  M.luz += (M.luzAlvo - M.luz) * Math.min(1, dt * (M.luzAlvo > M.luz ? 1.1 : 0.9));
  CLARAO.visible = M.luz > 0.01; if (CLARAO.visible) { CLARAO.position.copy(M.onde()); CLARAO.scale.setScalar(5 + 7 * M.luz); CLARAO.material.opacity = Math.min(1, M.luz * 1.3); CLARAO.material.color.setScalar(1 + 1.6 * M.luz); }
  AURA.intensity = AURA0 * (1 + (M.deita ? 2 * M.luz : 0));
}

export { CINE, CENA, cenasPasso, cenaMulher };
