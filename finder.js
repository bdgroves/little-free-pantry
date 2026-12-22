const pantries = [
  { id: 1, lat: 47.164124, lng: -122.551355, name: 'Lakewood Presbyterian Church', addr: '8601 104th St SW, Lakewood, WA' },
  { id: 2, lat: 47.125996, lng: -122.556594, name: 'Kings Chapel Tillicum', addr: '14511 W Thorne Ln SW, Tillicum, WA' },
  { id: 3, lat: 47.144428, lng: -122.555898, name: '8903 Newgrove Ave SW', addr: '8903 Newgrove Ave SW, Lakewood, WA' },
  { id: 4, lat: 47.123921, lng: -122.554310, name: 'Tillicum Community Center', addr: '14916 Washington Ave SW, Tillicum, WA' },
  { id: 5, lat: 47.143468, lng: -122.501038, name: 'Springbrook Park', addr: '12601 Addison St SW, Lakewood, WA' },
  { id: 6, lat: 47.170679, lng: -122.592245, name: 'Steilacoom Community Center', addr: '2301 Worthington St, Steilacoom, WA' },
  { id: 7, lat: 47.174790, lng: -122.514611, name: 'Living Access Support Alliance', addr: '8956 Gravelly Lake Dr SW, Lakewood, WA' }
];

const dropoffs = [
  { name: 'The Y',                       lat: 47.168899, lng: -122.505220, addr: '9715 Lakewood Dr SW, Lakewood, WA 98499' },
  { name: 'Crunch Fitness',              lat: 47.165459, lng: -122.519296, addr: '6111 Lakewood Towne Center Blvd SW, Lakewood, WA 98499' },
  { name: 'Little Church on the Prairie', lat: 47.169722, lng: -122.522778, addr: '6310 Motor Ave SW, Lakewood, WA 98499' },
  { name: 'Christ Lutheran Church',       lat: 47.156294, lng: -122.546600, addr: '8211 112th St SW, Lakewood, WA 98498' },
  { name: 'Lakeview Power Offices',       lat: 47.152873, lng: -122.503665, addr: '11509 Bridgeport Way SW, Lakewood, WA 98499' }
];

// Stable site keys match the printed map. Donation sites use letters.
const captions = [
  ['Presbyterian Church','e'], ['Kings Chapel','w'], ['Newgrove Ave','w'],
  ['Community Center','e'], ['Springbrook Park','e'], ['Community Center','w'],
  ['Living Access','e'], ['The Y','e'], ['Crunch Fitness','e'],
  ['Little Church','w'], ['Christ Lutheran','w'], ['Lakeview Power','e']
];
const sites = [...pantries,...dropoffs].map((p,i) => ({
  ...p, key:String(p.id || 'ABCDE'[i-pantries.length]), point:[p.lat,p.lng],
  caption:captions[i][0], side:captions[i][1]
}));
const byId = id => document.getElementById(id);
const finder = byId('finder');
const layer = byId('layer');
const message = byId('message');
const near = byId('near');
const mobile = matchMedia('(max-width:830px)');
let giving = false, selected, origin, map, atlas, bases, group, homeZoom;
let offline = false;
const markers = new Map();
const visible = () => sites.filter(p => giving === !p.id);
const directions = p => 'https://www.google.com/maps/dir/?api=1&destination='+p.point.join(',');
const distance = p => L.latLng(origin).distanceTo(p.point) / 1609.344;

