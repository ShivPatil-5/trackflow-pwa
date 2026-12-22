/*
 * Liquid-glass refraction.
 * An SVG filter whose displacement map is neutral in the middle of an element and pushes pixels near its edges.
 * Used through backdrop-filter in the stylesheet, so whatever scrolls behind the floating bars is visibly bent at their rims.
 * Only one displacement pass is used: the filter re-runs whenever anything moves behind a bar, so it has to stay cheap.
 * The "Standard" UI style (html.glass-light) skips it and uses a plain blur.
 */

function installLiquidGlassFilter() {
  const gradient = (id, x2, y2, channel) =>
    `<linearGradient id='${id}' x1='0' y1='0' x2='${x2}' y2='${y2}'>` +
    [
      [0, 255],
      [0.16, 128],
      [0.84, 128],
      [1, 0]
    ]
      .map(([offset, v]) => `<stop offset='${offset}' stop-color='rgb(${channel === 'r' ? v + ',0,0' : '0,' + v + ',0'})'/>`)
      .join('') +
    '</linearGradient>';
  // Red channel = sideways push, green channel = up/down push; 128 means "no movement".
  const map =
    `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100' preserveAspectRatio='none'><defs>${gradient('h', 1, 0, 'r')}${gradient('v', 0, 1, 'g')}</defs>` +
    `<rect width='100' height='100' fill='url(#h)'/><rect width='100' height='100' fill='url(#v)' style='mix-blend-mode:screen'/></svg>`;
  const holder = document.createElement('div');
  holder.innerHTML =
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="liquidGlass" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
    `<feImage href="data:image/svg+xml,${encodeURIComponent(map)}" preserveAspectRatio="none" result="edgeMap"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="edgeMap" scale="28" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  document.body.appendChild(holder.firstChild);
}
