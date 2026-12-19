// Éden: a serpente, enrolada no galho baixo da árvore da ciência. Aqui ela só é vista: não fala, nem se move dali. A conversa
// com a mulher (Gn 3.1-5) é da cena da tentação.
// As asas são tradição (Ellen G. White, Patriarcas e Profetas, cap. 3, p. 53); no texto, ela passa a andar sobre o ventre na
// maldição (Gn 3.14). A pose sai da superfície do galho (M:/Claude/npcs/scripts/serpente_eden.py): por isso a origem, o giro
// e a escala daqui têm de ser os da árvore.
import * as THREE from 'three';
import { gAni } from './modelos.js';
import { ator } from './gente.js';
import { DUAS } from './cenario.js';
import { INT } from './interacoes.js';
import { E } from './estado.js';

const ESCALA = 1.9, arv = DUAS.ciencia;
const SERPENTE = ator(gAni.serpente, 1, arv.position.x, arv.position.z, arv.rotation.y, 'Galho');
SERPENTE.o.scale.setScalar(ESCALA); SERPENTE.o.position.copy(arv.position);
SERPENTE.o.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });      // (a caixa do modelo é a da serpente esticada no chão)
SERPENTE.o.updateMatrixWorld(true); SERPENTE.o.userData.mx.update(0.5); SERPENTE.o.updateMatrixWorld(true);
const CABECA = SERPENTE.o.getObjectByName('b00').getWorldPosition(new THREE.Vector3());

INT.coisa('a serpente', CABECA.x, CABECA.z, [
  '“Ora, a serpente era mais astuta que todas as alimárias do campo que o SENHOR Deus tinha feito.” (Gn 3.1)',
  'Tradição: as asas e o brilho vêm de Ellen G. White (Patriarcas e Profetas, cap. 3, p. 53), que a descreve, antes da maldição, como uma das criaturas mais belas, pousada nos ramos desta árvore. O texto bíblico não fala de asas; diz que depois ela andaria sobre o ventre (Gn 3.14).',
], { r: 5.0, verbo: 'olhar a serpente' });

const serpentePasso = (pj) => { SERPENTE.o.visible = E.cine || Math.hypot(pj.x - CABECA.x, pj.z - CABECA.z) < 75; };
export { SERPENTE, CABECA, serpentePasso };
