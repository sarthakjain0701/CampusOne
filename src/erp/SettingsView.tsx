import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { router } from '../routing/router'
import { useState } from 'react'
export function SettingsView(){
  const [migrating,setMigrating]=useState(false)
  async function runReferenceMigration() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Access Denied: Only Admin can run migration.', 'danger');
      return;
    }

    UIService.showConfirm("Run Reference Data Migration", "Are you sure you want to run the Firestore Reference Data Migration? This action is conflict-safe.", async () => {
      setMigrating(true)

      try {
        if (!window.ReferenceMigrationService) {
          throw new Error("ReferenceMigrationService is not loaded.");
        }

        const result = await window.ReferenceMigrationService.runMigration();

        if (result.status === 'SUCCESS' && result.report) {
          const r = result.report;
          openReactModal(
            'Migration Completed Successfully',
            <div style={{fontSize: '0.9rem', lineHeight: '1.6'}}>
              <p style={{marginTop: 0}}>The Firestore reference data migration finished.</p>
              <ul style={{paddingLeft: '1.25rem', margin: 0}}>
                <li><strong>Subjects:</strong> {r.subjects.created} created, {r.subjects.existing} existing, {r.subjects.errors} errors.</li>
                <li><strong>Classes:</strong> {r.classes.created} created, {r.classes.existing} existing, {r.classes.errors} errors.</li>
                <li><strong>Departments:</strong> {r.departments.created} created, {r.departments.existing} existing, {r.departments.errors} errors.</li>
                <li><strong>Conflicts:</strong> {r.conflicts.length}</li>
              </ul>
            </div>,
            [{ text: 'Close', className: 'btn-primary', onClick: () => UIService.closeModal() }]
          );
          UIService.showToast("Migration completed successfully.", "success");
        } else {
          openReactModal(
            'Migration Failed',
            <p style={{fontSize: '0.9rem', color: 'var(--color-danger)', margin: 0}}>{result.message || 'Migration did not complete.'}</p>,
            [{ text: 'Close', className: 'btn-primary', onClick: () => UIService.closeModal() }]
          );
          UIService.showToast("Migration failed.", "danger");
        }
      } catch (e) {
        console.error(e);
        const msg = e instanceof Error ? e.message : String(e);
        openReactModal(
          'Migration Error',
          <p style={{fontSize: '0.9rem', color: 'var(--color-danger)', margin: 0}}>{msg}</p>,
          [{ text: 'Close', className: 'btn-primary', onClick: () => UIService.closeModal() }]
        );
        UIService.showToast("Migration error occurred.", "danger");
      } finally {
        setMigrating(false)
      }
    });
  }

  function resetData() {
    // Guard here too — resetData can't be called by non-Admin either
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Access Denied: Only Admin can reset system data.', 'danger');
      return;
    }
    UIService.showConfirm("Reset Database Seed", "Reset database with default Poornima Group sample data?", () => {
      DataStore.seedData();
      UIService.showToast("Database re-seeded successfully!", "success");
      router.renderCurrentView();
    });
  }

  async function runPhaseBDryRun() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Access Denied: Admin only.', 'danger');
      return;
    }
    try {
      if (!window.PhaseBMigrationService) throw new Error('PhaseBMigrationService not loaded.');
      const audit = await window.PhaseBMigrationService.runDryRunAudit();
      const html = (<><div style={{fontSize: "0.88rem", lineHeight: "1.55"}}>
          <p style={{marginTop: "0", color: "#475569"}}>Read-only audit completed at <code>{audit.generatedAt}</code>. Zero records were modified.</p>
          <ul style={{paddingLeft: "1.25rem"}}>
            <li><strong>Local Holidays:</strong> {audit.localHolidays.count} local | {audit.localHolidays.newForFirestore} ready for Firestore | {audit.localHolidays.conflicts.length} conflicts</li>
            <li><strong>Student PII Split:</strong> {audit.studentPiiSplit.checked} roster docs checked | {audit.studentPiiSplit.requiresPiiMigration.length} docs have PII fields on <code>authorizedUsers</code></li>
            <li><strong>Hall Tickets Split:</strong> {audit.hallTicketSplit.checked} tickets checked | {audit.hallTicketSplit.legacySingleDocTickets.length} legacy single-doc tickets</li>
            <li><strong>Semester Metadata:</strong> {audit.semesterTagging.attendanceMissingSemester} attendance, {audit.semesterTagging.midTermMarksMissingSemester} mid-term marks, {audit.semesterTagging.examResultsMissingSemester} exam results missing semester tag | {audit.semesterTagging.uncertainFlaggedForReview.length} uncertain records flagged for review</li>
          </ul>
        </div></>);
      openReactModal('Phase B Dry-Run Audit Report', html, [
        { text: 'Close', className: 'btn-primary', onClick: () => UIService.closeModal() }
      ]);
    } catch (e) {
      UIService.showToast((e instanceof Error ? e.message : String(e)) || 'Dry-run audit failed.', 'danger');
    }
  }

  async function reconcileLocalHolidays() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'ADMIN') {
      UIService.showToast('Access Denied: Admin only.', 'danger');
      return;
    }
    try {
      if (!window.PhaseBMigrationService) throw new Error('PhaseBMigrationService not loaded.');
      const preview = await window.PhaseBMigrationService.reconcileLocalHolidaysToFirestore({ dryRun: true });
      UIService.showConfirm(
        'Reconcile Local Holidays to Firestore',
        `Dry-run found ${preview.totalLocal} local holiday(s): ${preview.inserted} new to insert, ${preview.skippedExisting} already synced, ${preview.conflicts.length} conflict(s). Local storage records will be preserved. Proceed?`,
        async () => {
          try {
            const committed = await window.PhaseBMigrationService.reconcileLocalHolidaysToFirestore({ dryRun: false });
            UIService.showToast(`Synced ${committed.inserted} holiday(s); skipped ${committed.skippedExisting}; ${committed.conflicts.length} conflict(s).`, 'success');
          } catch (commitErr) {
            UIService.showToast((commitErr instanceof Error ? commitErr.message : String(commitErr)) || 'Holiday reconciliation failed.', 'danger');
          }
        }
      );
    } catch (e) {
      UIService.showToast((e instanceof Error ? e.message : String(e)) || 'Holiday reconciliation failed.', 'danger');
    }
  }
    // ── BACKEND/SERVICE-LAYER AUTHORIZATION GUARD ──────────────────────────
    // Independently verify role at render time. This blocks direct JS calls
    // (e.g. SettingsView.render()) even if navigation guard is bypassed.
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'ADMIN') {
      return (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "5rem 2rem", textAlign: "center"}}>
          <div style={{width: "72px", height: "72px", borderRadius: "50%", background: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem", boxShadow: "0 4px 12px rgba(239,68,68,0.2)"}}>
            <Icon name="shield-alert" style={{width: "36px", height: "36px", color: "#DC2626"}} />
          </div>
          <h1 style={{fontSize: "1.8rem", fontWeight: "800", color: "#991B1B", margin: "0 0 0.75rem 0"}}>Access Denied</h1>
          <p style={{color: "#475569", fontSize: "1rem", maxWidth: "440px", margin: "0 auto 0.5rem auto", lineHeight: "1.6"}}>
            You are not authorized to access <strong>System Settings</strong>.
          </p>
          <p style={{color: "#64748B", fontSize: "0.875rem", maxWidth: "440px", margin: "0 auto 2rem auto", lineHeight: "1.6"}}>
            System Settings are restricted to <strong>Admin</strong> users only.
            Your current role — <strong>{user ? user.role : 'Unknown'}</strong> — does not have permission to view or modify system configuration.
          </p>
          <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('dashboard') }} >
            <Icon name="arrow-left" /> Return to Dashboard
          </button>
        </div></>);
    }
    // ── END GUARD ───────────────────────────────────────────────────────────

    return (<><div className="page-header">
        <h1>System Settings</h1>
        <p>Configure attendance warning thresholds, notification rules, database seed data, and system migrations.</p>
      </div>

      <div className="form-grid-3">
        <div className="form-card">
          <div className="form-section-title" style={{borderBottom: "none", marginBottom: "1rem", paddingBottom: "0"}}><Icon name="sliders" /> Attendance Rules & Thresholds</div>

          <div className="form-group">
            <label className="form-label">Minimum Attendance Requirement (%)</label>
            <input type="number" className="form-input" defaultValue="75" min="50" max="100" />
            <p style={{fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "4px"}}>Students falling below this requirement receive warning alerts.</p>
          </div>

          <div className="form-group">
            <label className="form-label">Critical Warning Threshold (%)</label>
            <input type="number" className="form-input" defaultValue="65" min="40" max="74" />
          </div>

          <button className="btn-primary" data-action="UIService.showToast" onClick={() => { UIService.showToast('Threshold settings saved.', 'success') }} style={{width: "100%"}}>
            Save Rule Preferences
          </button>
        </div>

        <div className="form-card">
          <div className="form-section-title" style={{borderBottom: "none", marginBottom: "1rem", paddingBottom: "0"}}><Icon name="database" /> Reference Data Migration</div>
          <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>
            Safely migrate baseline static reference data (Subjects, Classes, Departments) to authoritative Firestore collections.
            This action is idempotent and conflict-safe.
          </p>

          <button id="btn-run-migration" disabled={migrating} className="btn-secondary" data-action="SettingsView.runReferenceMigration" onClick={() => { runReferenceMigration() }} style={{width: "100%"}}>
            {migrating ? <><i className="lucide lucide-loader" /> Migrating...</> : <><Icon name="server" /> Run Live Migration</>}
          </button>
        </div>

        <div className="form-card">
          <div className="form-section-title" style={{borderBottom: "none", marginBottom: "1rem", paddingBottom: "0"}}><Icon name="shield-check" /> Phase B Migration & Audit</div>
          <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: "1rem"}}>
            Inspect local storage holidays, legacy hall tickets, student PII separation, and untagged semester records via non-destructive dry run.
          </p>
          <div style={{display: "flex", flexDirection: "column", gap: "0.5rem"}}>
            <button id="btn-phaseb-dryrun" className="btn-secondary" data-action="SettingsView.runPhaseBDryRun" onClick={() => { runPhaseBDryRun() }} style={{width: "100%"}}>
              <Icon name="search-check" /> Run Dry-Run Audit
            </button>
            <button id="btn-phaseb-reconcile-hol" className="btn-primary" data-action="SettingsView.reconcileLocalHolidays" onClick={() => { reconcileLocalHolidays() }} style={{width: "100%"}}>
              <Icon name="calendar-check" /> Reconcile Local Holidays
            </button>
          </div>
        </div>

        <div className="form-card" style={{border: "1px solid var(--color-danger-bg)"}}>
          <div className="form-section-title" style={{borderBottom: "none", marginBottom: "1rem", paddingBottom: "0", color: "var(--color-danger)"}}><Icon name="alert-triangle" /> Database Seed & Reset</div>
          <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>
            Reset local data store with default Poornima Group of Education sample records (Students, Faculty, Subjects, Classes, Attendance).
          </p>

          <button className="btn-danger" data-action="SettingsView.resetData" onClick={() => { resetData() }} style={{width: "100%"}}>
            <Icon name="refresh-cw" /> Reset & Re-Seed Database
          </button>
        </div>
      </div></>);
}
