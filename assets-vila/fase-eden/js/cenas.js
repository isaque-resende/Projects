// Éden: as cenas, com a câmera de cinema (limpo-motor/cine.js). O roteiro está em fase-eden/roteiro.md.
//  0. A estrada de Emaús: "começando por Moisés…" (Lc 24.27), na tela escura (Jesus não aparece no Éden).
//  1. O sétimo dia (Gn 2.1-3): o jardim visto de longe, só o texto citado, sem mecânica.
//  2. O jardim (Gn 2.8): a câmera desce até Adão, envolto em luz (tradição, rotulada na tela).
import * as THREE from 'three';
import { pos } from '../../limpo-motor/atores.js';
import { criaCine } from '../../limpo-motor/cine.js';
import { scene, E, fala, fade, LAY, DE } from './estado.js';
import { terreno, arvoresPerto } from './cenario.js';
import { jog, camera, CAM } from './jogador.js';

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
if (DE === 'jardim') { CENA.fase = 'livre'; fade.style.opacity = 0; fade.textContent = ''; }
else abertura();

function cenasPasso(dt) { CENA.t += dt; }

export { CINE, CENA, cenasPasso };
