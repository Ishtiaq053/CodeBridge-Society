import { POSITIONS } from '/js/positions.mjs';

(function () {
  var UNAUTHORIZED = 'Unauthorized. These details do not give access to the admin portal.';
  var MAX_PICTURE_SIDE = 1200;
  var config = window.CODEBRIDGE_CONFIG || {};
  var loginPanel = document.getElementById('loginPanel');
  var dashboard = document.getElementById('dashboard');
  var loginNotice = document.getElementById('loginNotice');
  var notice = document.getElementById('notice');
  var signOut = document.getElementById('signOut');
  var workspace = document.getElementById('workspace');
  var tabs = document.getElementById('tabs');
  var codeForm = document.getElementById('codeForm');
  var loginForm = document.getElementById('loginForm');
  var securityAlert = document.getElementById('securityAlert');
  var supa;
  var account = null;
  var accountsPage = 1;
  var current = 'overview';
  var applicationSearch = '';
  var noticeTimer = 0;
  var editing = null;
  var applicationFilter = 'all';
  var items = {};
  var sections = [
    ['overview', 'Overview'], ['applications', 'Applications'], ['announcements', 'Announcements'], ['events', 'Events'], ['achievements', 'Achievements'], ['projects', 'Projects'], ['members', 'Core members'], ['accounts', 'Accounts & security']
  ];
  // Each field: name, label, input type, required, extra settings.
  var schema = {
    announcements: { title: 'Announcements', one: 'announcement', fields: [['title','Title','text',true],['body','Announcement','textarea',true],['published_on','Publish date','date',false],['published','Visible on site','checkbox',false]] },
    events: { title: 'Events & seminars', one: 'event', note: 'The latest event date is shown first.', fields: [['title','Event name','text',true],['description','Description','textarea',true],['event_date','Event date','date',true],['location','Location','text',false],['image','Event picture','image',false],['published','Visible on site','checkbox',false]] },
    achievements: { title: 'Achievements', one: 'achievement', fields: [['title','Achievement','text',true],['description','Description','textarea',true],['achieved_on','Date achieved','date',false]] },
    projects: { title: 'Completed projects', one: 'project', note: 'Projects are arranged by completion date, oldest first.', fields: [['title','Project title','text',true],['description','Description','textarea',true],['members','Member names','text',false,{ max: 500 }],['project_url','Project link (HTTPS)','url',false,{ max: 500 }],['completed_on','Completion date','date',true,{ past: true }],['image','Project picture','image',false]] },
    members: { title: 'Core members', one: 'member', note: 'Members are arranged by position, President first. Within a position, the earliest year joined comes first.', fields: [['full_name','Full name','text',true,{ max: 120 }],['role','Position','select',true,{ options: POSITIONS }],['bio','Short biography','textarea',false,{ max: 2000 }],['joined_year','Year joined','number',false],['image','Profile picture','image',false,{ round: true }]] }
  };

  function message(target, text, isError) {
    target.textContent = text;
    target.classList.toggle('hidden', !text);
    target.classList.toggle('error', Boolean(isError));
    if (target === notice) {
      clearTimeout(noticeTimer);
      if (text && !isError) noticeTimer = setTimeout(function () { message(notice, ''); }, 5000);
    }
  }
  function node(tag, text, className) {
    var value = document.createElement(tag);
    if (text !== undefined && text !== null) value.textContent = text;
    if (className) value.className = className;
    return value;
  }
  function button(text, className, action) {
    var value = node('button', text, 'button ' + (className || ''));
    value.type = 'button'; value.addEventListener('click', action); return value;
  }
  async function token() {
    var result = await supa.auth.getSession();
    return result.data.session && result.data.session.access_token;
  }
  async function request(resource, options) {
    options = options || {};
    var accessToken = await token();
    var query = '/api/admin?resource=' + encodeURIComponent(resource) + '&all=true';
    if (options.page) query += '&page=' + options.page;
    if (options.id) query += '&id=' + encodeURIComponent(options.id);
    var response = await fetch(query, {
      method: options.method || 'GET',
      headers: { authorization: 'Bearer ' + accessToken, ...(options.body ? { 'content-type': 'application/json' } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    var result = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var error = new Error(result.message || 'Dashboard request failed.');
      error.status = response.status;
      error.code = result.code;
      throw error;
    }
    return result;
  }
  function accessErrorMessage(error) {
    if (error.status === 401) return UNAUTHORIZED;
    if (error.status === 503) return 'The administrator service is temporarily unavailable. Please try again later.';
    return 'The administrator service could not be reached. Please try again later.';
  }
  function setView(isLoggedIn) {
    loginPanel.classList.toggle('hidden', isLoggedIn);
    dashboard.classList.toggle('hidden', !isLoggedIn);
    signOut.classList.toggle('hidden', !isLoggedIn);
    showCodeForm(false);
  }
  function showCodeForm(show) {
    codeForm.classList.toggle('hidden', !show);
    loginForm.classList.toggle('hidden', show);
    codeForm.reset();
    if (show) document.getElementById('loginCode').focus();
  }
  function today() {
    var now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  // Every picture is resized and re-encoded, which also strips location data from phone photos.
  async function pictureToJpeg(file) {
    var bitmap;
    try { bitmap = await createImageBitmap(file); }
    catch (_) { throw new Error('This picture could not be opened. Use a JPG, PNG or WebP file.'); }
    var scale = Math.min(1, MAX_PICTURE_SIDE / Math.max(bitmap.width, bitmap.height));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    var context = canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', .85);
  }
  function createPictureField(field, wrapper) {
    var round = field[4] && field[4].round;
    var state = { path: (editing && editing.image_path) || '', picture: '' };
    var preview = node('img', null, 'picture-preview' + (round ? ' round' : '')); preview.alt = 'Picture preview';
    var input = document.createElement('input'); input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.id = 'field-image';
    var remove = button('Remove picture', 'secondary', function () { state.path = ''; state.picture = ''; input.value = ''; show(''); });
    var label = node('label', field[1]); label.htmlFor = input.id;
    function show(source) { preview.classList.toggle('hidden', !source); remove.classList.toggle('hidden', !source); if (source) preview.src = source; else preview.removeAttribute('src'); }
    input.addEventListener('change', async function () {
      if (!input.files[0]) return;
      try { state.picture = await pictureToJpeg(input.files[0]); show(state.picture); message(notice, ''); }
      catch (error) { input.value = ''; message(notice, error.message, true); }
    });
    var row = node('div', null, 'picture-row'); row.append(preview, input, remove);
    wrapper.append(label, row, node('small', round ? 'Shown as a circle. A square photo with the face in the centre works best.' : 'JPG, PNG or WebP. Wide pictures work best.', 'muted'));
    show((editing && editing.image_url) || '');
    return async function () {
      if (!state.picture) return state.path;
      var saved = await request('images', { method: 'POST', body: { data: state.picture.split(',')[1] } });
      state.path = saved.image_path; state.picture = '';
      return state.path;
    };
  }
  function renderTabs() {
    tabs.replaceChildren();
    sections.forEach(function (section) {
      var tab = node('button', section[1], 'tab');
      tab.type = 'button'; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', String(current === section[0]));
      tab.addEventListener('click', function () { current = section[0]; editing = null; render(); });
      tabs.appendChild(tab);
    });
  }
  function createForm(resource) {
    var def = schema[resource], form = node('form', null, 'panel'), record = editing, savePicture;
    var heading = node('h2', (record ? 'Edit ' : 'Add ') + def.one); form.appendChild(heading);
    var grid = node('div', null, 'form-grid');
    def.fields.forEach(function (field) {
      var wrapper = node('div', null, 'field' + (field[2] === 'textarea' ? ' wide' : ''));
      var label = node('label', field[1]);
      var extra = field[4] || {};
      if (field[2] === 'image') {
        wrapper.classList.add('wide'); savePicture = createPictureField(field, wrapper);
      } else if (field[2] === 'select') {
        var select = document.createElement('select'); select.name = field[0]; select.required = field[3]; select.id = 'field-' + field[0]; label.htmlFor = select.id;
        var placeholder = node('option', 'Choose a position'); placeholder.value = ''; select.appendChild(placeholder);
        extra.options.forEach(function (option) { var choice = node('option', option); choice.value = option; select.appendChild(choice); });
        select.value = editing && extra.options.includes(editing[field[0]]) ? editing[field[0]] : '';
        wrapper.append(label, select);
      } else if (field[2] === 'checkbox') {
        var input = document.createElement('input'); input.type = 'checkbox'; input.name = field[0]; input.checked = editing ? Boolean(editing[field[0]]) : true;
        label.appendChild(input); wrapper.appendChild(label);
      } else {
        var input = document.createElement(field[2] === 'textarea' ? 'textarea' : 'input');
        if (field[2] !== 'textarea') input.type = field[2];
        input.name = field[0]; input.required = field[3]; 
        if (field[2] === 'textarea' || field[2] === 'text' || field[2] === 'url') input.maxLength = extra.max || (field[2] === 'textarea' ? 5000 : 160);
        if (field[2] === 'number') { input.min = 2000; input.max = new Date().getFullYear(); }
        if (extra.past) input.max = today();
        if (editing && editing[field[0]] != null) input.value = editing[field[0]];
        label.htmlFor = 'field-' + field[0]; input.id = label.htmlFor;
        wrapper.append(label, input);
      }
      grid.appendChild(wrapper);
    });
    form.appendChild(grid);
    var actions = node('div', null, 'toolbar');
    var save = node('button', editing ? 'Save changes' : 'Add item', 'button'); save.type = 'submit'; actions.appendChild(save);
    if (editing) actions.appendChild(button('Cancel edit', 'secondary', function () { editing = null; render(); }));
    form.appendChild(actions);
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var data = {};
      def.fields.forEach(function (field) {
        if (field[2] === 'image') return;
        var input = form.elements[field[0]];
        if (field[2] === 'checkbox') data[field[0]] = input.checked;
        else if (field[2] === 'number') data[field[0]] = input.value ? Number(input.value) : null;
        else if (field[2] === 'date') data[field[0]] = input.value || null;
        else data[field[0]] = input.value.trim();
      });
      save.disabled = true;
      try {
        if (savePicture) data.image_path = await savePicture();
        await request(resource, { method: record ? 'PATCH' : 'POST', id: record && record.id, body: data });
        editing = null; message(notice, 'Saved successfully.'); await render();
      } catch (error) { message(notice, error.message, true); }
      finally { save.disabled = false; }
    });
    return form;
  }
  async function renderContent(resource) {
    const def = schema[resource];
    const panel = node('section', null, 'panel');
    panel.appendChild(node('h2', def.title));
    panel.appendChild(node('p', 'Changes are stored in the CodeBridge database and shown on the public site. ' + (def.note || ''), 'muted'));
    panel.appendChild(createForm(resource));
    const list = node('div', null, 'table-wrap');
    (items[resource] || []).forEach(function (item) {
      var row = node('div', null, 'toolbar'); row.style.cssText = 'justify-content:space-between;padding:14px 0;border-bottom:1px solid #e1e7ef';
      var text = node('div', null, 'item-text'); text.append(node('strong', item.title || item.full_name), node('div', item.role || item.description || item.body || '', 'muted'));
      var shownDate = item.completed_on || item.event_date || item.joined_year;
      if (shownDate || item.published === false) text.append(node('small', [shownDate, item.published === false ? 'Hidden from site' : ''].filter(Boolean).join(' · '), 'code'));
      var summary = node('div', null, 'item-summary');
      if (item.image_url) { var thumb = node('img', null, 'item-thumb' + (resource === 'members' ? ' round' : '')); thumb.src = item.image_url; thumb.alt = ''; summary.append(thumb); }
      summary.append(text);
      var actions = node('div', null, 'tools');
      actions.appendChild(button('Edit', 'secondary', function () { editing = item; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
      actions.appendChild(button('Delete', 'danger', async function () {
        if (!window.confirm('Delete this item permanently?')) return;
        try { await request(resource, { method: 'DELETE', id: item.id }); message(notice, 'Item deleted.'); await render(); }
        catch (error) { message(notice, error.message, true); }
      }));
      row.append(summary, actions); list.appendChild(row);
    });
    if (!(items[resource] || []).length) list.appendChild(node('p', 'No items added yet.', 'empty'));
    panel.appendChild(list); workspace.replaceChildren(panel);
  }
  function openTab(name) { current = name; editing = null; render(); }
  function readableDate(value) { return new Date(value + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function renderOverview() {
    var data = items.overview, applications = data.applications;
    var waiting = applications.filter(function (item) { return (item.status || 'new') === 'new'; }).length;
    var upcoming = data.events.filter(function (item) { return item.event_date >= today(); }).sort(function (a, b) { return a.event_date.localeCompare(b.event_date); });
    var grid = node('div', null, 'overview');

    var inbox = node('section', null, 'panel');
    inbox.append(node('h2', 'Applications to review'), node('strong', String(waiting), 'big'), node('span', applications.length + ' received in total', 'muted'), node('br'));
    inbox.append(button(waiting ? 'Review new applications' : 'See all applications', '', function () { applicationFilter = waiting ? 'new' : 'all'; openTab('applications'); }));

    var next = node('section', null, 'panel');
    next.append(node('h2', 'Next event'));
    if (upcoming.length) next.append(node('strong', upcoming[0].title, 'item-text'), node('p', [readableDate(upcoming[0].event_date), upcoming[0].location, upcoming[0].published ? '' : 'hidden from site'].filter(Boolean).join(', '), 'muted'), button('Manage events', 'secondary', function () { openTab('events'); }));
    else next.append(node('p', 'No upcoming events. Add one so students know what is next.', 'muted'), button('Add an event', '', function () { openTab('events'); }));

    var areas = node('section', null, 'panel');
    areas.append(node('h2', 'Applications by area'));
    var totals = {};
    applications.forEach(function (item) { totals[item.interest] = (totals[item.interest] || 0) + 1; });
    var ranked = Object.keys(totals).sort(function (a, b) { return totals[b] - totals[a]; });
    if (ranked.length) {
      var bars = node('dl', null, 'bars');
      ranked.forEach(function (name) {
        var track = node('dd', null, 'track'), bar = node('i'); bar.style.width = totals[name] / totals[ranked[0]] * 100 + '%';
        track.setAttribute('aria-hidden', 'true'); track.title = name + ': ' + totals[name] + ' of ' + applications.length; track.append(bar);
        bars.append(node('dt', name), track, node('dd', String(totals[name]), 'value'));
      });
      areas.append(bars);
    } else areas.append(node('p', 'This fills in when the first application arrives.', 'muted'));

    var content = node('section', null, 'panel');
    content.append(node('h2', 'On the site'));
    var counts = node('div', null, 'counts');
    ['announcements', 'events', 'achievements', 'projects', 'members'].forEach(function (name) {
      var row = node('button', schema[name].title); row.type = 'button';
      row.append(node('strong', String(data[name].filter(function (item) { return item.published !== false; }).length)));
      row.addEventListener('click', function () { openTab(name); });
      counts.append(row);
    });
    content.append(counts);
    grid.append(inbox, next, areas, content);
    workspace.replaceChildren(grid);
  }
  async function loadOverview() {
    var names = ['applications', 'announcements', 'events', 'achievements', 'projects', 'members'];
    var results = await Promise.all(names.map(function (name) { return request(name); }));
    return Object.fromEntries(names.map(function (name, index) { return [name, results[index]]; }));
  }
  // A leading =, +, - or @ would run as a formula when a spreadsheet opens the file.
  function csvCell(value) {
    var text = String(value == null ? '' : value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function downloadApplications(rows) {
    var columns = [['Submitted', 'created_at'], ['Status', 'status'], ['Name', 'full_name'], ['Email', 'email'], ['Class', 'class_grade'], ['WhatsApp', 'whatsapp'], ['Area', 'interest'], ['Skills and experience', 'suitability'], ['Reason for applying', 'leadership']];
    var lines = [columns.map(function (column) { return csvCell(column[0]); })].concat(rows.map(function (row) { return columns.map(function (column) { return csvCell(row[column[1]]); }); }));
    var link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map(function (line) { return line.join(','); }).join('\r\n')], { type: 'text/csv' }));
    link.download = 'codebridge-applications-' + today() + '.csv';
    link.click();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    message(notice, rows.length + ' application(s) downloaded. The file holds private details, so store it safely.');
  }
  async function renderApplications() {
    var panel = node('section', null, 'panel application');
    panel.append(node('h2', 'Applications'), node('p', 'Private application details are visible only to administrators.', 'muted'));
    var rows = items.applications || [];
    var statusOptions = [['all', 'All'], ['new', 'New'], ['reviewing', 'Reviewing'], ['accepted', 'Accepted'], ['declined', 'Declined']];
    var statusLabels = { new: 'New', reviewing: 'Reviewing', accepted: 'Accepted', declined: 'Declined' };
    var visibleRows = applicationFilter === 'all' ? rows : rows.filter(function (item) { return (item.status || 'new') === applicationFilter; });
    var filters = node('div', null, 'application-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Filter applications by review status');
    filters.setAttribute('aria-live', 'polite');
    statusOptions.forEach(function (option) {
      var count = option[0] === 'all' ? rows.length : rows.filter(function (item) { return (item.status || 'new') === option[0]; }).length;
      var filterButton = button(option[1] + ' (' + count + ')', 'application-filter', function () {
        applicationFilter = option[0];
        renderApplications();
      });
      filterButton.setAttribute('aria-pressed', String(applicationFilter === option[0]));
      filters.appendChild(filterButton);
    });
    panel.appendChild(filters);
    var toolbar = node('div', null, 'toolbar');
    toolbar.style.cssText = 'justify-content:space-between;margin:18px 0';
    var shown = node('span', '', 'muted'); shown.setAttribute('role', 'status');
    var search = node('input', null, 'search'); search.type = 'search'; search.placeholder = 'Search name, email, class or answers'; search.setAttribute('aria-label', 'Search applications'); search.value = applicationSearch;
    var cards = [], noMatch = node('p', 'No applications match this search.', 'empty hidden');
    function matching() {
      var wanted = applicationSearch.trim().toLowerCase();
      return visibleRows.filter(function (item) { return !wanted || [item.full_name, item.email, item.class_grade, item.whatsapp, item.interest, item.suitability, item.leadership].join(' ').toLowerCase().includes(wanted); });
    }
    function applySearch() {
      var found = matching();
      cards.forEach(function (card) { card.element.classList.toggle('hidden', !found.includes(card.item)); });
      noMatch.classList.toggle('hidden', Boolean(found.length) || !visibleRows.length);
      shown.textContent = found.length + ' shown of ' + rows.length;
      download.disabled = !found.length;
    }
    search.addEventListener('input', function () { applicationSearch = search.value; applySearch(); });
    var download = button('Download CSV', 'secondary', function () { downloadApplications(matching()); });
    toolbar.append(search, shown, download);
    toolbar.appendChild(button('Refresh applications', 'secondary', function () { render(); }));
    panel.appendChild(toolbar);
    if (!rows.length) panel.appendChild(node('p', 'No applications have been submitted yet.', 'empty'));
    else if (!visibleRows.length) panel.appendChild(node('p', 'No applications match this status.', 'empty'));
    visibleRows.forEach(function (item) {
      var status = item.status || 'new';
      var details = document.createElement('details');
      var summary = node('summary', item.full_name + ' · ' + item.interest + ' · ' + new Date(item.created_at).toLocaleString());
      summary.appendChild(node('span', statusLabels[status] || statusLabels.new, 'applicant-status'));
      details.appendChild(summary);
      var table = document.createElement('table'); table.innerHTML = '<tbody></tbody>';
      var tbody = table.querySelector('tbody');
      [['Email',item.email],['Class / grade',item.class_grade],['WhatsApp',item.whatsapp],['Area of interest',item.interest],['Skills and experience',item.suitability],['Reason for applying',item.leadership]].forEach(function (pair) {
        var tr = document.createElement('tr'); tr.append(node('th', pair[0]), node('td', pair[1] || '')); tbody.appendChild(tr);
      });
      details.appendChild(table);
      var controls = node('div', null, 'toolbar'); controls.style.marginTop = '12px';
      var select = document.createElement('select'); select.setAttribute('aria-label', 'Application review status');
      statusOptions.slice(1).forEach(function (option) { var opt = node('option', option[1]); opt.value = option[0]; opt.selected = status === option[0]; select.appendChild(opt); });
      var save = button('Update status', '', async function () {
        save.disabled = true;
        try { await request('applications', { method: 'PATCH', id: item.id, body: { status: select.value } }); await render(); message(notice, 'Application status updated to ' + statusLabels[select.value] + '.'); }
        catch (error) { message(notice, error.message, true); }
        finally { save.disabled = false; }
      });
      controls.append(node('span', 'Status: ' + (statusLabels[status] || statusLabels.new), 'status'), select, save); details.appendChild(controls); panel.appendChild(details); cards.push({ item: item, element: details });
    });
    panel.appendChild(noMatch); applySearch();
    workspace.replaceChildren(panel);
  }
  function accountDate(value) { return value ? new Date(value).toLocaleString() : 'never'; }
  function showSecurityAlert(result) {
    var unexpected = result.accounts.filter(function (item) { return !item.admin; });
    securityAlert.replaceChildren();
    securityAlert.classList.toggle('hidden', !unexpected.length && !result.signups_open);
    if (result.signups_open) securityAlert.append(node('p', 'Public sign-ups are ON, so anyone can create an account. In Supabase, open Authentication → Sign In / Providers and turn off "Allow new users to sign up".'));
    if (unexpected.length) {
      var newest = unexpected[0];
      securityAlert.append(node('p', unexpected.length + (result.more ? '+' : '') + ' account(s) without admin access have been created. Newest: ' + newest.email + ', ' + accountDate(newest.created_at) + '.'));
      if (current !== 'accounts') securityAlert.append(button('Review accounts', 'secondary', function () { current = 'accounts'; editing = null; accountsPage = 1; render(); }));
    }
  }
  async function refreshSecurityAlert() {
    try { showSecurityAlert(await request('accounts')); }
    catch (_) {
      securityAlert.classList.remove('hidden');
      securityAlert.replaceChildren(node('p', 'New accounts could not be checked right now.'));
    }
  }
  function renderTwoFactor() {
    var box = node('section', null, 'panel');
    box.append(node('h2', 'Two-factor sign-in'));
    if (account.two_factor) {
      box.append(node('p', 'On for ' + account.email + '. A code from your authenticator app is required at every sign-in.', 'muted'));
      box.append(button('Turn off', 'danger', async function () {
        if (!window.confirm('Turn off two-factor sign-in for this account?')) return;
        try {
          var factors = await supa.auth.mfa.listFactors();
          if (factors.error) throw factors.error;
          for (var factor of factors.data.totp) { var removed = await supa.auth.mfa.unenroll({ factorId: factor.id }); if (removed.error) throw removed.error; }
          await supa.auth.refreshSession();
          account = await request('session'); message(notice, 'Two-factor sign-in is off.'); await render();
        } catch (_) { message(notice, 'Two-factor sign-in could not be turned off. Sign in again and retry.', true); }
      }));
      return box;
    }
    box.append(node('p', 'Off. Turn it on so that a stolen password is not enough to open this portal. You need an authenticator app such as Google Authenticator.', 'muted'));
    var start = button('Set up two-factor', '', async function () {
      start.disabled = true;
      try {
        // Clear attempts that were started but never finished.
        var existing = await supa.auth.mfa.listFactors();
        if (existing.error) throw existing.error;
        for (var factor of existing.data.all) if (factor.status !== 'verified') await supa.auth.mfa.unenroll({ factorId: factor.id });
        var enrolled = await supa.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'CodeBridge admin', issuer: 'CodeBridge' });
        if (enrolled.error) throw enrolled.error;
        var form = node('form'); var qr = node('img', null, 'qr'); qr.src = enrolled.data.totp.qr_code; qr.alt = 'Two-factor QR code';
        var field = node('div', null, 'field'); var label = node('label', '6-digit code'); label.htmlFor = 'enrollCode';
        var input = document.createElement('input'); input.id = 'enrollCode'; input.inputMode = 'numeric'; input.autocomplete = 'one-time-code'; input.pattern = '[0-9]{6}'; input.maxLength = 6; input.required = true;
        field.append(label, input);
        var confirm = node('button', 'Turn on', 'button'); confirm.type = 'submit';
        var secret = node('p', 'Cannot scan? Enter this key in the app: ', 'muted'); secret.append(node('small', enrolled.data.totp.secret, 'code'));
        form.append(node('p', '1. Scan this code with your authenticator app. 2. Type the 6-digit code it shows.'), qr, secret, field, confirm);
        form.addEventListener('submit', async function (event) {
          event.preventDefault(); confirm.disabled = true;
          var verified = await supa.auth.mfa.challengeAndVerify({ factorId: enrolled.data.id, code: input.value });
          confirm.disabled = false;
          if (verified.error) { message(notice, 'That code did not work. Enter the newest code from your app.', true); return; }
          try { account = await request('session'); message(notice, 'Two-factor sign-in is on.'); await render(); }
          catch (error) { message(notice, error.message, true); }
        });
        start.replaceWith(form); input.focus();
      } catch (_) { start.disabled = false; message(notice, 'Two-factor setup could not start. Please try again.', true); }
    });
    box.append(start);
    return box;
  }
  function renderAccounts() {
    var result = items.accounts;
    var panel = node('section', null, 'panel');
    panel.append(node('h2', 'Accounts'), node('p', 'Everyone who has an account in the CodeBridge database, newest first. Only accounts marked Admin can open this portal.', 'muted'));
    var list = node('div', null, 'table-wrap');
    result.accounts.forEach(function (item) {
      var row = node('div', null, 'toolbar'); row.style.cssText = 'justify-content:space-between;padding:14px 0;border-bottom:1px solid #e1e7ef';
      var text = node('div', null, 'item-text');
      text.append(node('strong', item.email || 'No email'), node('div', 'Created ' + accountDate(item.created_at) + ' · Last sign-in ' + accountDate(item.last_sign_in_at) + (item.confirmed ? '' : ' · Email not confirmed'), 'muted'));
      var tools = node('div', null, 'tools');
      tools.append(node('span', item.admin ? 'Admin' + (item.two_factor ? ' · 2FA on' : ' · 2FA off') : 'No access', 'status'));
      if (!item.admin) tools.append(button('Remove', 'danger', async function () {
        if (!window.confirm('Permanently remove the account ' + item.email + '?')) return;
        try { await request('accounts', { method: 'DELETE', id: item.id }); message(notice, 'Account removed.'); await render(); }
        catch (error) { message(notice, error.message, true); }
      }));
      row.append(text, tools); list.append(row);
    });
    if (!result.accounts.length) list.append(node('p', 'No accounts on this page.', 'empty'));
    panel.append(list);
    if (result.page > 1 || result.more) {
      var pages = node('div', null, 'toolbar'); pages.style.marginTop = '14px';
      var previous = button('Previous', 'secondary', function () { accountsPage -= 1; render(); }); previous.disabled = result.page <= 1;
      var next = button('Next', 'secondary', function () { accountsPage += 1; render(); }); next.disabled = !result.more;
      pages.append(previous, node('span', 'Page ' + result.page, 'muted'), next); panel.append(pages);
    }
    workspace.replaceChildren(renderTwoFactor(), panel);
    if (result.page === 1) showSecurityAlert(result);
  }
  async function render() {
    var resource = current;
    renderTabs();
    try {
      var result = resource === 'overview' ? await loadOverview() : await request(resource, resource === 'accounts' ? { page: accountsPage } : {});
      if (resource !== current) return; // Another tab was opened while this one loaded.
      items[resource] = result;
      if (resource === 'overview') renderOverview(); else if (resource === 'applications') await renderApplications(); else if (resource === 'accounts') renderAccounts(); else await renderContent(resource);
    } catch (error) { message(notice, error.message, true); }
  }
  async function openDashboard() {
    try {
      account = await request('session');
      message(loginNotice, ''); message(notice, ''); setView(true);
      await Promise.all([render(), refreshSecurityAlert()]);
    } catch (error) {
      setView(false);
      if (error.code === 'two_factor_required') { message(loginNotice, ''); showCodeForm(true); return; }
      if (error.status === 401) await supa.auth.signOut();
      message(loginNotice, accessErrorMessage(error), true);
    }
  }
  async function signInWithExistingSession() {
    const result = await supa.auth.getSession();
    if (result.data.session) await openDashboard();
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase) {
    message(loginNotice, 'Admin sign-in is not configured yet. Complete the Supabase setup in the deployment guide.', true);
  } else {
    supa = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    signInWithExistingSession();
  }
  loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!supa) return;
    message(loginNotice, 'Signing in...');
    const result = await supa.auth.signInWithPassword({ email: document.getElementById('loginEmail').value.trim(), password: document.getElementById('loginPassword').value });
    document.getElementById('loginPassword').value = '';
    // The same text as for a valid account without access, so neither case can be told apart.
    if (result.error) { message(loginNotice, result.error.status >= 400 && result.error.status < 500 ? UNAUTHORIZED : accessErrorMessage(result.error), true); return; }
    await openDashboard();
  });
  codeForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    message(loginNotice, 'Checking code...');
    const factors = await supa.auth.mfa.listFactors();
    const factor = factors.data && factors.data.totp[0];
    const result = factor ? await supa.auth.mfa.challengeAndVerify({ factorId: factor.id, code: document.getElementById('loginCode').value }) : factors;
    if (!factor || result.error) { codeForm.reset(); message(loginNotice, 'That code did not work. Enter the newest code from your app.', true); return; }
    await openDashboard();
  });
  async function leave() {
    if (supa) await supa.auth.signOut();
    account = null; items = {}; editing = null; current = 'overview'; applicationFilter = 'all'; applicationSearch = ''; accountsPage = 1;
    message(notice, ''); message(loginNotice, ''); securityAlert.replaceChildren(); securityAlert.classList.add('hidden');
    setView(false); workspace.replaceChildren();
  }
  signOut.addEventListener('click', leave);
  document.getElementById('cancelCode').addEventListener('click', leave);
})();
