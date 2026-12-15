// Sans JavaScript, les zones restent accessibles par tabulation.
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target.scrollWidth > target.clientWidth) target.tabIndex = 0;
      else target.removeAttribute('tabindex');
    }
  });
  for (const block of document.querySelectorAll('.document pre, .table-scroll')) observer.observe(block);
}

// WebKit peut déplacer le focus sans faire défiler le bloc avec les flèches.
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const block = event.target;
  if (!block.matches('.document pre, .table-scroll') || block.scrollWidth <= block.clientWidth) return;
  event.preventDefault();
  block.scrollLeft += event.key === 'ArrowRight' ? 48 : -48;
});
