(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  const fold = value => String(value).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/ø/g,'o').replace(/ł/g,'l')
    .replace(/ß/g,'ss').replace(/đ/g,'d').replace(/æ/g,'ae').replace(/[^\p{L}\p{N}]/gu, '');
  const editable = new URLSearchParams(location.search).get('edit') === 'tapli';
  const mobile = matchMedia('(max-width: 760px)');
  const published = window.GEO_DATA || {};
  const keys = { countries: 'gj_visitedCountries', cities: 'gj_visitedCities', provinces: 'gj_visitedProvinces',
    districts: 'gj_visitedDistricts', passes: 'gj_crossedPasses', customPasses: 'gj_customPasses' };
  function notify(message) {
    $('notice').textContent = message;
    $('notice').hidden = !message;
  }
  function read(k) {
    if (editable) {
      try {
        const value = JSON.parse(localStorage.getItem(keys[k]));
        if (Array.isArray(value)) return value;
      } catch { notify('Local data is unavailable. Export any new marks before leaving.'); }
    }
    return Array.isArray(published[k]) ? published[k].slice() : [];
  }
  const oldProvinces = { afyon:'afyonkarahisar', kmaras:'kahramanmaras', kinkkale:'kirikkale', zinguldak:'zonguldak' };
  const localCities=read('cities');
  let baselineIds=[];
  if (editable) {
    try {baselineIds=JSON.parse(localStorage.getItem('gj_tunacan_last_published_v1'))?.cities||[];} catch {}
  }
  const legacyIds=[...localCities,...(published.cities||[]),...baselineIds,location.hash.match(/^#city_(\d+)$/)?.[1]];
  let legacy;
  try {legacy=await legacyPlaces(legacyIds,fold);}
  catch {notify('Could not load older visits. Please reload before editing.');return;}
  function migrate(log) {
    const cities=new Set(),countries=new Set((log.countries||[]).map(countryCode));
    for (const value of log.cities||[]) {
      const id=legacy.get(+value)??+value;
      if (typeof id==='string') countries.add(id);
      else cities.add(id);
    }
    for (const key of (log.provinces||[]).map(fold)) {
      const id=TR_CENTRES[oldProvinces[key]||key];
      if (Number.isInteger(id)) cities.add(id);
    }
    for (const key of log.districts||[]) {
      const id=OLD_DISTRICT_CITY[key];
      if (Number.isInteger(id)) cities.add(id);
    }
    // Empty legacy fields keep previous GitHub and desktop clients compatible.
    return {...log,countries:[...countries],cities:[...cities],provinces:[],districts:[]};
  }
  const visits=migrate({countries:read('countries'),cities:localCities,provinces:read('provinces'),districts:read('districts')});
  if (editable) {
    try {
      for (const key of ['countries','cities','provinces','districts']) localStorage.setItem(keys[key],JSON.stringify(visits[key]));
    } catch { notify('Local data is unavailable. Export any new marks before leaving.'); }
  }
  const aliases = new Map(ALL_PASSES.filter(p => p.node).map(p => ['osm_node' + p.node, p.id]));
  for (const p of ALL_PASSES) for (const node of p.aliases || []) aliases.set('osm_node' + node, p.id);
  const marks = {
    countries: new Set(visits.countries),
    cities: new Set(visits.cities),
    passes: new Set(read('passes').map(k => aliases.get(k) || k)),
    customPasses: read('customPasses').filter(p => p && p.id && typeof p.n === 'string'
      && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)
  };
  // The previous editor saved crossed OSM IDs separately from custom locations.
  // Restore the matching point when an old browser has an empty custom list.
  if (editable) for (const p of published.customPasses || []) {
    if (p.node && marks.passes.has(p.id) && !marks.customPasses.some(item=>item.id===p.id)) {
      marks.customPasses.push(p);
    }
  }
  let onEdit=()=>{};
  function store(k) {
    if (!editable) return;
    try { localStorage.setItem(keys[k], JSON.stringify([...marks[k]])); }
    catch { notify('Unable to save locally. Export changes before leaving.'); }
    onEdit();
  }
  function toggle(k, id) {
    if (marks[k].has(id)) marks[k].delete(id);
    else marks[k].add(id);
    store(k);
    if (k==='cities') regions.provinces.setStyle(f=>regionStyle('provinces',f));
    if (k==='cities' || k==='countries') {
      regions.countries.setStyle(f=>regionStyle('countries',f));
      if (worldMode) { countries.refresh();renderLabels(); }
    }
    updateStats();
  }
  const list = () => ALL_PASSES.concat(marks.customPasses);
  const fmt = n => Number(n).toLocaleString('en-US');
  let adding=false, cityMode=false, worldMode=false;
  const visit=id=>marks.countries.has(id) || (id==='TUR' && marks.cities.size>0);
  const map = L.map('map', { attributionControl: true, zoomControl: false, preferCanvas: true, fadeAnimation: false,
    zoomSnap: 0.25, zoomDelta: 1, minZoom: 0, maxZoom: 19, worldCopyJump: true,
    zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches });
  const turkey = [[35.76,25.56],[42.24,44.91]];
  const fitTurkey = () => map.fitBounds(turkey, { padding: mobile.matches ? [14,24] : [50,60], animate:false });
  const fitWorld = () => map.fitBounds([[-54,-170],[77,175]],{animate:false});
  fitTurkey();
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('<a href="https://www.geonames.org/">GeoNames</a> <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>');
  map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://www.geoboundaries.org/">geoBoundaries</a> · <a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen</a>');
  const atlas = L.layerGroup().addTo(map);
  // Both views use the same Web Mercator terrain and palette. Blend in
  // the finer local DEM where available without applying two hillshades.
  const reliefPane=map.createPane('relief');
  Object.assign(reliefPane.style,{zIndex:425,pointerEvents:'none',mixBlendMode:'multiply',opacity:0.79});
  const mercatorBounds=(x1,y1,x2,y2,z)=>[map.unproject([x1*256,y1*256],z),map.unproject([x2*256,y2*256],z)];
  L.imageOverlay('assets/data/world-relief.webp',mercatorBounds(0,0,1,1,0),{pane:'relief'}).addTo(atlas);
  const detailRelief=L.imageOverlay('assets/data/relief.webp',mercatorBounds(73,47,80,51,7),{pane:'relief'});
  // Mapzen Terrarium encodes metres as R*256 + G + B/256 - 32768.
  // Use the same elevation tints and NW light as the bundled elevation grids.
  const palette=[[0,206,226,194],[350,216,229,200],[950,235,230,202],[1450,234,222,189],
    [1950,226,204,171],[2550,216,185,155],[3350,250,238,225],[6000,255,255,255]];
  function shadeTile(ctx,z) {
    const pixels=ctx.getImageData(0,0,256,256), rgba=pixels.data;
    const h=new Float32Array(65536);
    for (let i=0;i<h.length;i++) h[i]=rgba[4*i]*256+rgba[4*i+1]+rgba[4*i+2]/256-32768;
    const slope=0.0015*2**((z-8)*0.6);
    for (let i=0;i<h.length;i++) {
      if (h[i]<=0) {rgba[4*i+3]=0; continue;}
      const x=i%256,y=i>>8;
      const dx=(h[x===255?i:i+1]-h[x===0?i:i-1])*slope;
      const dy=(h[y===255?i:i+256]-h[y===0?i:i-256])*slope;
      const shade=(0.7+0.48*(dx+dy))/Math.sqrt(1+dx*dx+dy*dy)-0.7;
      let j=1;
      while (j<palette.length-1 && h[i]>palette[j][0]) j++;
      const a=palette[j-1],b=palette[j],t=Math.min(1,(h[i]-a[0])/(b[0]-a[0]));
      for (let c=1;c<=3;c++) rgba[4*i+c-1]=(a[c]+t*(b[c]-a[c]))*(1+Math.max(-0.45,Math.min(0.32,shade)));
    }
    ctx.putImageData(pixels,0,0);
  }
  const ReliefGrid=L.GridLayer.extend({
    createTile({x,y,z},done) {
      const tile=element('canvas');
      tile.width=tile.height=256;
      const img=new Image();
      img.crossOrigin='anonymous';
      img.referrerPolicy='no-referrer';
      img.onload=()=>{
        if (!tile.isConnected) return done(null,tile);
        const ctx=tile.getContext('2d');
        try {
          ctx.drawImage(img,0,0);
          shadeTile(ctx,z);
        } catch {ctx.clearRect(0,0,256,256);}
        done(null,tile);
      };
      img.onerror=()=>done(null,tile);
      img.src='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+x+'/'+y+'.png';
      return tile;
    }
  });
  const fineRelief=new ReliefGrid({pane:'relief',minZoom:5,maxNativeZoom:11,maxZoom:19,
    noWrap:true,updateWhenIdle:true,updateWhenZooming:false,keepBuffer:1});
  const localBounds=L.latLngBounds(mercatorBounds(73.4,47.4,79.6,50.6,7));
  function scaleRelief() {
    const z=map.getZoom();
    if (z>=5 && (!localBounds.contains(map.getBounds()) || z>9)) {
      if (!atlas.hasLayer(fineRelief)) atlas.addLayer(fineRelief);
    } else atlas.removeLayer(fineRelief);
    if (z>=4 && map.getBounds().intersects(detailRelief.getBounds())) {
      detailRelief.setOpacity(Math.min(1,(z-4)/1.5));
      if (!atlas.hasLayer(detailRelief)) atlas.addLayer(detailRelief);
    } else atlas.removeLayer(detailRelief);
  }
  map.on('moveend',scaleRelief);
  scaleRelief();
  const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19});
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { maxZoom:19, attribution:'Imagery © Esri and contributors' });
  const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    { maxZoom:19, maxNativeZoom:17, attribution:'© OpenTopoMap (CC BY-SA) · SRTM' });
  const bases = { Atlas:atlas, Streets:streets, Satellite:satellite, Terrain:terrain };
  let base = atlas;
  for (const tile of [streets,satellite,terrain]) {
    let errors = 0, loaded = 0;
    tile.on('loading', () => { errors = loaded = 0; });
    tile.on('tileload', () => loaded++);
    tile.on('tileerror', () => errors++);
    tile.on('load', () => requestAnimationFrame(() => {
      if (base === tile && errors && !loaded) {
        map.removeLayer(tile);
        map.addLayer(atlas);
        if (map.getZoom()>11) map.setZoom(9,{animate:false});
        notify('Tiles unavailable. Showing the local atlas.');
        setTimeout(()=>{ if ($('notice').textContent.startsWith('Tiles unavailable')) notify(''); },4500);
      }
    }));
  }

  const regions = {};
  const styles = {
    countries: {fillColor:'#fffaf0',color:'#b3b8a9',weight:1},
    provinces: {fillColor:'#fffaf0',color:'#b3b8a9',weight:1}
  };
  const detail = f => f.properties;
  function regionStyle(key, f) {
    const marked = key==='provinces' ? marks.cities.has(TR_CENTRES[f.id]) : visit(countryCode(f.id));
    if (!worldMode && key==='countries' && f.id==='TUR') return {fillOpacity:0,opacity:0};
    const plain = base === atlas;
    return { ...styles[key], fillOpacity:plain ? 1 : 0.035, opacity:plain ? 1 : 0.72,
      ...(marked ? {color:'#317c69', fillColor:'#63c9a3', fillOpacity:plain ? 0.8 : 0.42} : {}) };
  }
  function addRegions(key, records, zIndex) {
    map.createPane(key).style.zIndex = zIndex;
    regions[key] = L.geoJSON(records, {
      pane:key, style: f => regionStyle(key, f),
      onEachFeature(f,layer) {
        const country=key==='countries';
        const id=country ? countryCode(f.id) : TR_CENTRES[f.id];
        if (country && !COUNTRY_INFO[id]) return;
        const name=country?COUNTRY_INFO[id].name:detail(f).name;
        layer.bindTooltip(name,{sticky:true,direction:'top'});
        layer.on('mouseover',()=>layer.setStyle({color:'#7378a5',weight:1.8}));
        layer.on('mouseout',()=>layer.setStyle(regionStyle(key,f)));
        layer.on('click',()=>{
          if (adding) return;
          if (country) {
            if (!worldMode) return;
            if (!editable || (id==='TUR' && marks.cities.size)) return selectResult(countries.byId(id));
            toggle('countries',id);
          } else if (editable) {
            toggle('cities',id);
            cities.refresh();
          }
          map.closePopup();
        });
      }
    });
  }
  addRegions('countries',WORLD,401);
  addRegions('provinces',PROVINCES,410);
  regions.countries.addTo(map);
  regions.provinces.addTo(map);

  // Labels are separate from the administrative layers so they never intercept a click.
  map.createPane('placeNames').style.zIndex = 430;
  map.getPane('placeNames').style.pointerEvents = 'none';
  const labels = L.layerGroup().addTo(map);
  let labelFrame;
  function declutter() {
    cancelAnimationFrame(labelFrame);
    labelFrame=requestAnimationFrame(()=>{
      const obstacles=[...$('map').querySelectorAll('.cluster, .pin, .leaflet-popup-content-wrapper')]
        .map(el=>el.getBoundingClientRect());
      for (const label of $('map').querySelectorAll('.map-label span')) {
        const a=label.getBoundingClientRect();
        const overlaps=obstacles.some(b=>a.top<b.bottom+2 && a.bottom>b.top-2 && a.right>b.left-3 && a.left<b.right+3);
        label.style.visibility=overlaps?'hidden':'visible';
      }
    });
  }
  map.on('moveend popupopen popupclose overlayadd overlayremove',declutter);
  function label(latlng, text, cls) {
    const { x, y } = map.latLngToContainerPoint(latlng);
    const padding = text.length * 3;
    if (x < padding || x > map.getSize().x - padding || y < 12 || y > map.getSize().y - 12) return;
    const span = element('span',cls,text);
    L.marker(latlng,{pane:'placeNames',interactive:false,keyboard:false,
      icon:L.divIcon({className:'map-label',html:span,iconSize:[0,0]})}).addTo(labels);
  }
  function renderLabels() {
    labels.clearLayers();
    declutter();
    if (base !== atlas || cityMode) return;
    if (worldMode) return countries.drawLabels();
    const z = map.getZoom();
    if (z >= 4 && z < 8) {
      label([43.3,34.4], 'Black Sea','sea');
      label([34.8,30.5], 'Mediterranean Sea','sea');
      
    }
    if (z >= 4.75 && z < 7.5) {
      for (const [lat,lng,name] of [[42.65,25.3,'Bulgaria'],[42.2,43.4,'Georgia'],[35.4,38.4,'Syria'],[35.25,44,'Iraq'],[39.6,47.4,'Iran']]) label([lat,lng],name,'neighbor');
    }
    if (z < 4.75) label([39.1,35.2],'Türkiye','city');
    if (z >= 5) for (const f of PROVINCES) {
      if (z < 7.5 && !['istanbul','izmir','ankara','antalya','trabzon','van','adana','samsun','diyarbakir'].includes(f.id)) continue;
      const pos = detail(f).label.slice().reverse();
      if (map.getBounds().contains(pos)) label(pos,detail(f).name,'city');
    }
  }
  map.on('moveend',renderLabels);
  map.on('baselayerchange', e => {
    base=e.layer;
    notify('');
    for (const key of Object.keys(regions)) regions[key].setStyle(f => regionStyle(key,f));
    renderLabels();
  });
  renderLabels();

  const pins = L.markerClusterGroup({
    disableClusteringAtZoom: 13, maxClusterRadius: z => z < 5 ? 54 : z < 7 ? 52 : 38, showCoverageOnHover:false, animate:false,
    iconCreateFunction(group) {
      const number = group.getChildCount();
      return L.divIcon({className:'cluster',iconSize:[34,34],html:element('span','',number)});
    }
  }).addTo(map);
  const cities=createCityAtlas({map,marks,editable,toggle,fold,element,button,select:selectResult,isAdding:()=>adding,fitTurkey});
  const countries=createCountries({map,marks,editable,element,button,fold,select:selectResult,toggle,visit,label});
  L.control.layers(bases,{}, {position:'topright'}).addTo(map);
  map.on('moveend',()=>{
    if (!worldMode && !adding && (map.getZoom()<3.5 || !map.getBounds().intersects(turkey))) {
      clearSelection();
      switchMap('countries');
      if (!editable) history.replaceState(null,'','#world');
    }
  });
  L.control.zoom({position:'topright'}).addTo(map);
  const provinceFilter=$('province-select'), sourceFilter=$('source-select');
  const markers=new Map();
  const pointClass = p => marks.passes.has(p.id) ? 'crossed' : p.way ? 'way' : 'node';
  const pointType = p => p.way ? 'Approximate road location' : p.node ? 'Named pass on OpenStreetMap' : 'Custom location';
  const place = p => p.province || '';
  const mountain = '<svg width="20" height="18" viewBox="0 0 24 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M1 18 10 2l5 9 3-5 5 12H1Zm5-9 4 2 3-3m2 3-4 7"/></svg>';
  const icon = p => L.divIcon({className:'pin '+pointClass(p),html:mountain,iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-16]});
  function button(text,handle) {
    const b=element('button','',text);
    b.type='button';
    b.addEventListener('click',handle);
    return b;
  }
  function popup(p) {
    const box=element('div','pass-info');
    box.append(element('span','point-kind '+(p.way?'approx':''),pointType(p)),element('h2','',p.n));
    if (place(p)) box.append(element('p','',place(p)));
    if (p.e) box.append(element('strong','',fmt(p.e)+' m'+(p.road?' · '+p.road:'')));
    if (p.r?.length) box.append(element('p','itinerary',p.r.join(' – ')));
    if (p.note) box.append(element('p','point-note',p.note));
    const link=element('a','coordinates',p.lat.toFixed(5)+'°, '+p.lng.toFixed(5)+'° ↗');
    const feature=p.node?'node/'+p.node:p.way?'way/'+p.way:'';
    link.href='https://www.openstreetmap.org/'+feature+'#map=15/'+p.lat+'/'+p.lng;
    link.target='_blank'; link.rel='noopener'; link.title='View source on OpenStreetMap';
    box.append(link);
    if (base===atlas) box.append(button('Show streets',()=>{
      if (base === atlas) {
        map.removeLayer(atlas);
        map.addLayer(streets);
      }
      map.setView([p.lat,p.lng],14,{animate:false});
    }));
    if (marks.passes.has(p.id)) box.append(element('p','checked','✓ Crossed'));
    if (editable) {
      box.append(button(marks.passes.has(p.id)?'Undo crossing':'Mark as crossed', () => {
        toggle('passes',p.id);
        refreshPasses();
        if (markers.has(p.id)) markers.get(p.id).openPopup();
      }));
      if (marks.customPasses.includes(p)) box.append(button('Delete pass', () => {
        if (!confirm('Delete this custom pass?')) return;
        marks.customPasses=marks.customPasses.filter(item=>item.id!==p.id);
        marks.passes.delete(p.id);
        store('customPasses'); store('passes');
        refreshPasses(); updateStats();
      }));
    }
    return box;
  }
  function showPass(p) {
    if (cityMode || worldMode) switchMap('catalog');
    closePanel();
    input.value=p.n;

    if (!markers.has(p.id)) {
      provinceFilter.value=sourceFilter.value='';
      refreshPasses();
    }
    if (!map.hasLayer(pins)) map.addLayer(pins);
    const target = L.latLng(p.lat,p.lng);
    // Resolve a cluster before opening the popup. A later selection must not
    // inherit a delayed zoom callback from the previous selection.
    const marker=markers.get(p.id);
    map.stop().closePopup();
    for (let z=base===atlas?9:14; z<=map.getMaxZoom(); z++) {
      map.setView(target,z,{animate:false});
      if (map.hasLayer(marker)) break;
    }
    marker.openPopup();
  }
  const sortTR = (a,b) => a.localeCompare(b,'tr');
  for (const f of PROVINCES.slice().sort((a,b)=>sortTR(detail(a).name,detail(b).name))) {
    provinceFilter.add(new Option(detail(f).name,detail(f).name));
  }
  let filtered = [];
  function drawList() {
    const sorted = filtered.slice().sort((a,b) =>
      ($('order').value==='height' ? (+b.e||0)-(+a.e||0) : 0) || sortTR(a.n,b.n));
    const body=$('pass-list');
    body.replaceChildren();
    $('shown').textContent=fmt(sorted.length)+(sorted.length===1?' pass':' passes');
    if (!sorted.length) body.append(element('p','empty','No passes match these filters.'));
    for (const p of sorted) {
      const row=button('',()=>showPass(p));
      const title=element('span','row-text');
      const badge=element('span','peak '+pointClass(p));
      badge.innerHTML=mountain;
      title.append(element('strong','',p.n),element('small','',place(p)||'Custom location'));
      row.append(badge,title,element('span','height',p.e?fmt(p.e)+' m':''));
      row.title=pointType(p)+(p.note?' · Needs review':'');
      row.setAttribute('aria-label',[p.n,place(p),pointType(p),p.e?fmt(p.e)+' m':''].join(' '));
      body.append(row);
    }
  }
  function refreshPasses() {
    const province=provinceFilter.value, source=sourceFilter.value;
    filtered=list().filter(p=>(!province||p.province===province) &&
      (!source || (source==='crossed'?marks.passes.has(p.id):p[source])));
    pins.clearLayers();
    markers.clear();
    for (const p of filtered) {
      const marker=L.marker([p.lat,p.lng],{icon:icon(p), title:p.n, alt:p.n, keyboard:true});
      marker.bindPopup(()=>popup(p),{maxWidth:246,minWidth:196,autoPanPaddingTopLeft:[12,64],autoPanPaddingBottomRight:[12,24]});
      marker.on('popupopen',()=>{
        if (!editable) history.replaceState(null,'','#'+encodeURIComponent(p.id));
      });
      markers.set(p.id,marker);
    }
    pins.addLayers([...markers.values()]);
    drawList();
    declutter();
  }
  function clearSelection() {
    input.value='';
    cities.clear();
    if (/^#(country_|pass_|c_|osm_node)/.test(location.hash)) history.replaceState(null,'',location.pathname+location.search);
    map.closePopup();
  }
  function applyFilters() {
    clearSelection();
    refreshPasses();
    if (!map.hasLayer(pins)) map.addLayer(pins);
    if (filtered.length) map.fitBounds(pins.getBounds(), {padding:[45,55],maxZoom:9,animate:false});
    else fitTurkey();
  }
  provinceFilter.addEventListener('change',applyFilters);
  sourceFilter.addEventListener('change',applyFilters);
  $('order').addEventListener('change',drawList);
  refreshPasses();

  // A single index for public geography and the current local pass collection.
  const input=$('gj-q'), results=$('gj-results');
  let visible=[], active=-1;
  function hideResults() {
    results.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    visible=[]; active=-1;
  }
  function search() {
    hideResults();
    const q=fold(input.value);
    if (q.length<2) return;
    const passes=list().map(p=>({name:p.n,sub:place(p),type:'Pass',p,term:fold(p.n),
      extra:fold([p.n.replace(/ Geçidi$/,'')+' Pass',p.n.replace(/ Dağı Geçidi$/,'')+' Pass',p.osmName||'',p.catalogName||'',place(p),...(p.r||[]),...(p.p||[])].join(' '))}));
    const score=r=>r.rank??(r.term===q?0:r.term.startsWith(q)?1:r.term.includes(q)?2:3);
    const pool=worldMode?countries.all:passes.concat(cities.search(q),countries.all);
    visible=pool.filter(r=>r.term.includes(q)||r.extra?.includes(q)||r.city!==undefined)
      .sort((a,b)=>score(a)-score(b)||sortTR(a.name,b.name)).slice(0,25);
    results.replaceChildren();
    if (!visible.length) results.append(element('p','empty','No matching places.'));
    visible.forEach((v,i)=>{
      const option=element('div','result');
      option.setAttribute('role','option');
      option.id='result-'+i;
      option.setAttribute('aria-selected','false');
      const title=element('span','row-text');
      title.append(element('strong','',v.name),element('small','',v.sub));
      option.append(title,element('small','type',v.type));
      option.addEventListener('pointerdown',e=>e.preventDefault());
      option.addEventListener('click',()=>selectResult(v));
      results.append(option);
    });
    results.hidden=false;
    input.setAttribute('aria-expanded','true');
  }
  function selectResult(v) {
    if (!v) return;
    clearSelection();
    input.value=v.name;
    hideResults(); input.blur(); closePanel();
    map.closePopup();
    if (v.city!==undefined) {
      if (!cityMode) switchMap('cities');
      cities.show(v.city);
    } else if (v.p) showPass(v.p);
    else {
      if (!worldMode) switchMap('countries');
      countries.show(v);
    }
  }
  input.addEventListener('input',search);
  input.addEventListener('focus',search);
  input.addEventListener('blur',hideResults);
  input.addEventListener('keydown',e=>{
    if (e.key==='Escape') hideResults();
    if (e.key==='Enter' && visible.length) {
      e.preventDefault();
      selectResult(visible[Math.max(0,active)]);
    }
    if (['ArrowDown','ArrowUp'].includes(e.key) && visible.length) {
      e.preventDefault();
      active=e.key==='ArrowDown'?Math.min(active+1,visible.length-1):Math.max(active-1,0);
      [...results.children].forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)));
      input.setAttribute('aria-activedescendant','result-'+active);
      results.children[active].scrollIntoView({block:'nearest'});
    }
  });

  function updateStats() {
    const totalCountries=countries.all.filter(c=>visit(c.id)).length;
    const totalCities=TURKISH_CITIES.filter(([id])=>marks.cities.has(id)).length;
    const crossed=list().filter(p=>marks.passes.has(p.id)).length;
    const rows=[['Countries',totalCountries,countries.all.length],['Cities in Türkiye',totalCities,81],
      ['Passes crossed',crossed,list().length]];
    $('totals').replaceChildren();
    for (const [label,count,total] of rows) {
      const row=element('div','stat');
      const progress=element('progress');
      progress.max=total; progress.value=count; progress.setAttribute('aria-label',label);
      row.append(element('span','',label),element('strong','',fmt(count)+' / '+fmt(total)),progress);
      $('totals').append(row);
    }
    $('empty-log').hidden=editable||rows.some(row=>row[1]);
  }
  updateStats();

  const panel=$('panel'), menu=panel.querySelector('.panel-toggle');
  function setPanel(open) {
    panel.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.firstChild.textContent=open?'Close ':'Explore ';
  }
  function closePanel() { setPanel(false); }
  menu.addEventListener('click',()=>setPanel(!panel.classList.contains('open')));
  function tab(name) {
    for (const key of ['catalog','cities','countries','stats']) {
      $(key).hidden=key!==name;
      $(key+'-tab').setAttribute('aria-pressed',String(key===name));
    }
  }
  function switchMap(mode) {
    if (worldMode && mode!=='countries' && location.hash==='#world') history.replaceState(null,'',location.pathname+location.search);
    worldMode=mode==='countries';
    cityMode=mode==='cities';
    if (worldMode && location.hash!=='#world') history.replaceState(null,'','#world');
    if (adding && mode!=='catalog') setAdding(false);
    tab(mode);
    $('countries-tab').hidden=!worldMode;
    $('catalog-tab').hidden=$('cities-tab').hidden=worldMode;
    $('city-legend').hidden=!cityMode;
    $('country-legend').hidden=!worldMode;
    $('pass-legend').hidden=mode!=='catalog';
    $('fit').setAttribute('aria-pressed',String(!worldMode));
    $('world').setAttribute('aria-pressed',String(worldMode));
    $('gj-addpass').hidden=worldMode;
    $('edit-hint').textContent=worldMode?'Select a country on the map to mark a visit. Türkiye follows your city visits.':
      'Select a city to mark a visit. Open a pass to mark it as crossed.';
    input.placeholder=worldMode?'Search countries…':'Search cities, passes or countries…';
    input.setAttribute('aria-label',input.placeholder);
    // Leaflet keeps the empty canvas alive, which would intercept country clicks.
    map.getPane('provinces').hidden=worldMode;
    if (worldMode) {
      map.removeLayer(regions.provinces);
      countries.refresh();
    } else map.addLayer(regions.provinces);
    regions.countries.setStyle(f=>regionStyle('countries',f));
    if (mode==='catalog') map.addLayer(pins);
    else map.removeLayer(pins);
    cities.mode(cityMode);
    renderLabels();
  }
  function overview(mode) {
    clearSelection();
    switchMap(mode);
    if (worldMode) {
      fitWorld();
      if (!editable) history.replaceState(null,'','#world');
    } else fitTurkey();
  }
  $('stats-tab').addEventListener('click',()=>tab('stats'));
  $('catalog-tab').addEventListener('click',()=>cityMode?overview('catalog'):tab('catalog'));
  $('cities-tab').addEventListener('click',()=>cityMode?tab('cities'):overview('cities'));
  $('countries-tab').addEventListener('click',()=>tab('countries'));
  $('fit').addEventListener('click',()=>overview('cities'));
  $('world').addEventListener('click',()=>overview('countries'));
  new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('map'));
  mobile.addEventListener('change',()=>{
    closePanel();
    map.invalidateSize();
    if (worldMode && map.getZoom()<3) fitWorld();
    else if (!worldMode && map.getZoom()<7) fitTurkey();
  });

  switchMap('cities');
  if (!editable) {
    async function linkedPlace() {
      if (location.hash==='#world') return overview('countries');
      if (location.hash.startsWith('#country_')) return selectResult(countries.byId(location.hash.slice(9)));
      if (/^#city_\d+$/.test(location.hash)) {
        const id=Number(location.hash.slice(6));
        if (!turkishIds.has(id) && !legacy.has(id)) legacy=await legacyPlaces([id],fold);
        const target=legacy.get(id)??id;
        if (typeof target==='string') return selectResult(countries.byId(target));
        return cities.linked(target);
      }
      const p = list().find(item=>'#'+encodeURIComponent(item.id)===location.hash);
      if (p) showPass(p);
    }
    linkedPlace();
    window.addEventListener('hashchange',linkedPlace);
    return;
  }
  $('edit-tools').hidden=false;
  const snapshot=()=>({...Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,[...v]])),provinces:[],districts:[]});
  onEdit=setupJourneyPublisher({snapshot,keys,published,migrate});
  if (location.hash==='#world') overview('countries');
  else tab('stats');
  function setAdding(state) {
    if (state && (cityMode || worldMode)) overview('catalog');
    adding=state;
    $('gj-addpass').setAttribute('aria-pressed',String(state));
    $('gj-addpass').textContent=state?'Cancel':'Add pass';
    $('map').classList.toggle('adding',state);
    notify(state?'Select a point on the map. Press Esc to cancel.':'');
    if (state) closePanel();
  }
  $('gj-addpass').addEventListener('click',()=>setAdding(!adding));
  document.addEventListener('keydown',e=>{ if (adding && e.key==='Escape') setAdding(false); });
  map.on('click',e=>{
    if (!adding) return;
    setAdding(false);
    const name=prompt('Mountain pass name')?.trim();
    if (!name) return;
    const p={id:'c_'+Date.now(),n:name,lat:e.latlng.lat,lng:e.latlng.wrap().lng,custom:true};
    marks.customPasses.push(p);
    store('customPasses');
    provinceFilter.value=sourceFilter.value='';
    refreshPasses(); updateStats();
    showPass(p);
  });
  $('gj-export').addEventListener('click',()=>{
    const data=snapshot();
    const source='window.GEO_DATA = '+JSON.stringify(data)+';\n';
    const a=element('a');
    a.href=URL.createObjectURL(new Blob([source],{type:'application/javascript'}));
    a.download='geojourney-data.js'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  });
  $('gj-reset').addEventListener('click',()=>{
    if (!confirm('Clear all local visits and custom passes?')) return;
    setAdding(false);
    for (const k of Object.keys(marks)) {
      if (k==='customPasses') marks[k]=[];
      else marks[k].clear();
      store(k);
    }
    for (const key of Object.keys(regions)) regions[key].setStyle(f=>regionStyle(key,f));
    provinceFilter.value=sourceFilter.value='';
    clearSelection(); cities.refresh(); countries.refresh(); refreshPasses(); renderLabels(); updateStats();
  });
})();