// Translate the finder controls and access notes, keeping host names and addresses intact.
const strings = {
  en: {
    food:'Pantries', give:'Donation drop-offs', near:'Nearest to me', clear:'Clear location', print:'Print map',
    styles:['Illustrated','Streets','Satellite','Light'], map:'Map', directions:'Directions', miles:'mi straight-line',
    pantry:'<strong>Open 24 hours, every day</strong>Take what you need. Supplies vary by site.',
    donate:'<strong>Donation collection sites</strong>Check host hours. You can also give at any pantry.',
    sorting:'Nearest first by straight-line distance. Your location stays on this device.',
    denied:'Location unavailable. Choose any address below for directions.',
    waiting:'Waiting for permission to sort by distance…',
    offline:'Online map unavailable. Showing the illustrated map and addresses.',
    fit:'Show all locations', closer:'Zoom in', farther:'Zoom out', layer:'Map style', places:'Locations'
  },
  es: {
    food:'Despensas', give:'Donaciones', near:'Cerca de mí', clear:'Borrar ubicación', print:'Imprimir',
    styles:['Ilustrado','Calles','Satélite','Claro'], map:'Mapa', directions:'Cómo llegar', miles:'mi en línea recta',
    pantry:'<strong>Abiertas las 24 horas, todos los días</strong>Toma lo que necesites. El contenido varía según el lugar.',
    donate:'<strong>Puntos de donación</strong>Consulta el horario de cada lugar. También puedes donar en cualquier despensa.',
    sorting:'Orden por distancia en línea recta. Tu ubicación se queda en este dispositivo.',
    denied:'Ubicación no disponible. Elige una dirección para ver cómo llegar.',
    waiting:'Esperando permiso para ordenar por distancia…',
    offline:'Mapa en línea no disponible. Aquí tienes el mapa ilustrado y las direcciones.',
    fit:'Ver todos los lugares', closer:'Acercar', farther:'Alejar', layer:'Estilo de mapa', places:'Ubicaciones'
  },
  ru: {
    food:'Взять еду', give:'Передать еду', near:'Рядом со мной', clear:'Сбросить', print:'Печать',
    styles:['Схема','Улицы','Спутник','Светлая'], map:'Карта', directions:'Маршрут', miles:'ми (по прямой)',
    pantry:'<strong>Открыто круглосуточно</strong>Берите то, что вам нужно. Набор продуктов везде разный.',
    donate:'<strong>Пункты приёма пожертвований</strong>Уточните часы работы. Оставить продукты можно и в любом шкафчике.',
    sorting:'Сначала показаны ближайшие точки по прямой. Ваше местоположение остаётся на этом устройстве.',
    denied:'Не удалось определить местоположение. Выберите адрес для построения маршрута.',
    waiting:'Ожидаем разрешения на определение местоположения…',
    offline:'Онлайн-карта недоступна. Показаны схема и адреса.',
    fit:'Показать все точки', closer:'Приблизить', farther:'Отдалить', layer:'Вид карты', places:'Адреса'
  }
};
let t = strings.en, statusKey='';
function statusText(key) {
  statusKey=key;
  message.textContent=t[key]||'';
}
byId('language').onchange = e=>{
  const lang=e.target.value;
  finder.lang=lang;
  t=strings[lang];
  for(const id of ['food','give']) byId(id).firstChild.textContent=t[id]+' ';
  near.querySelector('span').textContent=origin?t.clear:t.near;
  byId('print').lastChild.textContent=t.print;
  for(const id of ['fit','closer','farther','layer','places','map']) byId(id).setAttribute('aria-label',t[id]);
  byId('fit').title=t.fit;
  Array.from(layer.options).forEach((opt,i)=>opt.textContent=t.styles[i]);
  statusText(statusKey);
  directory();
  if(map) fit();
};

function directory() {
  finder.classList.toggle('giving',giving);
  finder.dataset.printHeading = giving ? t.give : t.food;
  byId('give').setAttribute('aria-pressed',giving);
  byId('food').setAttribute('aria-pressed',!giving);
  byId('notice').innerHTML = giving ? t.donate : t.pantry;
  const rows = visible();
  if (origin) rows.sort((a,b) => distance(a)-distance(b));
  byId('places').innerHTML = rows.map(p => {
    const miles = origin ? '<small class="miles">'+distance(p).toFixed(1)+' '+t.miles+'</small>' : '';
    const addr = p.addr.replace(/, WA( \d+)?$/, '');
    return `<li data-key="${p.key}">
      <button class="row" aria-expanded="false">
        <span class="number">${p.key}</span>
        <span><b>${p.id===3?'Newgrove Avenue':p.name}</b><small>${addr}</small>${miles}</span>
      </button>
      <a class="directions" href="${directions(p)}" target="_blank" rel="noopener" title="${t.directions} · ${p.name}" aria-label="${t.directions} · ${p.name}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 2-9 9q-1 1 0 2l9 9q1 1 2 0l9-9q1-1 0-2l-9-9q-1-1-2 0ZM9 15v-4h7m-2-2 2 2-2 2"/></svg>
      </a>
    </li>`;
  }).join('');
  for (const row of byId('places').children) {
    const site = rows.find(p=>p.key===row.dataset.key);
    row.firstElementChild.onclick = () => selectSite(selected===site ? null : site,'list');
  }
  printMap();
  highlight();
}

