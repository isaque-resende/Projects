# Éden: gera a fase no Blender e grava eden.blend. Depois, quem manda é o .blend: mexa nele e rode o texto
# EXPORTAR_PARA_O_JOGO (aba Scripting > Run Script).
#
# Uso (só para criar a fase do zero):
#   blender -b --factory-startup -P eden_blender.py -- [--regerar-tudo]
# Se eden.blend já existe, ele NÃO é sobrescrito sem --regerar-tudo.
#
# Coordenadas do jogo (three.js): x (leste), y (altura); o norte é -z. No Blender: (x, -z, y), o norte é +y.
#
# O lugar (Gn 2.8-14). O Éden é a terra; o jardim fica dentro dela, a leste:
#   - "plantou o SENHOR Deus um jardim no Éden, da banda do Oriente" (2.8): o Éden é uma terra larga de prados e colinas
#     baixas, com árvores esparsas; o jardim fica na parte leste dela, fechado por uma orla viva de árvores e moitas,
#     com a entrada no leste (por onde se sairá: Gn 3.24, "ao oriente do jardim");
#   - "toda árvore agradável à vista e boa para comida" (2.9): dentro do jardim, figueiras, romãzeiras, amendoeiras
#     floridas, oliveiras, alfarrobeiras e tamareiras, numa mata densa com arbustos e flores, cortada por trilhas
#     (nada feito por mãos: sem parreiras em postes, sem muros);
#   - "a árvore da vida no meio do jardim, e a árvore da ciência do bem e do mal" (2.9): as duas numa clareira no meio;
#   - "saía um rio do Éden para regar o jardim; e dali se dividia e se tornava em quatro braços" (2.10): o rio nasce nas
#     colinas do Éden, a noroeste, corre para o leste, entra no jardim, atravessa-o regando e, ao sair, ao sul, divide-se
#     em quatro (Pisom, Giom, Hidéquel e Eufrates: 2.11-14), que seguem pela terra do Éden. Os braços são rasos: o
#     jogador anda neles com água pelo tornozelo. O lugar exato é desconhecido (o texto dá os nomes).
import bpy, bmesh, math, json, os, random, sys
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree

ROOT = r"M:\Claude\github\Projects-animais\assets-vila"
OUT = os.path.join(ROOT, 'fase-eden')
BLEND = os.path.join(OUT, 'eden.blend')
ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if os.path.exists(BLEND) and '--regerar-tudo' not in ARGV:
    raise SystemExit('eden.blend já existe: abra-o e use EXPORTAR_PARA_O_JOGO. Para recriar do zero, rode com --regerar-tudo.')
random.seed(7)


def sm(e0, e1, x):
    k = (x - e0) / (e1 - e0); k = 0 if k < 0 else 1 if k > 1 else k
    return k * k * (3 - 2 * k)


# ---------------- o traçado ----------------
X0, X1, Z0, Z1 = -78.0, 154.0, -98.0, 98.0
EDEN = (38.0, 0.0, 84.0, 66.0)          # a terra do Éden onde se anda: centro x, z e os raios (elipse); depois, as colinas
JARDIM = (62.0, 0.0, 34.0)               # o jardim, a leste: centro x, z e o raio da orla
GX_, GZ_, RJ = JARDIM
VIDA = (GX_ - 4.0, GZ_ - 6.0)            # a árvore da vida, no meio do jardim
CIENCIA = (GX_ + 9.0, GZ_ - 13.0)        # a árvore da ciência do bem e do mal, ao lado
CLAREIRA = (GX_ + 1.0, GZ_ + 0.5)        # a clareira fica diante delas, do lado da câmera (que olha do sudeste)
INICIO = (GX_ + 20.0, GZ_ + 2.0)         # dentro do jardim, a leste das árvores, olhando para o oeste
# o rio: da fonte, nas colinas a noroeste do Éden, até o jardim; dentro dele; e a divisão, logo ao sair, ao sul
RIO = [(-76, -78), (-56, -62), (-36, -50), (-10, -40), (14, -31), (32, -20), (40, -12), (45, -2), (48, 9),
       (55, 20), (60, 30), (61, 41)]
