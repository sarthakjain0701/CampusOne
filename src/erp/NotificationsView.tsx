import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { router, type Screen } from '../routing/router'
import { field } from './Catalog'
import { useEffect,useState } from 'react'

const display=(value:unknown)=>String(value ?? '')

// Route changes remount the page. The router keeps the same user object
// until logout, and the session subscription keeps the service cache current.
type NotificationState = {tab:string, loaded:boolean, pending?:Promise<void>}
const sessions = new WeakMap<SessionUser,NotificationState>()

export function NotificationsView({screen}:{screen:Screen}){
  const [view]=useState<NotificationState>(()=>sessions.get(screen.user) ?? {tab:'ALL',loaded:false})
  const [activeTab,selectTab]=useState(view.tab)
  function setTab(tab:string){view.tab=tab;selectTab(tab)}
  const [error,setError]=useState(false)
  const [loading,setLoading]=useState(!view.loaded)
  const [attempt,retry]=useState(0)
  function retryLoad(){setLoading(true);setError(false);retry(n=>n+1)}
  useEffect(()=>{
    sessions.set(screen.user,view)
    if(view.loaded)return
    let cancelled=false
    queueMicrotask(async ()=>{
      if(cancelled)return
      try {
        view.pending ??= notificationService.fetchNotificationsFromFirestore(screen.user)
          .then(()=>{view.loaded=true})
          .finally(()=>{view.pending=undefined})
        await view.pending
      }
      catch(e){
        if(!cancelled){console.error('Notifications fetch error:',e);setError(true)}
      }finally{if(!cancelled)setLoading(false)}
    })
    return ()=>{cancelled=true}
  },[attempt,screen.user,view])
  function renderNotificationCard(n:DocumentFields, user:SessionUser) {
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

    let priorityBadge = (<><span style={{background: "#F1F5F9", color: "#475569", fontSize: "0.68rem", fontWeight: "800", padding: "0.15rem 0.5rem", borderRadius: "12px", textTransform: "uppercase"}}>LOW</span></>);
    if (priority === 'HIGH') {
      priorityBadge = (<><span style={{background: "#FEF2F2", color: "#DC2626", border: "1px solid #FCA5A5", fontSize: "0.68rem", fontWeight: "800", padding: "0.15rem 0.5rem", borderRadius: "12px", textTransform: "uppercase"}}>HIGH PRIORITY</span></>);
    } else if (priority === 'MEDIUM') {
      priorityBadge = (<><span style={{background: "#FFFBEB", color: "#D97706", border: "1px solid #FDE68A", fontSize: "0.68rem", fontWeight: "800", padding: "0.15rem 0.5rem", borderRadius: "12px", textTransform: "uppercase"}}>MEDIUM</span></>);
    }

    const canOpenModule = n.relatedModule && router.isRouteAllowed(n.relatedModule, user.role);

    return (<div key={n.id} className="notification-item" style={{display: "flex", gap: "1rem", padding: "0.9rem 1.05rem", borderRadius: "12px", border: `1px solid ${isUnread ? '#3B82F6' : 'var(--color-border)'}`, background: isUnread ? '#F5F9FF' : 'white', position: "relative", boxShadow: isUnread ? '0 4px 12px rgba(59, 130, 246, 0.08)' : 'none'}}>
        <div style={{width: "46px", height: "46px", background: iconBg, color: iconColor, borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0"}}>
          <Icon name={iconName} />
        </div>

        <div style={{flex: "1", minWidth: "0"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.3rem"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap"}}>
              {isUnread ? (<><span style={{width: "8px", height: "8px", background: "#2563EB", borderRadius: "50%", display: "inline-block"}} title="Unread"></span></>) : ''}
              <h4 style={{fontSize: "1rem", fontWeight: isUnread ? '800' : '700', color: "var(--color-navy-dark)", margin: "0"}}>
                {display(n.title)}
              </h4>
              <span style={{fontSize: "0.7rem", fontWeight: "700", color: "var(--color-text-muted)", background: "var(--color-bg-light)", padding: "0.15rem 0.5rem", borderRadius: "6px", textTransform: "uppercase"}}>
                {display(category)}
              </span>
              {priorityBadge}
            </div>

            <span style={{fontSize: "0.78rem", color: "var(--color-text-muted)", fontWeight: "500"}}>
              {display(n.createdAt || 'Just now')}
            </span>
          </div>

          <p style={{margin: "0 0 0.5rem 0", fontSize: "0.88rem", color: "var(--color-text-main)", lineHeight: "1.5"}}>
            {display(n.message)}
          </p>

          <div style={{display: "flex", gap: "0.75rem", alignItems: "center", marginTop: "0.5rem"}}>
            {isUnread ? (<><button type="button" className="btn-xs btn-secondary" data-action="NotificationsView.markSingleRead" onClick={() => { markSingleRead(display(n.id)) }} style={{fontSize: "0.78rem", padding: "0.3rem 0.65rem"}}>
                <Icon name="check" /> Mark as Read
              </button></>) : (<><span style={{fontSize: "0.75rem", color: "#16A34A", fontWeight: "700"}}>✓ Read</span></>)}

            {canOpenModule ? (<><button type="button" className="btn-xs btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo(display(n.relatedModule)) }} style={{fontSize: "0.78rem", padding: "0.3rem 0.65rem"}}>
                <Icon name="arrow-right" /> Open Module
              </button></>) : ''}
          </div>
        </div>
      </div>);
  }

  function openPublishAnnouncementModal() {
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Only Administrators can publish college announcements.', 'danger');
      return;
    }

    const html = (<><form id="announcement-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-group">
          <label className="form-label">Announcement Title *</label>
          <input type="text" id="ann-title" className="form-input" placeholder="e.g. Semester Registration & Academic Notice" required />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Target Audience</label>
            <select id="ann-role" className="form-select">
              <option value="ALL">All Campus Roles</option>
              <option value="STUDENT">Students Only</option>
              <option value="FACULTY">Faculty Only</option>
              <option value="LIBRARIAN">Librarians Only</option>
              <option value="LAB_ASSISTANT">Lab Assistants Only</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select id="ann-priority" className="form-select">
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Message *</label>
          <textarea id="ann-message" className="form-control" rows={3} placeholder="Enter official announcement details..." required></textarea>
        </div>
      </form></>);

    openReactModal('Publish College Announcement', html, [
      { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
      {
        text: 'Publish Announcement',
        className: 'btn-primary',
        onClick: async () => {
          const title = field('ann-title').trim();
          const recipientRole = field('ann-role');
          const priority = field('ann-priority');
          const message = field('ann-message').trim();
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
            router.renderCurrentView();
          } catch (err) {
            UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Failed to publish announcement.', 'danger');
          }
        }
      }
    ]);
  }

  async function enablePushNotifications() {
    const user = authService.getCurrentUser();
    if (!user || typeof PushNotificationService === 'undefined') return;
    try {
      const res = await PushNotificationService.requestPermissionAndRegister(user);
      if (res.registered) {
        UIService.showToast('Device registered for CampusOne push notifications.', 'success');
      } else {
        UIService.showToast(res.blocker || 'Permission granted; VAPID/backend push sender awaiting configuration.', 'info');
      }
      router.renderCurrentView();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Could not enable push notifications.', 'danger');
    }
  }

  async function markSingleRead(id:string) {
    await notificationService.markAsRead(id);
    UIService.showToast("Notification marked as read.", "info");
    router.renderCurrentView();
  }

  async function markAllRead() {
    const user=authService.getCurrentUser();
    if(user)await notificationService.markAllAsRead(user);
    router.renderCurrentView();
  }


    const user = authService.getCurrentUser();
    if (!user) return (<><div className="card" style={{padding: "2rem", textAlign: "center"}}>Please log in to view Notification Center.</div></>);

    if (loading) {
      return (<><div className="page-header"><h1>Notification Center</h1></div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading notifications...</p>
        </div></>);
    }

    if (error) {
      return (<><div className="page-header"><h1>Notification Center</h1></div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <Icon name="alert-triangle" style={{width: "48px", height: "48px", color: "var(--color-danger)", marginBottom: "1rem"}} />
          <h3>Unable to load notifications.</h3>
          <p style={{color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>A network or permission error occurred.</p>
          <button className="btn-primary" style={{margin: "0 auto"}} data-action="NotificationsView.retryLoad" onClick={() => { retryLoad() }}>Try Again</button>
        </div></>);
    }

    const allNotifs = notificationService.getNotifications(user);
    const unreadCount = allNotifs.filter(n => !n.isRead).length;
    const isAdmin = user.role === 'ADMIN';

    let filtered = allNotifs;
    if (activeTab === 'UNREAD') filtered = allNotifs.filter(n => !n.isRead);
    if (activeTab === 'READ') filtered = allNotifs.filter(n => n.isRead);

    const pushStatus = (typeof PushNotificationService !== 'undefined' && PushNotificationService.getInfrastructureStatus)
      ? PushNotificationService.getInfrastructureStatus()
      : null;

    return (<><div className="page-header" style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem"}}>
        <div>
          <h1>NOTIFICATION CENTER</h1>
          <p>Role-specific alerts, academic updates, and campus announcements for {display(user.name)} ({display(user.role)}).</p>
        </div>

        <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
          {isAdmin ? (<><button type="button" className="btn-primary" data-action="NotificationsView.openPublishAnnouncementModal" onClick={() => { openPublishAnnouncementModal() }}>
              <Icon name="megaphone" /> Publish Announcement
            </button></>) : ''}
          {pushStatus && pushStatus.browserSupported ? (<><button type="button" className="btn-secondary" data-action="NotificationsView.enablePushNotifications" onClick={() => { enablePushNotifications() }}>
              <Icon name="bell-ring" /> {pushStatus.permission === 'granted' ? 'Push Device Registered' : 'Enable Push Alerts'}
            </button></>) : ''}
          <button type="button" className="btn-secondary" data-action="NotificationsView.markAllRead" onClick={() => { markAllRead() }} disabled={unreadCount===0} style={unreadCount ? undefined : {opacity:0.6,cursor:"not-allowed"}}>
            <Icon name="check-check" /> Mark All as Read
          </button>
        </div>
      </div>

      {pushStatus ? (<><div className="card" style={{padding: "0.75rem 1rem", marginBottom: "1rem", background: "#F8FAFC", fontSize: "0.82rem", color: "#475569", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem"}}>
          <div>
            <strong>Push Notifications:</strong>{' '}
            Permission: <code>{display(pushStatus.permission)}</code> |
            VAPID Key: <code>{pushStatus.vapidConfigured ? 'Configured' : 'Pending Firebase VAPID Key'}</code> |
            Privacy: Lock-screen alerts use generic messages (no marks, fees, or PII shown).
          </div>
        </div></>) : ''}

      <div className="toolbar" style={{marginBottom: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem"}}>
        <div className="role-tabs" role="group" aria-label="Notification filter" style={{marginBottom: "0", width: "auto", background: "#F1F5F9", padding: "0.25rem", borderRadius: "10px"}}>
          <button type="button" aria-pressed={activeTab === 'ALL'} className={`role-tab ${activeTab === 'ALL' ? 'active' : ''}`} data-action="NotificationsView.setTab" onClick={() => { setTab('ALL') }} style={{borderRadius: "8px"}}>
            ALL ({allNotifs.length})
          </button>{' '}
          <button type="button" aria-pressed={activeTab === 'UNREAD'} className={`role-tab ${activeTab === 'UNREAD' ? 'active' : ''}`} data-action="NotificationsView.setTab" onClick={() => { setTab('UNREAD') }} style={{borderRadius: "8px"}}>
            UNREAD ({unreadCount})
          </button>{' '}
          <button type="button" aria-pressed={activeTab === 'READ'} className={`role-tab ${activeTab === 'READ' ? 'active' : ''}`} data-action="NotificationsView.setTab" onClick={() => { setTab('READ') }} style={{borderRadius: "8px"}}>
            READ ({allNotifs.length - unreadCount})
          </button>
        </div>

        <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", fontWeight: "600"}}>
          Showing {filtered.length} notification{filtered.length === 1 ? '' : 's'}
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (<><div style={{textAlign: "center", padding: "3.5rem 2rem"}}>
            <div style={{width: "64px", height: "64px", background: "#F1F5F9", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem", color: "var(--color-text-light)"}}>
              <Icon name="bell-off" style={{width: "32px", height: "32px"}} />
            </div>
            <h3 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.4rem"}}>You're all caught up!</h3>
            <p style={{color: "var(--color-text-muted)", margin: "0"}}>No new notifications available in this view.</p>
          </div></>) : (<><div style={{display: "flex", flexDirection: "column", gap: "0.85rem", padding: "0.25rem 0"}}>
            {filtered.map(n => renderNotificationCard(n, user))}
          </div></>)}
      </div></>);
}
