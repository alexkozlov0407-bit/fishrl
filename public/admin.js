// Client-side script for dynamic Event Loading and Owner Portal
(function() {
  const DEFAULT_EVENTS = [
    {
      id: "clip-tourney-1",
      tag: "ACTIVE NOW",
      title: "COMMUNITY CLIP TOURNAMENT OPEN FOR ENTRIES!",
      description: "Post your best Rocket League clip in #tournament-channel on Discord! Entries are reviewed within 24 hours. The winner earns the prestigious @👑Tournament Winner title for the week and gets exclusive 1-on-1 games with @THE FISH anytime!",
      btnText: "Submit Clip",
      btnLink: "https://discord.gg/2Vaf8YgwUU",
      icon: "trophy"
    }
  ];

  let currentEvents = [];
  sessionStorage.removeItem('fishrl_owner_pwd');
  let currentPassword = '';

  // Render events container
  window.renderEvents = function(events) {
    currentEvents = events || [];
    const container = document.getElementById('events-container');
    if (!container) return;

    if (!currentEvents || currentEvents.length === 0) {
      container.innerHTML = `
        <div class="tournament-banner" style="justify-content: center; text-align: center;">
          <p style="color: var(--text-muted); font-size: 1.1rem;">
            No active tournaments or events right now. Check back soon or tune into Discord!
          </p>
        </div>
      `;
      return;
    }

    container.innerHTML = currentEvents.map((ev, index) => {
      const tagClass = ev.tag && ev.tag.toUpperCase().includes('ACTIVE') ? 'tournament-badge' : 'tournament-badge' ;
      const tagColor = ev.tag && ev.tag.toUpperCase().includes('UPCOMING') ? 'background: #f59e0b;' : '';
      const icon = ev.icon === 'bolt' ? 'fa-bolt' : (ev.icon === 'video' ? 'fa-video' : 'fa-trophy');

      return `
        <div class="tournament-banner" id="event-${escapeHtml(ev.id || index)}">
          <div class="tournament-info">
            <h3>
              <span class="tournament-badge" style="${tagColor}">${escapeHtml(ev.tag || 'EVENT')}</span>
              <i class="fa-solid ${icon}" style="color: #fbbf24;"></i> ${escapeHtml(ev.title)}
            </h3>
            <p>${escapeHtml(ev.description)}</p>
          </div>
          <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <a href="${escapeHtml(safeEventLink(ev.btnLink))}" target="_blank" rel="noopener noreferrer" class="btn btn-discord" style="white-space: nowrap;">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> ${escapeHtml(ev.btnText || 'Join Event')}
            </a>
            ${Boolean(currentPassword) ? `
              <button data-command="openEditEventModal" data-id="${escapeHtml(ev.id)}" class="btn" style="background: rgba(255,255,255,0.08); border: 1px solid var(--border-glow); padding: 12px 16px; font-size: 0.85rem;" title="Edit Event">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button data-command="confirmDeleteEvent" data-id="${escapeHtml(ev.id)}" class="btn" style="background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171; padding: 12px 16px; font-size: 0.85rem;" title="Delete Event">
                <i class="fa-solid fa-trash"></i>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  };

  // Fetch from /api/events
  window.loadEvents = async function() {
    try {
      const res = await fetch('/api/events?t=' + Date.now());
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.events)) {
          renderEvents(data.events);
          return;
        }
      }
    } catch (e) {
      console.warn('Could not load events from /api/events, falling back to defaults:', e);
    }
    renderEvents(DEFAULT_EVENTS);
  };

  function safeEventLink(value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {
      // Older events can contain incomplete links.
    }
    return 'https://discord.gg/2Vaf8YgwUU';
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Owner Portal Modals & Functions
  window.openOwnerAuthModal = function() {
    document.getElementById('owner-auth-modal').style.display = 'flex';
    document.getElementById('owner-password-input').focus();
  };

  window.closeOwnerAuthModal = function() {
    document.getElementById('owner-auth-modal').style.display = 'none';
    document.getElementById('auth-error-msg').style.display = 'none';
  };

  window.verifyOwnerPassword = async function() {
    const input = document.getElementById('owner-password-input').value.trim();
    const errorMsg = document.getElementById('auth-error-msg');

    document.getElementById('owner-password-input').value = '';
    let verified = false;
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', password: input })
      });
      verified = response.ok;
    } catch {
      errorMsg.textContent = 'Could not reach the site. Please try again.';
      errorMsg.style.display = 'block';
      return;
    }
    if (verified) {
      currentPassword = input;
      closeOwnerAuthModal();
      updateOwnerUI();
      openOwnerControlPanel();
      renderEvents(currentEvents);
    } else {
      errorMsg.textContent = '❌ Incorrect password. Access denied.';
      errorMsg.style.display = 'block';
    }
  };

  window.ownerLogout = function() {
    currentPassword = '';
    sessionStorage.removeItem('fishrl_owner_pwd');
    updateOwnerUI();
    closeOwnerControlPanel();
    renderEvents(currentEvents);
    showToast('Logged out of Owner Mode.');
  };

  window.updateOwnerUI = function() {
    const isOwner = (Boolean(currentPassword));
    const badge = document.getElementById('owner-mode-badge');
    const btnNav = document.getElementById('nav-owner-btn');
    if (badge) badge.style.display = isOwner ? 'inline-flex' : 'none';
    if (btnNav) {
      if (isOwner) {
        btnNav.innerHTML = '<i class="fa-solid fa-crown" style="color: #fbbf24;"></i> Manage Events';
        btnNav.dataset.command = 'openOwnerControlPanel';
      } else {
        btnNav.innerHTML = '<i class="fa-solid fa-lock"></i> Owner Login';
        btnNav.dataset.command = 'openOwnerAuthModal';
      }
    }
  };

  window.openOwnerControlPanel = function() {
    if (!currentPassword) {
      openOwnerAuthModal();
      return;
    }
    renderAdminEventsList();
    document.getElementById('owner-panel-modal').style.display = 'flex';
  };

  window.closeOwnerControlPanel = function() {
    document.getElementById('owner-panel-modal').style.display = 'none';
  };

  function renderAdminEventsList() {
    const listEl = document.getElementById('admin-events-list');
    if (!listEl) return;

    if (!currentEvents || currentEvents.length === 0) {
      listEl.innerHTML = '<p style="color: var(--text-muted); padding: 12px;">No events listed yet. Click "+ Add New Event" below.</p>';
      return;
    }

    listEl.innerHTML = currentEvents.map(ev => `
      <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px;">
        <div style="flex-grow: 1;">
          <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 4px;">
            <span style="background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 800; padding: 2px 6px; border-radius: 4px;">${escapeHtml(ev.tag)}</span>
            <strong style="color: #fff; font-size: 0.95rem;">${escapeHtml(ev.title)}</strong>
          </div>
          <p style="color: var(--text-muted); font-size: 0.85rem; margin: 0; max-height: 40px; overflow: hidden; text-overflow: ellipsis;">
            ${escapeHtml(ev.description)}
          </p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button data-command="openEditEventModal" data-id="${escapeHtml(ev.id)}" class="btn" style="padding: 8px 12px; font-size: 0.8rem; background: rgba(56, 189, 248, 0.15); border: 1px solid var(--ocean-blue); color: #fff;">
            Edit
          </button>
          <button data-command="confirmDeleteEvent" data-id="${escapeHtml(ev.id)}" class="btn" style="padding: 8px 12px; font-size: 0.8rem; background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #f87171;">
            Delete
          </button>
        </div>
      </div>
    `).join('');
  }

  window.openAddEventModal = function() {
    document.getElementById('event-edit-id').value = '';
    document.getElementById('modal-event-title').textContent = 'Add New Event / Tournament';
    document.getElementById('event-form-tag').value = 'ACTIVE NOW';
    document.getElementById('event-form-title').value = '';
    document.getElementById('event-form-desc').value = '';
    document.getElementById('event-form-btn-text').value = 'Submit Clip / Join';
    document.getElementById('event-form-btn-link').value = 'https://discord.gg/2Vaf8YgwUU';
    document.getElementById('event-form-modal').style.display = 'flex';
  };

  window.openEditEventModal = function(id) {
    const ev = currentEvents.find(e => e.id === id);
    if (!ev) return;

    document.getElementById('event-edit-id').value = ev.id;
    document.getElementById('modal-event-title').textContent = 'Edit Event / Tournament';
    document.getElementById('event-form-tag').value = ev.tag || 'ACTIVE NOW';
    document.getElementById('event-form-title').value = ev.title || '';
    document.getElementById('event-form-desc').value = ev.description || '';
    document.getElementById('event-form-btn-text').value = ev.btnText || 'Submit Clip / Join';
    document.getElementById('event-form-btn-link').value = safeEventLink(ev.btnLink);
    document.getElementById('event-form-modal').style.display = 'flex';
  };

  window.closeEventFormModal = function() {
    document.getElementById('event-form-modal').style.display = 'none';
  };

  window.saveEventForm = async function(e) {
    if (e) e.preventDefault();

    const id = document.getElementById('event-edit-id').value;
    const tag = document.getElementById('event-form-tag').value.trim();
    const title = document.getElementById('event-form-title').value.trim();
    const description = document.getElementById('event-form-desc').value.trim();
    const btnText = document.getElementById('event-form-btn-text').value.trim();
    const btnLink = document.getElementById('event-form-btn-link').value.trim();

    if (!title || !description) {
      alert('Please fill out both the Title and Description.');
      return;
    }

    const eventPayload = {
      id: id || undefined,
      tag: tag || 'ACTIVE NOW',
      title: title,
      description: description,
      btnText: btnText || 'Join Event',
      btnLink: btnLink || 'https://discord.gg/2Vaf8YgwUU',
      icon: 'trophy'
    };

    const action = id ? 'edit' : 'add';
    const saveBtn = document.getElementById('event-save-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    }

    try {
      const resp = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: currentPassword,
          action: action,
          event: eventPayload
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to save event.');
      }

      currentEvents = data.events;
      renderEvents(currentEvents);
      renderAdminEventsList();
      closeEventFormModal();
      showToast(id ? '✅ Event updated successfully!' : '✅ New event added!');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = 'Save Event';
      }
    }
  };

  window.confirmDeleteEvent = async function(id) {
    const ev = currentEvents.find(e => e.id === id);
    if (!confirm(`Are you sure you want to delete the event: "${ev ? ev.title : id}"? This will update for all visitors.`)) {
      return;
    }

    try {
      const resp = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: currentPassword,
          action: 'delete',
          eventId: id
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to delete event.');
      }

      currentEvents = data.events;
      renderEvents(currentEvents);
      renderAdminEventsList();
      showToast('🗑️ Event deleted.');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  window.resetDefaultEvents = async function() {
    if (!confirm('Reset all events back to default community tournament?')) return;
    try {
      const resp = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: currentPassword,
          action: 'reset'
        })
      });
      const data = await resp.json();
      if (resp.ok) {
        currentEvents = data.events;
        renderEvents(currentEvents);
        renderAdminEventsList();
        showToast('Restored defaults.');
      }
    } catch (e) {
      alert(e.message);
    }
  };

  function showToast(msg) {
    let toast = document.getElementById('admin-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'admin-toast';
      toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; background: #00d2ff; color: #000; padding: 12px 24px; border-radius: 8px; font-weight: 700; z-index: 999999; box-shadow: 0 8px 24px rgba(0,0,0,0.5); font-family: "Rajdhani", sans-serif; font-size: 1.1rem; transition: all 0.3s ease;';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(20px)';
    }, 3000);
  }

  // Init on load
  document.addEventListener('DOMContentLoaded', () => {
    const commands = new Map([
      ['closeEventFormModal', window.closeEventFormModal],
      ['closeOwnerAuthModal', window.closeOwnerAuthModal],
      ['closeOwnerControlPanel', window.closeOwnerControlPanel],
      ['confirmDeleteEvent', window.confirmDeleteEvent],
      ['openAddEventModal', window.openAddEventModal],
      ['openEditEventModal', window.openEditEventModal],
      ['openOwnerAuthModal', window.openOwnerAuthModal],
      ['openOwnerControlPanel', window.openOwnerControlPanel],
      ['ownerLogout', window.ownerLogout],
      ['resetDefaultEvents', window.resetDefaultEvents]
    ]);
    document.addEventListener('click', event => {
      const control = event.target.closest('[data-command]');
      if (!control || !commands.has(control.dataset.command)) return;
      event.preventDefault();
      commands.get(control.dataset.command)(control.dataset.id);
    });
    document.getElementById('owner-auth-form').addEventListener('submit', event => {
      event.preventDefault();
      verifyOwnerPassword();
    });
    document.getElementById('owner-event-form').addEventListener('submit', saveEventForm);
    updateOwnerUI();
    loadEvents();
  });
})();
