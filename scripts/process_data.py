# Build the compact data bundle for the simulator from open datasets.
import sys, json, base64, csv, numpy as np, nibabel as nib, pyfqmr
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
E, H, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
M = E + '/enigmatoolbox/datasets/matrices/hcp_connectivity/'
S = E + '/enigmatoolbox/datasets/surfaces/'

DK = ['bankssts','caudalanteriorcingulate','caudalmiddlefrontal','cuneus','entorhinal','fusiform','inferiorparietal','inferiortemporal','isthmuscingulate','lateraloccipital','lateralorbitofrontal','lingual','medialorbitofrontal','middletemporal','parahippocampal','paracentral','parsopercularis','parsorbitalis','parstriangularis','pericalcarine','postcentral','posteriorcingulate','precentral','precuneus','rostralanteriorcingulate','rostralmiddlefrontal','superiorfrontal','superiorparietal','superiortemporal','supramarginal','frontalpole','temporalpole','transversetemporal','insula']
SUB = ['accumb','amyg','caud','hippo','pal','put','thal']
labels = open(M+'strucLabels_with_sctx.csv').read().strip().split(',')
assert labels[:34] == ['L_'+d for d in DK] and labels[34:68] == ['R_'+d for d in DK], labels[:3]
assert labels[68:] == ['L'+s for s in SUB] + ['R'+s for s in SUB], labels[68:]
assert open(M+'funcLabels_with_sctx.csv').read().strip().split(',') == labels
SC = np.loadtxt(M+'strucMatrix_with_sctx.csv', delimiter=',')
FC = np.loadtxt(M+'funcMatrix_with_sctx.csv', delimiter=',')

# ---------- cortical surface ----------
lab = np.loadtxt(E+'/enigmatoolbox/datasets/parcellations/aparc_fsa5.csv', delimiter=',').astype(int)
def lab2idx(l):
    # FreeSurfer aparc ids: 1..35 (4 = corpus callosum) per hemi; rh offset 35
    out = np.full(l.shape, 255, dtype=np.uint8)
    for hemi, off in ((0,0),(1,35)):
        k = 0
        for fid in range(1,36):
            if fid == 4: continue
            out[l == fid+off] = k + 34*hemi
            k += 1
    return out
ridx = lab2idx(lab)
hemis = []
for h, f in enumerate(['fsa5_lh.gii','fsa5_rh.gii']):
    g = nib.load(S+f); v = g.darrays[0].data.astype(np.float64); t = g.darrays[1].data.astype(np.int64)
    hemis.append((v, t))
nv = hemis[0][0].shape[0]
V = np.vstack([hemis[0][0], hemis[1][0]]); 
cent = np.zeros((82,3)); nvert = np.zeros(82, int)
for r in range(68):
    m = ridx == r
    cent[r] = V[m].mean(0); nvert[r] = m.sum()
# sanity: known anatomy
def chk(name, hemi, approx, tol=22):
    r = DK.index(name) + 34*hemi
    d = np.linalg.norm(cent[r]-np.array(approx))
    print('  centroid %-22s %s  d=%.1f' % (('LR'[hemi])+'_'+name, cent[r].round(0), d)); assert d < tol, name
chk('pericalcarine',0,(-12,-80,6)); chk('precentral',0,(-38,-10,48)); chk('transversetemporal',0,(-45,-23,10))
chk('insula',0,(-36,0,3)); chk('frontalpole',0,(-8,62,-10)); chk('temporalpole',0,(-32,12,-34)); chk('precentral',1,(38,-10,48)); chk('pericalcarine',1,(12,-80,6))

def smooth_depth(v, t, iters=40):
    n = len(v)
    A = coo_matrix((np.ones(len(t)*6), (np.r_[t[:,0],t[:,1],t[:,2],t[:,1],t[:,2],t[:,0]], np.r_[t[:,1],t[:,2],t[:,0],t[:,0],t[:,1],t[:,2]])), shape=(n,n)).tocsr()
    A.data[:] = 1.0
    deg = np.asarray(A.sum(1)).ravel()
    W = diags(1.0/deg) @ A
    s = v.copy()
    for _ in range(iters): s = 0.5*s + 0.5*(W @ s)
    # normals
    fn = np.cross(v[t[:,1]]-v[t[:,0]], v[t[:,2]]-v[t[:,0]])
    nrm = np.zeros_like(v)
    for k in range(3): np.add.at(nrm, t[:,k], fn)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    depth = ((v - s) * nrm).sum(1)
    # light smoothing of depth
    for _ in range(2): depth = 0.5*depth + 0.5*(W @ depth)
    return depth, nrm
SCALE = 300.0
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
mesh = {}
for h in range(2):
    v, t = hemis[h]
    depth, nrm = smooth_depth(v, t)
    # outward check: normals should point away from hemisphere centroid on average
    c = v.mean(0); outward = np.mean(((v-c)*nrm).sum(1) > 0)
    print('hemi', h, 'outward normal fraction %.3f' % outward, 'depth pct', np.percentile(depth,[1,50,99]).round(2))
    d8 = np.clip((depth + 6.0) / 12.0 * 255, 0, 255).astype(np.uint8)
    mesh['LR'[h]] = dict(v=b64((v*SCALE).round().astype(np.int16)), f=b64(t.astype(np.uint16)), lab=b64(ridx[h*nv:(h+1)*nv]), depth=b64(d8), nv=int(len(v)), nf=int(len(t)))

