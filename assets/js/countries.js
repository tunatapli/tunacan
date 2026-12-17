'use strict';
const countryCode=id=>COUNTRY_GROUPS[id] || id;
const turkishIds=new Set(Object.values(TR_CENTRES));

// Only an old draft or city bookmark needs the retired global GeoNames table.
async function legacyPlaces(ids,fold) {
  const needed=new Set(ids.map(Number).filter(id=>id && !turkishIds.has(id)));
  const converted=new Map();
  if (!needed.size) return converted;
  if (!window.CITY_ATLAS) await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='assets/data/cities.js';
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  });
  const {rows,regions,countries}=window.CITY_ATLAS;
  for (const [id,,index] of rows) {
    if (!needed.has(id)) continue;
    const [code,area]=regions[index];
    const target=code==='TR'?TR_CENTRES[fold(area.replace(/ Province$/,''))]:countryCode(countries[code][1]);
    if (target) converted.set(id,target);
  }
  return converted;
}

function createCountries({map,marks,editable,element,button,fold,select,toggle,visit,label}) {
  const $=id=>document.getElementById(id);
  const continent=$('continent'),type=$('country-type'),order=$('country-order'),list=$('country-list');
  const aliases={TUR:'Turkey',GBR:'UK Britain İngiltere Büyük Britanya',USA:'ABD Amerika USA',CYN:'KKTC',
    ARE:'BAE UAE',KOR:'South Korea',CZE:'Czech Republic',NLD:'Hollanda'};
  const all=Object.entries(COUNTRY_INFO).map(([id,info])=>({
    ...info,id,type:'Country',sub:info.continent,term:fold(info.name),
    extra:fold([info.tr,info.label,id,aliases[id]||''].join(' '))
  }));
  for (const c of all) {
    if (!c.tr) continue;
    TURKISH_COPY[c.name]=c.tr;
    if (c.label) TURKISH_COPY[c.label]=c.id==='CYN'?'KKTC':c.tr;
  }
  for (const name of [...new Set(all.map(c=>c.continent))].sort()) continent.add(new Option(name,name));
  function refresh() {
    const {t}=SiteLanguage;
    const locale=document.documentElement.lang;
    all.sort((a,b)=>t(a.name).localeCompare(t(b.name),locale));
    const items=all.filter(c=>(!continent.value || continent.value===c.continent) &&
      (!type.value || (type.value==='visited')===visit(c.id)));
    if (order.value==='visited') items.sort((a,b)=>Number(visit(b.id))-Number(visit(a.id)));
    $('country-count').textContent=items.length+(items.length===1?' country':' countries');
    const fragment=document.createDocumentFragment();
    for (const c of items) {
      const row=button('',()=>select(c)), checked=visit(c.id);
      row.dataset.country=c.id;
      const title=element('span','row-text');
      title.append(element('strong','',c.name),element('small','',c.continent));
      row.append(element('i','country-swatch'+(checked?' visited':'')),title);
      if (checked) row.append(element('small','height','✓ Visited'));
      fragment.append(row);
    }
    if (!items.length) fragment.append(element('p','empty','No countries match these filters.'));
    list.replaceChildren(fragment);
  }
  continent.onchange=type.onchange=order.onchange=()=>{refresh();list.scrollTop=0};
  function show(c,focus=true) {
    const [south,west,north,east]=c.bounds;
    if (focus) map.fitBounds([[south,west],[north,east]],{padding:[24,56],maxZoom:8,animate:false});
    const box=element('div','pass-info country-info');
    box.append(element('span','point-kind',c.continent),element('h2','',c.name));
    const derived=c.id==='TUR' && marks.cities.size>0;
    if (visit(c.id)) box.append(element('p','checked',derived?'✓ Visited · '+marks.cities.size+' / 81 cities':'✓ Visited'));
    if (derived) box.append(button('View cities',()=>$('fit').click()));
    else if (editable) box.append(button(visit(c.id)?'Undo visit':'Mark as visited',()=>{
      toggle('countries',c.id);
      show(c,false);
    }));
    L.popup({minWidth:160,maxWidth:230,autoPanPaddingTopLeft:[10,60]})
      .setLatLng(c.pos).setContent(box).openOn(map);
    if (!editable) history.replaceState(null,'','#country_'+c.id);
  }
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='600 13px "Segoe UI",sans-serif';
  function drawLabels() {
    const occupied=[],size=map.getSize(),zoom=map.getZoom();
    const ordered=all.slice().sort((a,b)=>Number(visit(b.id))-Number(visit(a.id))||b.area-a.area);
    for (const c of ordered) {
      const visited=visit(c.id);
      if (!visited && c.area*4**zoom<1300) continue;
      const {x,y}=map.latLngToContainerPoint(c.pos);
      const w=measure.measureText(SiteLanguage.t(c.label)).width/2+8;
      if (x<w || x>size.x-w || y<19 || y>size.y-30 || (x-w<200 && y<73) ||
          (x+w>size.x-64 && y<168) || (y>size.y-86 && (size.x<650 || x-w<236)) ||
          occupied.some(p=>Math.abs(p.y-y)<24 && Math.abs(p.x-x)<w+p.w)) continue;
      occupied.push({x,y,w});
      label(c.pos,c.label,'country-name'+(visited?' visited':'')+(c.area>240?' major':''));
    }
  }
  return {all,refresh,show,drawLabels,byId:id=>all.find(c=>c.id===id)};
}
