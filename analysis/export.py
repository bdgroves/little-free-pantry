import numpy as np, pandas as pd, pickle, json, geopandas as gp, shapely as sh,math
from pathlib import Path
from pyproj import Transformer
from collections import defaultdict
root=Path('..')
pan,b,s,pt,st,ids,tr=pickle.load(open('screen.pkl','rb'))
roads,parks,labels,names=pickle.load(open('features.pkl','rb'))
roadtypes=defaultdict(list)
def project(lon,lat):
 return (lon+122.6155646112676)*8520,(53.687780356465396-math.degrees(math.asinh(math.tan(math.radians(lat)))))*8520
def coords(pts):return [[round(x,5),round(y,5)] for x,y in pts]
def svgline(pts):return 'M'+' '.join('%d,%d'%tuple(round(z) for z in project(x,y)) for x,y in pts)
def svgpoly(p):return ''.join(svgline(r.coords)+'Z' for r in [p.exterior,*p.interiors])
def parts(geom):
 if geom.geom_type in ['Polygon','LineString']:
  if not geom.is_empty:yield geom
 elif hasattr(geom,'geoms'):
  for g in geom.geoms:yield from parts(g)
region=sh.box(-122.674,47.093,-122.401,47.228)
for kind,name,points in roads:
 if kind in ['proposed','platform','raceway','bridleway','corridor','bus_guideway']:continue
 group='highway' if kind.startswith(('motorway','trunk')) else 'avenue' if kind.startswith(('primary','secondary','tertiary')) else 'street'
 for seg in parts(sh.LineString(points).intersection(region).simplify(.000055)):
  roadtypes[group].append(coords(seg.coords))
layers={}
def polys(gs):
 return [[coords(r.coords) for r in [p.exterior,*p.interiors]] for g in gs for p in parts(sh.make_valid(g).intersection(region).simplify(.00006)) if p.geom_type=='Polygon' and p.area>0.0000008]
layers['green']=polys([sh.Polygon(z) for t,n,z in parks if t in ['park','nature_reserve','forest','golf_course','recreation_ground','cemetery'] and len(z)>3])
layers['water']=polys([gp.read_file('water.geojson').geometry.union_all()])
cities=gp.read_file('place.geojson')
boundary=cities[cities.NAME.isin(['Lakewood','Steilacoom'])].geometry.union_all().simplify(.00012)
layers['boundary']=[coords(x.coords) for x in parts(boundary.boundary)]
layers.update(roadtypes)
out=['''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-400 -60 2140 1420" width="4280" height="2840">
<title>Lakewood &amp; Steilacoom • Little Free Pantry</title>
<desc>Generalized streets and parks © OpenStreetMap contributors, water from US Census TIGER/Line. Web Mercator.</desc>
<defs>
<pattern id="tide" width="54" height="26" patternUnits="userSpaceOnUse"><path d="M0 7q7 -4 14 0t14 0m0 12q7 -4 14 0t14 0" fill="none" stroke="#dcefe9" stroke-width="1.4" opacity=".65"/></pattern>
<path id="tree" fill="#4b8163" d="M0-18L-7-4H-4L-11 6H-6L-12 14H-2V18H2V14H12L6 6H11L4-4H7Z"/>
<g id="trees"><use xlink:href="#tree" transform="translate(-13 5) scale(.63)" opacity=".8"/><use xlink:href="#tree" transform="translate(14 4) scale(.8)" opacity=".8"/><use xlink:href="#tree"/></g>
</defs>
<rect x="-400" y="-60" width="2140" height="1420" fill="#f2ebda"/>''']
for kind,color in [('green','#bbd4a7'),('water','#97cdd6')]:
 d=''.join(''.join(svgline(r)+'Z' for r in p) for p in layers[kind])
 out.append(f'<path id="{kind}" fill="{color}" fill-rule="evenodd" d="{d}"/>')
 if kind=='water':out.append('<use xlink:href="#water" fill="url(#tide)" stroke="#71adba" stroke-width="1.8"/><path d="'+d+'" fill="url(#tide)" fill-rule="evenodd"/>')
