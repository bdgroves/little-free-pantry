from pathlib import Path
import geopandas as gp, pandas as pd, numpy as np,zipfile,shapely
B=(-122.674,47.093,-122.401,47.245)
def read(z):
 return gp.read_file('zip://'+str(Path(z+'.zip').resolve()),bbox=B).to_crs(4326)
places=read('city')
print(places.NAME)
places=places[places.NAME.isin(['Lakewood','Steilacoom','University Place','Parkland','Tacoma','McChord AFB','DuPont','Fircrest','North Fort Lewis','Midland','Spanaway'])]
places.to_file('place.geojson')
def inside(p):
 return gp.sjoin(p,places[['NAME','geometry']],how='left',predicate='within').drop(columns='index_right')
blocks=read('blocks')
b=blocks[blocks.POP20>0].copy()
b.geometry=gp.points_from_xy(b.INTPTLON20.astype(float),b.INTPTLAT20.astype(float))
b=inside(b)
print(b.groupby('NAME')[['POP20','HOUSING20']].sum())
b[['GEOID20','POP20','HOUSING20','INTPTLON20','INTPTLAT20','NAME']].rename(columns={'INTPTLON20':'lon','INTPTLAT20':'lat'}).to_csv('blocks.csv',index=False)
tracts=read('tracts')
tracts[['GEOID','geometry']].to_file('tracts.geojson')
water=read('water')
print(water.nlargest(12,'AWATER')[['FULLNAME','AWATER']])
water[['FULLNAME','geometry']].to_file('water.geojson')
with zipfile.ZipFile('transit.zip') as f:
 s=pd.read_csv(f.open('stops.txt')).rename(columns={'stop_lat':'lat','stop_lon':'lon'})
 s=s[s.lon.between(B[0],B[2])&s.lat.between(B[1],B[3])]
 trips=pd.read_csv(f.open('trips.txt'),usecols=['trip_id','route_id'],dtype={'trip_id':str})
 routes=pd.read_csv(f.open('routes.txt'),dtype={'route_short_name':str})
 print(routes[['route_id','route_short_name']].head())
 st=pd.read_csv(f.open('stop_times.txt'),usecols=['stop_id','trip_id'],dtype={'trip_id':str})
 st=st[st.stop_id.isin(s.stop_id)].merge(trips).merge(routes)
 r=st.groupby('stop_id').route_short_name.apply(lambda a:', '.join(sorted(set(a))))
 s=inside(gp.GeoDataFrame(s,geometry=gp.points_from_xy(s.lon,s.lat),crs=4326)).join(r,on='stop_id')
 print(s.groupby('NAME').size())
 s.drop(columns='geometry').to_csv('stops.csv',index=False)
