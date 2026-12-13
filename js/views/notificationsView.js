/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - NOTIFICATION CENTER
   Role-Based Notification Center, Admin College Announcements (Event #8),
   User-Consented Web Push Registration, & Per-User Independent Read Receipts
   ========================================================================== */

const NotificationsView = {
  activeTab: 'ALL', // 'ALL' | 'UNREAD' | 'READ'
  loading: false,
  error: false,
  _isFetching: false,
  _loadedForKey: null,

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  afterRender() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    const key = `${user.role}:${(user.uid || user.id || user.email || '').toLowerCase()}`;
    if (this._loadedForKey !== key && !this._isFetching && typeof notificationService !== 'undefined' && notificationService.fetchNotificationsFromFirestore) {
      this.fetchData(user, key);
    } else if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  async fetchData(user, key) {
    if (this._isFetching) return;
    this._isFetching = true;
    this.loading = true;
    this.error = false;
    App.renderCurrentView();
    try {
      await notificationService.fetchNotificationsFromFirestore(user);
      this._loadedForKey = key;
    } catch (e) {
      console.error('Notifications fetch error:', e);
      this.error = true;
    } finally {
      this.loading = false;
      this._isFetching = false;
      App.renderCurrentView();
    }
  },

  render() {
    const user = authService.getCurrentUser();
    if (!user) return `<div class="card" style="padding:2rem; text-align:center;">Please log in to view Notification Center.</div>`;

    if (this.loading) {
      return `
        <div class="page-header"><h1>Notification Center</h1></div>
        <div class="card" style="padding: 3rem; text-align: center;">
          <div style="display: inline-block; width: 36px; height: 36px; border: 3px solid #E2E8F0; border-top-color: #2563EB; border-radius: 50%; animation: spin 1s infinite linear;"></div>
          <p style="margin-top: 1rem; color: var(--color-text-muted);">Loading notifications...</p>
        </div>
      `;
    }

    if (this.error) {
      return `
        <div class="page-header"><h1>Notification Center</h1></div>
        <div class="card" style="padding: 3rem; text-align: center;">
          <i data-lucide="alert-triangle" style="width:48px; height:48px; color:var(--color-danger); margin-bottom:1rem;"></i>
          <h3>Unable to load notifications.</h3>
          <p style="color:var(--color-text-muted); margin-bottom:1.5rem;">A network or permission error occurred.</p>
          <button class="btn-primary" style="margin:0 auto;" onclick="NotificationsView.retryLoad()">Try Again</button>
        </div>
      `;
    }

    const allNotifs = notificationService.getNotifications(user);
    const unreadCount = allNotifs.filter(n => !n.isRead).length;
    const isAdmin = user.role === 'ADMIN';

    let filtered = allNotifs;
    if (this.activeTab === 'UNREAD') filtered = allNotifs.filter(n => !n.isRead);
    if (this.activeTab === 'READ') filtered = allNotifs.filter(n => n.isRead);

    const pushStatus = (typeof PushNotificationService !== 'undefined' && PushNotificationService.getInfrastructureStatus)
      ? PushNotificationService.getInfrastructureStatus()
      : null;

    return `
      <div class="page-header" style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
        <div>
          <h1>NOTIFICATION CENTER</h1>
          <p>Role-specific alerts, academic updates, and campus announcements for ${this._escapeHtml(user.name)} (${this._escapeHtml(user.role)}).</p>
        </div>

        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          ${isAdmin ? `
            <button type="button" class="btn-primary" onclick="NotificationsView.openPublishAnnouncementModal()">
              <i data-lucide="megaphone"></i> Publish Announcement
            </button>
          ` : ''}
          ${pushStatus && pushStatus.browserSupported ? `
            <button type="button" class="btn-secondary" onclick="NotificationsView.enablePushNotifications()">
              <i data-lucide="bell-ring"></i> ${pushStatus.permission === 'granted' ? 'Push Device Registered' : 'Enable Push Alerts'}
            </button>
          ` : ''}
          <button type="button" class="btn-secondary" onclick="NotificationsView.markAllRead()" ${unreadCount === 0 ? 'disabled style="opacity:0.6; cursor:not-allowed;"' : ''}>
            <i data-lucide="check-check"></i> Mark All as Read
          </button>
        </div>
      </div>

      ${pushStatus ? `
        <div class="card" style="padding:0.75rem 1rem; margin-bottom:1rem; background:#F8FAFC; font-size:0.82rem; color:#475569; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem;">
          <div>
            <strong>Push Notifications:</strong>
            Permission: <code>${this._escapeHtml(pushStatus.permission)}</code> |
            VAPID Key: <code>${pushStatus.vapidConfigured ? 'Configured' : 'Pending Firebase VAPID Key'}</code> |
            Privacy: Lock-screen alerts use generic messages (no marks, fees, or PII shown).
          </div>
        </div>
      ` : ''}

      <div class="toolbar" style="margin-bottom:1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
        <div class="role-tabs" style="margin-bottom:0; width:auto; background:#F1F5F9; padding:0.25rem; border-radius:10px;">
          <button class="role-tab ${this.activeTab === 'ALL' ? 'active' : ''}" onclick="NotificationsView.setTab('ALL')" style="border-radius:8px;">
            ALL (${allNotifs.length})
          </button>
          <button class="role-tab ${this.activeTab === 'UNREAD' ? 'active' : ''}" onclick="NotificationsView.setTab('UNREAD')" style="border-radius:8px;">
            UNREAD (${unreadCount})
          </button>
          <button class="role-tab ${this.activeTab === 'READ' ? 'active' : ''}" onclick="NotificationsView.setTab('READ')" style="border-radius:8px;">
            READ (${allNotifs.length - unreadCount})
          </button>
        </div>

        <div style="font-size:0.85rem; color:var(--color-text-muted); font-weight:600;">
          Showing ${filtered.length} notification${filtered.length === 1 ? '' : 's'}
        </div>
      </div>

      <div class="card">
        ${filtered.length === 0 ? `
          <div style="text-align:center; padding:3.5rem 2rem;">
            <div style="width:64px; height:64px; background:#F1F5F9; border-radius:50%; display:flex; align-items:center; justify-content:center; margin:0 auto 1rem; color:var(--color-text-light);">
              <i data-lucide="bell-off" style="width:32px; height:32px;"></i>
            </div>
            <h3 style="font-size:1.25rem; font-weight:800; color:var(--color-navy-dark); margin-bottom:0.4rem;">You're all caught up!</h3>
            <p style="color:var(--color-text-muted); margin:0;">No new notifications available in this view.</p>
          </div>
        ` : `
          <div style="display:flex; flex-direction:column; gap:0.85rem; padding:0.25rem 0;">
            ${filtered.map(n => this.renderNotificationCard(n, user)).join('')}
          </div>
        `}
      </div>
    `;
  },

  renderNotificationCard(n, user) {
    const isUnread = !n.isRead;
    const category = n.category || 'GENERAL';
    const priority = n.priority || 'LOW';

    let iconName = 'bell';
    let iconBg = '#EFF6FF';
    let iconColor = '#2563EB';

    if (category.includes('ATTENDANCE')) { iconName = 'check-square'; iconBg = '#F0FDF4'; iconColor = '#16A34A'; }
    else if (category.includes('TIMETABLE')) { iconName = 'calendar'; iconBg = '#F5F3FF'; iconColor = '#7C3AED'; }
    else if (category.includes('RESULT')) { iconName = 'award'; iconBg = '#FEF3C7'; iconColor = '#D97706'; }
    else if (category.includes('LIBRARY')) { iconName = 'book'; iconBg = '#FFF7ED'; iconColor = '#EA580C'; }
    else if (category.includes('EXAM') || category.includes('HALL_TICKET')) { iconName = 'file-text'; iconBg = '#FAF5FF'; iconColor = '#9333EA'; }
    else if (category.includes('FEE')) { iconName = 'indian-rupee'; iconBg = '#FEF3C7'; iconColor = '#B45309'; }
    else if (category.includes('ANNOUNCEMENT')) { iconName = 'megaphone'; iconBg = '#EFF6FF'; iconColor = '#1D4ED8'; }

    let priorityBadge = `<span style="background:#F1F5F9; color:#475569; font-size:0.68rem; font-weight:800; padding:0.15rem 0.5rem; border-radius:12px; text-transform:uppercase;">LOW</span>`;
    if (priority === 'HIGH') {
      priorityBadge = `<span style="background:#FEF2F2; color:#DC2626; border:1px solid #FCA5A5; font-size:0.68rem; font-weight:800; padding:0.15rem 0.5rem; border-radius:12px; text-transform:uppercase;">HIGH PRIORITY</span>`;
    } else if (priority === 'MEDIUM') {
      priorityBadge = `<span style="background:#FFFBEB; color:#D97706; border:1px solid #FDE68A; font-size:0.68rem; font-weight:800; padding:0.15rem 0.5rem; border-radius:12px; text-transform:uppercase;">MEDIUM</span>`;
    }

    const canOpenModule = n.relatedModule && typeof App !== 'undefined' && App.isRouteAllowed && App.isRouteAllowed(n.relatedModule, user.role);

    return `
      <div class="notification-item" style="display:flex; gap:1rem; padding:0.9rem 1.05rem; border-radius:12px; border:1px solid ${isUnread ? '#3B82F6' : 'var(--color-border)'}; background:${isUnread ? '#F5F9FF' : 'white'}; position:relative; box-shadow:${isUnread ? '0 4px 12px rgba(59, 130, 246, 0.08)' : 'none'};">
        <div style="width:46px; height:46px; background:${iconBg}; color:${iconColor}; border-radius:12px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
          <i data-lucide="${iconName}"></i>
        </div>

        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.3rem;">
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              ${isUnread ? `<span style="width:8px; height:8px; background:#2563EB; border-radius:50%; display:inline-block;" title="Unread"></span>` : ''}
              <h4 style="font-size:1rem; font-weight:${isUnread ? '800' : '700'}; color:var(--color-navy-dark); margin:0;">
                ${this._escapeHtml(n.title)}
              </h4>
              <span style="font-size:0.7rem; font-weight:700; color:var(--color-text-muted); background:var(--color-bg-light); padding:0.15rem 0.5rem; border-radius:6px; text-transform:uppercase;">
                ${this._escapeHtml(category)}
              </span>
              ${priorityBadge}
            </div>

            <span style="font-size:0.78rem; color:var(--color-text-muted); font-weight:500;">
              ${this._escapeHtml(n.createdAt || 'Just now')}
            </span>
          </div>

          <p style="margin:0 0 0.5rem 0; font-size:0.88rem; color:var(--color-text-main); line-height:1.5;">
            ${this._escapeHtml(n.message)}
          </p>

          <div style="display:flex; gap:0.75rem; align-items:center; margin-top:0.5rem;">
            ${isUnread ? `
              <button type="button" class="btn-xs btn-secondary" onclick="NotificationsView.markSingleRead('${this._escapeHtml(n.id)}')" style="font-size:0.78rem; padding:0.3rem 0.65rem;">
                <i data-lucide="check"></i> Mark as Read
              </button>
            ` : '<span style="font-size:0.75rem; color:#16A34A; font-weight:700;">✓ Read</span>'}

            ${canOpenModule ? `
              <button type="button" class="btn-xs btn-primary" onclick="App.navigateTo('${this._escapeHtml(n.relatedModule)}')" style="font-size:0.78rem; padding:0.3rem 0.65rem;">
                <i data-lucide="arrow-right"></i> Open Module
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  },

  openPublishAnnouncementModal() {
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Only Administrators can publish college announcements.', 'danger');
      return;
    }

    const html = `
      <form id="announcement-form" onsubmit="return false;">
        <div class="form-group">
          <label class="form-label">Announcement Title *</label>
          <input type="text" id="ann-title" class="form-input" placeholder="e.g. Semester Registration & Academic Notice" required>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">Target Audience</label>
            <select id="ann-role" class="form-select">
              <option value="ALL">All Campus Roles</option>
              <option value="STUDENT">Students Only</option>
              <option value="FACULTY">Faculty Only</option>
              <option value="LIBRARIAN">Librarians Only</option>
              <option value="LAB_ASSISTANT">Lab Assistants Only</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Priority</label>
            <select id="ann-priority" class="form-select">
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Message *</label>
          <textarea id="ann-message" class="form-control" rows="3" placeholder="Enter official announcement details..." required></textarea>
        </div>
      </form>
    `;

    UIService.openModal('Publish College Announcement', html, [
      { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
      {
        text: 'Publish Announcement',
        className: 'btn-primary',
        onClick: async () => {
          const title = document.getElementById('ann-title').value.trim();
          const recipientRole = document.getElementById('ann-role').value;
          const priority = document.getElementById('ann-priority').value;
          const message = document.getElementById('ann-message').value.trim();
          if (!title || !message) {
            UIService.showToast('Title and message are required.', 'danger');
            return;
          }
          try {
            await notificationService.createNotification({
              title,
              message,
              recipientId: 'ALL',
              recipientRole,
              type: priority === 'HIGH' ? 'WARNING' : 'INFO',
              priority,
              category: 'COLLEGE_ANNOUNCEMENT',
              relatedModule: 'notifications'
            });
            UIService.closeModal();
            UIService.showToast('Announcement published successfully.', 'success');
            App.renderCurrentView();
          } catch (err) {
            UIService.showToast(err.message || 'Failed to publish announcement.', 'danger');
          }
        }
      }
    ]);
  },

  async enablePushNotifications() {
    const user = authService.getCurrentUser();
    if (!user || typeof PushNotificationService === 'undefined') return;
    try {
      const res = await PushNotificationService.requestPermissionAndRegister(user);
      if (res.registered) {
        UIService.showToast('Device registered for CampusOne push notifications.', 'success');
      } else {
        UIService.showToast(res.blocker || 'Permission granted; VAPID/backend push sender awaiting configuration.', 'info');
      }
      App.renderCurrentView();
    } catch (err) {
      UIService.showToast(err.message || 'Could not enable push notifications.', 'danger');
    }
  },

  setTab(tab) {
    this.activeTab = tab;
    App.renderCurrentView();
  },

  async markSingleRead(id) {
    await notificationService.markAsRead(id);
    UIService.showToast("Notification marked as read.", "info");
    App.renderCurrentView();
  },

  async markAllRead() {
    const user = authService.getCurrentUser();
    await notificationService.markAllAsRead(user);
    App.renderCurrentView();
  },

  retryLoad() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    this._loadedForKey = null;
    if (user) {
      const key = `${user.role}:${(user.uid || user.id || user.email || '').toLowerCase()}`;
      this.fetchData(user, key);
    }
  }
};

window.NotificationsView = NotificationsView;
