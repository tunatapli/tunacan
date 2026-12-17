'use strict';
// One selectable city per Turkish province, using its centre's GeoNames ID.
// Older bookmarks and saved settlements point to that same city.
function prepareTurkishCities(fold) {
  const atlas=window.CITY_ATLAS, redirects=new Map();
  const names=new Map(PROVINCES.map(f=>[TR_CENTRES[f.id],f.properties.name]));
  atlas.rows=atlas.rows.filter(row=>{
    const [code,area]=atlas.regions[row[2]];
    if (code!=='TR') return true;
    const centre=TR_CENTRES[fold(area.replace(/ Province$/,''))];
    if (!names.has(centre)) throw new Error('Missing city for '+area);
    redirects.set(row[0],centre);
    if (row[0]!==centre) return false;
    row[1]=names.get(centre);
    return true;
  });
  return id=>redirects.get(+id) ?? +id;
}
// Local GeoNames catalogue. Keep the large table as data, creating Leaflet
// markers only for the places that fit in the current viewport.
function createCityAtlas({map, marks, editable, toggle, fold, element, button, select, isAdding, fitWorld,fitTurkey,cityId}) {
  const {rows, regions, countries, capitals} = window.CITY_ATLAS;
  const $ = id => document.getElementById(id);
  const capital = new Set(capitals);
  const country = $('city-country'), type = $('city-type'), order = $('city-order');
  const layer = L.layerGroup();
  const byId = new Map(), byCountry = new Map();
  const terms = rows.map(([id, name, region], i) => {
    byId.set(id,i);
    const code = regions[region][0];
    if (!byCountry.has(code)) byCountry.set(code,[]);
    byCountry.get(code).push(i);
    return fold(name);
  });
  const codes = Object.keys(countries).sort((a,b)=>countries[a][0].localeCompare(countries[b][0],'en'));
  for (const code of codes) country.add(new Option(countries[code][0],code));

  // Common Turkish names and local spellings that differ from the catalogue.
  const aliases = {
    [TR_CENTRES.sakarya]:'Adapazarı', [TR_CENTRES.hatay]:'Antakya', [TR_CENTRES.kocaeli]:'İzmit',
    2643743:'Londra', 2800866:'Brüksel Bruxelles Brussel', 2761369:'Viyana Wien',
    2867714:'Münih München', 2886242:'Cologne', 2861650:'Nürnberg',
    264371:'Atina Athina', 734077:'Selanik Thessaloniki', 727011:'Sofya',
    785842:'Üsküp', 3191281:'Saraybosna', 792680:'Belgrad Beograd', 3183875:'Tiran',
    786714:'Priştine', 683506:'Bükreş București', 3054643:'Budapeşte', 3067696:'Prag Praha',
    756135:'Varşova Warszawa', 2618425:'Kopenhag København', 2267057:'Lizbon Lisboa',
    3169070:'Roma', 3173435:'Milano', 3164603:'Venedik Venezia', 3176959:'Floransa Firenze',
    3172394:'Napoli', 3165524:'Torino', 3176219:'Cenova Genova', 3128760:'Barselona',
    2657896:'Zürih', 2660646:'Cenevre Genève', 524901:'Moskova Moskva', 703448:'Kiev',
    611717:'Tiflis', 587084:'Bakü', 146268:'Lefkoşa', 360630:'Kahire', 170654:'Şam',
    276781:'Beyrut', 98182:'Bağdat', 112931:'Tahran', 108410:'Riyad', 104515:'Mekke Mecca',
    109223:'Medine Medina', 105343:'Cidde', 1816670:'Pekin Peking', 1796236:'Şanghay',
    1835848:'Seul', 5128581:'NYC NewYork', 4140963:'WashingtonDC', 2147714:'Sidney'
  };
  const alternate = Object.entries(aliases).flatMap(([id,names]) =>
    names.split(' ').map(name=>[byId.get(+id),fold(name)]));
  const codeOf = i => regions[rows[i][2]][0];
  const coords = i => [rows[i][3],rows[i][4]];
  const isVisited = i => marks.cities.has(rows[i][0]);
  const isCapital = i => capital.has(rows[i][0]);
  function subtitle(i) {
    const [,name,reg] = rows[i], [code,admin] = regions[reg], nation = countries[code][0];
    return code!=='TR' && admin && fold(admin)!==terms[i] && admin!==nation ? admin+', '+nation : nation;
  }
  function result(i) {
    return {city:i,code:codeOf(i),name:rows[i][1],sub:subtitle(i),type:'City',term:terms[i]};
  }
  function search(q, scoped) {
    const indices = scoped && (country.value || type.value) ? points : null;
    const matches = new Map();
    function consider(i, term) {
      if (term===q) matches.set(i,0);
      else if (term.startsWith(q) && !matches.has(i)) matches.set(i,1);
    }
    for (const [i,term] of alternate) if (i!==undefined && term.startsWith(q) && (!indices || indices.includes(i))) consider(i,term);
    // Bound the number of partial results, but always finish looking for exact names.
    let partial=0;
    for (let j=0,n=indices?indices.length:rows.length;j<n;j++) {
      const i=indices?indices[j]:j, term=terms[i];
      if (term===q) matches.set(i,0);
      else if (partial<25 && term.startsWith(q)) { consider(i,term); partial++; }
      else if (q.startsWith(term) && term.length>=2 &&
        (term+fold(countries[codeOf(i)][0])).startsWith(q)) matches.set(i,0);
    }
    return [...matches].sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,25)
      .map(([i,rank])=>({...result(i),rank}));
  }

  let filtered=[], points=[], shown=0, selected=null;
  const list=$('city-list');
  function more() {
    list.querySelector('.more-cities')?.remove();
    const end=Math.min(shown+60,filtered.length);
    while (shown<end) {
      const i=filtered[shown++], row=button('',()=>select(result(i)));
      const label=element('span','row-text');
      label.append(element('strong','',rows[i][1]),element('small','',subtitle(i)));
      row.dataset.id=rows[i][0];
      if (i===selected) row.setAttribute('aria-current','true');
      const dot=element('i','city-dot'+(isCapital(i)?' capital':'')+(isVisited(i)?' visited':''));
      row.append(dot,label);
      if (isVisited(i)||isCapital(i)) row.append(element('small','height',isVisited(i)?'✓ Visited':'Capital'));
      list.append(row);
    }
    if (shown<filtered.length) {
      const next=button('Show more cities',more);
      next.className='more-cities';
      list.append(next);
    }
  }
  function refresh() {
    filtered=country.value ? byCountry.get(country.value).slice() : Array.from(rows.keys());
    if (type.value==='capital') filtered=filtered.filter(isCapital);
    if (type.value==='visited') filtered=filtered.filter(isVisited);
    points=filtered;
    if (order.value==='name') filtered=filtered.slice().sort((a,b)=>terms[a]<terms[b]?-1:terms[a]>terms[b]?1:a-b);
    $('city-count').textContent=filtered.length.toLocaleString('en-US')+(filtered.length===1?' city':' cities');
    shown=0;
    list.replaceChildren();
    if (!filtered.length) list.append(element('p','empty',type.value==='visited'?'No cities marked as visited here.':'No cities match these filters.'));
    more();
    list.scrollTop=0;
    schedule();
  }
  function fitSelection() {
    clear();
    map.closePopup();
    $('gj-q').value='';
    if (!country.value && type.value!=='visited') return fitWorld();
    if (country.value==='TR' && !type.value) return fitTurkey();
    if (!filtered.length) return;
    // Prefer the populated mainland when a country has distant islands.
    let group=points;
    if (country.value && group.length>30 && type.value!=='visited') {
      const origin=L.latLng(coords(group[0]));
      group=group.filter(i=>origin.distanceTo(coords(i))<4000000);
    }
    map.fitBounds(group.map(coords),{padding:[30,56],maxZoom:8,animate:false});
  }
  country.onchange=type.onchange=()=>{refresh();fitSelection()};
  order.onchange=refresh;

  let active=false, frame;
  const pane=map.createPane('cityPoints');
  pane.style.zIndex=440;
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='600 12px "Segoe UI", sans-serif';
  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(render);
  }
  function render() {
    layer.clearLayers();
    if (!map.hasLayer(layer)) return;
    const bounds=map.getBounds(), size=map.getSize(), zoom=map.getZoom();
    const occupied=[], rendered=new Set();
    const popup=$('map').querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect();
    const rect=$('map').getBoundingClientRect();
    const limit=Math.min(95,Math.max(12,Math.floor(size.x*size.y/10500)));
    function draw(i,priority) {
      if (i==null || rendered.has(i)) return;
      const point=coords(i);
      if (!bounds.contains(point)) return;
      const {x,y}=map.latLngToContainerPoint(point);
      const [id,name]=rows[i], visited=isVisited(i), cap=isCapital(i);
      const width=Math.ceil(measure.measureText(name).width)+15;
      function blocked(left,right) {
        return left<3||right>size.x-3||y<16||y>size.y-27||
          (y<66 && left<210)||(right>size.x-62 && y<170)||(y>size.y-84 && left<330)||
          (popup && rect.top+y>popup.top-14 && rect.top+y<popup.bottom+14 &&
            rect.left+left<popup.right+6 && rect.left+right>popup.left-6)||
          occupied.some(r=>Math.abs(r.y-y)<25 && right+9>r.left && left-9<r.right);
      }
      const flip=priority ? x+width>size.x-8 : blocked(x-6,x+width);
      const left=flip?x-width:x-6, right=flip?x+6:x+width;
      if (!priority && flip && blocked(left,right)) return;
      occupied.push({left,right,y});
      rendered.add(i);
      const label=element('span','city-name'+(flip?' flip':''),name);
      const cls='city-marker'+(cap?' capital':'')+(visited?' visited':'')+(selected===i?' chosen':'');
      const marker=L.marker(point,{pane:'cityPoints',title:name+' · '+subtitle(i),riseOnHover:true,
        icon:L.divIcon({className:cls,iconSize:[16,16],html:label})});
      marker.on('click',()=>{if (!isAdding()) select(result(i))});
      layer.addLayer(marker);
    }
    draw(selected,true);
    const visited=[...marks.cities].map(id=>byId.get(id)).sort((a,b)=>a-b);
    for (const i of visited) {
      if (i!==undefined && (!active||!country.value||codeOf(i)===country.value) && (!active||type.value!=='capital'||isCapital(i))) draw(i,false);
    }
    const source=active && (country.value || type.value) ? points : null;
    const max=zoom<2?120:zoom<3?400:zoom<4?1200:zoom<5?3200:zoom<6?8500:zoom<7?22000:zoom<8?60000:rows.length;
    const n=source ? source.length : max;
    for (let j=0;j<n && rendered.size<limit;j++) {
      const i=source?source[j]:j;
      if (!active && codeOf(i)==='TR') continue;
      draw(i,false);
    }
  }
  map.on('moveend resize overlayadd overlayremove popupopen popupclose',schedule);
  function show(i,focus=true) {
    selected=i;
    const [id,name]=rows[i], [lat,lng]=coords(i);
    if (!map.hasLayer(layer)) layer.addTo(map);
    if (focus) map.setView([lat,lng],8,{animate:false});
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    list.querySelector('[data-id="'+id+'"]')?.setAttribute('aria-current','true');
    schedule();
    const box=element('div','pass-info city-info');
    box.append(element('span','point-kind',isCapital(i)?'Capital city':'City'),element('h2','',name),element('p','',subtitle(i)));
    const link=element('a','coordinates',lat.toFixed(4)+'°, '+lng.toFixed(4)+'° ↗');
    link.href='https://www.openstreetmap.org/#map=12/'+lat+'/'+lng;
    link.target='_blank';link.rel='noopener';
    box.append(link);
    if (isVisited(i)) box.append(element('p','checked','✓ Visited'));
    if (editable) box.append(button(isVisited(i)?'Undo visit':'Mark as visited',()=>{
      toggle('cities',id);
      refresh();
      if (type.value==='visited' && !isVisited(i)) { clear();map.closePopup(); }
      else show(i,false);
    }));
    L.popup({minWidth:165,maxWidth:240,offset:[0,-6],autoPanPaddingTopLeft:[10,55]})
      .setLatLng([lat,lng]).setContent(box).openOn(map);
    if (!editable) history.replaceState(null,'','#city_'+id);
  }
  function clear() {
    selected=null;
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (location.hash.startsWith('#city_')) history.replaceState(null,'',location.pathname+location.search);
    schedule();
  }
  function stats() {
    const visited=[...marks.cities].map(id=>byId.get(id)).filter(i=>i!==undefined);
    return {count:visited.length,total:rows.length,countries:visited.map(i=>countries[codeOf(i)][1])};
  }
  function mode(on) {
    active=on;
    if (on) {
      if (!list.childElementCount) refresh();
      if (!map.hasLayer(layer)) map.addLayer(layer);
    } else map.removeLayer(layer);
    schedule();
  }
  return {layer, mode, search, show, clear, stats, refresh,
    reset(code=''){country.value=code; type.value='';clear();refresh()},
    linked(id){const i=byId.get(cityId(id));if(i!==undefined) select(result(i))}};
}
