# Éden: gera a fase no Blender e grava eden.blend. Depois, quem manda é o .blend: mexa nele e rode o texto
# EXPORTAR_PARA_O_JOGO (aba Scripting > Run Script).
#
# Uso (só para criar a fase do zero):
#   blender -b --factory-startup -P eden_blender.py -- [--regerar-tudo]
# Se eden.blend já existe, ele NÃO é sobrescrito sem --regerar-tudo.
#
# Coordenadas do jogo (three.js): x (leste), y (altura); o norte é -z. No Blender: (x, -z, y), o norte é +y.
#
# O lugar (Gn 2.8-14):
#   - "plantou o SENHOR Deus um jardim no Éden, da banda do Oriente" (2.8): um prado largo, cercado de colinas baixas;
#   - "toda árvore agradável à vista e boa para comida" (2.9): figueiras, romãzeiras, amendoeiras floridas, oliveiras,
#     alfarrobeiras e parreiras do kit, em bosques, com clareiras de flores entre eles;
#   - "a árvore da vida no meio do jardim, e a árvore da ciência do bem e do mal" (2.9): as duas numa clareira no centro;
#   - "saía um rio do Éden para regar o jardim; e dali se dividia e se tornava em quatro braços" (2.10): o rio nasce ao
#     norte, atravessa o jardim e se divide em quatro no sul (Pisom, Giom, Hidéquel e Eufrates: 2.11-14). Os braços são
#     rasos: o jogador anda neles com água pelo tornozelo. O lugar exato é desconhecido (o texto dá os nomes).
#   - o leste (por onde se sairá, Gn 3.24) é a entrada do jardim nesta versão.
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


X0, X1, Z0, Z1 = -76.0, 76.0, -70.0, 70.0
RAIO = 54.0                              # até onde se anda; depois, as colinas
VIDA = (2.0, -3.0)                       # a árvore da vida, no meio do jardim
CIENCIA = (11.0, 3.5)                    # a árvore da ciência do bem e do mal, ao lado
CLAREIRA = ((VIDA[0] + CIENCIA[0]) / 2, (VIDA[1] + CIENCIA[1]) / 2)
INICIO = (40.0, 4.0)                     # o leste: onde o jogador começa, olhando para o oeste
# o rio: da fonte ao norte até a divisão, ao sul; daí, os quatro braços (Gn 2.10-14)
RIO = [(-6, -72), (-9, -58), (-6, -44), (-13, -30), (-18, -16), (-12, -2), (-7, 12), (0, 24), (3, 33)]
FORK = RIO[-1]
BRACOS = {
    'pisom':    [FORK, (-8, 40), (-22, 50), (-36, 60), (-48, 72)],
    'giom':     [FORK, (0, 44), (-3, 56), (-4, 74)],
    'hidequel': [FORK, (12, 42), (22, 52), (30, 64), (36, 76)],
    'eufrates': [FORK, (16, 36), (32, 40), (48, 44), (64, 48), (80, 50)],
}
MEIA_RIO, MEIA_BRACO, FUNDO = 1.9, 1.3, 0.5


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


CURSOS = [('rio', amostra(RIO), MEIA_RIO)] + [(n, amostra(p), MEIA_BRACO) for n, p in BRACOS.items()]
TODOS = [(p, w) for _, A, w in CURSOS for p in A]
KD = KDTree(len(TODOS))
for i, (p, w) in enumerate(TODOS): KD.insert(Vector((p.x, p.y, 0)), i)
KD.balance()


def dist_rio(x, z):
    """distância à beira mais perto (negativa dentro do leito) e a meia-largura do trecho"""
    m, w = 1e9, MEIA_RIO
    for co, i, d in KD.find_n(Vector((x, z, 0)), 4):
        if d - TODOS[i][1] < m: m, w = d - TODOS[i][1], TODOS[i][1]
    return m, w


# ---------------- relevo ----------------
def h_base(x, z):
    r = math.hypot(x, z * 1.08)
    h = 0.55 * math.sin(x * 0.071 + 0.4) * math.cos(z * 0.053 - 0.7) + 0.35 * math.sin((x + z) * 0.038 + 1.1) + 0.2 * math.sin(x * 0.17) * math.sin(z * 0.15)
    h += 7.5 * sm(RAIO - 4, RAIO + 16, r) + 2.5 * sm(RAIO + 10, RAIO + 26, r) * (0.6 + 0.4 * math.sin(math.atan2(z, x) * 5))      # as colinas em volta
    h -= 0.2 * math.exp(-((x - CLAREIRA[0]) ** 2 + (z - CLAREIRA[1]) ** 2) / 300)      # a clareira, um pouco mais baixa e plana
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
       'colina': hexc('8ea24c'), 'colina2': hexc('9aa95c'), 'pedra': hexc('c9bd9e'), 'clareira': hexc('a2b85c')}


