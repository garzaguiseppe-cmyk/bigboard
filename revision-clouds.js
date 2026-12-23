// Scalloped revision marks on the four draft sheets.
(() => {
  // A 1060px sheet needs an extra 20px of clear space at either edge.
  const compact = matchMedia('(max-width:1100px)');
  const revisions = document.querySelectorAll('.player > [data-rev]');

  function cloudPath(width, height, radius) {
    // Divide each edge into whole semicircles. A single arc rounds each corner.
    function edge(x, y, endX, endY, count) {
      const length = Math.hypot(endX - x, endY - y);
      const steps = count || Math.max(1, Math.round(length / (2 * radius)));
      const r = length / (2 * steps);
      let path = '';
      for (let i = 1; i <= steps; i++) {
        const px = x + (endX - x) * i / steps;
        const py = y + (endY - y) * i / steps;
        path += `A${r} ${r} 0 0 1 ${px} ${py} `;
      }
      return path;
    }
    const r = radius, w = width, h = height;
    return `M${r} 0 ` +
      edge(r, 0, w-r, 0) + edge(w-r, 0, w, r, 1) +
      edge(w, r, w, h-r) + edge(w, h-r, w-r, h, 1) +
      edge(w-r, h, r, h) + edge(r, h, 0, h-r, 1) +
      edge(0, h-r, 0, r) + edge(0, r, r, 0, 1) + 'Z';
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
    const x = narrow ? width - 31 : width + 14;
    const y = clips ? -32 : -30;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'revcloud');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.style.left = -(left + el.clientLeft) + 'px';
    svg.style.top = -(top + el.clientTop) + 'px';
    svg.innerHTML = `
      <g fill="none" stroke="#d0021b" stroke-opacity=".8" stroke-linejoin="round">
        <path d="${cloudPath(width-4, height-4, radius)}" transform="translate(2,2)" stroke-width="1.6"/>
        <line x1="${x - 43}" y1="10" x2="${x}" y2="${y+13}" stroke-width="1.2"/>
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
