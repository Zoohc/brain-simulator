import sys, numpy as np, csv
H = sys.argv[1]
rows = list(csv.reader(open(H+'/data/neurosynth/ns_scale033.csv')))
terms = rows[0][1:]
names = [r[0] for r in rows[1:]]
print(len(names), names[:6], names[33:36], names[-3:])
ns = np.array([[float(x) for x in r[1:]] for r in rows[1:]])
print('ns', ns.shape, ns.min(), ns.max())
rec = np.loadtxt(H+'/results/receptor_data_scale033.csv', delimiter=',')
meg = np.loadtxt(H+'/data/MEG/power_scale033.csv', delimiter=',')
recn = ['5HT1a','5HT1b','5HT2a','5HT4','5HT6','5HTT','A4B2','CB1','D1','D2','DAT','GABAa','H3','M1','mGluR5','MOR','NET','NMDA','VAChT']
print('rec', rec.shape, 'meg', meg.shape)
def top(v, k=6): 
    o = np.argsort(-v)[:k]; return [(names[i], round(float(v[i]),3)) for i in o]
print('alpha top', top(meg[:,2]))
print('alpha bottom', top(-meg[:,2]))
print('beta top', top(meg[:,3]))
print('5HT1a top', top(rec[:,0]))
print('5HT1a bottom', top(-rec[:,0]))
print('5HT2a top', top(rec[:,2]))
print('D1 top', top(rec[:,8])); print('D2 top', top(rec[:,9]))
print('MOR top', top(rec[:,15]))
print('GABAa top', top(rec[:,11]))
for t in ['language','speech_production','speech_perception','fear','pain','face_recognition','reading','working_memory','visual_perception','movement','episodic_memory','listening','eating','emotion','social_cognition','navigation','reward_anticipation']:
    j = terms.index(t); print(t, top(ns[:,j],5))
mes = open(H+'/data/mesulam_scale033.csv').read().strip()
print('mesulam', mes[:200])