FORK = RIO[-1]
BRACOS = {
    'pisom':    [FORK, (48, 50), (28, 58), (4, 66), (-20, 80), (-34, 100)],
    'giom':     [FORK, (60, 56), (56, 72), (52, 100)],
    'hidequel': [FORK, (74, 52), (90, 66), (106, 82), (120, 100)],
    'eufrates': [FORK, (80, 45), (100, 47), (122, 50), (156, 56)],
}
# as trilhas (relativas ao meio do jardim): da entrada às duas árvores, uma volta ao norte, outra ao sul, outra além do
# rio (que se passa a vau); e, fora, o caminho em volta do jardim pela terra do Éden
# (a volta do norte passa longe, por trás das duas árvores grandes, e atravessa o rio: mais perto, elas tapariam quem anda)
_T = [[(37, 0), (28, 3), (20, 2), (12, -1), (4, 1)],
      [(20, 2), (21, -10), (14, -22), (9, -27), (0, -29.5), (-10, -25), (-17, -19), (-28, -10), (-26, 2)],
      [(20, 2), (25, 13), (16, 23), (5, 19), (3, 10), (3, 3)],
      [(4, 1), (-4, 0), (-11, -2), (-17, -4), (-26, 2), (-24, 12), (-13, 12), (-5, 11), (3, 10)],
      [(37, 0), (46, -12), (38, -33), (10, -45), (-28, -47), (-58, -38), (-72, -14), (-66, 14), (-46, 34), (-20, 46),
       (6, 49), (34, 35), (46, 14), (37, 0)],
      [(12, -1), (13.2, -5.2), (15, -10.2)]]          # até a árvore da ciência, diante do galho da serpente
TRILHAS = [[(GX_ + a, GZ_ + b) for a, b in t] for t in _T]
MEIA_RIO, MEIA_BRACO, FUNDO = 1.9, 1.3, 0.5
# os vãos na orla do jardim (ângulo em graus, medido do leste, e meia-abertura): a entrada a leste; por onde o rio entra
# (a noroeste) e por onde sai (ao sul)
def ang_de(x, z): return math.degrees(math.atan2(z - GZ_, x - GX_))
VAOS = [(0.0, 9.0)]


def catmull(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)


def amostra(pts, passo=0.5):
    P = [Vector((x, z, 0)) for x, z in pts]; A = []
    for i in range(len(P) - 1):
        p0 = P[max(0, i - 1)]; p1 = P[i]; p2 = P[i + 1]; p3 = P[min(len(P) - 1, i + 2)]
        n = max(4, int((p2 - p1).length / passo))
        for k in range(n): A.append(catmull(p0, p1, p2, p3, k / n))
    A.append(P[-1]); return A


# o remanso: dentro do jardim, a oeste das duas árvores, o rio se alarga (os peixes e os flamingos)
LAGO = (46.6, 4.0, 3.4, 5.0)      # centro, quanto a meia-largura cresce e em que comprimento
def meia(p, w): return w + LAGO[2] * math.exp(-((p.x - LAGO[0]) ** 2 + (p.y - LAGO[1]) ** 2) / LAGO[3] ** 2)
CURSOS = [('rio', amostra(RIO), MEIA_RIO)] + [(n, amostra(p), MEIA_BRACO) for n, p in BRACOS.items()]
TODOS = [(p, meia(p, w)) for _, A, w in CURSOS for p in A]
KD = KDTree(len(TODOS))
for i, (p, w) in enumerate(TODOS): KD.insert(Vector((p.x, p.y, 0)), i)
KD.balance()
AMT = [p for t in TRILHAS for p in amostra(t, 0.7)]
KT = KDTree(len(AMT))
for i, p in enumerate(AMT): KT.insert(Vector((p.x, p.y, 0)), i)
KT.balance()
def dist_trilha(x, z): return KT.find(Vector((x, z, 0)))[2]
# onde o rio cruza a orla do jardim: vira vão
for p in CURSOS[0][1]:
    if abs(math.hypot(p.x - GX_, p.y - GZ_) - RJ) < 0.6: VAOS.append((ang_de(p.x, p.y), 7.0))


def dist_rio(x, z):
    """distância à beira mais perto (negativa dentro do leito) e a meia-largura do trecho"""
    m, w = 1e9, MEIA_RIO
    for co, i, d in KD.find_n(Vector((x, z, 0)), 4):
        if d - TODOS[i][1] < m: m, w = d - TODOS[i][1], TODOS[i][1]
    return m, w


def r_eden(x, z):      # 1 na borda da terra andável do Éden
    return math.hypot((x - EDEN[0]) / EDEN[2], (z - EDEN[1]) / EDEN[3])


def no_jardim(x, z, m=0.0): return math.hypot(x - GX_, z - GZ_) < RJ - m


def no_vao(x, z):
    a = ang_de(x, z)
    return any(abs((a - c + 180) % 360 - 180) < w for c, w in VAOS)


