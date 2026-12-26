import { Icon } from '../ui/Icon'
import { router } from '../routing/router'
import { usePage, input, message } from './usePage'

import type { PageActions } from './usePage'
function createPage({refresh}:PageActions) {
  return {
  loading: true,
  isDirty: false,
  settings: {} as DocumentFields,
  saving:false,
  errorMessage: null as string | null,

  enter() {
    if (this.loading) {
      this.fetchSettings();
    }
  },

  async fetchSettings() {
    this.errorMessage = null;
    try {
      if (window.LibrarySettingsService) {
        this.settings = await window.LibrarySettingsService.getSettings();
      } else {
        this.settings = {
          issuePeriodDays: 15,
          overdueFinePerDay: 2,
          reissueEnabled: true,
          returnRemindersEnabled: true,
          reminderDays: [13, 14, 15],
          newBookNotificationsEnabled: true,
          maxBooksPerStudent: 3
        };
      }
    } catch (err) {
      console.error("Failed to load library settings:", err);
      this.errorMessage = message(err) || "Failed to fetch library settings.";
    } finally {
      this.loading = false;
      this.isDirty = false;
      if (window.App) refresh();
    }
  },

  markDirty() { this.isDirty=true; refresh() },
  async saveSettings() {
    if(this.saving)return
    this.saving=true
    refresh()
    try {
      const issuePeriodDays = parseInt(checkbox('set-issue-period').value, 10);
      const overdueFinePerDay = parseFloat(checkbox('set-overdue-fine').value);
      const maxBooksPerStudent = parseInt(checkbox('set-max-books').value, 10);
      const reissueEnabled = checkbox('set-reissue-enabled').checked;
      const returnRemindersEnabled = checkbox('set-reminders-enabled').checked;
      const newBookNotificationsEnabled = checkbox('set-new-book-notif-enabled').checked;

      const payload = {
        issuePeriodDays,
        overdueFinePerDay,
        maxBooksPerStudent,
        reissueEnabled,
        returnRemindersEnabled,
        reminderDays: [13, 14, 15],
        newBookNotificationsEnabled
      };

      if (window.LibrarySettingsService) {
        this.settings = await window.LibrarySettingsService.saveSettings(payload);
      }

      this.isDirty = false;
      if (window.UIService) {
        window.UIService.showToast("Library settings saved successfully.", "success");
      }

    } catch (err) {
      console.error("Save settings failed:", err);
      if (window.UIService) {
        window.UIService.showToast(message(err) || "Failed to save settings.", "danger");
      }
    } finally {
      this.saving=false
      refresh()
    }
  },

  resetToDefaults() {
    if (window.UIService) {
      window.UIService.showConfirm(
        "Reset to Defaults",
        "This will populate the form with standard institutional default values (15-day issue, ₹2/day fine, 3 books max). You must click 'Save Settings' to apply changes.",
        () => {
          checkbox('set-issue-period').value = '15';
          checkbox('set-overdue-fine').value = '2';
          checkbox('set-max-books').value = '3';
          checkbox('set-reissue-enabled').checked = true;
          checkbox('set-reminders-enabled').checked = true;
          checkbox('set-new-book-notif-enabled').checked = true;
          this.markDirty();
        }
      );
    }
  },

  content() {
    const user = window.authService ? window.authService.getCurrentUser() : null;

    // RBAC Security Check: Only LIBRARIAN and ADMIN can edit library settings
    if (!user || (user.role !== 'LIBRARIAN' && user.role !== 'ADMIN')) {
      return (<><div className="page-header">
          <div>
            <h1>Library Settings</h1>
            <p>Institutional borrowing policies and configuration</p>
          </div>
        </div>
        <div className="card" style={{padding: "4rem 2rem", textAlign: "center", borderColor: "#FECACA"}}>
          <div style={{width: "64px", height: "64px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem auto", boxShadow: "0 4px 12px rgba(220,38,38,0.15)"}}>
            <Icon name="shield-alert" style={{width: "32px", height: "32px"}} />
          </div>
          <h2 style={{color: "#991B1B", fontWeight: "800", fontSize: "1.5rem", marginBottom: "0.5rem"}}>Access Restricted</h2>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.95rem", maxWidth: "480px", margin: "0 auto 1.5rem auto", lineHeight: "1.6"}}>
            Library Settings are restricted to <strong>Librarian</strong> and <strong>Admin</strong> users only.
          </p>
          <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('dashboard') }} style={{fontWeight: "700"}}>
            <Icon name="arrow-left" /> Return to Dashboard
          </button>
        </div></>);
    }

    if (this.loading) {
      return (<><div className="page-header">
          <div>
            <h1>Library Settings</h1>
            <p>Configure borrowing rules, overdue fines, reissue policies, and library notifications.</p>
          </div>
        </div>
        <div className="card" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)", fontWeight: "500"}}>Loading library configuration...</p>
        </div></>);
    }

    if (this.errorMessage) {
      return (<><div className="page-header">
          <div>
            <h1>Library Settings</h1>
            <p>Configure borrowing rules, overdue fines, reissue policies, and library notifications.</p>
          </div>
        </div>
        <div className="card" style={{padding: "4rem 2rem", textAlign: "center", borderColor: "#FECACA"}}>
          <div style={{width: "64px", height: "64px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem auto", boxShadow: "0 4px 12px rgba(220,38,38,0.15)"}}>
            <Icon name="alert-triangle" style={{width: "32px", height: "32px"}} />
          </div>
          <h2 style={{color: "#991B1B", fontWeight: "800", fontSize: "1.5rem", marginBottom: "0.5rem"}}>Unable to load library configuration.</h2>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.95rem", maxWidth: "480px", margin: "0 auto 1.5rem auto", lineHeight: "1.6"}}>
            {this.errorMessage}
          </p>
          <button className="btn-primary" onClick={() => { this.loading = true; this.fetchSettings() }} style={{fontWeight: "700"}}>
            <Icon name="refresh-cw" /> Retry
          </button>
        </div></>);
    }

    const cfg = this.settings || {
      issuePeriodDays: 15,
      overdueFinePerDay: 2,
      reissueEnabled: true,
      returnRemindersEnabled: true,
      reminderDays: [13, 14, 15],
      newBookNotificationsEnabled: true,
      maxBooksPerStudent: 3
    };

    return (<><div className="page-header" style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem"}}>
        <div>
          <div style={{display: "flex", alignItems: "center", gap: "0.6rem"}}>
            <div style={{width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)", color: "white", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(37,99,235,0.25)"}}>
              <Icon name="settings" style={{width: "20px", height: "20px"}} />
            </div>
            <h1 style={{margin: "0", fontSize: "1.6rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>Library Settings</h1>
          </div>
          <p style={{marginTop: "0.4rem", color: "var(--color-text-muted)", fontSize: "0.9rem"}}>
            Configure borrowing rules, overdue fines, reissue policies, and library notifications.
          </p>
        </div>

        <div style={{display: "flex", alignItems: "center", gap: "0.75rem"}}>
          <span id="unsaved-badge" className="status-badge warning" style={{display: this.isDirty ? 'inline-flex' : 'none', alignItems: "center", gap: "0.35rem", fontSize: "0.8rem", fontWeight: "700", padding: "0.4rem 0.75rem"}}>
            <Icon name="alert-circle" style={{width: "14px", height: "14px"}} /> Unsaved Changes
          </span>
          <button type="button" className="btn-secondary" data-action="LibrarySettingsView.resetToDefaults" onClick={() => { this.resetToDefaults() }} style={{fontWeight: "600", borderRadius: "8px"}}>
            <Icon name="rotate-ccw" /> Reset to Default
          </button>
          <button type="button" id="save-settings-btn" className="btn-primary" data-action="LibrarySettingsView.saveSettings" onClick={() => { this.saveSettings() }} disabled={!(this.isDirty && !this.saving)} style={{fontWeight: "700", borderRadius: "8px", opacity: this.isDirty ? '1' : '0.65', cursor: this.isDirty ? 'pointer' : 'not-allowed', boxShadow: "0 4px 12px rgba(37,99,235,0.25)"}}>
            <Icon name="save" /> Save Settings
          </button>
        </div>
      </div>


      <div style={{background: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)", border: "1px solid #BFDBFE", borderRadius: "12px", padding: "1rem 1.25rem", marginBottom: "1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", boxShadow: "0 2px 4px rgba(0,0,0,0.02)"}}>
        <div style={{display: "flex", alignItems: "center", gap: "0.75rem"}}>
          <span style={{display: "inline-block", width: "10px", height: "10px", borderRadius: "50%", background: "#10B981", boxShadow: "0 0 8px #10B981"}}></span>
          <span style={{fontWeight: "800", fontSize: "0.85rem", color: "#1E3A8A", letterSpacing: "0.5px", textTransform: "uppercase"}}>Library Policy Status</span>
          <span style={{color: "#3B82F6"}}>•</span>
          <span style={{fontWeight: "700", color: "#1E40AF", fontSize: "0.88rem"}}>Active</span>
        </div>
        <div id="policy-status-summary" style={{fontSize: "0.85rem", fontWeight: "600", color: "#1E3A8A"}}>
          {cfg.issuePeriodDays}-day issue period | ₹{cfg.overdueFinePerDay}/day overdue fine | 3-day reminder window | New book notifications {cfg.newBookNotificationsEnabled ? 'enabled' : 'disabled'}
        </div>
      </div>


      <form id="library-settings-form" onChange={() => { this.markDirty() }} onSubmit={event => { event.preventDefault(); this.saveSettings(); }}>
        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))", gap: "1.5rem", marginBottom: "2rem"}}>


          <div className="card" style={{borderRadius: "16px", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", padding: "1.75rem", background: "white", display: "flex", flexDirection: "column"}}>
            <div>
              <div style={{display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.35rem"}}>
                <div style={{width: "32px", height: "32px", borderRadius: "8px", background: "#EFF6FF", color: "#2563EB", display: "flex", alignItems: "center", justifyContent: "center"}}>
                  <Icon name="book-open" style={{width: "18px", height: "18px"}} />
                </div>
                <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>📚 Circulation Rules</h3>
              </div>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.5rem"}}>
                Configure how books are issued, returned, and renewed across the institution.
              </p>


              <div className="form-group" style={{marginBottom: "1.25rem"}}>
                <label className="form-label" style={{fontWeight: "700", fontSize: "0.88rem", color: "var(--color-navy-dark)", display: "flex", justifyContent: "space-between"}}>
                  <span>Default Issue Period *</span>
                  <span style={{color: "#2563EB", fontWeight: "800"}}>15 Days (Institutional Policy)</span>
                </label>
                <div style={{position: "relative"}}>
                  <input type="number" id="set-issue-period" className="form-input" defaultValue={cfg.issuePeriodDays} min="1" max="15" step="1" required style={{fontWeight: "700", fontSize: "1rem", paddingRight: "4.5rem", borderRadius: "8px"}} />
                  <span style={{position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", fontSize: "0.85rem", fontWeight: "700", color: "var(--color-text-muted)", pointerEvents: "none"}}>Days</span>
                </div>
                <div style={{fontSize: "0.78rem", color: "var(--color-text-muted)", marginTop: "0.35rem"}}>
                  Every book is issued for a maximum of 15 days. (Allowed range: 1 to 15 days).
                </div>
              </div>


              <div className="form-group" style={{marginBottom: "1.25rem"}}>
                <label className="form-label" style={{fontWeight: "700", fontSize: "0.88rem", color: "var(--color-navy-dark)", display: "flex", justifyContent: "space-between"}}>
                  <span>Overdue Fine Rate *</span>
                  <span style={{color: "#DC2626", fontWeight: "800"}}>₹{cfg.overdueFinePerDay} / day</span>
                </label>
                <div style={{position: "relative"}}>
                  <span style={{position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", fontSize: "0.95rem", fontWeight: "800", color: "var(--color-navy-dark)", pointerEvents: "none"}}>₹</span>
                  <input type="number" id="set-overdue-fine" className="form-input" defaultValue={cfg.overdueFinePerDay} min="0" step="0.5" required style={{fontWeight: "700", fontSize: "1rem", paddingLeft: "2rem", borderRadius: "8px"}} />
                </div>
                <div style={{fontSize: "0.78rem", color: "var(--color-text-muted)", marginTop: "0.35rem"}}>
                  Fine starts from the day after the due date. (Calendar day calculation).
                </div>
              </div>


              <div className="form-group" style={{marginBottom: "1.25rem"}}>
                <label className="form-label" style={{fontWeight: "700", fontSize: "0.88rem", color: "var(--color-navy-dark)"}}>
                  Maximum Books Per Student
                </label>
                <input type="number" id="set-max-books" className="form-input" defaultValue={cfg.maxBooksPerStudent || 3} min="1" max="10" step="1" required style={{fontWeight: "700", fontSize: "1rem", borderRadius: "8px"}} />
                <div style={{fontSize: "0.78rem", color: "var(--color-text-muted)", marginTop: "0.35rem"}}>
                  Maximum active book borrowings allowed per student simultaneously.
                </div>
              </div>


              <div style={{background: "#F8FAFC", border: "1px solid var(--color-border)", borderRadius: "10px", padding: "1rem", marginTop: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between"}}>
                <div>
                  <div style={{fontWeight: "700", fontSize: "0.9rem", color: "var(--color-navy-dark)"}}>Allow Book Reissue</div>
                  <div style={{fontSize: "0.78rem", color: "var(--color-text-muted)"}}>Allow eligible books to be reissued for another 15-day period</div>
                </div>
                <label style={{position: "relative", display: "inline-block", width: "44px", height: "24px", cursor: "pointer"}}>
                  <input type="checkbox" id="set-reissue-enabled" defaultChecked={(cfg.reissueEnabled !== false)} style={{opacity: "0", width: "0", height: "0"}} />
                  <span className="toggle-slider" style={{position: "absolute", top: "0", left: "0", right: "0", bottom: "0", backgroundColor: cfg.reissueEnabled !== false ? '#2563EB' : '#CBD5E1', transition: ".3s", borderRadius: "24px"}}>
                    <span style={{position: "absolute", content: "''", height: "18px", width: "18px", left: cfg.reissueEnabled !== false ? '22px' : '3px', bottom: "3px", backgroundColor: "white", transition: ".3s", borderRadius: "50%"}}></span>
                  </span>
                </label>
              </div>
            </div>
          </div>


          <div className="card" style={{borderRadius: "16px", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", padding: "1.75rem", background: "white", display: "flex", flexDirection: "column", justifyContent: "space-between"}}>
            <div>
              <div style={{display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.35rem"}}>
                <div style={{width: "32px", height: "32px", borderRadius: "8px", background: "#FEF3C7", color: "#D97706", display: "flex", alignItems: "center", justifyContent: "center"}}>
                  <Icon name="bell" style={{width: "18px", height: "18px"}} />
                </div>
                <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>🔔 Return & Reissue Reminders</h3>
              </div>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.5rem"}}>
                Notify students when their issued books are approaching the due date.
              </p>


              <div style={{background: "#F8FAFC", border: "1px solid var(--color-border)", borderRadius: "10px", padding: "1rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.75rem"}}>
                <input type="checkbox" id="set-reminders-enabled" defaultChecked={(cfg.returnRemindersEnabled !== false)} style={{width: "18px", height: "18px", accentColor: "#2563EB", cursor: "pointer"}} />
                <label htmlFor="set-reminders-enabled" style={{fontWeight: "700", fontSize: "0.9rem", color: "var(--color-navy-dark)", cursor: "pointer"}}>
                  Enable return & reissue reminders
                </label>
              </div>


              <div style={{marginBottom: "1.25rem"}}>
                <label className="form-label" style={{fontWeight: "700", fontSize: "0.88rem", color: "var(--color-navy-dark)", marginBottom: "0.6rem", display: "block"}}>
                  Official Reminder Schedule
                </label>
                <div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem"}}>

                  <div style={{background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "10px", padding: "0.75rem 0.5rem", textAlign: "center"}}>
                    <div style={{fontWeight: "800", color: "#1E40AF", fontSize: "0.9rem"}}>Day 13</div>
                    <div style={{fontSize: "0.75rem", color: "#2563EB", fontWeight: "600", marginTop: "2px"}}>2 days remaining</div>
                  </div>

                  <div style={{background: "#FEF3C7", border: "1px solid #FCD34D", borderRadius: "10px", padding: "0.75rem 0.5rem", textAlign: "center"}}>
                    <div style={{fontWeight: "800", color: "#92400E", fontSize: "0.9rem"}}>Day 14</div>
                    <div style={{fontSize: "0.75rem", color: "#D97706", fontWeight: "600", marginTop: "2px"}}>1 day remaining</div>
                  </div>

                  <div style={{background: "#FEE2E2", border: "1px solid #FCA5A5", borderRadius: "10px", padding: "0.75rem 0.5rem", textAlign: "center"}}>
                    <div style={{fontWeight: "800", color: "#991B1B", fontSize: "0.9rem"}}>Day 15</div>
                    <div style={{fontSize: "0.75rem", color: "#DC2626", fontWeight: "600", marginTop: "2px"}}>Due today</div>
                  </div>

                </div>
              </div>


              <div>
                <label className="form-label" style={{fontWeight: "700", fontSize: "0.85rem", color: "var(--color-navy-dark)", marginBottom: "0.5rem", display: "block"}}>
                  Notification Message Preview
                </label>
                <div style={{background: "#F8FAFC", border: "1px solid var(--color-border)", borderRadius: "10px", padding: "0.85rem", fontSize: "0.78rem", color: "var(--color-text-dark)"}}>
                  <div style={{marginBottom: "0.5rem"}}>
                    <strong style={{color: "#1E40AF"}}>Day 13:</strong> <em>"Your library book '[Title]' is due in 2 days. Please return or reissue it before the due date."</em>
                  </div>
                  <div style={{marginBottom: "0.5rem"}}>
                    <strong style={{color: "#D97706"}}>Day 14:</strong> <em>"Your library book '[Title]' is due tomorrow. Please return or reissue it before the due date."</em>
                  </div>
                  <div>
                    <strong style={{color: "#DC2626"}}>Day 15:</strong> <em>"Your library book '[Title]' is due today. Please return or reissue it today to avoid overdue fines."</em>
                  </div>
                </div>
              </div>
            </div>
          </div>


          <div className="card" style={{borderRadius: "16px", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", padding: "1.75rem", background: "white", display: "flex", flexDirection: "column"}}>
            <div>
              <div style={{display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.35rem"}}>
                <div style={{width: "32px", height: "32px", borderRadius: "8px", background: "#ECFDF5", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center"}}>
                  <Icon name="book-plus" style={{width: "18px", height: "18px"}} />
                </div>
                <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>📖 New Book Notifications</h3>
              </div>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.5rem"}}>
                Notify students whenever a new book is added to the library collection.
              </p>


              <div style={{background: "#F8FAFC", border: "1px solid var(--color-border)", borderRadius: "10px", padding: "1rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.75rem"}}>
                <input type="checkbox" id="set-new-book-notif-enabled" defaultChecked={(cfg.newBookNotificationsEnabled !== false)} style={{width: "18px", height: "18px", accentColor: "#059669", cursor: "pointer"}} />
                <label htmlFor="set-new-book-notif-enabled" style={{fontWeight: "700", fontSize: "0.9rem", color: "var(--color-navy-dark)", cursor: "pointer"}}>
                  Notify students when a new book is released
                </label>
              </div>


              <div style={{background: "#ECFDF5", border: "1px solid #A7F3D0", borderRadius: "10px", padding: "1rem"}}>
                <div style={{fontWeight: "800", fontSize: "0.85rem", color: "#065F46", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.5px"}}>
                  Notification Pipeline
                </div>
                <div style={{display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.8rem", color: "#047857", fontWeight: "600"}}>
                  <div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
                    <Icon name="check-circle-2" style={{width: "16px", height: "16px", color: "#10B981"}} />
                    <span>1. New book created & validated</span>
                  </div>
                  <div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
                    <Icon name="check-circle-2" style={{width: "16px", height: "16px", color: "#10B981"}} />
                    <span>2. Firestore book write succeeds</span>
                  </div>
                  <div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
                    <Icon name="check-circle-2" style={{width: "16px", height: "16px", color: "#10B981"}} />
                    <span>3. Broadcast notification dispatched to students</span>
                  </div>
                </div>
              </div>
            </div>
          </div>


          <div className="card" style={{borderRadius: "16px", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", padding: "1.75rem", background: "white", display: "flex", flexDirection: "column"}}>
            <div>
              <div style={{display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.35rem"}}>
                <div style={{width: "32px", height: "32px", borderRadius: "8px", background: "#F3E8FF", color: "#7E22CE", display: "flex", alignItems: "center", justifyContent: "center"}}>
                  <Icon name="rotate-cw" style={{width: "18px", height: "18px"}} />
                </div>
                <h3 style={{margin: "0", fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>🔄 Reissue Policy Details</h3>
              </div>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.85rem", marginBottom: "1.5rem"}}>
                A successful book reissue starts a fresh 15-day lending period.
              </p>

              <div style={{background: "#FAF5FF", border: "1px solid #E9D5FF", borderRadius: "10px", padding: "1rem"}}>
                <div style={{fontWeight: "800", fontSize: "0.85rem", color: "#6B21A8", marginBottom: "0.75rem", textTransform: "uppercase", letterSpacing: "0.5px"}}>
                  Reissue Lifecycle Example
                </div>

                <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", fontSize: "0.8rem"}}>
                  <div style={{background: "white", border: "1px solid #F3E8FF", borderRadius: "8px", padding: "0.6rem"}}>
                    <div style={{fontWeight: "700", color: "#7E22CE"}}>Original Issue</div>
                    <div style={{color: "var(--color-text-muted)", marginTop: "2px"}}>Issued: 01 September</div>
                    <div style={{fontWeight: "700", color: "#1E40AF", marginTop: "2px"}}>Due: 15 September</div>
                  </div>

                  <div style={{background: "white", border: "1px solid #F3E8FF", borderRadius: "8px", padding: "0.6rem"}}>
                    <div style={{fontWeight: "700", color: "#059669"}}>After Reissue</div>
                    <div style={{color: "var(--color-text-muted)", marginTop: "2px"}}>Reissued: 15 September</div>
                    <div style={{fontWeight: "700", color: "#059669", marginTop: "2px"}}>New Due: 30 September</div>
                  </div>
                </div>
                <div style={{fontSize: "0.75rem", color: "#7E22CE", marginTop: "0.75rem", fontStyle: "italic"}}>
                  * Historical issue records and original due dates are preserved in transaction history.
                </div>
              </div>
            </div>
          </div>

        </div>
      </form></>);
  }

  }
}

export function LibrarySettingsView() {
  const {model, portal}=usePage(createPage)
  return <>{model.content()}{portal}</>
}

function checkbox(id:string) {
  const field=input(id)
  if(!(field instanceof HTMLInputElement))throw new Error(id)
  return field
}
