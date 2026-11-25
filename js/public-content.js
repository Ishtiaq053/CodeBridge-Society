(function () {
  var api = '/api/admin?resource=';
  var cards = {
    projects: { target: 'projGrid', controls: 'projectCarouselControls', position: 'projectCarouselPosition', title: 'title', body: 'description', date: 'completed_on', className: 'pcard', empty: 'No projects uploaded yet.' },
    members: { target: 'memberGrid', controls: 'memberCarouselControls', position: 'memberCarouselPosition', title: 'full_name', body: 'role', date: 'joined_year', className: 'mcard', empty: 'No core members added yet.' },
    announcements: { target: 'announcementGrid', controls: 'announcementCarouselControls', position: 'announcementCarouselPosition', title: 'title', body: 'body', date: 'published_on', className: 'ecard', empty: 'Announcements will appear here.' },
    achievements: { target: 'achievementGrid', controls: 'achievementCarouselControls', position: 'achievementCarouselPosition', title: 'title', body: 'description', date: 'achieved_on', className: 'ecard', empty: 'No achievements added yet.' }
  };

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function setupCarousel(config, grid) {
    var slides = Array.from(grid.children).filter(function (child) { return child.tagName === 'ARTICLE'; });
    var controls = document.getElementById(config.controls);
    if (slides.length < 2 || !controls) return;

    grid.classList.add('is-carousel');
    if (slides.length === 2) grid.classList.add('carousel-few');
    slides.forEach(function (slide, index) {
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', (index + 1) + ' of ' + slides.length);
    });

    controls.hidden = false;
    var previous = controls.querySelector('[data-carousel-prev]');
    var next = controls.querySelector('[data-carousel-next]');
    var position = document.getElementById(config.position);

    function currentIndex() {
      var left = grid.getBoundingClientRect().left;
      var nearest = 0;
      var distance = Infinity;
      slides.forEach(function (slide, index) {
        var candidate = Math.abs(slide.getBoundingClientRect().left - left);
        if (candidate < distance) { distance = candidate; nearest = index; }
      });
      return nearest;
    }

    function updateControls() {
      var index = currentIndex();
      position.textContent = (index + 1) + ' / ' + slides.length;
      controls.hidden = grid.scrollWidth <= grid.clientWidth + 2;
      previous.disabled = grid.scrollLeft <= 2;
      next.disabled = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 2;
    }

    function move(direction) {
      var index = Math.max(0, Math.min(slides.length - 1, currentIndex() + direction));
      var behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      var left = grid.scrollLeft + slides[index].getBoundingClientRect().left - grid.getBoundingClientRect().left;
      grid.scrollTo({ left: left, behavior: behavior });
    }

    previous.addEventListener('click', function () { move(-1); });
    next.addEventListener('click', function () { move(1); });
    grid.addEventListener('scroll', updateControls, { passive: true });
    grid.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
    window.addEventListener('resize', updateControls, { passive: true });
    updateControls();
  }

  Object.keys(cards).forEach(async function (resource) {
    var config = cards[resource];
    var grid = document.getElementById(config.target);
    if (!grid) return;

    try {
      var response = await fetch(api + resource);
      if (!response.ok) throw new Error('Content request failed.');
      var rows = await response.json();
      grid.replaceChildren();
      if (!rows.length) {
        grid.appendChild(element('p', 'content-empty', config.empty));
        return;
      }

      rows.forEach(function (row) {
        var card = element('article', config.className);
        var body = element('div', config.className + '-body');
        body.appendChild(element('h3', '', row[config.title] || ''));
        body.appendChild(element('p', '', row[config.body] || ''));
        if (resource === 'projects' && row.members) body.appendChild(element('p', 'project-members', 'Built by ' + row.members));
        if (resource === 'projects' && row.project_url) {
          try {
            var projectUrl = new URL(row.project_url);
            if (projectUrl.protocol === 'https:') {
              var link = element('a', 'project-link', 'View project');
              link.href = projectUrl.href;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              body.appendChild(link);
            }
          } catch (_) { /* Ignore malformed project links. */ }
        }
        if (row[config.date]) body.appendChild(element('small', 'mono', String(row[config.date])));
        card.appendChild(body);
        grid.appendChild(card);
      });

      setupCarousel(config, grid);
      if (window.observeCodeBridgeMotion) window.observeCodeBridgeMotion(grid);
    } catch (_) {
      grid.replaceChildren(element('p', 'content-empty content-error', 'This section could not load right now. Please try again later.'));
      grid.setAttribute('role', 'status');
    }
  });
})();