# ---------------- relevo ----------------
def h_base(x, z):
    r = r_eden(x, z)
    h = 0.7 * math.sin(x * 0.045 + 0.4) * math.cos(z * 0.04 - 0.7) + 0.4 * math.sin((x + z) * 0.03 + 1.1) + 0.2 * math.sin(x * 0.13) * math.sin(z * 0.11)
    vale = sm(3.0, 24.0, dist_rio(x, z)[0]) if z > 20 else 1.0      # os quatro braços saem por vales (a água não sobe morro)
    h += vale * (9.0 * sm(0.93, 1.15, r) + 3.0 * sm(1.08, 1.3, r) * (0.6 + 0.4 * math.sin(math.atan2(z, x) * 5)))      # as colinas em volta do Éden
    h += 2.5 * sm(40, -40, x) * sm(0.6, 1.0, r)                                                            # o oeste sobe para as colinas de onde vem o rio
    # montinhos entre as trilhas (nelas, o chão é macio), para o jardim não ser uma mesa
    m = sm(2.0, 7.0, dist_trilha(x, z)) * sm(1.0, 5.0, dist_rio(x, z)[0]) * sm(9, 15, math.hypot(x - CLAREIRA[0], z - CLAREIRA[1])) * sm(1.1, 0.8, r)
    if m > 0: h += m * 1.5 * max(0.0, 0.35 + 0.65 * math.sin(x * 0.23 + 1.7) * math.cos(z * 0.21 + 0.4) + 0.3 * math.sin((x - z) * 0.11))
    h -= 0.2 * math.exp(-((x - CLAREIRA[0]) ** 2 + (z - CLAREIRA[1]) ** 2) / 300)                           # a clareira, um pouco mais baixa e plana
    return h


def altura(x, z):
    h = h_base(x, z)
    d, w = dist_rio(x, z)
    if d < 1.2: h -= FUNDO * (1 - sm(-w * 0.5, 1.2, d))      # o leito, raso e com a beira suave
    return h


# ---------------- cena ----------------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def colecao(nome):
    c = bpy.data.collections.new(nome); sc.collection.children.link(c); return c
col_exp, col_prev, col_ref, col_colis, col_proto = colecao('Exportar'), colecao('Cenario_objetos'), colecao('Referencia_jogo'), colecao('Colisao'), colecao('Prototipos')


def mat_vc(nome, dupla=False):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'Col'
    nt.links.new(ca.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 1.0
    if 'Specular IOR Level' in bs.inputs: bs.inputs['Specular IOR Level'].default_value = 0.1
    m.use_backface_culling = not dupla
    return m


def hexc(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)
COR = {'grama': hexc('93ad4c'), 'grama2': hexc('7f9c40'), 'grama3': hexc('a6b85a'), 'beira': hexc('b7b07a'), 'leito': hexc('a39467'),
       'prado': hexc('a9b462'), 'prado2': hexc('b8bd72'), 'prado3': hexc('9aaa56'),
       'trilha': hexc('cbb084'), 'colina': hexc('8ea24c'), 'colina2': hexc('9aa95c'), 'pedra': hexc('c9bd9e'), 'clareira': hexc('a2b85c')}


def ruido(x, z): return 0.5 + 0.3 * math.sin(x * 0.21 + 3.1) * math.cos(z * 0.17 + 1.3) + 0.2 * math.sin(x * 0.05 - z * 0.07)
def tom(c, k): return tuple(min(1, v * k) for v in c[:3]) + (1,)


# terreno: grade de 1 m no jardim e em volta dele; de 1,6 m na terra do Éden e nas colinas
def eixo(a, b, f0, f1, fino=1.0, largo=1.0):
    v = []; x = a
    while x <= b + 1e-6:
        v.append(round(x, 3)); x += fino if f0 <= x < f1 else largo
    if v[-1] < b: v.append(b)
    return v
GX = eixo(X0, X1, GX_ - RJ - 10, GX_ + RJ + 10)
GZ = eixo(Z0, Z1, GZ_ - RJ - 10, GZ_ + RJ + 10)
NX, NZ = len(GX) - 1, len(GZ) - 1
bm = bmesh.new(); vs = []
for i in range(NX + 1):
    vs.append([bm.verts.new((GX[i], -GZ[k], altura(GX[i], GZ[k]))) for k in range(NZ + 1)])
for i in range(NX):
    for k in range(NZ):
        a, b, c, d = vs[i][k], vs[i + 1][k], vs[i + 1][k + 1], vs[i][k + 1]
        if (i + k) % 2 == 0: bm.faces.new((a, b, c)); bm.faces.new((a, c, d))
        else: bm.faces.new((a, b, d)); bm.faces.new((b, c, d))
bm.normal_update()
if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
me = bpy.data.meshes.new('Eden_Terreno'); bm.to_mesh(me); bm.free()
ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
# a cor é de cada vértice, e a beira da trilha e do rio vai de uma cor à outra pela distância: vista de cima, a borda sai
# lisa (por face, ela saía em dentes)
def mistura(a, b, t): return tuple(a[i] * (1 - t) + b[i] * t for i in range(3)) + (1,)
def cor_chao(x, z, nz):
    d, w = dist_rio(x, z); r = r_eden(x, z); j = random.random() * 0.04
    if math.hypot(x - CLAREIRA[0], z - CLAREIRA[1]) < 9: col = tom(COR['clareira'], 0.97 + j)
    elif r > 0.98:
        rr = ruido(x * 0.6, z * 0.6); col = tom(COR['colina'] if rr < 0.55 else COR['colina2'], 0.95 + j)
    elif no_jardim(x, z): rr = ruido(x, z); col = tom(COR['grama'] if rr < 0.45 else COR['grama2'] if rr < 0.68 else COR['grama3'], 0.97 + j)
    else: rr = ruido(x * 0.7, z * 0.7); col = tom(COR['prado'] if rr < 0.45 else COR['prado3'] if rr < 0.65 else COR['prado2'], 0.97 + j)
    if r < 0.97: col = mistura(COR['trilha'], col, sm(0.25, 1.75, dist_trilha(x, z) - 0.12 * math.sin(x * 0.9 + z * 0.7)))
    if d < 1.6: col = mistura(COR['leito'], col, sm(-0.1, 1.5, d))
    return col
COR_V = [cor_chao(v.co.x, -v.co.y, v.normal.z) for v in me.vertices]
for p in me.polygons:
    for li in p.loop_indices: ca.data[li].color_srgb = COR_V[me.loops[li].vertex_index]
terr = bpy.data.objects.new('Eden_Terreno', me); col_exp.objects.link(terr)
terr.data.materials.append(mat_vc('Terreno'))

# a água: uma faixa por curso, um pouco abaixo da beira (o jogo dá a ela o material da água)
bm = bmesh.new()
for nome, A, w in CURSOS:
    prev = None; L = len(A)
    for i, p in enumerate(A):
        q = A[min(L - 1, i + 1)] - A[max(0, i - 1)]; q.z = 0
        if q.length < 1e-6: continue
        q.normalize(); nx, nz = -q.y, q.x
        y = h_base(p.x, p.y) - FUNDO * 0.55
        wp = meia(p, w); row = [bm.verts.new((p.x + nx * wp * s * 1.08, -(p.y + nz * wp * s * 1.08), y)) for s in (-1, -0.33, 0.33, 1)]
        if prev:
            for k in range(3): bm.faces.new((prev[k], prev[k + 1], row[k + 1], row[k]))
        prev = row
bm.normal_update()
for f in bm.faces:
    if f.normal.z < 0: f.normal_flip()
me = bpy.data.meshes.new('Eden_Agua'); bm.to_mesh(me); bm.free()
ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
for p in me.polygons:
    for li in p.loop_indices: ca.data[li].color_srgb = hexc('5f9fb0')
agua = bpy.data.objects.new('Eden_Agua', me); col_exp.objects.link(agua); agua.data.materials.append(mat_vc('Agua', True))

# ---------------- peças dos kits ----------------
PROTO = {}
def importa(arq):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, arq))
    novos = [o for o in bpy.data.objects if o not in antes]
    for o in novos:
        for c in list(o.users_collection): c.objects.unlink(o)
        col_proto.objects.link(o)
        if o.parent is None: PROTO[(arq, o.name.split('.')[0])] = o
    for o in novos:
        if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    return novos


