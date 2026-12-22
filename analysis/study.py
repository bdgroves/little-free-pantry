import numpy as np,pandas as pd,pickle, json, re,geopandas as gp
from pathlib import Path
from scipy.sparse import load_npz
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from pyproj import Transformer
toXY=Transformer.from_crs(4326,32610,always_xy=True).transform
toLL=Transformer.from_crs(32610,4326,always_xy=True).transform
V=np.load('nodes.npz'); xy=V['xy']; ix=np.flatnonzero(V['main']); tree=cKDTree(xy[ix]); G=load_npz('walk.npz')
roads,parks,labels,names=pickle.load(open('features.pkl','rb'))
places=['Lakewood','Steilacoom']
b=pd.read_csv('blocks.csv',dtype={'GEOID20':str}); s=pd.read_csv('stops.csv')
b=b[b.NAME.isin(places)].copy().reset_index(drop=True);s=s[s.NAME.isin(places)].reset_index(drop=True)
source=Path('../finder.js').read_text()
pan=pd.DataFrame(np.array(re.findall(r'lat: ([.0-9]+), lng: ([-.0-9]+)',source),float),columns=['lat','lon'])
def attach(df):
 pts=np.column_stack(toXY(df.lon.values,df.lat.values))
 d,j=tree.query(pts)
 df['node']=ix[j];df['dist']=d;df['x']=pts[:,0];df['y']=pts[:,1]
for frame in [pan,b,s]:attach(frame)
# Exclude long and implausible connectors. Keep excluded residents in denominator.
import shapely as sh
water=gp.read_file('water.geojson').to_crs(32610).geometry
motorway=gp.GeoSeries([sh.LineString(pts) for kind,name,pts in roads if kind=='motorway'],crs=4326).to_crs(32610)
for frame in [pan,s,b]:
 seg=sh.linestrings(np.stack((frame[['x','y']].values,xy[frame.node]),axis=1))
 invalid=frame.dist.values>250
 for group in [water,motorway]: invalid[sh.STRtree(group.values).query(seg,predicate='intersects')[0]]=True
 frame['excluded']=invalid
 frame.loc[invalid,'dist']=np.inf

def paths(df,limit=1710):
 return np.array([dijkstra(G,indices=int(row.node),limit=limit)+row.dist for row in df.itertuples()])
def times(df):
 blocks=[]
 for i in range(0,len(df),10):blocks.append(paths(df.iloc[i:i+10])[:,b.node]+b.dist.values)
 return np.vstack(blocks)
pdist=paths(pan.iloc[:7],10000)
pt=pdist[:,b.node]+b.dist.values
st=times(s)
base=pt.min(axis=0)
P=b.POP20.values;H=b.HOUSING20.values
def stats(T):
 return [(T<=m)@P for m in (400,800,1200,1600)]
print('pop units',P.sum(),H.sum(),'base',stats(base),'blocks >250m',sum(b.dist>250),P[b.dist>250].sum())
print('current')
for i,p in pan.iterrows():
 print(i+1, round(p.dist),names.get(p.node),list(map(int,stats(pt[i]))) if i<7 else '-', 'net',P[(base<=1200)&(np.delete(pt,i,0).min(axis=0)>1200)].sum() if i<7 else '-')
for name in places:
 print(name, [P[(b.NAME==name)&(base<=m)].sum() for m in (400,800,1200,1600)])
tract=gp.read_file('tracts.geojson')
for tab in ['c17002','b08201','b19013']:
 a=pd.read_csv(tab+'.dat',sep='|',low_memory=False,usecols=list(range({'b19013':3,'b08201':5,'c17002':7}[tab])))
 a=a[a.GEO_ID.str.startswith('1400000US53053')].copy()
 a['GEOID']=a.GEO_ID.str[9:]
 tract=tract.merge(a.drop(columns='GEO_ID'),on='GEOID',how='left')
tract['noCar']=100*tract.B08201_E002/tract.B08201_E001
tract['poverty']=100*(tract.C17002_E002+tract.C17002_E003)/tract.C17002_E001
tract['income']=tract.B19013_E001
s=gp.sjoin(gp.GeoDataFrame(s,geometry=gp.points_from_xy(s.lon,s.lat),crs=4326),tract[['GEOID','geometry','noCar','poverty','income']],how='left').drop(columns=['geometry','index_right'])
b['tract']=b.GEOID20.str[:11]
for m in (400,800,1200,1600):
 use=(st<=m)&(base>m)
 s['gain'+str(m)]=use@P
 s['units'+str(m)]=use@H
s['nearest']=np.min(pdist[:,s.node],axis=0)+s.dist
s['gainSlow']=((st<=975)&(base>975))@P
s['maxBlock']=np.max(((st<=1200)&(base>1200))*P,axis=1)
s['blocks']=((st<=1200)&(base>1200)).sum(axis=1)
s.to_csv('screen.csv',index=False)
def rank(candidates):
 ids=[]
 for i in candidates.sort_values(['gain1200','stop_id'],ascending=[False,True]).index:
  if all((s.x[i]-s.x[j])**2+(s.y[i]-s.y[j])**2>1250**2 for j in ids):ids.append(i)
 return ids
ids=rank(s)
print(s.loc[ids,['stop_name','stop_id','route_short_name','gain800','gainSlow','gain1200','units1200','maxBlock','gain1600','GEOID','poverty','noCar','dist']].round(1).to_string())
print('highest joint')
for n in range(3):
 if n==0: cur=base
 best=((st<=1200)&(cur>1200))@P; j=best.argmax()
 print(j,s.stop_name[j],best[j]);cur=np.minimum(cur,st[j])
print('high priority areas')
print(s[(s.stop_name.str.contains('Woodbrook|150th'))|s.GEOID.isin(['53053071805','53053071806'])].nlargest(12,'gain1200')[['stop_name','gain1200','gainSlow','GEOID','poverty','noCar']].round(1))
pickle.dump((pan,b,s,pt,st,ids,tract),open('screen.pkl','wb'))
np.save('pd.npy',pdist)
