(function () {
  var config = window.CODEBRIDGE_CONFIG || {};
  var loginPanel = document.getElementById('loginPanel');
  var dashboard = document.getElementById('dashboard');
  var loginNotice = document.getElementById('loginNotice');
  var notice = document.getElementById('notice');
  var signOut = document.getElementById('signOut');
  var workspace = document.getElementById('workspace');
  var tabs = document.getElementById('tabs');
  var supa;
  var current = 'applications';
  var editing = null;
  var applicationFilter = 'all';
  var items = {};
  var sections = [
    ['applications', 'Applications'], ['announcements', 'Announcements'], ['achievements', 'Achievements'], ['projects', 'Projects'], ['members', 'Core members']
  ];
  var schema = {
    announcements: { title: 'Announcements', fields: [['title','Title','text',true],['body','Announcement','textarea',true],['published_on','Publish date','date',false],['published','Visible on site','checkbox',false]] },
    achievements: { title: 'Achievements', fields: [['title','Achievement','text',true],['description','Description','textarea',true],['achieved_on','Date achieved','date',false]] },
    projects: { title: 'Completed projects', fields: [['title','Project title','text',true],['description','Description','textarea',true],['members','Member names','text',false],['project_url','Project link (HTTPS)','url',false],['completed_on','Completion date','date',false]] },
    members: { title: 'Core members', fields: [['full_name','Full name','text',true],['role','Role','text',true],['bio','Short biography','textarea',false],['joined_year','Year joined','number',false]] }
  };

  function message(target, text, isError) {
    target.textContent = text;
    target.classList.toggle('hidden', !text);
    target.classList.toggle('error', Boolean(isError));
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
      throw error;
    }
    return result;
  }
  function accessErrorMessage(error) {
    if (error.status === 401) return 'Supabase accepted the sign-in, but this account is not assigned the CodeBridge admin role. Set app_metadata.role to admin for this user, then sign in again.';
    if (error.status === 503) return 'Admin backend setup is incomplete. In Netlify, make the public Supabase URL and key available to Functions, add SUPABASE_SECRET_KEY, then redeploy.';
    return 'The admin endpoint could not be reached. Check the Netlify Functions deployment and the /api/admin route.';
  }
  function setView(isLoggedIn) {
    loginPanel.classList.toggle('hidden', isLoggedIn);
    dashboard.classList.toggle('hidden', !isLoggedIn);
    signOut.classList.toggle('hidden', !isLoggedIn);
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
    var def = schema[resource], form = node('form', null, 'panel');
    form.innerHTML = '';
    var heading = node('h2', editing ? 'Edit ' + def.title.toLowerCase() : 'Add ' + def.title.toLowerCase()); form.appendChild(heading);
    var grid = node('div', null, 'form-grid');
    def.fields.forEach(function (field) {
      var wrapper = node('div', null, 'field' + (field[2] === 'textarea' ? ' wide' : ''));
      var label = node('label', field[1]);
      if (field[2] === 'checkbox') {
        var input = document.createElement('input'); input.type = 'checkbox'; input.name = field[0]; input.checked = editing ? Boolean(editing[field[0]]) : true;
        label.appendChild(input); wrapper.appendChild(label);
      } else {
        var input = document.createElement(field[2] === 'textarea' ? 'textarea' : 'input');
        if (field[2] !== 'textarea') input.type = field[2];
        input.name = field[0]; input.required = field[3]; input.maxLength = field[0] === 'description' || field[0] === 'body' ? 5000 : 500;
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
        var input = form.elements[field[0]];
        if (field[2] === 'checkbox') data[field[0]] = input.checked;
        else if (field[2] === 'number') data[field[0]] = input.value ? Number(input.value) : null;
        else if (field[2] === 'date') data[field[0]] = input.value || null;
        else data[field[0]] = input.value.trim();
      });
      save.disabled = true;
      try {
        await request(resource, { method: editing ? 'PATCH' : 'POST', id: editing && editing.id, body: data });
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
    panel.appendChild(node('p', 'Changes are stored in the CodeBridge database and shown on the public site.', 'muted'));
    panel.appendChild(createForm(resource));
    const list = node('div', null, 'table-wrap');
    (items[resource] || []).forEach(function (item) {
      var row = node('div', null, 'toolbar'); row.style.cssText = 'justify-content:space-between;padding:14px 0;border-bottom:1px solid #e1e7ef';
      var text = node('div'); text.append(node('strong', item.title || item.full_name), node('div', item.role || item.description || item.body || '', 'muted'));
      var actions = node('div', null, 'tools');
      actions.appendChild(button('Edit', 'secondary', function () { editing = item; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
      actions.appendChild(button('Delete', 'danger', async function () {
        if (!window.confirm('Delete this item permanently?')) return;
        try { await request(resource, { method: 'DELETE', id: item.id }); message(notice, 'Item deleted.'); await render(); }
        catch (error) { message(notice, error.message, true); }
      }));
      row.append(text, actions); list.appendChild(row);
    });
    if (!(items[resource] || []).length) list.appendChild(node('p', 'No items added yet.', 'empty'));
    panel.appendChild(list); workspace.replaceChildren(panel);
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
    toolbar.appendChild(node('span', visibleRows.length + ' shown · ' + rows.length + ' total', 'muted'));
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
      controls.append(node('span', 'Status: ' + (statusLabels[status] || statusLabels.new), 'status'), select, save); details.appendChild(controls); panel.appendChild(details);
    });
    workspace.replaceChildren(panel);
  }
  async function render() {
    renderTabs();
    try {
      items[current] = await request(current);
      if (current === 'applications') await renderApplications(); else await renderContent(current);
    } catch (error) { message(notice, error.message, true); }
  }
  async function signInWithExistingSession() {
    const result = await supa.auth.getSession();
    if (!result.data.session) return;
    try {
      await request('applications');
      setView(true); await render();
    } catch (error) {
      setView(false);
      if (error.status === 401 && supa) await supa.auth.signOut();
      message(loginNotice, accessErrorMessage(error), true);
    }
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase) {
    message(loginNotice, 'Admin sign-in is not configured yet. Complete the Supabase setup in the deployment guide.', true);
  } else {
    supa = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    signInWithExistingSession();
  }
  document.getElementById('loginForm').addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!supa) return;
    message(loginNotice, 'Signing in...');
    const result = await supa.auth.signInWithPassword({ email: document.getElementById('loginEmail').value.trim(), password: document.getElementById('loginPassword').value });
    if (result.error) { message(loginNotice, 'Sign-in failed. Check your email and password.', true); return; }
    try { await request('applications'); setView(true); message(notice, 'Signed in.'); await render(); }
    catch (error) { await supa.auth.signOut(); message(loginNotice, accessErrorMessage(error), true); }
  });
  signOut.addEventListener('click', async function () { if (supa) await supa.auth.signOut(); setView(false); workspace.replaceChildren(); });
})();