KITS = ['eden-arvores\\arvore_vida.glb', 'eden-arvores\\arvore_ciencia.glb', 'figueiras\\figueiras.glb', 'romanzeiras\\romanzeiras.glb', 'amendoeiras\\amendoeiras.glb', 'oliveiras\\oliveiras.glb',
        'terebintos\\terebintos.glb', 'alfarrobeiras\\alfarrobeiras.glb', 'carvalhos\\carvalhos.glb', 'casa-porta\\tamareiras.glb', 'esteva\\esteva.glb', 'tomilho\\tomilho.glb', 'lentiscos\\lentiscos.glb',
        'pinheiros\\pinheiros.glb', 'casa-porta\\rochas.glb', 'flores\\flores.glb']
for arq in KITS: importa(arq)
col_proto.hide_render = True; col_proto.hide_viewport = True
bpy.context.view_layer.update()


def dims(o):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; return [max(v[i] for v in bb) - min(v[i] for v in bb) for i in range(3)]


def copia(o, col):
    n = o.copy(); col.objects.link(n)
    for c in o.children:
        cc = copia(c, col); cc.parent = n
    return n


ORDEM = [0]
def poe(arq, no, x, z, r=0.0, k=1.0, y=None, afunda=0.05, longe=False, planta=False):
    o = PROTO.get((arq.replace('/', '\\'), no))
    if o is None: print('FALTA', arq, no); return None
    if y is None: y = altura(x, z)
    n = copia(o, col_prev); n.location = (x, -z, y - afunda); n.rotation_mode = 'XYZ'
    rx, ry, rz = o.rotation_euler; n.rotation_euler = (rx, ry, rz + r)
    n.scale = tuple(s * k for s in o.scale)
    if planta: n['planta'] = no; n['glb'] = arq.replace('\\', '/')
    else: n['glb'] = arq.replace('\\', '/'); n['no'] = no
    n['r0'] = rz; n['k0'] = o.scale[0]; n['afunda'] = afunda; n['ordem'] = ORDEM[0]; ORDEM[0] += 1
    n['x0'], n['z0'] = x, z
    if longe: n['f'] = 1
    return n