def ruido(x, z): return 0.5 + 0.3 * math.sin(x * 0.21 + 3.1) * math.cos(z * 0.17 + 1.3) + 0.2 * math.sin(x * 0.05 - z * 0.07)
def tom(c, k): return tuple(min(1, v * k) for v in c[:3]) + (1,)


# terreno: grade de 1 m onde se anda, de 2 m nas colinas
GX = [float(x) for x in range(int(X0), -58, 2)] + [float(x) for x in range(-58, 59)] + [float(x) for x in range(60, int(X1) + 1, 2)]
GZ = [float(z) for z in range(int(Z0), -58, 2)] + [float(z) for z in range(-58, 59)] + [float(z) for z in range(60, int(Z1) + 1, 2)]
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
for p in me.polygons:
    c = p.center; x, z = c.x, -c.y; n = p.normal
    d, w = dist_rio(x, z); r = math.hypot(x, z * 1.08); j = random.random() * 0.05
    if d < 0.2: col = tom(COR['leito'], 0.95 + j)
    elif d < 0.9: col = tom(COR['beira'], 0.96 + j)
    elif math.hypot(x - CLAREIRA[0], z - CLAREIRA[1]) < 9: col = tom(COR['clareira'], 0.97 + j)
    elif r > RAIO + 2:
        rr = ruido(x * 0.6, z * 0.6); col = tom(COR['colina'] if rr < 0.55 else COR['colina2'], 0.95 + j)
        if abs(n.z) < 0.75 and rr > 0.7: col = tom(COR['pedra'], 0.95 + j)
    else:
        rr = ruido(x, z); base = COR['grama'] if rr < 0.45 else COR['grama2'] if rr < 0.68 else COR['grama3']
        col = tom(base, 0.97 + j)
    for li in p.loop_indices: ca.data[li].color_srgb = col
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
        row = [bm.verts.new((p.x + nx * w * s * 1.08, -(p.y + nz * w * s * 1.08), y)) for s in (-1, -0.33, 0.33, 1)]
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


