'use strict';
const {blocks,candidates,top:shortlist,current,drive:roadMeters,layers:geo}=reachData;
const dollars=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const fmt=n=>dollars.format(n);
const choices=new Set([shortlist[0]]);
let last=shortlist[0], focusSite=-1, planner, engine, renderPlan, home;
const notes=[
 'Check the 109th Street listing on Rotary’s 2021 flyer before choosing a host. The former address is about 340 meters from this study point. Ask the Prince of Peace food closet and nearby residents where an outdoor cabinet could cover evenings and weekends.',
 'Check the Pierce College address listed in 2021, about 130 meters away. Two Census blocks account for 3,235 of the 5,286 additional residents in the standard scenario. Custer Elementary opened a pantry in March 2026. Check after-hours access and the crossings to apartments before adding a cabinet.',
 'The count falls sharply at shorter walks. Test both sides of South Tacoma Way with residents before choosing a frontage.',
 'Compare the routes from apartment entrances to both sides of Bridgeport Way. A stop beside a busy road is only a reference point.',
 'Nourish lists Lakes Food Bank on Steilacoom Boulevard. Check where the current service leaves a gap outside distribution hours.',
 'Woodbrook is across I-5 from the Tillicum cabinets. Ask residents where a cabinet could sit on their side of the highway. Check current housing occupancy against the older block counts.',
 'Test the approaches from apartments, schools and neighborhood streets. Look for a host that allows public access after hours.'
];
const alphabet='ABCDEFG';
const tag=i=>shortlist.includes(i)?alphabet[shortlist.indexOf(i)]:'#'+candidates[i].id;
const cap=()=>Number(byId('duration').value)*Number(byId('pace').value);
const count=(mask,k=2)=>blocks.reduce((n,b,i)=>n+(mask.has(i)?b[k]:0),0);
const within=(a,m)=>new Set(a.filter(q=>q[1]<=m).map(q=>q[0]));
const areaBounds=[[-122.63,47.106],[-122.45,47.209]];
const labels=[['Steilacoom',-122.601,47.181],['Lakewood',-122.515,47.194],['Tillicum',-122.563,47.116],['Woodbrook',-122.524,47.115]];
function carto(geoType,coords){
 return {type:'Feature',geometry:{type:geoType,coordinates:coords},properties:{}};
}
const palette={unmodeled:'#fffef9',other:'#838f98',now:'#067765',gain:'#e25726'};
function blockInfo(i){
 const [,,pop,units,d]=blocks[i];
 const min=Number(byId('pace').value);
 const extra=Math.min(...[...choices].map(j=>candidates[j].reach.find(p=>p[0]===i)?.[1]??Infinity));
 const detail=d===0?'Unmodeled':d>1600?'Over '+Math.floor(1600/min)+' min to Rotary':Math.ceil(d/min)+' min to Rotary';
 byId('readout').textContent=fmt(pop)+' residents · '+fmt(units)+' housing units · '+detail+(extra<=1600?' · Test '+Math.ceil(extra/min)+' min':'');
}
function pinEl(title,cls){
 const el=document.createElement('div');
 el.className=cls;el.textContent=title;el.setAttribute('aria-hidden','true');return el;
}
function mapPins(){
 const a=pantries.map(p=>[p.lng,p.lat,String(p.id),'study-pin small site-'+p.id]);
 for(const i of choices){
  const t=candidates[i];a.push([t.x,t.y,tag(i),'study-pin test']);
 }
 return a;
}
function planGL(){
 const sources={},layers=[{id:'land',type:'background',paint:{'background-color':'#f1ebdc'}}];
 for(const [key,color,width] of [['green','#cddebe'],['water','#a7cfda'],['street','#fffef8',1.2],['avenue','#d5c9b4',2.1],['highway','#daa050',3.1],['boundary','#597485',1.6]]){
  sources[key]={type:'geojson',data:carto(width?'MultiLineString':'MultiPolygon',geo[key])};
  layers.push({id:key,type:width?'line':'fill',source:key,paint:width?{'line-color':color,'line-width':width,...(key==='boundary'?{'line-dasharray':[3,3]}:{})}:{'fill-color':color}});
 }
 const pins=[];
 const gl=planner=new maplibregl.Map({container:'regionmap',style:{version:8,sources,layers},
  center:[-122.54,47.16],zoom:11.4,maxZoom:17,minZoom:10,attributionControl:false,dragRotate:false,pitchWithRotate:false,scrollZoom:false});
 engine='gl';
 gl.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
 home=()=>gl.fitBounds(areaBounds,{padding:{left:19,right:19,top:54,bottom:113},duration:0});
 home();
 gl.on('load',()=>{
  gl.addSource('blocks',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  gl.addLayer({id:'dots',type:'circle',source:'blocks',paint:{
    'circle-color':['get','color'],'circle-radius':['interpolate',['linear'],['zoom'],10,['get','r'],14,['*',1.85,['get','r']]],
    'circle-stroke-color':['get','stroke'],'circle-stroke-width':0.8,'circle-opacity':0.88}});
  gl.on('click','dots',e=>blockInfo(e.features[0].properties.index));
  gl.on('mouseenter','dots',()=>gl.getCanvas().style.cursor='pointer');
  gl.on('mouseleave','dots',()=>gl.getCanvas().style.cursor='');
  for(const [name,x,y] of labels)new maplibregl.Marker({element:pinEl(name,'point-label')}).setLngLat([x,y]).addTo(gl);
  renderPlan=data=>{
   gl.getSource('blocks').setData({type:'FeatureCollection',features:data.map(({x,y,...props})=>({...carto('Point',[x,y]),properties:props}))});
   pins.splice(0).forEach(p=>p.remove());
   for(const [x,y,label,cls] of mapPins())pins.push(new maplibregl.Marker({element:pinEl(label,cls)}).setLngLat([x,y]).addTo(gl));
  };
  calculate();
 });
}
function planLeaflet(){
 engine='leaf';
 planner=L.map('regionmap',{zoomSnap:0,scrollWheelZoom:false,zoomControl:false,minZoom:10,maxZoom:16,preferCanvas:true,attributionControl:false});
 L.control.zoom({position:'topright'}).addTo(planner);
 const f=L.geoJSON;
 for(const [key,color,weight] of [['green','#cddebe'],['water','#a7cfda'],['street','#fffef8',1.2],['avenue','#d5c9b4',2.1],['highway','#daa050',3.1],['boundary','#597485',1.6]]){
  f(carto(weight?'MultiLineString':'MultiPolygon',geo[key]),{interactive:false,style:{weight:weight||0,fillOpacity:1,color,dashArray:key==='boundary'?'4 4':null}}).addTo(planner);
 }
 const overlay=L.layerGroup().addTo(planner);
 home=()=>planner.fitBounds(areaBounds.map(([x,y])=>[y,x]),{paddingTopLeft:[18,54],paddingBottomRight:[18,113],animate:false});
 home();
 renderPlan=data=>{
  overlay.clearLayers();
  for(const d of data)L.circleMarker([d.y,d.x],{radius:d.r*1.25,weight:.8,color:d.stroke,fillColor:d.color,fillOpacity:.89}).on('click',()=>blockInfo(d.index)).addTo(overlay);
  for(const [x,y,label,cls] of [...labels.map(([t,x,y])=>[x,y,t,'point-label']),...mapPins()]){
   const name=cls==='point-label';
   L.marker([y,x],{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:pinEl(label,cls),iconSize:name?[67,12]:[22,22]})}).addTo(overlay);
  }
 };
}
function openPlanner(){
 if(!planner){
  try{
   if(window.maplibregl && document.createElement('canvas').getContext('webgl2'))planGL();
   else planLeaflet();
  }catch(e){ planner?.remove(); byId('regionmap').replaceChildren();planLeaflet(); }
  byId('whole').onclick=()=>home();
 }else if(engine==='gl')planner.resize();else planner.invalidateSize();
 calculate();
}
function calculate(){
 const m=cap();
 const before=new Set(),after=new Set();
 blocks.forEach((b,i)=>{if(b[4]>0&&b[4]<=m)before.add(i)});
 const added=candidates.map(c=>{
  const gain=new Set();
  for(const [j,d] of c.reach)if(d<=m&&!before.has(j))gain.add(j);
  return {gain,n:count(gain)};
 });
 for(const id of choices)for(const j of added[id].gain)after.add(j);
 const base=count(before),more=count(after),total=base+more;
 byId('stats').innerHTML=`<div><b>${fmt(base)}</b>Current sites · 2020 residents</div><div><b>+${fmt(more)}</b>Additional residents</div><div><b>${(100*total/70339).toFixed(1)}%</b>${fmt(total)} of 70,339 residents</div>`;
 const row=i=>`<label class="check"><input type="checkbox" value="${i}" ${choices.has(i)?'checked':''}><i>${tag(i)}</i><span>${candidates[i].name.replaceAll('&','&amp;')}</span><strong>+${fmt(added[i].n)}</strong></label>`;
 byId('shortlist').innerHTML=shortlist.map(row).join('');
 byId('extras').innerHTML=[...choices].filter(i=>!shortlist.includes(i)).map(row).join('');
 for(const el of document.querySelectorAll('.check input'))el.onchange=()=>{
  const i=Number(el.value);
  if(el.checked)choices.add(i);else choices.delete(i);
  last=i;focusSite=-1;calculate();document.querySelector('.check input[value="'+i+'"]')?.focus({preventScroll:true});
 };
 const options=candidates.map((c,i)=>[i,c]).sort(([i],[j])=>added[j].n-added[i].n);
 byId('other').replaceChildren(new Option('Add a stop by estimated gain…',''),...options.map(([i,c])=>new Option('+'+fmt(added[i].n)+' · '+c.name+' (#'+c.id+')',i)));
 const target=candidates[last],focus=focusSite>=0 ? within(current[focusSite].reach,m):null;
 byId('focusTitle').textContent=tag(last)+' · '+target.name;
 byId('focusInfo').textContent=notes[shortlist.indexOf(last)]||'Compare the approach from both sides of the road, check nearby food programs and identify an accessible host before proposing a site.';
 byId('context').textContent='Route '+target.route+' · Stop '+target.id+' · At this pace and time, this point alone would add '+fmt(added[last].n)+' residents and '+fmt(count(added[last].gain,3))+' housing units. The stop’s tract has an estimated '+target.poverty+'% poverty rate, '+target.noCar+'% of households without a vehicle and $'+fmt(target.income)+' median household income (ACS 2020–24).';
 byId('siteStats').innerHTML=current.map((c,i)=>`<button class="bar" aria-pressed="${i===focusSite}"><span>${i+1}. ${pantries[i].name}</span><strong>${fmt(count(within(c.reach,m)))}</strong></button>`).join('');
 document.querySelectorAll('.bar').forEach((el,i)=>el.onclick=()=>{focusSite=focusSite===i?-1:i;calculate();});
 byId('readout').textContent=focus?'Teal shows site '+(focusSite+1)+' alone. Totals above include all sites.':'Each dot represents a populated 2020 Census block. Select one for details.';
 renderPlan?.(blocks.map(([x,y,p,u,d],i)=>{
  const state=!d?'unmodeled':(focus||before).has(i)?'now':after.has(i)?'gain':'other';
  return {index:i,x,y,color:palette[state],stroke:!d?'#3f535a':'#fff',r:Math.min(6.2,1.15+Math.sqrt(p)*.138)};
 }).sort((a,b)=>b.r-a.r));
}
byId('other').onchange=e=>{if(e.target.value==='')return;last=Number(e.target.value);choices.add(last);focusSite=-1;calculate();};
byId('clear').onclick=()=>{choices.clear();focusSite=-1;calculate();};
byId('duration').onchange=byId('pace').onchange=calculate;