def circulo(nome, x, z, r, dono=None, y=None):
    e = bpy.data.objects.new(nome, None); col_colis.objects.link(e)
    e.empty_display_type = 'CIRCLE'; e.empty_display_size = 1.0; e['colisao'] = 'circ'; e.hide_render = True; e.show_in_front = True
    e.matrix_world = Matrix.Translation((x, -z, (altura(x, z) if y is None else y) + 0.2)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((r, r, r, 1))
    if dono is not None:
        e['dono'] = 1; e.parent = dono; e.matrix_parent_inverse = dono.matrix_world.inverted()
        dono['col_feita'] = dono.name
    return e


def empty_ref(nome, x, z, y=None, r=0.0, tipo='SINGLE_ARROW', tam=1.5):
    e = bpy.data.objects.new(nome, None); col_ref.objects.link(e)
    e.empty_display_type = tipo; e.empty_display_size = tam; e.show_in_front = True
    e.location = (x, -z, altura(x, z) if y is None else y); e.rotation_euler = (0, 0, r)
    return e


def altura_kit(arq, no):
    o = PROTO.get((arq, no)); return dims(o)[2] if o else 1.0


# ---------------- as duas árvores do meio do jardim ----------------
# o texto não diz de que espécie eram, nem que fruto davam. As duas são modelos próprios do usuário (arvore_eden.py), já com
# os frutos; a da ciência tem um galho baixo e grosso, sem folhas, para a serpente
ARVORES = []
k_vida = 12.3 / altura_kit('eden-arvores\\arvore_vida.glb', 'Arvore_Vida')
k_cien = 11.6 / altura_kit('eden-arvores\\arvore_ciencia.glb', 'Arvore_Ciencia')
v = poe('eden-arvores\\arvore_vida.glb', 'Arvore_Vida', VIDA[0], VIDA[1], math.pi / 4, k_vida, afunda=0.12)      # de frente para a câmera
c = poe('eden-arvores\\arvore_ciencia.glb', 'Arvore_Ciencia', CIENCIA[0], CIENCIA[1], math.pi / 4, k_cien, afunda=0.12)      # o galho da serpente, à direita
for o, (x, z), rc in ((v, VIDA, 2.7), (c, CIENCIA, 3.2)):
    if o is not None: circulo('COL_' + o.name, x, z, rc, o); ARVORES.append((x, z, 7.0))
empty_ref('JOGO_vida', VIDA[0], VIDA[1], tipo='SPHERE', tam=1.0)
empty_ref('JOGO_ciencia', CIENCIA[0], CIENCIA[1], tipo='SPHERE', tam=1.0)

# ---------------- a vegetação, em camadas ----------------
# copas altas, árvores de fruto, arbustos floridos, flores e (no jogo) capim: cada camada enche o vão da outra. As
# trilhas e a clareira das duas árvores ficam abertas para o lado da câmera (tapa, abaixo).
CEL = {}
def perto_de(x, z, r):
    c = 5.0; n = int(r / c) + 1; i0, k0 = int(x // c), int(z // c)
    for i in range(i0 - n, i0 + n + 1):
        for k in range(k0 - n, k0 + n + 1):
            for a, b, q in CEL.get((i, k), ()):
                if math.hypot(x - a, z - b) < r * q: return True
    return False
def marca_(x, z, q): CEL.setdefault((int(x // 5.0), int(z // 5.0)), []).append((x, z, q))


def meio(x, z): return min(math.hypot(x - CLAREIRA[0], z - CLAREIRA[1]), 3 + math.hypot(x - CIENCIA[0] - 4, z - CIENCIA[1] - 3))


# A câmera do jogo tem o ângulo fixo: olha do sudeste (+x, +z), 38° acima do chão. Nada alto fica entre ela e quem anda
# pelas trilhas: as árvores ficam atrás e dos lados, e a vista é aberta sem a câmera ter de desviar de nada.
TAN_CAM, DIR_CAM = math.tan(math.radians(38)), (math.sqrt(0.5), math.sqrt(0.5))
PTS_T = [(p.x, p.y, altura(p.x, p.y)) for p in AMT]
def tapa(x, z, alto, raio):
    topo = altura(x, z) + alto
    for co, i, d in KT.find_range(Vector((x, z, 0)), 24.0):
        px, pz, ph = PTS_T[i]; dx, dz = x - px, z - pz
        s = dx * DIR_CAM[0] + dz * DIR_CAM[1]; q = abs(dx * DIR_CAM[1] - dz * DIR_CAM[0])
        if s > -0.5 * raio and q < raio + 0.8 and topo > ph + 0.9 + max(0.0, s - raio * 0.8) * TAN_CAM: return True
    return False
def raio_copa(arq, no, alto):
    o = PROTO.get((arq, no)); d = dims(o) if o else (1, 1, 1); return 0.5 * max(d[0], d[1]) * alto / max(d[2], 0.01)


def arvore(arq, no, alto, x, z, rcol=0.45, q=1.0, longe=False):
    if tapa(x, z, alto * 1.15, raio_copa(arq, no, alto) * 1.1): return None
    o = poe(arq, no, x, z, random.uniform(0, 6.28), alto / altura_kit(arq, no) * random.uniform(0.88, 1.15), afunda=0.12, longe=longe)
    if o is not None and not longe: circulo('COL_' + o.name, x, z, rcol, o)
    marca_(x, z, q); return o


F, R, A_, O_, AL, T_, CV, L_ = ('figueiras\\figueiras.glb', 'romanzeiras\\romanzeiras.glb', 'amendoeiras\\amendoeiras.glb', 'oliveiras\\oliveiras.glb',
    'alfarrobeiras\\alfarrobeiras.glb', 'terebintos\\terebintos.glb', 'carvalhos\\carvalhos.glb', 'lentiscos\\lentiscos.glb')
FRUTO = [(F, 'Figueira1_Jovem_ComFruta', 4.2), (F, 'Figueira2_Larga_ComFruta', 5.0), (F, 'Figueira4_Grande_ComFruta', 5.8),
         (R, 'Romanzeira1_Jovem_ComFruta', 3.6), (R, 'Romanzeira2_Pomar_ComFruta', 4.2), (R, 'Romanzeira4_Aberta_ComFruta', 4.2),
         (A_, 'Amendoeira1_Jovem_Florida', 4.4), (A_, 'Amendoeira2_Pomar_Florida', 5.2), (A_, 'Amendoeira3_Selvagem_Florida', 5.2),
         (O_, 'Oliveira1_Jovem', 4.2), (O_, 'Oliveira3_Vaso', 4.8), (AL, 'Alfarrobeira2_Pomar', 5.6)]
COPA = [(T_, 'Terebinto3_CopaLarga_Verao', 8.5), (CV, 'Carvalho2_Jovem', 7.5), (AL, 'Alfarrobeira1_Jovem', 7.0), (T_, 'Terebinto1_Jovem_Verao', 7.5)]
# a orla: duas fileiras desencontradas; e círculos que a fecham (entra-se só pela entrada a leste e pelo rio)
n_orla = 0
for fila, (r0, passo) in enumerate(((RJ + 0.6, 3.6), (RJ + 3.8, 4.4))):
    na = int(2 * math.pi * r0 / passo)
    for i in range(na):
        a = 2 * math.pi * (i + 0.5 * fila + random.uniform(-0.18, 0.18)) / na; rr = r0 + random.uniform(-0.5, 0.7)
        x, z = GX_ + math.cos(a) * rr, GZ_ + math.sin(a) * rr
        if no_vao(x, z) or dist_rio(x, z)[0] < 1.6: continue
        arq, no, alto = random.choice(COPA if fila or random.random() < 0.35 else FRUTO + [(L_, 'Lentisco4_Arvoreta', 4.6)] * 3)
        if arvore(arq, no, alto, x, z, 0.5) is not None: n_orla += 1
for i in range(int(2 * math.pi * RJ / 1.6)):
    a = i * 1.6 / RJ; x, z = GX_ + math.cos(a) * (RJ + 1.6), GZ_ + math.sin(a) * (RJ + 1.6)
    if not no_vao(x, z) and dist_rio(x, z)[0] > 1.4: circulo('COL_Orla_%d' % i, x, z, 1.0)
marca_(VIDA[0], VIDA[1], 2.7); marca_(CIENCIA[0], CIENCIA[1], 2.6)
# tamareiras na beira do rio, dentro do jardim
for x, z in ((38.5, -16.0), (49.0, -8.5), (43.0, -3.5), (52.0, 4.5), (33.0, -3.0), (55.0, 23.0), (70.0, 30.0)):
    if tapa(x, z, 9.0, 4.0): continue
    o = poe('casa-porta\\tamareiras.glb', 'Tamareiras', x, z, random.uniform(0, 6.28), 9.0 / altura_kit('casa-porta\\tamareiras.glb', 'Tamareiras'), afunda=0.15)
    if o is not None: circulo('COL_' + o.name, x, z, 1.0, o); marca_(x, z, 1.3)
# a mata do jardim
n_arv = 0
for _ in range(14000):
    if n_arv >= 190: break
    a = random.uniform(0, 2 * math.pi); rr = math.sqrt(random.random()) * (RJ - 1.5); x, z = GX_ + math.cos(a) * rr, GZ_ + math.sin(a) * rr
    if dist_trilha(x, z) < 3.1 or dist_rio(x, z)[0] < 1.5 or meio(x, z) < 11.0 or math.hypot(x - INICIO[0], z - INICIO[1]) < 4.5 or perto_de(x, z, 3.1): continue
    alta = dist_trilha(x, z) > 5.5 and random.random() < 0.45
    arq, no, alto = random.choice(COPA if alta else FRUTO)
    if arvore(arq, no, alto, x, z) is not None: n_arv += 1
# a terra do Éden: bosques, com clarões entre eles
n_eden = 0
for _ in range(14000):
    if n_eden >= 230: break
    x, z = random.uniform(X0, X1), random.uniform(Z0, Z1)
    if r_eden(x, z) > 1.0 or math.hypot(x - GX_, z - GZ_) < RJ + 7 or dist_trilha(x, z) < 3.0 or dist_rio(x, z)[0] < 2.0: continue
    if 0.5 + 0.5 * math.sin(x * 0.085 + 0.6) * math.cos(z * 0.095 + 0.3) < random.uniform(0.0, 0.5) or perto_de(x, z, 3.6): continue
    arq, no, alto = random.choice(COPA * 2 + FRUTO[6:] + [(T_, 'Terebinto2_Multicaule_Verao', 6.5), (CV, 'Carvalho4_Anciao', 8.0), (O_, 'Oliveira4_Ancia', 5.5)])
    if arvore(arq, no, alto, x, z, 0.55) is not None: n_eden += 1
# as colinas em volta, arborizadas (de longe, sem colisão)
n_longe = 0
for _ in range(9000):
    if n_longe >= 130: break
    a = random.uniform(0, 2 * math.pi); q = random.uniform(1.02, 1.26); x, z = EDEN[0] + math.cos(a) * EDEN[2] * q, EDEN[1] + math.sin(a) * EDEN[3] * q
    if not (X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2) or dist_rio(x, z)[0] < 2.5 or perto_de(x, z, 4.5): continue
    arq, no, alto = random.choice([(O_, 'Oliveira1_Jovem', 7.0), (AL, 'Alfarrobeira1_Jovem', 7.5), (A_, 'Amendoeira1_Jovem_Florida', 6.0), (T_, 'Terebinto1_Jovem_Verao', 8.0)])
    if arvore(arq, no, alto, x, z, longe=True) is not None: n_longe += 1
# arbustos floridos, na beira das trilhas e entre as árvores
ARB = [('esteva\\esteva.glb', 'Esteva2_Media_Florida'), ('esteva\\esteva.glb', 'Esteva3_Larga_Florida'), ('tomilho\\tomilho.glb', 'Tomilho2_Media_Florida'),
       ('tomilho\\tomilho.glb', 'Tomilho1_Pequena_Florida'), (L_, 'Lentisco1_MoitaBaixa')]
n_arb = 0; SUB = []
for _ in range(30000):
    if n_arb >= 640: break
    if n_arb < 235:
        a = random.uniform(0, 2 * math.pi); rr = math.sqrt(random.random()) * (RJ + 1); x, z = GX_ + math.cos(a) * rr, GZ_ + math.sin(a) * rr
    else: x, z = random.uniform(X0, X1), random.uniform(Z0, Z1)
    dt = dist_trilha(x, z)
    if r_eden(x, z) > 0.95 or not (1.9 < dt < (7.5 if n_arb < 235 else 13.0)) or dist_rio(x, z)[0] < 0.9 or meio(x, z) < 7.5 or perto_de(x, z, 1.3) or any(math.hypot(x - a, z - b) < 1.7 for a, b in SUB): continue
    arq, no = random.choice(ARB)
    if tapa(x, z, 1.3, 0.6): continue
    poe(arq, no, x, z, random.uniform(0, 6.28), random.uniform(0.85, 1.25), afunda=0.06); SUB.append((x, z)); n_arb += 1
# pedras na beira do rio
ROCHAS = ['Rocha%d' % i for i in range(1, 10)]
for _ in range(900):
    x, z = random.uniform(X0, X1), random.uniform(Z0, Z1)
    d = dist_rio(x, z)[0]
    if not (0.4 < d < 1.6) or random.random() < 0.8 or r_eden(x, z) > 1.0: continue
    k = random.uniform(0.35, 0.75)
    o = poe('casa-porta\\rochas.glb', random.choice(ROCHAS), x, z, random.uniform(0, 6.28), k, afunda=0.15)
    if o is not None and k > 0.6: circulo('COL_' + o.name, x, z, 0.3 * k + 0.1, o)

# ---------------- flores (instanciadas): em massas, na beira das trilhas, na clareira e nos claros da mata ----------------
FLORES = sorted(n for (a, n) in PROTO if a == 'flores\\flores.glb' and n.startswith('Flor_') and not n.endswith('Tufo'))
ESPECIES = sorted({n.split('_')[1] for n in FLORES}); n_fl = 0
for _ in range(160000):
    if n_fl >= 4000: break
    if n_fl < 1550:
        a = random.uniform(0, 2 * math.pi); rr = math.sqrt(random.random()) * RJ; x, z = GX_ + math.cos(a) * rr, GZ_ + math.sin(a) * rr
    else: x, z = random.uniform(X0, X1), random.uniform(Z0, Z1)
    dt = dist_trilha(x, z); m = meio(x, z)
    if r_eden(x, z) > 0.95 or dt < 1.15 or dist_rio(x, z)[0] < 0.5 or m < 3.0: continue
    if n_fl < 1550:
        if dt > 4.5 and m > 11 and random.random() < 0.85: continue      # a maior parte à vista de quem passa
    # no campo: manchas fechadas de flores, com grama entre elas, até onde a câmera alcança das trilhas
    elif dt > 14 or no_jardim(x, z) or math.sin(x * 0.42 + 0.7) * math.cos(z * 0.39 + 1.9) + 0.35 * math.sin((x + z) * 0.23) < random.uniform(0.05, 0.45): continue
    # cada pedaço de chão tem a sua espécie: as flores fazem manchas de cor, e não confete
    v = math.sin(x * 0.31 + 2.0) + math.cos(z * 0.27 - 1.0) + 0.7 * math.sin((x + z) * 0.19)
    esp = ESPECIES[int((v + 2.7) / 5.4 * len(ESPECIES) * 1.999) % len(ESPECIES)]
    poe('flores\\flores.glb', random.choice([f for f in FLORES if f.split('_')[1] == esp]), x, z, random.uniform(0, 6.28), random.uniform(0.9, 1.5), afunda=0.02, planta=True); n_fl += 1

# ---------------- os lugares ----------------
empty_ref('JOGO_inicio', INICIO[0], INICIO[1], r=math.pi / 2, tam=2.0)
FONTE = next(p for p in amostra(RIO) if r_eden(p.x, p.y) < 0.9)      # onde o rio sai das colinas (a fonte mesmo fica nelas, fora de onde se anda)
empty_ref('JOGO_fonte', FONTE.x, FONTE.y, tam=2.0)
ENTRA = min(amostra(RIO), key=lambda p: abs(math.hypot(p.x - GX_, p.y - GZ_) - RJ))      # onde o rio entra no jardim
empty_ref('JOGO_rio_entra', ENTRA.x, ENTRA.y, tam=2.0)
empty_ref('JOGO_divisao', FORK[0], FORK[1], tam=2.0)
for nome, pts in BRACOS.items():
    A = [p for p in amostra(pts) if r_eden(p.x, p.y) < 0.9]; p = A[int(len(A) * 0.6)]      # (dentro de onde se anda)
    empty_ref('JOGO_' + nome, p.x, p.y, tam=1.5)
empty_ref('JOGO_leste', GX_ + RJ + 1.5, GZ_, r=math.pi / 2, tam=2.0)       # a entrada do jardim, a leste

VISTAS = [p for t in TRILHAS[:4] for p in t[1:-1]][::2] + TRILHAS[4][2:-2:3]      # pontos das trilhas, para as fotos de teste
fixos = {'trilhas': [[[round(p.x, 2), round(p.y, 2)] for p in amostra(t, 1.0)] for t in TRILHAS], 'vistas': [[round(a, 1), round(b, 1)] for a, b in VISTAS], 'area': [X0 + 4, X1 - 4, Z0 + 4, Z1 - 4], 'eden': list(EDEN), 'jardim': list(JARDIM), 'clareira': list(CLAREIRA),
         'rios': {n: [[round(p.x, 2), round(p.y, 2), round(meia(p, w), 2)] for p in A[::2]] for n, A, w in CURSOS}, 'lago': [LAGO[0], LAGO[1], MEIA_RIO + LAGO[2]], 'meias': {n: w for n, A, w in CURSOS}}
t = bpy.data.texts.new('eden_fixos'); t.write(json.dumps(fixos))
bt = bpy.data.texts.new('EXPORTAR_PARA_O_JOGO')
bt.write("# exporta o que está na cena para o jogo e salva o .blend\nRODAR_EXPORTACAO = True\nexec(open(r'" + os.path.join(OUT, 'exportar_eden.py') + "', encoding='utf-8').read())\n")

sol = bpy.data.lights.new('Sol', 'SUN'); sol.energy = 3.5; so = bpy.data.objects.new('Sol', sol); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(-30))
w = bpy.data.worlds.new('Ceu'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Color'].default_value = (0.82, 0.88, 0.9, 1); bg.inputs['Strength'].default_value = 0.9
cam = bpy.data.cameras.new('Cam'); cam.lens = 24; co = bpy.data.objects.new('Cam', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 1200

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('FIM', len([o for o in bpy.data.objects if 'no' in o]), 'objetos', n_fl, 'flores', n_orla, 'orla', n_arv, 'jardim', n_eden, 'eden', n_longe, 'longe', n_arb, 'arbustos', 'grade', NX, 'x', NZ)
