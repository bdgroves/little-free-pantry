import osmium as osm,numpy as np, math,pickle
from pyproj import Transformer
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra,connected_components
from scipy.spatial import cKDTree
toXY=Transformer.from_crs(4326,32610,always_xy=True).transform
loc={}; xy=[]; edges={}
def idx(nd):
 if nd.ref not in loc:
  loc[nd.ref]=len(xy); xy.append(toXY(nd.lon,nd.lat))
 return loc[nd.ref]
for o in osm.FileProcessor('local.osm.pbf',osm.osm.WAY|osm.osm.NODE).with_locations().with_filter(osm.filter.KeyFilter('highway')):
 if not o.is_way():continue
 t=o.tags; kind=t['highway']
 if kind.split('_')[0] not in 'motorway trunk primary secondary tertiary residential unclassified living service'.split():continue
 if t.get('motor_vehicle',t.get('vehicle',t.get('access'))) in ('no','private','military','customers','permit','delivery','agricultural') or t.get('service') in ('driveway','drive-through','emergency_access'):continue
 nodes=[idx(n) for n in o.nodes if n.location.valid()]
 one=t.get('oneway','yes' if kind=='motorway' or t.get('junction')=='roundabout' else 'no')
 for a,b in zip(nodes,nodes[1:]):
  d=math.dist(xy[a],xy[b])
  if d<0.01 or d>1500:continue
  if one!='-1':edges[a,b]=d
  if one not in ('yes','1','true'):edges[b,a]=d
xy=np.array(xy)
a,b=np.array(list(edges)).T
g=csr_matrix((list(edges.values()),(a,b)),shape=(len(xy),len(xy)))
_,lab=connected_components(g,connection='strong')
ix=np.flatnonzero(lab==np.bincount(lab).argmax())
pan=pickle.load(open('screen.pkl','rb'))[0].iloc[:7]
d,j=cKDTree(xy[ix]).query(pan[['x','y']].values)
r=dijkstra(g,indices=ix[j])[:,ix[j]]
print('vehicle access offsets',d.round());print(r.round());np.save('drive.npy',r)
