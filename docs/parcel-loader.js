// Load only parcel chunks intersecting the current map view at street scale.
function setupParcelLoader(map, areaId) {
  const input = document.querySelector('#parcels');
  const message = document.querySelector('#parcel-status');
  const root = `data/${areaId}/parcel-tiles/`;
  const renderer = L.canvas({padding: 0.25});
  const layers = new Map();
  let index = null, active = false, generation = 0, timer;
  const intersects = (a,b) => a[0]<=b[2] && a[2]>=b[0] && a[1]<=b[3] && a[3]>=b[1];
  function clear() { for (const layer of layers.values()) map.removeLayer(layer); layers.clear(); }
  async function update() {
    const token=++generation;
    if (!active) { clear(); message.textContent=''; return; }
    if (map.getZoom()<14) { clear(); message.textContent='Zoom in to see parcels.'; return; }
    try {
      if (!index) { const response=await fetch(root+'index.json'); if(!response.ok) throw Error('Parcel index unavailable'); index=await response.json(); }
      if (token!==generation) return;
      const b=map.getBounds(), box=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];
      const visible=index.tiles.filter(t=>intersects(t.bounds,box));
      if(visible.length>100){clear();message.textContent='Zoom in farther to see parcels.';return;}
      const keys=new Set(visible.map(t=>t.file));
      for(const [key,layer] of layers)if(!keys.has(key)){map.removeLayer(layer);layers.delete(key)}
      message.textContent='Loading parcels…';
      await Promise.all(visible.filter(t=>!layers.has(t.file)).map(async tile=>{
        const response=await fetch(root+tile.file);if(!response.ok)throw Error('Parcel chunk unavailable');const geo=await response.json();
        if(token!==generation || !active)return;
        const layer=L.geoJSON(geo,{renderer,style:{color:'#596273',weight:1,fillOpacity:0},onEachFeature:(f,l)=>{
          const p=f.properties||{}, parcel=p.ParcelNumber||p.PARCEL_ID||p.APN||p.apn||p.APN_LABEL||p.OBJECTID||'Unknown';
          l.bindPopup('<b>Parcel</b><br>'+String(parcel).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
        }}).addTo(map);layers.set(tile.file,layer);
      }));
      if(token===generation)message.textContent='Parcel boundaries shown; data may include areas outside the boundary.';
    } catch(e) { if(token===generation) message.textContent='Could not load parcels. Try moving the map or refreshing.'; console.error(e); }
  }
  input.disabled=false;
  input.addEventListener('change',()=>{active=input.checked;update()});
  map.on('moveend zoomend',()=>{clearTimeout(timer);timer=setTimeout(update,150)});
}
