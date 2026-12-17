'use strict';
// Publishing is opt-in. The public page and the edit URL never grant write access.
function setupJourneyPublisher({snapshot,keys,published,migrate}) {
  const $=id=>document.getElementById(id);
  const save=$('gj-save'), state=$('gj-state'), reload=$('gj-reload');
  const auth=$('gj-auth'), forget=$('gj-forget'), field=$('gj-token');
  const endpoint='https://api.github.com/repos/tunatapli/tunacan/contents/assets/js/geojourney-data.js';
  const desktop=location.hostname==='127.0.0.1' && document.querySelector('meta[name="journey-session"]')?.content;
  const hosted=location.origin==='https://tunatapli.github.io' && location.pathname==='/tunacan/geojourney.html';
  const storageKey='gj_tunacan_last_published_v1';
  const fields=Object.keys(keys);
  let secret='', busy=false, baseline=published;
  try { baseline=JSON.parse(localStorage.getItem(storageKey)) || published; } catch {}
  baseline=migrate(baseline);
  function normalized(log) {
    return Object.fromEntries(fields.map(k=>[k, Array.from(log[k]||[],v=>
      k==='customPasses' ? JSON.stringify(v,Object.keys(v).sort()) : v).sort()]));
  }
  const same=(a,b)=>JSON.stringify(normalized(a))===JSON.stringify(normalized(b));
  const describe=(text,error=false)=>{
    state.textContent=text;
    state.classList.toggle('sync-error',error);
  };
  function message(title,text) {
    $('gj-message-title').textContent=title;
    $('gj-detail').textContent=text;
    $('gj-message').showModal();
  }
  $('gj-close').onclick=()=>$('gj-message').close();
  function disconnect() {
    secret='';
    field.value='';
    forget.hidden=true;
  }
  forget.onclick=disconnect;
  window.addEventListener('pagehide',disconnect);
  function update() {
    if (busy) return;
    const dirty=!same(snapshot(),baseline);
    describe(dirty ? 'Unsaved changes' : desktop ? 'Local Git editor' : 'Public travel log');
    save.classList.toggle('has-changes',dirty);
  }
  save.hidden=$('gj-sync').hidden=false;
  document.getElementById('panel').classList.add('editing');
  update();

  function decode(source) {
    const match=source.match(/^\s*(?:\/\/[^\n]*\n\s*)*window\.GEO_DATA\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
    const data=match && JSON.parse(match[1]);
    if (!data || !fields.every(k=>Array.isArray(data[k])) || Object.keys(data).some(k=>!fields.includes(k))) {
      throw new Error('Unexpected data format. The repository file was left untouched.');
    }
    return migrate(data);
  }
  function encode(data) {
    const text='// Geo Journey · Additional OSM points © OpenStreetMap contributors (ODbL).\nwindow.GEO_DATA = '+
      JSON.stringify(data,null,2)+';\n';
    const bytes=new TextEncoder().encode(text);
    if (bytes.length>900000) throw new Error('The travel log is too large. Export a backup first.');
    let binary='';
    for (let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  async function request(payload) {
    const headers=desktop ? {'X-Journey-Session':desktop} : {Accept:'application/vnd.github+json'};
    if (!desktop && secret) headers.Authorization='Bearer '+secret;
    if (payload) headers['Content-Type']='application/json';
    const url=desktop?'/journey-log':endpoint+(payload?'':'?ref=main');
    const response=await fetch(url,{
      method:payload?'PUT':'GET',headers,credentials:'omit',redirect:'error',
      cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(60000),
      body:payload?JSON.stringify(payload):undefined
    });
    if (!response.ok) {
      if ([409,422].includes(response.status)) throw new Error('The GitHub file changed or the update was rejected. Export a backup, then use My journey → Load from GitHub.');
      if ([401,403,404].includes(response.status)) {
        disconnect();
        throw new Error(desktop?'Check the local Git login and repository access.':'Check the token, tunacan repository access and Contents write permission, then try again.');
      }
      throw new Error('GitHub did not confirm the request ('+response.status+'). Your edits are still in this browser.');
    }
    return response.json();
  }
  async function current() {
    const file=await request();
    if (!/^[0-9a-f]{40}$/.test(file.sha) || typeof file.content!=='string') throw new Error('Unable to read the GitHub file.');
    const bytes=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
    return {sha:file.sha,data:decode(new TextDecoder().decode(bytes))};
  }
  function remember(data,replace) {
    baseline=data;
    try {
      for (const k of fields) {
        const existing=localStorage.getItem(keys[k]);
        if (replace || existing===null || JSON.stringify(data[k])===existing) {
          localStorage.setItem(keys[k],JSON.stringify(data[k]));
        }
      }
      localStorage.setItem(storageKey,JSON.stringify(data));
      return true;
    } catch { return false; }
  }
  async function sync(loadOnly,initial=false) {
    if (busy) return;
    const data=snapshot();
    busy=save.disabled=reload.disabled=forget.disabled=true;
    describe(loadOnly?'Loading…':'Saving…');
    try {
      const remote=await current();
      if (loadOnly) {
        if (initial) {
          // Never replace a draft or changes made while Git was reading.
          if (!same(snapshot(),baseline)) return;
          if (same(snapshot(),remote.data)) return;
        }
        if (!initial && !same(snapshot(),remote.data) && !confirm(SiteLanguage.t('Replace the edits in this browser with the latest travel log from GitHub? Unsaved changes will be lost.'))) {
          describe('Load cancelled'); return;
        }
        if (!remember(remote.data,true)) throw new Error('Allow local storage to load the published log.');
        location.reload();
        return;
      }
      if (!same(remote.data,data)) {
        if (!same(remote.data,baseline)) throw new Error('A newer travel log is on GitHub. Export your edits as a backup, then use My journey → Load from GitHub before editing again.');
        const removed=fields.reduce((n,k)=>{
          const key=v=>k==='customPasses'?v.id:v;
          const kept=new Set(data[k].map(key));
          return n+remote.data[k].filter(v=>!kept.has(key(v))).length;
        },0);
        if (removed && !confirm(SiteLanguage.t('This update removes '+removed+' saved entries from the public map. Publish these changes?'))) {
          describe('Save cancelled'); return;
        }
        const payload=desktop?{sha:remote.sha,data}:{
          sha:remote.sha,branch:'main',message:'Update Geo Journey travel marks',content:encode(data)
        };
        const result=await request(payload);
        if (!/^[0-9a-f]{40}$/.test(result.commit?.sha)) throw new Error('No commit confirmation. Retry Save to check the file.');
      }
      const stored=remember(data,false);
      const changed=!same(snapshot(),data);
      save.classList.toggle('has-changes',changed);
      describe(changed?'New edits still unsaved':stored?'Saved to GitHub ✓':'Saved online · storage unavailable');
    } catch(err) {
      if (initial) {
        describe('Could not refresh from GitHub',true);
        return;
      }
      describe('Sync incomplete',true);
      message('GitHub sync',err instanceof TypeError || err.name==='TimeoutError' ?
        'Could not confirm the save. Check your connection and retry. The latest file is checked before every update.' : err.message);
    } finally {
      busy=save.disabled=reload.disabled=forget.disabled=false;
      if (initial && !state.classList.contains('sync-error')) update();
    }
  }
  save.onclick=()=>{
    if (window.top!==window.self) return message('Open the editor directly','Open Geo Journey in its own tab to publish.');
    if (desktop || secret) return sync(false);
    if (!hosted) return message('Open the publishing editor','Open the Geo Journey desktop launcher or the live tunacan editor to save to GitHub. You can still export a backup here.');
    auth.showModal();
  };
  $('gj-cancel').onclick=()=>auth.close();
  auth.onclose=()=>{field.value=''};
  $('gj-auth-form').onsubmit=e=>{
    e.preventDefault();
    if (!hosted || window.top!==window.self || !auth.open) return;
    secret=field.value.trim();
    field.value='';
    auth.close();
    forget.hidden=false;
    sync(false);
  };
  reload.onclick=()=>sync(true);
  if (desktop && same(snapshot(),baseline)) sync(true,true);
  return update;
}
