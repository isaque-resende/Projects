// Éden: o que se olha no jardim (Gn 2.8-17). Todas as falas de Deus são só citação do texto.
import { dialogo, LAY } from './estado.js';
import { criaInteracoes } from '../../limpo-motor/interacoes.js';

const INT = criaInteracoes(dialogo);
const P = (n) => [LAY[n][0], LAY[n][2]];

INT.coisa('a árvore da vida', ...P('vida'), [
  '“E o SENHOR Deus fez brotar da terra toda árvore agradável à vista e boa para comida, e a árvore da vida no meio do jardim.” (Gn 2.9)',
  'Adaptação: o texto não diz de que espécie era a árvore nem que fruto dava. Os frutos dourados são do jogo.',
], { r: 4.6, verbo: 'olhar a árvore da vida' });
INT.coisa('a árvore da ciência do bem e do mal', ...P('ciencia'), [
  '“…e a árvore da ciência do bem e do mal.” (Gn 2.9)',
  '“E ordenou o SENHOR Deus ao homem, dizendo: De toda árvore do jardim comerás livremente, mas da árvore da ciência do bem e do mal, dela não comerás; porque, no dia em que dela comeres, certamente morrerás.” (Gn 2.16-17)',
  'Adaptação: o texto não diz que fruto era (não era, necessariamente, uma maçã). Os frutos vermelhos são do jogo.',
], { r: 4.2, verbo: 'olhar a árvore da ciência' });
INT.coisa('o rio', ...P('fonte'), [
  '“E saía um rio do Éden para regar o jardim…” (Gn 2.10)',
  'O rio vem das colinas do Éden, a oeste, e corre para o jardim.',
], { r: 5.0, verbo: 'olhar o rio' });
INT.coisa('onde o rio entra no jardim', ...P('rio_entra'), [
  '“E saía um rio do Éden para regar o jardim…” (Gn 2.10)',
], { r: 5.0, verbo: 'olhar o rio' });
INT.coisa('o remanso do rio', LAY.lago[0] + 5.5, LAY.lago[1], [
  '“E disse Deus: Produzam as águas abundantemente répteis de alma vivente; e voem as aves sobre a face da expansão dos céus.” (Gn 1.20)',
  'Adaptação: o texto fala do rio. Este remanso, os peixes que saltam e os flamingos são do jogo.',
], { r: 3.5, verbo: 'olhar a água' });
INT.coisa('a entrada do jardim', ...P('leste'), [
  '“E plantou o SENHOR Deus um jardim no Éden, da banda do Oriente.” (Gn 2.8)',
  'O jardim fica dentro da terra do Éden, a leste. Daqui se vê o Éden em volta.',
], { r: 5.0, verbo: 'olhar a entrada do jardim' });
INT.coisa('onde o rio se divide', ...P('divisao'), [
  '“…e dali se dividia e se tornava em quatro braços.” (Gn 2.10)',
  'O rio atravessa o jardim e, ao sair dele, se divide. O texto dá o nome dos quatro: Pisom, Giom, Hidéquel e Eufrates. O lugar exato do Éden não se sabe.',
], { r: 4.5, verbo: 'olhar a divisão do rio' });
INT.coisa('o Pisom', ...P('pisom'), [
  '“O nome do primeiro é Pisom: este é o que rodeia toda a terra de Havilá, onde há ouro. E o ouro dessa terra é bom: ali há o bdélio e a pedra sardônica.” (Gn 2.11-12)',
], { r: 4.0, verbo: 'olhar o primeiro braço' });
INT.coisa('o Giom', ...P('giom'), [
  '“E o nome do segundo rio é Giom: este é o que rodeia toda a terra de Cuxe.” (Gn 2.13)',
], { r: 4.0, verbo: 'olhar o segundo braço' });
INT.coisa('o Hidéquel', ...P('hidequel'), [
  '“E o nome do terceiro rio é Hidéquel: este é o que vai para a banda do oriente da Assíria.” (Gn 2.14)',
], { r: 4.0, verbo: 'olhar o terceiro braço' });
INT.coisa('o Eufrates', ...P('eufrates'), [
  '“E o quarto rio é o Eufrates.” (Gn 2.14)',
], { r: 4.0, verbo: 'olhar o quarto braço' });

export { INT };
