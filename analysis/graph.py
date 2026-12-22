import osmium as osm,numpy as np, math,pickle
from pyproj import Transformer
from scipy.sparse import csr_matrix, save_npz
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from collections import Counter
toXY=Transformer.from_crs(4326,32610,always_xy=True).transform
loc={}; xy=[]; walk={}; roads=[]; parks=[]; labels=[]; private=set(); names={}
def idx(nd):
 if nd.ref not in loc:
  loc[nd.ref]=len(xy); xy.append(toXY(nd.lon,nd.lat))
 return loc[nd.ref]
kinds=set('primary primary_link secondary secondary_link tertiary tertiary_link residential living_street unclassified pedestrian service path footway steps track'.split())
for o in osm.FileProcessor('local.osm.pbf').with_locations().with_filter(osm.filter.KeyFilter('highway','leisure','landuse','amenity','shop','barrier')):
 t=o.tags
 if o.is_node():
  if t.get('barrier') and t.get('access') in ('private','no'):private.add(o.id)
  if t.get('amenity') and t.get('name'):labels.append((o.lon,o.lat,t.get('name'),t['amenity']))
  continue
 if not o.is_way():continue
 nodes=[n for n in o.nodes if n.location.valid()]
 if len(nodes)<2:continue
 points=[(n.lon,n.lat) for n in nodes]
 if t.get('leisure') in ('park','nature_reserve','golf_course') or t.get('landuse') in ('forest','military','recreation_ground','cemetery','grass'):
  if o.is_closed():parks.append((t.get('leisure',t.get('landuse')),t.get('name',''),points))
 if t.get('amenity') and t.get('name'): labels.append((*np.mean(points,axis=0),t['name'],t['amenity']))
 kind=t.get('highway')
 if not kind:continue
 name=t.get('name','')
 if kind not in ('construction','proposed','service','steps','footway','path','track','cycleway'):roads.append((kind,name,points))
 if kind not in kinds and not (kind=='cycleway' and t.get('foot') in ('yes','designated','permissive')):continue
 if t.get('foot',t.get('access')) in ('private','no','military','customers','permit','delivery','agricultural','destination') or t.get('motorroad')=='yes' or t.get('service') in ('driveway','drive-through','emergency_access') or t.get('sidewalk')=='separate' and kind in ('primary','secondary','tertiary'):continue
 for a,b in zip(nodes,nodes[1:]):
  if a.ref in private or b.ref in private:continue
  u,v=idx(a),idx(b)
  d=math.dist(xy[u],xy[v])
  if d<0.01 or d>1500:continue
  m=math.ceil(d/32)
  last=u
  for i in range(1,m+1):
   z=v
   if i<m:
    z=len(xy);xy.append(tuple(x+(y-x)*i/m for x,y in zip(xy[u],xy[v])))
   if name:names[z]=name;names[last]=name
   walk[min(last,z),max(last,z)]=d/m;last=z
xy=np.array(xy)
a,b=np.array(list(walk)).T
g=csr_matrix((list(walk.values()),(a,b)),shape=(len(xy),len(xy)))
g=g+g.T
nc,lab=connected_components(g)
main=lab==np.bincount(lab).argmax()
print('nodes',len(xy),'largest component',main.sum(),'edges',len(a),'roads',len(roads))
save_npz('walk.npz',g);np.savez('nodes.npz',xy=xy,main=main)
with open('features.pkl','wb') as f:pickle.dump((roads,parks,labels,names),f)