for k,paints in [('street',[('#d7d0bf',4),('#fffdf8',2.65)]),('avenue',[('#ccbda1',8),('#fffdf8',5.8)]),('highway',[('#cb9b60',7),('#ffeed1',5.7),('#e9af57',3.6)])]:
 d=''.join(svgline(line) for line in layers[k])
 out.append(f'<defs><path id="{k}" d="{d}"/></defs>')
 for c,w in paints:out.append(f'<use xlink:href="#{k}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>')
for typ,name,points in parks:
 if typ!='park' or len(points)<4:continue
 p=sh.Polygon(points)
 if p.area>.000009:
  x,y=project(*p.representative_point().coords[0])
  if 0<x<1400 and 100<y<1200:out.append(f'<use xlink:href="#trees" transform="translate({x:.1f} {y:.1f}) scale(.78)"/>')
out.append('''<g font-family="Georgia,serif" font-style="italic" fill="#245873" text-anchor="middle" font-size="23">
<text x="483" y="948" transform="rotate(-14 483 948)">American Lake</text><text x="89" y="350" transform="rotate(-27 89 350)">Nisqually Reach</text>
<text x="654" y="431" transform="rotate(75 654 431)" font-size="17">Lake Steilacoom</text>
<text x="724" y="795" transform="rotate(70 724 795)" font-size="16">Gravelly Lake</text></g>
<g font-weight="bold" text-anchor="middle" font-family="Arial,sans-serif" stroke="#f6f0e2" paint-order="stroke" stroke-width="6" fill="#294d5d" font-size="29" letter-spacing="5">
<text x="204" y="612">STEILACOOM</text><text x="885" y="364">LAKEWOOD</text>
<text x="591" y="1156" font-size="24">TILLICUM</text><text x="834" y="1157" font-size="21">WOODBROOK</text>
<text x="1151" y="917" font-size="19" fill="#807d6d">McCHORD FIELD</text>
<text x="428" y="511" font-size="19" fill="#426b4d" letter-spacing="0">Fort Steilacoom<tspan x="428" dy="21">Park</tspan></text></g>
<g id="shield" transform="translate(867 837)" stroke="white" stroke-width="2.5">
<path d="M-17 -19Q-8 -15 0 -19Q8 -15 17 -19Q28 10 0 23Q-28 10 -17 -19Z" fill="#345774"/>
<path d="M-17 -19Q-8 -15 0 -19Q8 -15 17 -19L19 -10H-19Z" fill="#c16148"/>
<text y="10" font-family="Arial,sans-serif" font-size="22" font-weight="bold" text-anchor="middle" fill="white" stroke="none">5</text></g>
<use xlink:href="#shield" x="374" y="-375"/></svg>''')
(root/'assets/lakewood.svg').write_text('\n'.join(out))
def pairs(d):return [[int(j),math.ceil(d[j])] for j in np.flatnonzero(d<=1600)]
base=pt.min(axis=0)
D=np.load('pd.npy')
info=[]
for i,d in enumerate(D):
 m=d[s.node]+s.dist;j=m.idxmin()
 info.append(dict(name=s.stop_name[j],route=s.route_short_name[j],meters=int(round(m[j]/10)*10),reach=pairs(pt[i])))
sites=[]
for j,row in s.iterrows():
 sites.append(dict(id=int(row.stop_id),name=row.stop_name,x=row.lon,y=row.lat,route=row.route_short_name,reach=pairs(st[j]),tract=str(row.GEOID)[5:],income=int(row.income),noCar=round(row.noCar,1),poverty=round(row.poverty,1)))
blocks=[[r.lon,r.lat,int(r.POP20),int(r.HOUSING20),0 if r.excluded else 2000 if base[j]>1600 else math.ceil(base[j])] for j,r in b.iterrows()]
display=ids[:7]
data=dict(layers=layers,blocks=blocks,candidates=sites,top=list(map(int,display)),current=info,drive=np.load('drive.npy').round().astype(int).tolist())
(root/'access.js').write_text('const reachData='+json.dumps(data,separators=(',',':'),allow_nan=False)+';\n')
print([(k,len(v)) for k,v in layers.items()])
tr[tr.GEOID.isin(s.GEOID.unique())].drop(columns='geometry').to_csv('tract_context.csv',index=False)
print('joint',[(i, ((np.minimum(st[display[0]],st[i])<=1200)&(base>1200))@b.POP20.values) for i in display])
print('slow baseline',[(base<=d)@b.POP20.values for d in [325,650,975,1300]])
