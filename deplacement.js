// SBSAX — calculateur de frais de déplacement
// Départ : Valenciennes centre (place d'Armes). Barème : 30 km offerts,
// puis 0,50 € par km au-delà, à l'aller et au retour → (distance route − 30) × 2 × 0,50 €.
(function(){
  const root = document.getElementById('deplacement');
  if(!root) return;

  const ORIGIN = { lat: 50.3573, lon: 3.5234, name: 'Valenciennes centre' };
  const FREE_KM = 30, RATE = 0.5;
  const fee = km => Math.max(0, km - FREE_KM) * 2 * RATE;

  const $ = sel => root.querySelector(sel);
  const form = $('#dep-form'), input = $('#dep-q'), list = $('#dep-suggest'), out = $('#dep-result'), mapEl = $('#dep-map');
  let map, routeLayer, destMarker, L, leafletReady;

  // ---------- Leaflet chargé seulement quand la section approche ----------
  function loadLeaflet(){
    if(leafletReady) return leafletReady;
    leafletReady = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      js.onload = () => { L = window.L; initMap(); resolve(); };
      js.onerror = () => { mapEl.classList.add('dep-map-error'); mapEl.textContent = 'La carte ne s\'est pas chargée. La recherche par ville fonctionne toujours.'; reject(); };
      document.head.appendChild(js);
    });
    return leafletReady;
  }

  function initMap(){
    map = L.map(mapEl, { zoomControl: true, scrollWheelZoom: false, attributionControl: true })
      .setView([ORIGIN.lat, ORIGIN.lon], 9);
    // Fond OpenStreetMap (sans clé), assombri en CSS pour coller au style du site
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'dep-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    // zone offerte (indicative : le calcul réel se fait à la distance par la route)
    L.circle([ORIGIN.lat, ORIGIN.lon], { radius: FREE_KM * 1000 / 1.25, color: '#7b2ff7', weight: 1.5, dashArray: '6 6', fillColor: '#7b2ff7', fillOpacity: 0.08, interactive: false }).addTo(map);
    L.marker([ORIGIN.lat, ORIGIN.lon], {
      icon: L.divIcon({ className: 'dep-pin dep-pin-home', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      title: ORIGIN.name, keyboard: false
    }).addTo(map).bindTooltip('Valenciennes centre, point de départ', { direction: 'top', offset: [0, -10] });
    map.on('click', e => fromPoint(e.latlng.lat, e.latlng.lng));
    // la section apparaît avec une animation : on recale la taille de la carte
    const fix = () => map.invalidateSize();
    [300, 1000, 2000].forEach(t => setTimeout(fix, t));
    if('ResizeObserver' in window) new ResizeObserver(fix).observe(mapEl);
    root.addEventListener('transitionend', fix);
    map.on('focus', () => map.scrollWheelZoom.enable());
    map.on('blur', () => map.scrollWheelZoom.disable());
  }

  if('IntersectionObserver' in window){
    const io = new IntersectionObserver(es => { if(es.some(e => e.isIntersecting)){ loadLeaflet().catch(()=>{}); io.disconnect(); } }, { rootMargin: '400px' });
    io.observe(root);
  } else { loadLeaflet().catch(()=>{}); }

  // ---------- Services ----------
  const getJSON = async (url, ms = 8000) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if(!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  };

  // Suggestions (France) : API Adresse de l'État, faite pour l'autocomplétion
  async function suggestFR(q){
    const d = await getJSON(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=5&autocomplete=1`);
    return d.features.map(f => ({
      label: f.properties.label + (f.properties.type === 'municipality' ? '' : ''),
      sub: f.properties.context,
      lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0]
    }));
  }
  // Recherche à la validation (France + Belgique) : Nominatim, une requête par recherche
  async function searchAny(q){
    const d = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=fr,be&accept-language=fr&q=${encodeURIComponent(q)}`);
    if(!d.length) return null;
    return { label: d[0].display_name.split(',').slice(0, 2).join(','), lat: +d[0].lat, lon: +d[0].lon };
  }
  async function reverse(lat, lon){
    try {
      const d = await getJSON(`https://api-adresse.data.gouv.fr/reverse/?lon=${lon}&lat=${lat}&type=municipality`);
      if(d.features && d.features.length) return d.features[0].properties.city || d.features[0].properties.label;
    } catch(e){}
    try {
      const d = await getJSON(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=fr&lat=${lat}&lon=${lon}`);
      const a = d.address || {};
      return a.city || a.town || a.village || a.municipality || (d.name) || 'Point choisi';
    } catch(e){ return 'Point choisi'; }
  }
  async function route(lat, lon){
    const d = await getJSON(`https://router.project-osrm.org/route/v1/driving/${ORIGIN.lon},${ORIGIN.lat};${lon},${lat}?overview=simplified&geometries=geojson`);
    if(d.code !== 'Ok' || !d.routes.length) throw new Error('no route');
    return { km: d.routes[0].distance / 1000, min: d.routes[0].duration / 60, geo: d.routes[0].geometry };
  }
  const crowKm = (lat, lon) => {
    const R = 6371, rad = x => x * Math.PI / 180;
    const dLat = rad(lat - ORIGIN.lat), dLon = rad(lon - ORIGIN.lon);
    const a = Math.sin(dLat/2)**2 + Math.cos(rad(ORIGIN.lat)) * Math.cos(rad(lat)) * Math.sin(dLon/2)**2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };

  // ---------- Affichage ----------
  const eur = v => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: v % 1 ? 2 : 0 });
  const kmTxt = v => Math.round(v).toLocaleString('fr-FR') + ' km';
  const dur = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };

  function show(state, data){
    out.dataset.state = state;
    if(state === 'loading'){
      out.innerHTML = `<p class="dep-status">Calcul de l'itinéraire depuis Valenciennes…</p>`;
      return;
    }
    if(state === 'error'){
      out.innerHTML = `<p class="dep-status">${data}</p>`;
      return;
    }
    const { place, km, min, estimated } = data;
    const kmR = Math.round(km), f = fee(kmR), free = f === 0;
    const extra = Math.max(0, kmR - FREE_KM);
    out.innerHTML = `
      <p class="dep-place">${place}</p>
      <p class="dep-price ${free ? 'is-free' : ''}">${free ? 'Déplacement offert' : eur(f)}</p>
      <dl class="dep-detail">
        <div><dt>Distance par la route</dt><dd>${estimated ? 'environ ' : ''}${kmTxt(km)}${min ? ` · ${dur(min)}` : ''}</dd></div>
        <div><dt>Calcul</dt><dd>${free ? `Moins de ${FREE_KM} km depuis Valenciennes` : `${extra} km au-delà des ${FREE_KM} km offerts × 2 trajets × 0,50 €`}</dd></div>
      </dl>
      <p class="dep-note">${estimated ? 'Itinéraire indisponible pour le moment : distance estimée. ' : ''}Estimation indicative, le montant exact figure dans votre devis.</p>
      <a class="btn btn-primary dep-cta" href="#contact" data-place="${place.replace(/"/g, '&quot;')}">Demander un devis pour ${place.split(',')[0]}</a>`;
    out.querySelector('.dep-cta').addEventListener('click', e => {
      const p = document.getElementById('f-place'); if(p) p.value = e.currentTarget.dataset.place.split(',')[0];
    });
  }

  let seq = 0;
  async function compute(lat, lon, placeName){
    const id = ++seq;
    show('loading');
    try { await loadLeaflet(); } catch(e){}
    if(map){
      if(destMarker) destMarker.remove();
      destMarker = L.marker([lat, lon], { icon: L.divIcon({ className: 'dep-pin', html: '<span></span>', iconSize: [18, 18], iconAnchor: [9, 9] }), keyboard: false }).addTo(map);
    }
    const namePromise = placeName ? Promise.resolve(placeName) : reverse(lat, lon);
    let r = null;
    try { r = await route(lat, lon); } catch(e){ r = null; }
    const place = await namePromise;
    if(id !== seq) return; // une recherche plus récente a pris le relais
    if(map){
      if(routeLayer) routeLayer.remove();
      if(r){
        routeLayer = L.layerGroup([
          L.geoJSON(r.geo, { style: { color: '#ff2d7e', weight: 9, opacity: 0.18 } }),
          L.geoJSON(r.geo, { style: { color: '#ff7a1a', weight: 3.5, opacity: 0.95 } })
        ]).addTo(map);
        map.fitBounds(L.geoJSON(r.geo).getBounds(), { padding: [40, 40], maxZoom: 11 });
      } else {
        routeLayer = L.polyline([[ORIGIN.lat, ORIGIN.lon], [lat, lon]], { color: '#ff7a1a', weight: 2.5, dashArray: '4 8' }).addTo(map);
        map.fitBounds(routeLayer.getBounds(), { padding: [40, 40], maxZoom: 11 });
      }
    }
    if(r) show('done', { place, km: r.km, min: r.min, estimated: false });
    else show('done', { place, km: crowKm(lat, lon) * 1.25, min: 0, estimated: true });
  }
  const fromPoint = (lat, lon) => { closeList(); compute(lat, lon, null); };

  // ---------- Recherche + suggestions ----------
  let suggestions = [], active = -1, timer, qseq = 0;
  function closeList(){ clearTimeout(timer); qseq++; list.hidden = true; list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); active = -1; }
  function renderList(){
    if(!suggestions.length){ closeList(); return; }
    list.innerHTML = suggestions.map((s, i) => `<li role="option" id="dep-opt-${i}" aria-selected="${i === active}"><strong>${s.label}</strong>${s.sub ? `<span>${s.sub}</span>` : ''}</li>`).join('');
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-activedescendant', active >= 0 ? `dep-opt-${active}` : '');
    list.querySelectorAll('li').forEach((li, i) => li.addEventListener('mousedown', e => { e.preventDefault(); pick(i); }));
  }
  function pick(i){
    const s = suggestions[i]; if(!s) return;
    input.value = s.label; closeList(); compute(s.lat, s.lon, s.label);
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if(q.length < 3){ closeList(); return; }
    const my = ++qseq;
    timer = setTimeout(async () => {
      try { const r = await suggestFR(q); if(my !== qseq || document.activeElement !== input) return; suggestions = r; active = -1; renderList(); } catch(e){ closeList(); }
    }, 250);
  });
  input.addEventListener('keydown', e => {
    if(list.hidden) return;
    if(e.key === 'ArrowDown'){ e.preventDefault(); active = Math.min(active + 1, suggestions.length - 1); renderList(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); active = Math.max(active - 1, 0); renderList(); }
    else if(e.key === 'Escape'){ closeList(); }
  });
  input.addEventListener('blur', () => setTimeout(closeList, 120));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if(!list.hidden && active >= 0){ pick(active); return; }
    const q = input.value.trim();
    if(q.length < 2){ show('error', 'Tapez le nom d\'une ville ou l\'adresse de votre lieu de réception.'); input.focus(); return; }
    closeList(); show('loading');
    try {
      let hit = null;
      try { const fr = await suggestFR(q); if(fr.length) hit = fr[0]; } catch(err){}
      if(!hit) hit = await searchAny(q); // Belgique ou adresse introuvable en France
      if(!hit){ show('error', `Lieu introuvable : « ${q} ». Essayez avec le nom de la ville, ou cliquez directement sur la carte.`); return; }
      compute(hit.lat, hit.lon, hit.label);
    } catch(err){
      show('error', 'La recherche ne répond pas pour le moment. Cliquez directement sur la carte, ou indiquez la ville dans votre demande de devis.');
    }
  });
})();
