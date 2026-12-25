import sys, numpy as np, nibabel as nib
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
E = sys.argv[1]
M = E + '/enigmatoolbox/datasets/matrices/hcp_connectivity/'
for f in ['strucMatrix_ctx','strucMatrix_sctx','strucMatrix_with_sctx','funcMatrix_ctx','funcMatrix_sctx','funcMatrix_with_sctx']:
    a = np.loadtxt(M+f+'.csv', delimiter=',')
    print(f, a.shape, 'min %.3f max %.3f mean %.3f nnz %.3f sym %s' % (a.min(), a.max(), a.mean(), (a!=0).mean(), np.allclose(a, a.T) if a.shape[0]==a.shape[1] else '-'))
for f in ['strucLabels_with_sctx','funcLabels_with_sctx','strucLabels_sctx']:
    print(f, open(M+f+'.csv').read().strip().split(',')[:5], len(open(M+f+'.csv').read().strip().split(',')))
lab = np.loadtxt(E+'/enigmatoolbox/datasets/parcellations/aparc_fsa5.csv', delimiter=',')
print('aparc_fsa5', lab.shape, np.unique(lab)[:80], len(np.unique(lab)))
S = E + '/enigmatoolbox/datasets/surfaces/'
for f in ['fsa5_lh.gii','fsa5_rh.gii','sctx_lh.gii','sctx_rh.gii','fsa5_with_sctx_lh.gii']:
    g = nib.load(S+f)
    arrs = g.darrays
    print(f, [ (d.data.shape, d.data.dtype, d.intent) for d in arrs])
    v = arrs[0].data; t = arrs[1].data
    print('  bbox', v.min(0), v.max(0))
    n = len(v)
    A = coo_matrix((np.ones(len(t)*3), (np.r_[t[:,0],t[:,1],t[:,2]], np.r_[t[:,1],t[:,2],t[:,0]])), shape=(n,n))
    nc, cl = connected_components(A, directed=False)
    print('  components', nc, np.bincount(cl)[:20])
    if 'sctx' in f and 'with' not in f:
        for c in range(nc):
            m = cl==c
            print('   comp', c, m.sum(), 'centroid', v[m].mean(0).round(1), 'extent', (v[m].max(0)-v[m].min(0)).round(1), 'idx range', np.where(m)[0].min(), np.where(m)[0].max())
