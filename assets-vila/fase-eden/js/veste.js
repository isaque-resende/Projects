// Éden: a veste de luz de Adão e de Eva (tradição: Ellen G. White, Patriarcas e Profetas, cap. 2, p. 45).
// A cor de vértice do modelo (M:/Claude/npcs/scripts/adao.py) diz quanto da luz cobre cada ponto: 1 é só luz, 0 é pele.
import * as THREE from 'three';

const gradiente = () => {
  const cl = document.createElement('canvas'); cl.width = cl.height = 128; const c = cl.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [p, a] of [[0, 0.2], [0.2, 0.34], [0.38, 0.46], [0.55, 0.3], [0.78, 0.09], [1, 0]]) g.addColorStop(p, `rgba(255,190,92,${a})`);
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cl);
};
let GRAD = null;
const _la = new THREE.Vector3(), _ca = new THREE.Vector3();

// veste o ator. O valor devolvido vai de 1 a 0 para apagar a luz (a queda).
export function vesteDeLuz(st, cabeloComprido = false) {
  const VESTE = { value: 1 }, corpos = []; st.o.traverse((m) => { if (m.isMesh) corpos.push(m); });
  for (const m of corpos) {
    m.geometry.setAttribute('aVeste', m.geometry.attributes.color); m.castShadow = true;
    m.geometry.computeBoundingBox(); const caixa = m.geometry.boundingBox; m.material = m.material.clone(); m.material.vertexColors = false;
    m.material.customProgramCacheKey = () => 'veste' + cabeloComprido;      // (sem isto, os dois dividiriam o mesmo shader)
    m.material.onBeforeCompile = (s) => {
      s.uniforms.uVeste = VESTE;
      s.vertexShader = 'attribute vec4 aVeste; varying float vVeste, vCabelo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvVeste = aVeste.r; vCabelo = ${cabeloComprido ? `step(${(caixa.min.y + 0.62 * (caixa.max.y - caixa.min.y)).toFixed(4)}, position.y)` : '0.0'};`);
      s.fragmentShader = 'uniform float uVeste; varying float vVeste, vCabelo;\n' + s.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat luz = smoothstep(0.0, 0.8, vVeste) * uVeste * mix(1.0, smoothstep(0.10, 0.26, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), vCabelo); normal = normalize(mix(normal, nonPerturbedNormal, luz));')
        // (o cabelo, escuro na textura, não acende.) Onde há luz, só luz: a pele some nela aos poucos, e sombra nenhuma cai em cima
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
