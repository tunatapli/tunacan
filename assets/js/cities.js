'use strict';
function createCityAtlas({map,marks,editable,toggle,fold,element,button,select,isAdding,fitTurkey}) {
  const rows=TURKISH_CITIES;
  const $=id=>document.getElementById(id);
  const type=$('city-type'), order=$('city-order'), layer=L.layerGroup();
  const byId=new Map(rows.map(([id],i)=>[id,i]));
  const aliases=new Map([[TR_CENTRES.sakarya,'adapazari'],[TR_CENTRES.hatay,'antakya'],[TR_CENTRES.kocaeli,'izmit']]);
  const coords=i=>rows[i].slice(2);
  const isVisited=i=>marks.cities.has(rows[i][0]);
  const isCapital=i=>rows[i][0]===TR_CENTRES.ankara;
  const subtitle=()=> 'Türkiye';
  const result=i=>({city:i,name:rows[i][1],sub:'Türkiye',type:'City',term:fold(rows[i][1])});
  const all=rows.map((_,i)=>i);
  function search(q) {
    return all.map(result).filter(r=>r.term.includes(q)||aliases.get(rows[r.city][0])?.startsWith(q));
  }
  let filtered=[], selected=null, frame;
  const list=$('city-list');
  function refresh() {
    filtered=all.filter(i=>!type.value || isVisited(i)===(type.value==='visited'));
    if (order.value==='name') filtered.sort((a,b)=>rows[a][1].localeCompare(rows[b][1],'tr'));
    $('city-count').textContent=filtered.length+(filtered.length===1?' city':' cities');
    list.replaceChildren();
    if (!filtered.length) list.append(element('p','empty','No cities match this filter.'));
    for (const i of filtered) {
      const row=button('',()=>select(result(i)));
      const label=element('span','row-text');
      label.append(element('strong','',rows[i][1]),element('small','',subtitle(i)));
      row.dataset.id=rows[i][0];
      if (i===selected) row.setAttribute('aria-current','true');
      const dot=element('i','city-dot'+(isCapital(i)?' capital':'')+(isVisited(i)?' visited':''));
      row.append(dot,label);
      if (isVisited(i)||isCapital(i)) row.append(element('small','height',isVisited(i)?'✓ Visited':'Capital'));
      list.append(row);
    }
    schedule();
  }
  type.onchange=()=>{
    clear();
    map.closePopup();
    $('gj-q').value='';
    refresh();
    fitTurkey();
  };
  order.onchange=refresh;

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
    for (const i of all) if (isVisited(i) && filtered.includes(i)) draw(i,false);
    for (const i of all) if (filtered.includes(i) && rendered.size<limit) draw(i,false);
  }
  map.on('moveend resize overlayadd overlayremove popupopen popupclose',schedule);
  function show(i,focus=true) {
    if (!filtered.includes(i)) {type.value='';refresh();}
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
      if (!filtered.includes(i)) { clear();map.closePopup(); }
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
  function mode(on) {
    if (on) {
      refresh();
      map.addLayer(layer);
    } else {
      map.removeLayer(layer);
      layer.clearLayers();
    }
  }
  return {mode, search, show, clear, refresh,
    linked(id){const i=byId.get(id); if(i!==undefined) select(result(i))}};
}