KITS = ['figueiras\\figueiras.glb', 'romanzeiras\\romanzeiras.glb', 'amendoeiras\\amendoeiras.glb', 'oliveiras\\oliveiras.glb',
        'terebintos\\terebintos.glb', 'alfarrobeiras\\alfarrobeiras.glb', 'parreiras\\parreiras_v2.glb', 'lentiscos\\lentiscos.glb',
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
# o texto não diz de que espécie eram, nem que fruto davam: o jogo usa um terebinto antigo, grande, para cada uma (a da
# vida no verão, a da ciência no outono, de folha avermelhada), e põe os frutos no jogo (cenario.js)
ARVORES = []
k_vida = 13.0 / altura_kit('terebintos\\terebintos.glb', 'Terebinto4_Anciao_Verao')
k_cien = 10.5 / altura_kit('terebintos\\terebintos.glb', 'Terebinto4_Anciao_Outono')
v = poe('terebintos\\terebintos.glb', 'Terebinto4_Anciao_Verao', VIDA[0], VIDA[1], 0.6, k_vida, afunda=0.15)
c = poe('terebintos\\terebintos.glb', 'Terebinto4_Anciao_Outono', CIENCIA[0], CIENCIA[1], 2.4, k_cien, afunda=0.15)
for o, (x, z) in ((v, VIDA), (c, CIENCIA)):
    if o is not None: circulo('COL_' + o.name, x, z, 0.9, o); ARVORES.append((x, z, 7.0))
empty_ref('JOGO_vida', VIDA[0], VIDA[1], tipo='SPHERE', tam=1.0)
empty_ref('JOGO_ciencia', CIENCIA[0], CIENCIA[1], tipo='SPHERE', tam=1.0)


# ---------------- árvores de fruto, em bosques ----------------
FRUTO = [('figueiras\\figueiras.glb', ['Figueira1_Jovem_ComFruta', 'Figueira2_Larga_ComFruta', 'Figueira4_Grande_ComFruta'], 5.0),
         ('romanzeiras\\romanzeiras.glb', ['Romanzeira1_Jovem_ComFruta', 'Romanzeira2_Pomar_ComFruta', 'Romanzeira4_Aberta_ComFruta'], 3.8),
         ('amendoeiras\\amendoeiras.glb', ['Amendoeira1_Jovem_Florida', 'Amendoeira2_Pomar_Florida', 'Amendoeira3_Selvagem_Florida'], 5.0),
         ('oliveiras\\oliveiras.glb', ['Oliveira1_Jovem', 'Oliveira3_Vaso', 'Oliveira4_Ancia'], 4.6),
         ('alfarrobeiras\\alfarrobeiras.glb', ['Alfarrobeira1_Jovem', 'Alfarrobeira2_Pomar'], 5.2)]
LIVRES = [(CLAREIRA[0], CLAREIRA[1], 10.5), (INICIO[0], INICIO[1], 7.0)]


def livre(x, z, folga):
    if dist_rio(x, z)[0] < 2.4: return False
    for a, b, r in LIVRES:
        if math.hypot(x - a, z - b) < r: return False
    for a, b, r in ARVORES:
        if math.hypot(x - a, z - b) < r * folga: return False
    return True


def bosque(x, z):      # onde ficam os bosques (as clareiras de flores ficam entre eles)
    return 0.5 + 0.35 * math.sin(x * 0.09 + 1.0) * math.cos(z * 0.08 - 0.5) + 0.15 * math.sin((x - z) * 0.05)


n_arv = 0
for _ in range(3000):
    if n_arv >= 64: break
    x, z = random.uniform(-RAIO + 3, RAIO - 3), random.uniform(-RAIO + 3, RAIO - 3)
    if math.hypot(x, z * 1.08) > RAIO - 3 or bosque(x, z) < 0.52 or not livre(x, z, 0.62): continue
    arq, nomes, alto = random.choice(FRUTO)
    no = random.choice(nomes); k = alto / altura_kit(arq, no) * random.uniform(0.85, 1.15)
    o = poe(arq, no, x, z, random.uniform(0, 6.28), k, afunda=0.1)
    if o is not None: circulo('COL_' + o.name, x, z, 0.45, o); ARVORES.append((x, z, 4.2)); n_arv += 1
# parreiras num poste, perto do rio
for _ in range(400):
    if n_arv >= 72: break
    x, z = random.uniform(-30, 30), random.uniform(-45, 30)
    if not (2.6 < dist_rio(x, z)[0] < 5.0) or not livre(x, z, 0.5): continue
    o = poe('parreiras\\parreiras_v2.glb', random.choice(['Parreira2_Poste', 'Parreira4_Braco']), x, z, random.uniform(0, 6.28), 1.0, afunda=0.05)
    if o is not None: circulo('COL_' + o.name, x, z, 0.35, o); ARVORES.append((x, z, 2.5)); n_arv += 1
# lentiscos (arbustos) na beira dos bosques
for _ in range(600):
    if n_arv >= 96: break
    x, z = random.uniform(-RAIO + 2, RAIO - 2), random.uniform(-RAIO + 2, RAIO - 2)
    if math.hypot(x, z * 1.08) > RAIO - 2 or not (0.42 < bosque(x, z) < 0.55) or not livre(x, z, 0.5): continue
    o = poe('lentiscos\\lentiscos.glb', random.choice(['Lentisco1_MoitaBaixa', 'Lentisco2_MoitaMedia']), x, z, random.uniform(0, 6.28), random.uniform(0.8, 1.1), afunda=0.05)
    if o is not None: circulo('COL_' + o.name, x, z, 0.5, o); ARVORES.append((x, z, 1.8)); n_arv += 1
# nas colinas em volta (de longe, instanciadas, sem colisão): poucas, só para fechar o horizonte (pesam no celular)
n_longe = 0
for _ in range(1500):
    if n_longe >= 45: break
    x, z = random.uniform(X0 + 4, X1 - 4), random.uniform(Z0 + 4, Z1 - 4)
    r = math.hypot(x, z * 1.08)
    if r < RAIO + 6 or r > RAIO + 18 or dist_rio(x, z)[0] < 3: continue
    if random.random() < 0.6: continue
    n_longe += 1
    arq, no, alto = random.choice([('terebintos\\terebintos.glb', 'Terebinto3_CopaLarga_Verao', 7.0), ('pinheiros\\pinheiros.glb', 'Pinheiro2_Reto', 9.0),
                                   ('oliveiras\\oliveiras.glb', 'Oliveira4_Ancia', 5.0), ('amendoeiras\\amendoeiras.glb', 'Amendoeira3_Selvagem_Florida', 5.0)])
    poe(arq, no, x, z, random.uniform(0, 6.28), alto / altura_kit(arq, no) * random.uniform(0.85, 1.2), afunda=0.15, longe=True)
# pedras na beira do rio e na fonte
ROCHAS = ['Rocha%d' % i for i in range(1, 10)]
for _ in range(500):
    x, z = random.uniform(-40, 60), random.uniform(-70, 70)
    d = dist_rio(x, z)[0]
    if not (0.4 < d < 1.6) or random.random() < 0.85: continue
    k = random.uniform(0.35, 0.75)
    o = poe('casa-porta\\rochas.glb', random.choice(ROCHAS), x, z, random.uniform(0, 6.28), k, afunda=0.15)
    if o is not None and k > 0.6 and math.hypot(x, z) < RAIO: circulo('COL_' + o.name, x, z, 0.3 * k + 0.1, o)

# ---------------- flores (instanciadas) ----------------
FLORES = sorted(n for (a, n) in PROTO if a == 'flores\\flores.glb' and n.startswith('Flor_') and not n.endswith('Mancha'))
for _ in range(900):
    x, z = random.uniform(-RAIO, RAIO), random.uniform(-RAIO, RAIO)
    if math.hypot(x, z * 1.08) > RAIO + 4 or dist_rio(x, z)[0] < 0.8 or not livre(x, z, 0.25): continue
    if bosque(x, z) > 0.6 and random.random() < 0.7: continue          # mais flores nas clareiras
    poe('flores\\flores.glb', random.choice(FLORES), x, z, random.uniform(0, 6.28), random.uniform(0.8, 1.3), afunda=0.02, planta=True)

# ---------------- os lugares ----------------
empty_ref('JOGO_inicio', INICIO[0], INICIO[1], r=math.pi / 2, tam=2.0)
FONTE = next(p for p in amostra(RIO) if math.hypot(p.x, p.y * 1.08) < RAIO - 5)      # (onde o rio entra no jardim: a fonte mesmo fica nas colinas, fora de onde se anda)
empty_ref('JOGO_fonte', FONTE.x, FONTE.y, tam=2.0)
empty_ref('JOGO_divisao', FORK[0], FORK[1], tam=2.0)
for nome, pts in BRACOS.items():
    A = [p for p in amostra(pts) if math.hypot(p.x, p.y * 1.08) < RAIO - 5]; p = A[int(len(A) * 0.75)]      # (dentro de onde se anda)
    empty_ref('JOGO_' + nome, p.x, p.y, tam=1.5)
empty_ref('JOGO_leste', RAIO - 2, 4.0, r=math.pi / 2, tam=2.0)

fixos = {'area': [X0 + 4, X1 - 4, Z0 + 4, Z1 - 4], 'raio': RAIO, 'clareira': list(CLAREIRA),
         'rios': {n: [[round(p.x, 2), round(p.y, 2)] for p in A[::2]] for n, A, w in CURSOS}, 'meias': {n: w for n, A, w in CURSOS}}
t = bpy.data.texts.new('eden_fixos'); t.write(json.dumps(fixos))
bt = bpy.data.texts.new('EXPORTAR_PARA_O_JOGO')
bt.write("# exporta o que está na cena para o jogo e salva o .blend\nRODAR_EXPORTACAO = True\nexec(open(r'" + os.path.join(OUT, 'exportar_eden.py') + "', encoding='utf-8').read())\n")

sol = bpy.data.lights.new('Sol', 'SUN'); sol.energy = 3.5; so = bpy.data.objects.new('Sol', sol); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(-30))
w = bpy.data.worlds.new('Ceu'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Color'].default_value = (0.82, 0.88, 0.9, 1); bg.inputs['Strength'].default_value = 0.9
cam = bpy.data.cameras.new('Cam'); cam.lens = 24; co = bpy.data.objects.new('Cam', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_end = 900

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('FIM', len([o for o in bpy.data.objects if 'no' in o]), 'objetos', len([o for o in bpy.data.objects if 'planta' in o]), 'flores', n_arv, 'arvores/arbustos', len(FLORES), 'tipos de flor')
