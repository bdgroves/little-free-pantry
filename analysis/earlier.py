"""Compare address lists using the same street network and 2020 block points."""
import pickle, numpy as np, pandas as pd, shapely as sh, geopandas as gp
from pyproj import Transformer
from scipy.sparse.csgraph import dijkstra
from scipy.sparse import load_npz
from scipy.spatial import cKDTree
pan,b,s,pt,st,ids,tr=pickle.load(open("screen.pkl","rb"))
roads,parks,labels,names=pickle.load(open("features.pkl","rb"))
# December 2021 club flyer. Street numbers geocoded on 22 December 2026
# with US Census Public_AR_Current. Unit A omitted from 4928 109th.
old=pd.DataFrame([
('4928 109th St SW',-122.502620777382,47.158455319114),
('8407 Steilacoom Blvd SW',-122.548837106087,47.179818312253),
('8409 Orchard St SW',-122.555225811549,47.122807759852),
('5506 Boston Ave SW',-122.510195073781,47.140316646481)
],columns=['address','lon','lat'])
geo=Transformer.from_crs(4326,32610,always_xy=True)
points=np.column_stack(geo.transform(old.lon.values,old.lat.values))
V=np.load('nodes.npz');xy=V['xy'];ix=np.flatnonzero(V['main'])
d,i=cKDTree(xy[ix]).query(points)
print('offsets',d)
links=sh.linestrings(np.stack((points,xy[ix[i]]),axis=1))
water=gp.read_file('water.geojson').to_crs(32610).geometry
motorway=gp.GeoSeries([sh.LineString(pts) for kind,name,pts in roads if kind=='motorway'],crs=4326).to_crs(32610)
assert max(d)<=250
for group in [water,motorway]:
 assert len(sh.STRtree(group.values).query(links,predicate='intersects')[0])==0
D=dijkstra(load_npz('walk.npz'),indices=ix[i],limit=3000)+d[:,None]
oldmat=D[:,b.node]+b.dist.values
historical=np.vstack([pt[[0,1,4,5,6]],oldmat]).min(axis=0)
now=pt.min(axis=0)
P=b.POP20.values
for j in range(2):
 site=s.loc[ids[j]]
 print('straight line',np.linalg.norm(points[j]-[site.x,site.y]),'network',D[j,site.node]+site.dist)
for m in [400,800,975,1200,1600]:
 print('limit',m,'old',(historical<=m)@P,'current',(now<=m)@P,'overlap',((historical<=m)&(now<=m))@P,'new-only',((historical>m)&(now<=m))@P, 'old-only',((historical<=m)&(now>m))@P, 'new with AB',(np.minimum(now,st[ids[:2]].min(axis=0))<=m)@P)
 print('adding each old location separately', ((oldmat<=m)&(now>m))@P)
print('gains if former sites are active',( (st[ids[:2]]<=1200)&(now>1200)&(historical>1200))@P)
for j in [0,1]:
 print('gain with single old host still serving',j,((st[ids[j]]<=1200)&(now>1200)&(oldmat[j]>1200))@P)
