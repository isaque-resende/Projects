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
export function vesteDeLuz(st) {
  const VESTE = { value: 1 }, corpos = []; st.o.traverse((m) => { if (m.isMesh) corpos.push(m); });
  for (const m of corpos) {
    m.geometry.setAttribute('aVeste', m.geometry.attributes.color); m.castShadow = true;
    m.material = m.material.clone(); m.material.vertexColors = false;
    m.material.onBeforeCompile = (s) => {
      s.uniforms.uVeste = VESTE;
      s.vertexShader = 'attribute vec4 aVeste; varying float vVeste;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeste = aVeste.r;');
      s.fragmentShader = 'uniform float uVeste; varying float vVeste;\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat luz = smoothstep(0.0, 0.8, vVeste) * uVeste; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.31, 0.17), luz);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, luz));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat borda = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); totalEmissiveRadiance += mix(vec3(0.62, 0.44, 0.21), vec3(1.0, 0.80, 0.48), borda) * (0.60 * luz + 1.0 * borda * (0.12 + 0.88 * luz) * uVeste);');
    };
    // o halo: uma casca um pouco maior que o corpo, que se desfaz na borda, para a luz não ter contorno de roupa
    const halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    halo.onBeforeCompile = (s) => {
      s.uniforms.uVeste = VESTE;
      s.vertexShader = 'attribute vec4 aVeste; varying float vVeste; varying vec3 vNo, vVi;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeste = aVeste.r; transformed += normal * 0.045 * aVeste.r;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvNo = transformedNormal; vVi = -mvPosition.xyz;');
      s.fragmentShader = 'uniform float uVeste; varying float vVeste; varying vec3 vNo, vVi;\n' + s.fragmentShader
        .replace('#include <color_fragment>', 'float f = max(0.0, dot(normalize(vNo), normalize(vVi))); diffuseColor = vec4(1.0, 0.74, 0.38, 0.24 * f * f * f * vVeste * uVeste);');
    };
    const h = new THREE.SkinnedMesh(m.geometry, halo); h.name = 'Halo'; h.bind(m.skeleton, m.bindMatrix); h.frustumCulled = false; h.castShadow = h.receiveShadow = false; h.position.copy(m.position); h.quaternion.copy(m.quaternion); h.scale.copy(m.scale); m.parent.add(h);
  }
  // o clarão em volta do corpo: sempre um pouco à frente dele, de qualquer lado que se olhe (atrás ou no meio, o chão e as
  // pernas o cortavam numa linha reta, que parecia barra de roupa)
  const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: GRAD || (GRAD = gradiente()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  c.position.set(0, 0.8, 0); c.scale.set(1.75, 2.5, 1); st.o.add(c);
  c.onBeforeRender = (r, sc, cam) => { const e = c.matrixWorld.elements; _la.set(e[12], e[13], e[14]); _ca.setFromMatrixPosition(cam.matrixWorld); _la.sub(_ca); const perto = Math.min(1, Math.max(0.3, (_la.length() - 2) / 14)); _la.normalize().multiplyScalar(-1.6); e[12] += _la.x; e[13] += _la.y; e[14] += _la.z; c.material.opacity = VESTE.value * perto;      // (de perto, mais fraco, para não embaçar o rosto)
   };
  return VESTE;
}
