(() => {
  const dialogs = [...document.querySelectorAll('.project-detail')];
  function showProject() {
    const key = location.hash.slice(1);
    if (key === 'thesis') return location.replace('thesis.html');
    for (const dialog of dialogs) {
      if (dialog.id === key && !dialog.open) dialog.showModal();
      if (dialog.id !== key && dialog.open) dialog.close();
    }
  }
  for (const dialog of dialogs) {
    dialog.addEventListener('close', () => {
      if (location.hash === '#' + dialog.id) history.replaceState(null, '', location.pathname + location.search);
    });
    dialog.addEventListener('click', e => {
      const box = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) dialog.close();
    });
  }
  window.addEventListener('hashchange', showProject);
  showProject();
})();