function highlight() {
  document.querySelectorAll('#places .actions,#places .visit-links').forEach(el=>el.remove());
  for (const row of byId('places').children) {
    const key = row.dataset.key;
    const active = key===selected?.key;
    row.classList.toggle('active',active);
    row.firstElementChild.setAttribute('aria-expanded',active);
    const marker = markers.get(key);
    marker?.setZIndexOffset(active ? 1000 : 0);
    marker?.getElement()?.classList.toggle('active',active);
    marker?.getElement()?.setAttribute('aria-pressed',active);
    if (active) {
      const p = selected;
      row.insertAdjacentHTML('beforeend',`<div class="actions">
        <a href="${directions(p)}" target="_blank" rel="noopener">${t.directions} &rsaquo;</a>
        <a href="https://maps.apple.com/?daddr=${p.point}" target="_blank" rel="noopener">Apple Maps &rsaquo;</a>
        <button type="button">${t.map} ↑</button>
      </div>`);
      const lang=finder.lang||'en', words={
        en:['Walk','Transit','Scheduled stop','modeled walk','Check the route before leaving.'],
        es:['A pie','Transporte','Parada','a pie aprox.','Verifica la ruta antes de salir.'],
        ru:['Пешком','Транспорт','Остановка','пешком, оценка','Проверьте маршрут перед выходом.']
      }[lang];
      const bus=p.id?reachData.current[p.id-1]:null;
      const info=bus?`<p>${words[2]} · ${bus.name} · ${bus.route}<br>${bus.meters} m ${words[3]}. ${words[4]}</p>`:'';
      row.insertAdjacentHTML('beforeend',`<div class="visit-links">
        <a href="${directions(p)}&travelmode=walking" target="_blank" rel="noopener">${words[0]}</a>
        <a href="${directions(p)}&travelmode=transit" target="_blank" rel="noopener">${words[1]}</a>
        ${info}<span class="status-text" data-check="${p.key}"></span>
      </div>`);
      const guide=arrivalGuide[p.key];
      if(guide){
        const wrap=row.querySelector('.visit-links');
        if(guide.photo){const photo=new Image();photo.src=guide.photo;photo.alt=guide.alt||p.name;photo.style.width='100%';wrap.append(photo);}
        const text=document.createElement('p');text.textContent=guide.note+' · '+guide.verified;wrap.append(text);
      }
      row.querySelector('.actions button').hidden=!map;
      row.querySelector('.actions button').onclick = () => {
        if (map) {
          byId('map').scrollIntoView({block:'center'});
          markers.get(key).getElement().focus({preventScroll:true});
        }
      };
    }
  }
  if(window.refreshBadges)window.refreshBadges();
}
function selectSite(site, from) {
  selected = site;
  highlight();
  if (site && map) {
    if (layer.value!=='atlas') map.setView(site.point,Math.max(map.getZoom(),16),{animate:false});
    else if (map.getZoom()>homeZoom) map.panTo(site.point,{animate:false});
    const row = document.querySelector('#places .active');
    if (from==='pin') {
      row.firstElementChild.focus({preventScroll:true});
      row.scrollIntoView({block:'nearest'});
    } else if (from==='list' && !mobile.matches) {
      byId('map').scrollIntoView({block:'nearest'});
    }
  }
}
function changeMode(next) {
  if (giving===next) return;
  giving = next;
  selected = null;
  directory();
  if (map) fit();
}
byId('food').onclick = () => changeMode(false);
byId('give').onclick = () => changeMode(true);
byId('print').onclick = () => window.print();
function locate() {
  function update(point, info) {
    origin = point;
    near.disabled = false;
    near.setAttribute('aria-pressed',!!origin);
    near.querySelector('span').textContent = origin ? t.clear : t.near;
    statusText(info);
    directory();
  }
  if (origin) return update(null,'');
  const unavailable = () => update(null,'denied');
  if (!navigator.geolocation || !window.isSecureContext) return unavailable();
  near.disabled = true;
  statusText('waiting');
  navigator.geolocation.getCurrentPosition(
    ({coords}) => update([coords.latitude,coords.longitude],'sorting'),
    unavailable, {timeout:10000,maximumAge:60000}
  );
}
near.onclick = locate;

