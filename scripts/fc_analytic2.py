import sys, json, numpy as np
d = json.load(open(sys.argv[1])); SC = np.array(d['SC'])[:68,:68]; FC = np.array(d['FC'])[:68,:68]
iu = np.triu_indices(68,1); intra = (iu[0]<34)==(iu[1]<34); homo = (iu[1]-iu[0])==34
print('empirical FC: homotopic mean %.2f, other inter %.2f, intra %.2f' % (FC[iu][homo].mean(), FC[iu][(~intra)&(~homo)].mean(), FC[iu][intra].mean()))
def fit(W, g):
    Wn = W/W.sum(1,keepdims=True); B = np.eye(68) - g*Wn; Bi = np.linalg.inv(B); C = Bi@Bi.T; s = np.sqrt(np.diag(C)); C = C/np.outer(s,s)
    return np.corrcoef(C[iu], FC[iu])[0,1], np.corrcoef(C[iu][intra], FC[iu][intra])[0,1], C[iu][homo].mean()
W0 = np.where(SC>0, np.exp(SC/2), 0)
for hb in [0, 0.5, 1.0, 1.5, 2.0]:
    W = W0.copy()
    for i in range(34):
        m = max(W0[i].max(), W0[i+34].max()); W[i,i+34] = max(W[i,i+34], hb*m); W[i+34,i] = max(W[i+34,i], hb*m)
    print('homotopic boost %.1f:' % hb, ' '.join('g=%.2f: all %.3f intra %.3f (homo %.2f)' % ((g,)+fit(W,g)) for g in [0.5,0.6,0.7,0.8]))
