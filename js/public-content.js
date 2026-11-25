(function () {
  var config = window.CODEBRIDGE_CONFIG || {};
  if (!config.supabaseUrl || !config.supabaseAnonKey) return;
  var api = '/api/admin?resource=';
  var cards = {
    projects: { target: 'projGrid', title: 'title', body: 'description', date: 'completed_on', className: 'pcard' },
    members: { target: 'memberGrid', title: 'full_name', body: 'role', date: 'joined_year', className: 'mcard' },
    announcements: { target: 'announcementGrid', title: 'title', body: 'body', date: 'published_on', className: 'ecard' },
    achievements: { target: 'achievementGrid', title: 'title', body: 'description', date: 'achieved_on', className: 'ecard' }
  };
  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  Object.keys(cards).forEach(async function (resource) {
    try {
      var response = await fetch(api + resource);
      if (!response.ok) return;
      var rows = await response.json();
      var config = cards[resource], grid = document.getElementById(config.target);
      if (!grid) return;
      grid.replaceChildren();
      if (!rows.length) { grid.appendChild(element('p', 'content-empty', 'No ' + resource + ' to display yet.')); return; }
      rows.forEach(function (row) {
        var card = element('article', config.className), body = element('div', config.className + '-body');
        body.appendChild(element('h3', '', row[config.title] || ''));
        body.appendChild(element('p', '', row[config.body] || ''));
        if (resource === 'projects' && row.members) body.appendChild(element('p', '', 'Built by ' + row.members));
        if (resource === 'projects' && row.project_url) {
          var link = element('a', '', 'View project'); link.href = row.project_url; link.target = '_blank'; link.rel = 'noopener noreferrer'; body.appendChild(link);
        }
        if (row[config.date]) body.appendChild(element('small', 'mono', String(row[config.date])));
        card.appendChild(body); grid.appendChild(card);
      });
    } catch (_) { /* Keep the public page usable if content service is offline. */ }
  });
})();