// Project the illustration's reference pixels into Leaflet's Web Mercator plane.
// Calibration uses printed points 1, 3, 5, 6 and 7. Marker positions always use
// the original geographic coordinates, including the callouts for 2 and 4.
function atlasPoint(x,y) {
  const northing = (53.687780356465396 - y/8520)*Math.PI/180;
  return [Math.atan(Math.sinh(northing))*180/Math.PI, -122.6155646112676 + x/8520];
}
function fit() {
  map.invalidateSize({pan:false});
  const illustrated = layer.value==='atlas';
  map.setMinZoom(0);
  map.setMaxZoom(19);
  map.setMaxBounds(null);
  const {x:w,y:h} = map.getSize();
  if (illustrated) {
    const bounds = giving
      ? L.latLngBounds(atlasPoint(442,355),atlasPoint(1090,880))
      : L.latLngBounds(atlasPoint(109,275),atlasPoint(1090,1208));
    homeZoom = map.getBoundsZoom(bounds,false,[w<540 ? 44:90,16]);
    map.setView(bounds.getCenter(),homeZoom,{animate:false});
    map.setMinZoom(homeZoom);
    map.setMaxZoom(homeZoom+2.8);
    map.setMaxBounds(atlas.getBounds().pad(0.035));
  } else {
    map.setMinZoom(9);
    map.fitBounds(visible().map(p=>p.point),{paddingTopLeft:[46,70],paddingBottomRight:[70,60],animate:false});
    homeZoom=map.getZoom();
  }
  drawMarkers();
}
function drawMarkers() {
  group.clearLayers();
  markers.clear();
  const illustrated = layer.value==='atlas';
  const points = visible().map(p => ({p,xy:map.latLngToContainerPoint(p.point)}));
  // Resolve horizontal collisions in rows, including chains of three sites.
  // A leader connects every displaced symbol to its geographic coordinates.
  const ordered = points.slice().sort((a,b)=>a.xy.x-b.xy.x);
  ordered.forEach(item=>item.pos=item.xy.clone());
  for (let i=0; i<10; i++) {
    for (const [j,a] of ordered.entries()) {
      for (const b of ordered.slice(j+1)) {
        if (Math.abs(b.xy.y-a.xy.y)>=45) continue;
        const overlap = 56 - (b.pos.x-a.pos.x);
        if (overlap<=0) continue;
        a.pos.x-=overlap/2;
        b.pos.x+=overlap/2;
      }
    }
  }
  for (const {p,xy,pos} of points) {
    const moved = xy.distanceTo(pos)>0.5;
    if (moved) {
      const anchor = map.containerPointToLatLng(pos);
      L.polyline([p.point,anchor],{weight:2,color:'#183d52',interactive:false}).addTo(group);
      L.circleMarker(p.point,{radius:3,color:'#183d52',fillOpacity:1,interactive:false}).addTo(group);
    }
    const icon = L.divIcon({className:'marker',iconSize:[44,44],iconAnchor:[22,22],
      html:`<span class="number">${p.key}</span>`});
    const marker = L.marker(moved ? map.containerPointToLatLng(pos) : p.point,{
      icon, title:p.name, riseOnHover:true, autoPanOnFocus:false
    }).addTo(group);
    markers.set(p.key,marker);
    const el=marker.getElement();
    el.setAttribute('aria-label',p.key+' · '+p.name);
    el.addEventListener('keydown', e=>{
      if (e.key===' ') { e.preventDefault(); selectSite(p,'pin'); }
    });
    marker.on('click',()=>selectSite(p,'pin'));
  }
  if (illustrated) layoutLabels();
  if (illustrated && map.getZoom()<=homeZoom+0.01) map.dragging.disable();
  else map.dragging.enable();
  highlight();
  byId('closer').disabled=map.getZoom()>=map.getMaxZoom();
  byId('farther').disabled=map.getZoom()<=map.getMinZoom();
}
function layoutLabels() {
  const frame=byId('map').getBoundingClientRect();
  const reserved=[...document.querySelectorAll('.marker,.zoom,.north,.layers')].map(el=>el.getBoundingClientRect());
  const hits=(a,b)=>a.right>b.left && a.left<b.right && a.bottom>b.top && a.top<b.bottom;
  for(const {key,caption,side} of visible()){
    const el=markers.get(key).getElement();
    const label=document.createElement('span');
    label.textContent=caption;
    label.setAttribute('aria-hidden','true');
    el.append(label);
    let placed=false;
    for(const dir of new Set([side,'e','w','n','s'])){
      label.className='pin-label '+dir;
      const r=label.getBoundingClientRect();
      if(r.left<frame.left+5 || r.right>frame.right-5 || r.top<frame.top+5 || r.bottom>frame.bottom-25 || reserved.some(b=>hits(r,b))) continue;
      placed=true;
      reserved.push(r);
      break;
    }
    if(!placed) label.remove();
  }
}
function initMap() {
  map=L.map('map',{zoomControl:false,zoomSnap:0,zoomDelta:0.5,scrollWheelZoom:false,
    zoomAnimation:false,attributionControl:true, maxBoundsViscosity:1});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');
  L.control.scale({metric:false,maxWidth:95}).addTo(map);
  atlas=L.imageOverlay('assets/lakewood.svg',[atlasPoint(-400,-60),atlasPoint(1740,1360)],{
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors, Esri &amp; partners'
  });
  const esri = (svc, opts = {}) => L.tileLayer(
  `https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`,
  { maxZoom: 19, attribution: 'Tiles &copy; Esri', ...opts });
const streets = esri('World_Street_Map', { attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' });
const satellite = L.layerGroup([
  esri('World_Imagery', { attribution: 'Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics, USDA, USGS' }),
  esri('Reference/World_Transportation', { attribution: '' }),
  esri('Reference/World_Boundaries_and_Places', { attribution: '' })
]);
const light = L.layerGroup([
  esri('Canvas/World_Light_Gray_Base', { maxNativeZoom: 16, attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' }),
  esri('Canvas/World_Light_Gray_Reference', { maxNativeZoom: 16, attribution: '' })
]);

  bases={atlas,streets,satellite,light};
  group=L.layerGroup().addTo(map);
  let current, generation=0, cleanup;
  function showBase() {
    cleanup?.();
    if(current) map.removeLayer(current);
    const revision=++generation;
    current=bases[layer.value];
    if (offline) { if(statusKey==='offline') statusText(origin?'sorting':''); offline=false; }
    if (current!==atlas) {
      const tiles=current.getLayers ? current.getLayers()[0] : current;
      let errors=0, loaded=false;
      function fallback(){
        if(revision!==generation || loaded) return;
        layer.value='atlas';
        showBase();
        statusText('offline');
        offline=true;
      }
      const success = ()=>{loaded=true;};
      const failure = ()=>{if(++errors===5) setTimeout(fallback,700);};
      tiles.once('tileload',success);
      tiles.on('tileerror',failure);
      const timer=setTimeout(fallback,9000);
      cleanup = ()=>{
        clearTimeout(timer);
        tiles.off('tileload',success);
        tiles.off('tileerror',failure);
      };
    }
    current.addTo(map);
    fit();
    if (selected && current!==atlas) map.setView(selected.point,16,{animate:false});
  }
  layer.value='atlas';
  showBase();
  layer.onchange=showBase;
  byId('fit').onclick=()=>{selectSite(null); fit();};
  byId('closer').onclick=()=>map.zoomIn();
  byId('farther').onclick=()=>map.zoomOut();
  map.on('moveend',drawMarkers);
  map.on('click',()=>selectSite(null));
  let width=map.getSize().x;
  new ResizeObserver(()=>{
    if(finder.hidden)return;
    const next=byId('map').clientWidth;
    map.invalidateSize({pan:false});
    if (width!==next) {width=next; fit();}
  }).observe(byId('map'));
}

// A fixed geographic extent keeps the full network on the printed page,
// independent of the user's current viewport, zoom and network connection.
function printMap() {
  const region = [-52,245,1350,970];
  const content = visible().map(p=>{
    const x=(p.lng+122.6155646112676)*8520;
    const y=(53.687780356465396-Math.asinh(Math.tan(p.lat*Math.PI/180))*180/Math.PI)*8520;
    const offset=({2:-54,4:54,C:-35,B:14})[p.key]||0;
    const radius=35;
    return `<g transform="translate(${x} ${y})">
      <path d="M0 0h${offset}" stroke="#123b51" stroke-width="4"/><circle r="6" fill="#123b51"/>
      <circle cx="${offset}" r="${radius}" fill="var(--pin)" stroke="#143953" stroke-width="4"/>
      <text x="${offset}" dy=".34em" font-size="${radius*1.28}" font-family="Arial" font-weight="bold" text-anchor="middle" fill="var(--face)">${p.key}</text>
    </g>`;
  }).join('');
  byId('paper').innerHTML=`<svg viewBox="${region.join(' ')}">
    <image href="assets/lakewood.svg" x="-400" y="-60" width="2140" height="1420"/>
    ${content}</svg>`;
}
directory();
if (window.L) {
  initMap();
  document.fonts.ready.then(drawMarkers);
}
else {
  message.textContent='Interactive map unavailable. Choose an address for directions.';
  document.querySelector('.canvas').hidden=true;
  near.hidden=true;
  byId('language').hidden=true;
}
