import sys, json, numpy as np
d = json.load(open(sys.argv[1])); SC = np.array(d['SC'])[:68,:68]; FC = np.array(d['FC'])[:68,:68]; D = np.array(d['dist'])[:68,:68]
iu = np.triu_indices(68,1); intra = (iu[0]<34)==(iu[1]<34)
def norm(W): return W/W.sum(1,keepdims=True)
def fit(W, g):
    B = np.eye(68) - g*norm(W); Bi = np.linalg.inv(B); C = Bi@Bi.T; s = np.sqrt(np.diag(C)); C = C/np.outer(s,s)
    return np.corrcoef(C[iu], FC[iu])[0,1], np.corrcoef(C[iu][intra], FC[iu][intra])[0,1], C[iu].mean()
print('SC-FC r (log) %.3f  (lin) %.3f  dist-FC %.3f' % (np.corrcoef(SC[iu],FC[iu])[0,1], np.corrcoef(np.exp(SC[iu])*(SC[iu]>0),FC[iu])[0,1], np.corrcoef(-D[iu],FC[iu])[0,1]))
for name, W in [('log', SC), ('lin', np.where(SC>0, np.exp(SC), 0)), ('sqrt', np.where(SC>0, np.exp(SC/2), 0))]:
    print(name, ' '.join('g=%.2f:%.3f/%.3f(m%.2f)' % ((g,)+fit(W,g)) for g in [0.3,0.5,0.6,0.7,0.8,0.85,0.9,0.95]))
