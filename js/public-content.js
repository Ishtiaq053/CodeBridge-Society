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

  var ICONS = {
    award: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="5.5"/><path d="M8.5 13 7 22l5-2.8L17 22l-1.5-9"/></svg>',
    announce: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11v2a2 2 0 0 0 2 2h2l5 4V5l-5 4H6a2 2 0 0 0-2 2Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.8 6.5-11a6.5 6.5 0 1 0-13 0c0 5.2 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>'
  };

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function iconNode(name, className) {
    var span = element('span', className || 'card-icon');
    span.innerHTML = ICONS[name] || '';
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  var LONG_TEXT = 170;
  var LONG_BIO = 140;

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
    if (className === 'project-link') link.appendChild(iconNode('arrow', 'inline-icon'));
    return link;
  }

  var dialog;
  function ensureDialog() {
    if (!dialog) {
      dialog = element('dialog', 'detail');
      dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
      document.body.appendChild(dialog);
    }
    return dialog;
  }

  function showDetail(row, config, facts) {
    var d = ensureDialog();
    var body = element('div', 'detail-body');
    var title = element('h3', '', row[config.title]); title.id = 'detailTitle';
    d.setAttribute('aria-labelledby', title.id);
    if (config.metaLabel) body.appendChild(element('span', 'detail-meta', config.metaLabel));
    body.append(title, element('p', '', row[config.body]));
    if (row.members) body.appendChild(element('p', 'detail-sub', 'Built by ' + row.members));
    if (facts) body.appendChild(element('p', 'detail-sub', facts));
    var actions = element('div', 'cta');
    var link = projectLink(row, 'btn pri'); if (link) actions.appendChild(link);
    var close = element('button', 'btn sec', 'Close'); close.type = 'button'; close.addEventListener('click', function () { d.close(); });
    actions.appendChild(close); body.appendChild(actions);
    d.replaceChildren();
    if (row.image_url) d.appendChild(picture(row.image_url, row[config.title], ''));
    d.appendChild(body);
    d.showModal(); d.scrollTop = 0; close.focus({ preventScroll: true });
  }

  function picture(source, alt, className) {
    var image = element('img', className);
    image.src = source; image.alt = alt; image.loading = 'lazy'; image.decoding = 'async';
    return image;
  }

  function memberTier(role) {
    var rank = positionRank(role);
    if (rank === 0) return 'tier-president';
    if (rank <= 2) return 'tier-exec';
    return 'tier-member';
  }

  function memberCard(member) {
    var tier = memberTier(member.role);
    var card = element('article', 'member ' + tier);
    var name = member.full_name || '';
    var photo = element('div', 'member-photo');
    var frame = element('div', 'member-photo-frame');
    if (member.image_url) frame.appendChild(picture(member.image_url, name, ''));
    else {
      var words = name.trim().split(/\s+/).filter(Boolean);
      var initialsText = words.length ? (Array.from(words[0])[0] || '') + (words.length > 1 ? Array.from(words[words.length - 1])[0] : '') : 'CB';
      var initials = element('span', '', initialsText);
      initials.setAttribute('aria-hidden', 'true');
      frame.appendChild(initials);
    }
    photo.appendChild(frame);
    card.append(photo, element('h3', '', name));
    if (member.role) card.appendChild(element('p', 'position', member.role));
    if (member.bio) {
      var bio = element('p', 'bio', member.bio);
      card.appendChild(bio);
      if (String(member.bio).length > LONG_BIO) {
        var readBio = element('button', 'member-more', 'Read bio');
        readBio.type = 'button';
        readBio.setAttribute('aria-label', 'Read full bio of ' + name);
        readBio.addEventListener('click', function () {
          showDetail(
            { full_name: name, bio: member.bio, image_url: member.image_url },
            { title: 'full_name', body: 'bio', metaLabel: member.role || 'Core Member' },
            member.joined_year ? 'Member since ' + member.joined_year : ''
          );
        });
        card.appendChild(readBio);
      }
    }
    if (member.joined_year) card.appendChild(element('small', 'member-since mono', 'Since ' + member.joined_year));
    return card;
  }

  /* Horizontal responsive layout preserving exact seniority hierarchy from the server. */
  function renderTeam(grid, members) {
    var leadership = members.filter(function (member) { return positionRank(member.role) <= 6; });
    var core = members.filter(function (member) { return positionRank(member.role) >= 7; });

    function appendGroup(labelText, list) {
      var group = element('div', 'team-group');
      if (labelText) group.appendChild(element('div', 'team-group-label', labelText));
      var track = element('div', 'team-grid');
      list.forEach(function (member) { track.appendChild(memberCard(member)); });
      group.appendChild(track);
      grid.appendChild(group);
    }

    if (leadership.length >= 2 && core.length >= 2) {
      appendGroup('Executive Leadership', leadership);
      appendGroup('Core Team', core);
    } else {
      appendGroup('', members);
    }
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

      rows.forEach(function (row, idx) {
        var cardClass = config.className;
        if (resource === 'announcements') cardClass += ' card-announcement' + (idx === 0 ? ' is-featured' : '');
        if (resource === 'achievements') cardClass += ' card-achievement';
        if (resource === 'events') cardClass += ' card-event';

        var card = element('article', cardClass);
        if (row.image_url) {
          var media = element('div', 'card-media');
          media.appendChild(picture(row.image_url, row[config.title] || '', 'card-image'));
          card.appendChild(media);
        }

        var body = element('div', config.className + '-body');
        var dateText = row[config.date] ? readableDate(row[config.date]) : '';
        var facts = [dateText, row.location].filter(Boolean).join(', ');

        if (resource === 'announcements') {
          var aHead = element('div', 'card-head');
          aHead.appendChild(iconNode('announce', 'card-badge-icon is-teal'));
          if (idx === 0) aHead.appendChild(element('span', 'latest-pill', 'Latest'));
          else if (dateText) aHead.appendChild(element('span', 'meta-date mono', dateText));
          body.appendChild(aHead);
        } else if (resource === 'achievements') {
          var cHead = element('div', 'card-head');
          cHead.appendChild(iconNode('award', 'card-badge-icon is-gold'));
          if (dateText) cHead.appendChild(element('span', 'meta-date mono', dateText));
          body.appendChild(cHead);
        } else if (resource === 'events') {
          var soon = countdown(row.event_date);
          if (soon) body.appendChild(element('span', 'soon', soon));
        }

        body.appendChild(element('h3', '', row[config.title] || ''));
        body.appendChild(element('p', 'card-text', row[config.body] || ''));
        if (row.members) body.appendChild(element('p', 'project-members', 'Built by ' + row.members));

        if (resource === 'events' && (dateText || row.location)) {
          var meta = element('div', 'when');
          if (dateText) {
            var dItem = element('span', 'meta-item');
            dItem.append(iconNode('calendar', 'meta-icon'), element('span', '', dateText));
            meta.appendChild(dItem);
          }
          if (row.location) {
            var lItem = element('span', 'meta-item');
            lItem.append(iconNode('pin', 'meta-icon'), element('span', '', row.location));
            meta.appendChild(lItem);
          }
          body.appendChild(meta);
        } else if (facts && resource !== 'achievements' && !(resource === 'announcements' && idx > 0)) {
          var when = element('div', 'when');
          when.append(iconNode('calendar', 'meta-icon'), element('span', '', facts));
          body.appendChild(when);
        }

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
