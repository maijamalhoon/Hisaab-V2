// A small figure renderer shared by the review and its static verification.
window.HisaabCharts = (() => {
  const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function monthly(points) {
    if (!points.length || points.some(p => !Number.isSafeInteger(p.value) || p.value < 0)) throw new Error('Spending points require nonnegative integer paisa.');
    const maximum = Math.max(...points.map(p => p.value), 1);
    const compact = value => value >= 100000 ? (value / 100000).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'k' : (value / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    const exact = value => (value / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return `<figure data-picture class="review-monthly" aria-label="Monthly spending in rupees"><figcaption><b>6 months</b><small>Rs</small></figcaption><div class="review-monthly-bars">${points.map(point => `<div class="review-monthly-point ${point.selected ? 'selected' : ''}"><span class="review-monthly-value" aria-hidden="true">${compact(point.value)}</span><div class="review-monthly-track" aria-hidden="true"><i style="height:${point.value / maximum * 100}%"></i></div><span class="review-monthly-label">${escape(point.label)}</span><span class="sr-only">Rs ${exact(point.value)}${point.selected ? ', selected month' : ''}</span></div>`).join('')}</div></figure>`;
  }
  return { monthly };
})();
