import { positionRank } from '/js/positions.mjs';

(function () {
  var api = '/api/admin?resource=';
  var cards = {
    projects: { target: 'projGrid', controls: 'projectCarouselControls', position: 'projectCarouselPosition', title: 'title', body: 'description', date: 'completed_on', className: 'pcard', empty: 'The first member projects will appear here.' },
    members: { target: 'memberGrid', empty: 'The core team will be introduced here soon.' },
    events: { target: 'eventGrid', controls: 'eventCarouselControls', position: 'eventCarouselPosition', title: 'title', body: 'description', date: 'event_date', className: 'ecard', empty: 'No events are planned right now. Follow @codebridge._ on Instagram to hear first.' },
    announcements: { target: 'announcementGrid', controls: 'announcementCarouselControls', position: 'announcementCarouselPosition', title: 'title', body: 'body', date: 'published_on', className: 'ecard', empty: 'Nothing new to announce at the moment.' },
    achievements: { target: 'achievementGrid', controls: 'achievementCarouselControls', position: 'achievementCarouselPosition', title: 'title', body: 'description', date: 'achieved_on', className: 'ecard', empty: 'Achievements will be listed here as members earn them.' }
  };

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  var LONG_TEXT = 170;
  function readableDate(value) {
    var date = new Date(String(value) + 'T00:00:00Z');
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  function countdown(value) {
    var now = new Date();
    var days = Math.round((Date.parse(value + 'T00:00:00Z') - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    if (days < 0) return '';
    return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
  }
  function safeLink(value) {
    try { var url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch (_) { return ''; }
  }
  function projectLink(row, className) {
    var href = row.project_url ? safeLink(row.project_url) : '';
    if (!href) return null;
    var link = element('a', className, 'View project');
    link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer';
    return link;
  }

  var dialog;
  function showDetail(row, config, facts) {
    if (!dialog) {
      dialog = element('dialog', 'detail');
      dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
      document.body.appendChild(dialog);
    }
    var body = element('div', 'detail-body');
    var title = element('h3', '', row[config.title]); title.id = 'detailTitle';
    dialog.setAttribute('aria-labelledby', title.id);
    body.append(title, element('p', '', row[config.body]));
    if (row.members) body.appendChild(element('p', '', 'Built by ' + row.members));
    if (facts) body.appendChild(element('p', '', facts));
    var actions = element('div', 'cta');
    var link = projectLink(row, 'btn pri'); if (link) actions.appendChild(link);
    var close = element('button', 'btn sec', 'Close'); close.type = 'button'; close.addEventListener('click', function () { dialog.close(); });
    actions.appendChild(close); body.appendChild(actions);
    dialog.replaceChildren();
    if (row.image_url) dialog.appendChild(picture(row.image_url, row[config.title], ''));
    dialog.appendChild(body);
    dialog.showModal(); dialog.scrollTop = 0; close.focus({ preventScroll: true });
  }

  function picture(source, alt, className) {
    var image = element('img', className);
    image.src = source; image.alt = alt; image.loading = 'lazy'; image.decoding = 'async';
    return image;
  }

  function memberCard(member, size) {
    var card = element('article', 'member ' + size);
    var name = member.full_name || '';
    var photo = element('div', 'member-photo');
    if (member.image_url) photo.appendChild(picture(member.image_url, name, ''));
    else {
      var words = name.trim().split(/\s+/);
      var initials = element('span', '', (Array.from(words[0])[0] || '') + (words.length > 1 ? Array.from(words[words.length - 1])[0] : ''));
      initials.setAttribute('aria-hidden', 'true'); photo.appendChild(initials);
    }
    card.append(photo, element('h3', '', name), element('p', 'position', member.role || ''));
    if (member.bio) card.appendChild(element('p', 'bio', member.bio));
    if (member.joined_year) card.appendChild(element('small', 'mono', 'Since ' + member.joined_year));
    return card;
  }

  /* President on top, vice presidents below, then everyone else in the server's seniority order. */
  function renderTeam(grid, members) {
    var rows = [['lead', []], ['deputy', []], ['', []]];
    members.forEach(function (member) { rows[Math.min(positionRank(member.role), 2)][1].push(member); });
    rows.forEach(function (row) {
      if (!row[1].length) return;
      var line = element('div', 'team-row');
      row[1].forEach(function (member) { line.appendChild(memberCard(member, row[0])); });
      grid.appendChild(line);
    });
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

      if (resource === 'members') {
        renderTeam(grid, rows);
        if (window.observeCodeBridgeMotion) window.observeCodeBridgeMotion(grid);
        return;
      }

      rows.forEach(function (row) {
        var card = element('article', config.className);
        if (row.image_url) card.appendChild(picture(row.image_url, row[config.title] || '', 'card-image'));
        var body = element('div', config.className + '-body');
        var facts = [row[config.date] ? readableDate(row[config.date]) : '', row.location].filter(Boolean).join(', ');
        var soon = resource === 'events' ? countdown(row.event_date) : '';
        if (soon) body.appendChild(element('span', 'soon', soon));
        body.appendChild(element('h3', '', row[config.title] || ''));
        body.appendChild(element('p', 'card-text', row[config.body] || ''));
        if (row.members) body.appendChild(element('p', 'project-members', 'Built by ' + row.members));
        if (facts) body.appendChild(element('div', 'when', facts));
        var actions = element('div', 'card-actions');
        if (row.image_url || String(row[config.body] || '').length > LONG_TEXT) {
          var more = element('button', 'linkbtn', 'Read more'); more.type = 'button';
          more.setAttribute('aria-label', 'Read more about ' + row[config.title]);
          more.addEventListener('click', function () { showDetail(row, config, facts); });
          actions.appendChild(more);
        }
        var link = projectLink(row, 'project-link'); if (link) actions.appendChild(link);
        if (actions.childElementCount) body.appendChild(actions);
        card.appendChild(body);
        grid.appendChild(card);
      });

      setupCarousel(config, grid);
      if (window.observeCodeBridgeMotion) window.observeCodeBridgeMotion(grid);
    } catch (_) {
      grid.replaceChildren(element('p', 'content-empty content-error', 'This section could not load right now. Please try again later.'));
      grid.setAttribute('role', 'status');
    } finally { grid.removeAttribute('aria-busy'); }
  });
})();
