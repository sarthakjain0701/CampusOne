import { useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { router } from '../routing/router'
import { field } from './Catalog'

export function ChangePasswordView() {
  const pending=useRef(false)
  const [saving,setSaving]=useState(false)
  async function handleSubmit(event:React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const newPwd = field('new-password');
    const confirmPwd = field('confirm-password');
    if (pending.current) return

    if (newPwd !== confirmPwd) {
      UIService.showToast("Passwords do not match.", "danger");
      return;
    }

    if (!window.FirebaseService || !window.FirebaseService.auth || !window.FirebaseService.db) {
      UIService.showToast("Firebase services are offline.", "danger");
      return;
    }

    const authUser = window.FirebaseService.auth.currentUser;
    if (!authUser) {
      UIService.showToast("Authentication session lost. Please log in again.", "danger");
      router.logout();
      return;
    }

    pending.current=true
    setSaving(true)

    try {
      // 1. Update Firebase Auth Password
      await authUser.updatePassword(newPwd);

      // 2. Update Firestore mustChangePassword flag
      const currentUser = authService.getCurrentUser();
      if (!currentUser?.email || currentUser.uid !== authUser.uid) return
      let collectionName = '';
      if (currentUser.role === 'STUDENT') collectionName = 'authorizedUsers';
      if (currentUser.role === 'FACULTY' || currentUser.role === 'LAB_ASSISTANT' || currentUser.role === 'LIBRARIAN') collectionName = 'faculties';
      if (currentUser.role === 'ADMIN') collectionName = 'admins';

      await window.FirebaseService.db.collection(collectionName).doc(currentUser.email).update({
        mustChangePassword: false,
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      });

      // 2.5 Sync with central users collection
      if (currentUser.uid) {
        await window.FirebaseService.db.collection('users').doc(currentUser.uid).update({
          mustChangePassword: false,
          updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
        }).catch(e => console.warn("Central sync notice:", e));
      }

      // 3. Update local session state
      if (authService.getCurrentUser()?.uid !== authUser.uid) return
      currentUser.mustChangePassword = false;
      window.DataStore.setCurrentUser(currentUser);
      localStorage.setItem('pas_session_user', JSON.stringify(currentUser));

      UIService.showToast("Password updated successfully!", "success");
      const targetRoute = currentUser.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard';
      router.navigateTo(targetRoute);
    } catch (err) {
      console.error(err);
      UIService.showToast((err instanceof Error ? err.message : String(err)) || "Failed to update password.", "danger");
    } finally {
      pending.current=false
      setSaving(false)
    }
  }

    return (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "5rem 2rem", maxWidth: "500px", margin: "0 auto", textAlign: "center"}}>
        <div style={{width: "72px", height: "72px", borderRadius: "50%", background: "#FEF3C7", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem", boxShadow: "0 4px 12px rgba(245,158,11,0.2)"}}>
          <Icon name="key" style={{width: "36px", height: "36px", color: "#D97706"}} />
        </div>
        <h1 style={{fontSize: "1.8rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.75rem 0"}}>Update Password Required</h1>
        <p style={{color: "#475569", fontSize: "0.95rem", margin: "0 auto 2rem auto", lineHeight: "1.6"}}>
          For security reasons, you must change your default password before accessing the portal.
        </p>

        <form id="change-pwd-form" data-action="ChangePasswordView.handleSubmit" onSubmit={event => { handleSubmit(event) }} style={{width: "100%", textAlign: "left"}}>
          <div className="form-group" style={{marginBottom: "1.5rem"}}>
            <label className="form-label" htmlFor="new-password">New Password</label>
            <input type="password" autoComplete="new-password" id="new-password" className="form-input" style={{paddingLeft: "1rem"}} required minLength={6} placeholder="Enter a secure password" />
            <p style={{fontSize: "0.75rem", color: "#64748B", marginTop: "4px"}}>Password must be at least 6 characters long.</p>
          </div>

          <div className="form-group" style={{marginBottom: "2rem"}}>
            <label className="form-label" htmlFor="confirm-password">Confirm Password</label>
            <input type="password" autoComplete="new-password" id="confirm-password" className="form-input" style={{paddingLeft: "1rem"}} required minLength={6} placeholder="Confirm your new password" />
          </div>

          <button type="submit" id="btn-pwd-submit" disabled={saving} className="btn-primary" style={{width: "100%", justifyContent: "center"}}>
            {saving ? <><Icon name="loader" className="spin" /> UPDATING...</> : <><Icon name="check-circle" /> Save & Continue</>}
          </button>
        </form>
      </div></>);
}
