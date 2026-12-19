// Éden: baixa de uma vez todos os modelos da fase, mais as peças citadas no layout (KIT).
import { baixar } from '../../limpo-motor/base.js';
import { carregaKit } from '../../limpo-motor/layout.js';
import { LAY } from './estado.js';

const ANIMAIS = ['cavalo', 'boi', 'jumento', 'ovelha', 'cabra', 'gazela', 'ibex', 'lobo', 'raposa', 'pomba1',
  'leao', 'elefante', 'girafa', 'zebra', 'tucano', 'pavao', 'flamingo', 'arara', 'peixe', 'borboleta'];
const [gCen, gJog, gFlores, KIT, ...gAnimais] = await Promise.all([
  baixar('../fase-eden/eden_cenario.glb?v=12'), baixar('../vila-betania/discipulo_acoes.glb'), baixar('../flores/flores.glb'),
  carregaKit(LAY.objetos),
  ...ANIMAIS.map((a) => baixar('../animais/' + a + '.glb')),
]);
const gAni = Object.fromEntries(ANIMAIS.map((a, i) => [a, gAnimais[i]]));

export { gCen, gJog, gFlores, KIT, gAni };