# ---------- subcortical surfaces (decimated) ----------
sub = []
for h, f in enumerate(['sctx_lh.gii','sctx_rh.gii']):
    g = nib.load(S+f); v = g.darrays[0].data.astype(np.float64); t = g.darrays[1].data.astype(np.int64)
    n = len(v)
    A = coo_matrix((np.ones(len(t)*3), (np.r_[t[:,0],t[:,1],t[:,2]], np.r_[t[:,1],t[:,2],t[:,0]])), shape=(n,n))
    nc, cl = connected_components(A, directed=False)
    comps = [c for c in range(nc) if (cl==c).sum() > 100]
    comps.sort(key=lambda c: np.where(cl==c)[0].min())
    assert len(comps) == 8, len(comps)   # 7 structures + lateral ventricle (last)
    for k, c in enumerate(comps[:7]):
        vm = np.where(cl==c)[0]; remap = -np.ones(n, int); remap[vm] = np.arange(len(vm))
        tm = t[np.all(cl[t]==c, axis=1)]; tm = remap[tm]
        vv = v[vm]
        simp = pyfqmr.Simplify(); simp.setMesh(vv, tm)
        target = {0:260,1:320,2:520,3:560,4:320,5:520,6:560}[k]
        simp.simplify_mesh(target_count=target, aggressiveness=5, preserve_border=True, verbose=False)
        v2, t2, _ = simp.getMesh()
        r = 68 + 7*h + k
        cent[r] = vv.mean(0); nvert[r] = len(vv)
        fn = np.cross(v2[t2[:,1]]-v2[t2[:,0]], v2[t2[:,2]]-v2[t2[:,0]]); cc = v2.mean(0)
        fc = (v2[t2[:,0]]+v2[t2[:,1]]+v2[t2[:,2]])/3
        print('  sub %-8s verts %5d -> %4d faces %4d centroid %s outward %.2f' % ('LR'[h]+SUB[k], len(vv), len(v2), len(t2), cent[r].round(0), np.mean(((fc-cc)*fn).sum(1)>0)))
        sub.append(dict(r=int(r), v=b64((v2*SCALE).round().astype(np.int16)), f=b64(t2.astype(np.uint16)), nv=int(len(v2)), nf=int(len(t2))))

# ---------- Hansen tables (Cammoun scale033 order -> ENIGMA order) ----------
rows = list(csv.reader(open(H+'/data/neurosynth/ns_scale033.csv')))
terms = rows[0][1:]; nsn = [r[0] for r in rows[1:]]
ns = np.array([[float(x) for x in r[1:]] for r in rows[1:]])
cort_names = [n for n in nsn if n.split('_',1)[1] in DK]
assert len(cort_names) == 68
submap = {'accumb':'accumbensarea','amyg':'amygdala','caud':'caudate','hippo':'hippocampus','pal':'pallidum','put':'putamen','thal':'thalamusproper'}
def cam_name(i):
    if i < 68: return ('lh_' if i < 34 else 'rh_') + DK[i % 34]
    h = (i-68)//7; return ('lh_' if h==0 else 'rh_') + submap[SUB[(i-68)%7]]
perm_c = [cort_names.index(cam_name(i)) for i in range(68)]
perm_ns = [nsn.index(cam_name(i)) for i in range(82)]
rec = np.loadtxt(H+'/results/receptor_data_scale033.csv', delimiter=',')[perm_c]
meg = np.loadtxt(H+'/data/MEG/power_scale033.csv', delimiter=',')[perm_c]
mes = np.loadtxt(H+'/data/mesulam_scale033.csv', delimiter=',').astype(int)[perm_c]
nsE = ns[perm_ns]; ns_bs = ns[nsn.index('lh_brainstem')]
recn = ['5HT1a','5HT1b','5HT2a','5HT4','5HT6','5HTT','A4B2','CB1','D1','D2','DAT','GABAa','H3','M1','mGluR5','MOR','NET','NMDA','VAChT']
# sanity
a = meg[:,2]; top = [labels[i] for i in np.argsort(-a)[:6]]; print('alpha top', top)
assert sum(('cuneus' in x or 'occipital' in x or 'calcarine' in x or 'lingual' in x) for x in top) >= 4
print('5HT1a top', [labels[i] for i in np.argsort(-rec[:,0])[:5]])
print('fear top', [labels[i] for i in np.argsort(-nsE[:,terms.index('fear')])[:4]])
print('mesulam classes', np.bincount(mes))

dist = np.linalg.norm(cent[:,None,:]-cent[None,:,:], axis=2)
out = dict(labels=labels, cent=cent.round(2).tolist(), nvert=nvert.tolist(), scale=SCALE,
           SC=np.round(SC,3).tolist(), FC=np.round(FC,4).tolist(), dist=np.round(dist,1).tolist(),
           recn=recn, rec=np.round(rec,4).tolist(), meg=np.round(meg,5).tolist(), mesulam=mes.tolist(),
           terms=terms, ns=np.round(nsE,3).tolist(), ns_brainstem=np.round(ns_bs,3).tolist(),
           mesh=mesh, sub=sub)
json.dump(out, open(OUT,'w'))
print('written', OUT, 'bytes', len(json.dumps(out)))
print('SC density', (SC>0).mean().round(3), 'cortex-sub nnz', (SC[68:,:68]>0).mean().round(3), 'sub-sub nnz', (SC[68:,68:]>0).mean().round(3))
print('dist max', dist.max().round(1), 'homotopic SC mean', np.mean([SC[i,i+34] for i in range(34)]).round(2), 'all nnz mean', SC[SC>0].mean().round(2))
