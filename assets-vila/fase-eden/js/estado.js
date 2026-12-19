// Éden: a base da fase. Tela e luz (a manhã no jardim), o layout que vem do Blender, o estado do jogo e os obstáculos.
// Todos os outros módulos partem daqui. O roteiro está em fase-eden/roteiro.md.
import * as THREE from 'three';
import { criaBase } from '../../limpo-motor/base.js';
import { criaColisao } from '../../limpo-motor/colisao.js';
import { criaUI } from '../../limpo-motor/ui.js';

// céu da manhã no jardim: azul limpo em cima, um dourado claro perto do horizonte (a mesma cor da bruma)
const CEU = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#9cc7ea'); gr.addColorStop(0.55, '#dcebe4'); gr.addColorStop(1, '#f1e6c4'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const { renderer, scene, sun, hemi, rnd, texChao } = criaBase({
  fundo: CEU, neblina: [0xe6ecc8, 48, 130], ceu: [0xeaf4ff, 0xa9b46a, 1.45], sol: [0xfff0cc, 2.9], alcanceSombra: 100, semente: 12,
});

const sm = (a, b, x) => { let k = (x - a) / (b - a); k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- layout exportado do Blender (eden_layout.json) ----------
const LAY = await (await fetch('../fase-eden/eden_layout.json?v=12')).json();
const DE = new URLSearchParams(location.search).get('de');      // ?de=jardim pula a abertura (testes)

// ---------- estado do jogo ----------
const E = {
  fora: false,            // true = o jogador não comanda (pergunta, transição)
  alvoToque: null,
  jogVy: 0, jogNoChao: true,
  dist: 19.5, distAlvo: 19.5,   // distância da câmera (pinça, roda e os botões da câmera livre)
  nomeados: 0,            // quantos animais já receberam nome (Gn 2.19-20); não é placar: só para a legenda de Gn 2.20
};

// ---------- obstáculos e interface (do motor comum) ----------
const { CAIXAS, CIRC, bate, fundo } = criaColisao(0.25);
CIRC.push(...LAY.obst.map(([x, z, r]) => ({ x, z, r })));
const { botao, fade, fala, dialogo, textoBotao } = criaUI(E);

export { LAY, DE, scene, texChao, rnd, V3, sm, CIRC, CAIXAS, E, renderer, bate, fundo, fala, botao, fade, sun, hemi, dialogo, textoBotao };
