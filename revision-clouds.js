// Scalloped revision marks on the four draft sheets.
(() => {
  // A 1060px sheet needs an extra 20px of clear space at either edge.
  const compact = matchMedia('(max-width:1100px)');
  const revisions = document.querySelectorAll('.player > [data-rev]');

  function cloudShape(w, h, r, nearX) {
    // Divide each edge into whole semicircles. A single arc rounds each corner.
    const columns = Math.max(1, Math.round((w - 2*r) / (2*r)));
    const rows = Math.max(1, Math.round((h - 2*r) / (2*r)));
    function edge(x, y, endX, endY, steps = 1) {
      const length = Math.hypot(endX - x, endY - y);
      const r = length / (2 * steps);
      let path = '';
      for (let i = 1; i <= steps; i++) {
        const px = x + (endX - x) * i / steps;
        const py = y + (endY - y) * i / steps;
        path += `A${r} ${r} 0 0 1 ${px} ${py} `;
      }
      return path;
    }
    const outline = `M${r} 0 ` +
      edge(r, 0, w-r, 0, columns) + edge(w-r, 0, w, r) +
      edge(w, r, w, h-r, rows) + edge(w, h-r, w-r, h) +
      edge(w-r, h, r, h, columns) + edge(r, h, 0, h-r) +
      edge(0, h-r, 0, r, rows) + edge(0, r, r, 0) + 'Z';

    // Snap to the crest of an actual top arc, including when the sheet resizes.
    const pitch = (w - 2*r) / columns;
    const column = Math.max(0, Math.min(columns - 1, Math.floor((nearX - r) / pitch)));
    return {outline, crestX: r + (column + 0.5) * pitch, crestY: -pitch / 2};
  }

  function draw(el) {
    const clips = el.classList.contains('clips');
    // On narrow sheets the frame has only a 22px page margin. Keep the
    // scallops in that margin and bring the triangle inside the right rail.
    const narrow = compact.matches;
    const radius = narrow ? 11 : (clips ? 16 : 15);
    const left = narrow ? 33 : (clips ? 47 : 40);
    const right = narrow ? 33 : (clips ? 43 : 40);
    const top = clips ? 12 : 14;
    // The film cloud also wraps the bottom of the black tier frame.
    const bottom = clips && el.matches('.player:last-child > :last-child') ? 45 : 16;
    const width = el.offsetWidth + left + right;
    const height = el.offsetHeight + top + bottom;
    const x = narrow ? width - 27 : width + 14;
    const y = -66;
    const endX = x - 13, endY = y + 12;
    const inset = 2;
    const cloud = cloudShape(width-2*inset, height-2*inset, radius, endX-43-inset);
    const startX = cloud.crestX + inset, startY = cloud.crestY + inset;
    // Rise from the crest, then run at 30 degrees to the triangle's left corner.
    const elbowY = endY + (endX - startX) * Math.tan(Math.PI / 6);
    const leader = `M${startX} ${startY} V${elbowY} L${endX} ${endY}`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'revcloud');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.style.left = -(left + el.clientLeft) + 'px';
    svg.style.top = -(top + el.clientTop) + 'px';
    svg.innerHTML = `
      <g fill="none" stroke="#d0021b" stroke-opacity=".8" stroke-linejoin="round">
        <path d="${cloud.outline}" transform="translate(${inset},${inset})" stroke-width="1.6"/>
        <path d="${leader}" stroke-width="1.3" stroke-linejoin="miter"/>
        <path d="M${x} ${y-12}l-13 24h26Z" stroke-width="1.4"/>
      </g>
      <text x="${x}" y="${y+8}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"
            font-size="13" font-weight="700" fill="#d0021b" fill-opacity=".9"></text>`;
    svg.querySelector('text').textContent = el.dataset.rev;
    el.querySelector('.revcloud')?.remove();
    el.appendChild(svg);
  }

  // Measure in sheet coordinates so zooming and panning leave the marks in place.
  const observer = new ResizeObserver(entries => entries.forEach(entry => draw(entry.target)));
  revisions.forEach(el => observer.observe(el));
  compact.addEventListener('change', () => revisions.forEach(draw));
})();
