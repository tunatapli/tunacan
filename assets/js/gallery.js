(() => {
  const gallery = document.getElementById('gallery');
  const columns = document.getElementById('columns');
  const count = document.getElementById('count');
  const photos = [...gallery.querySelectorAll('.photo')];
  const viewer = document.getElementById('viewer');
  const zoom = document.getElementById('zoom');
  const image = zoom.querySelector('img');
  let index = 0;
  function resize() {
    columns.max = innerWidth <= 600 ? 2 : innerWidth <= 960 ? 4 : 6;
    columns.value = Math.min(3, Number(columns.max));
    try { columns.value = localStorage.getItem('galleryCols' + columns.max) || columns.value; } catch {}
    setGrid();
  }
  function setGrid() {
    gallery.style.setProperty('--cols', columns.value);
    count.value = columns.value;
  }
  columns.addEventListener('input', () => {
    setGrid();
    try { localStorage.setItem('galleryCols' + columns.max, columns.value); } catch {}
  });
  window.addEventListener('resize', resize);
  resize();

  function show(i) {
    index = (i + photos.length) % photos.length;
    const photo = photos[index].querySelector('img');
    zoom.setAttribute('aria-pressed', 'false');
    image.src = photo.dataset.full;
    image.alt = photo.alt;
    document.getElementById('photo-index').textContent = (index + 1) + ' / ' + photos.length;
    if (!viewer.open) viewer.showModal();
  }
  photos.forEach((button, i) => button.addEventListener('click', () => show(i)));
  document.getElementById('prev').addEventListener('click', () => show(index - 1));
  document.getElementById('next').addEventListener('click', () => show(index + 1));
  viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  function origin(e) {
    const box = zoom.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    image.style.transformOrigin = e.detail === 0 && e.type === 'click' ? 'center' :
      [x, y].map(v => Math.min(100, Math.max(0, v * 100)) + '%').join(' ');
  }
  zoom.addEventListener('click', e => {
    origin(e);
    zoom.setAttribute('aria-pressed', String(zoom.getAttribute('aria-pressed') !== 'true'));
  });
  zoom.addEventListener('pointermove', e => {
    if (zoom.getAttribute('aria-pressed') === 'true') origin(e);
  });
})();
