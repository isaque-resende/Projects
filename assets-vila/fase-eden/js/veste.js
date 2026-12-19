// Éden: a veste de luz de Adão e de Eva (tradição: Ellen G. White, Patriarcas e Profetas, cap. 2, p. 45).
// Os modelos vêm de M:/Claude/npcs/scripts/adao.py.
import * as THREE from 'three';

const gradiente = (pts = [[0, 0.2], [0.2, 0.34], [0.38, 0.46], [0.55, 0.3], [0.78, 0.09], [1, 0]]) => {
  const cl = document.createElement('canvas'); cl.width = cl.height = 128; const c = cl.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [p, a, cor = '255,190,92'] of pts) g.addColorStop(p, `rgba(${cor},${a})`);
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cl);
};
let GRAD = null;
const _la = new THREE.Vector3(), _ca = new THREE.Vector3();

// O contorno: regata, sem mangas, com decote, e a barra acima do joelho. É medido na pose de repouso do modelo (1,72 m, de
// braços abertos), ponto a ponto na tela, para a borda sair lisa. A cor de vértice do modelo só separa o corpo (1) do cabelo (0).
//   ombro: onde o braço começa (x); pele: a cor da perna, que cobre o branco da textura onde a luz não chega
const CORPO = {
  adao: { ombro: 0.178, pele: [0.482, 0.227, 0.131], cabelo: false },
  mulher: { ombro: 0.139, pele: [0.638, 0.323, 0.175], cabelo: true },      // (o cabelo comprido, escuro na textura, não acende)
};
const GLSL = (c) => `
float regata(vec3 p) {
  float x = abs(p.x), o = ${c.ombro.toFixed(3)};
  float cava = o * (0.74 + 0.55 * pow(clamp((1.43 - p.y) / 0.16, 0.0, 1.0), 1.6)) + 0.4 * step(p.y, 1.27);
  float gola = mix(1.43, 1.385, smoothstep(-0.02, 0.03, p.z)) + 0.16 * pow(x / (o * 0.46), 3.0);
  return smoothstep(0.585, 0.635, p.y) * (1.0 - smoothstep(cava - 0.010, cava + 0.010, x)) * (1.0 - smoothstep(gola - 0.012, gola + 0.012, p.y)) * step(p.y, 1.50);
}`;

// veste o ator. O valor devolvido vai de 1 a 0 para apagar a luz (a queda).
export function vesteDeLuz(st, quem = 'adao') {
  const VESTE = { value: 1 }, corpos = [], K = CORPO[quem]; st.o.traverse((m) => { if (m.isMesh) corpos.push(m); });
  for (const m of corpos) {
    m.geometry.setAttribute('aVeste', m.geometry.attributes.color); m.castShadow = true;
    m.material = m.material.clone(); m.material.vertexColors = false;
    m.material.customProgramCacheKey = () => 'veste ' + quem;      // (sem isto, os dois dividiriam o mesmo shader)
    m.material.onBeforeCompile = (s) => {
      s.uniforms.uVeste = VESTE;
      s.vertexShader = 'attribute vec4 aVeste; varying float vVeste; varying vec3 vRep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeste = aVeste.r; vRep = position;');
      s.fragmentShader = 'uniform float uVeste; varying float vVeste; varying vec3 vRep;\n' + GLSL(K) + '\n' + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float tom = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          float luz = regata(vRep) * smoothstep(0.3, 0.9, vVeste) * uVeste${K.cabelo ? ' * mix(1.0, smoothstep(0.10, 0.26, tom), step(1.08, vRep.y))' : ''};
          // o branco da textura (a peça com que o modelo veio) vira pele onde a luz não chega: na coxa e no alto do peito
          float coxa = smoothstep(0.515, 0.55, vRep.y) * step(vRep.y, 0.75), alto = step(1.27, vRep.y) * step(vRep.y, 1.49) * max(smoothstep(0.30, 0.42, diffuseColor.b), smoothstep(0.16, 0.08, diffuseColor.r - diffuseColor.b) * smoothstep(0.08, 0.16, diffuseColor.r) * step(1.33, vRep.y)) * vVeste;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${K.pele.join(', ')}), max(coxa, alto));`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, luz));')
        // onde há luz, só luz: a pele some nela aos poucos, e sombra nenhuma cai em cima
        .replace('#include <opaque_fragment>', 'float borda = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); vec3 brilho = mix(vec3(0.90, 0.69, 0.35), vec3(1.5, 1.15, 0.62), borda); outgoingLight = mix(outgoingLight + brilho * borda * 0.08 * uVeste, brilho * (1.0 + 0.5 * borda), luz);\n#include <opaque_fragment>');
    };
  }
  // o clarão em volta do corpo: sempre um pouco à frente dele, de qualquer lado que se olhe (atrás ou no meio, o chão e as
  // pernas o cortavam numa linha reta, que parecia barra de roupa)
  const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: GRAD || (GRAD = gradiente()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  c.position.set(0, 0.95, 0); c.scale.set(1.35, 1.8, 1); st.o.add(c);
  c.onBeforeRender = (r, sc, cam) => { const e = c.matrixWorld.elements; _la.set(e[12], e[13], e[14]); _ca.setFromMatrixPosition(cam.matrixWorld); _la.sub(_ca); const perto = Math.min(1, Math.max(0.3, (_la.length() - 2) / 14)); _la.normalize().multiplyScalar(-1.6); e[12] += _la.x; e[13] += _la.y; e[14] += _la.z; c.material.opacity = VESTE.value * perto;      // (de perto, mais fraco, para não embaçar o rosto)
   };
  return VESTE;
}

// um clarão solto na cena (a luz em que a mulher aparece): some e cresce pelo tamanho e pela opacidade
export function clarao(scene) {
  const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: gradiente([[0, 1, '255,246,220'], [0.14, 0.85, '255,236,190'], [0.35, 0.38, '255,214,140'], [0.65, 0.1], [1, 0]]), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
  c.visible = false; scene.add(c); return c;
}
