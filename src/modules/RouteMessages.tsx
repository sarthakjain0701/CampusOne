import { Icon } from '../ui/Icon'
import { router } from '../routing/router'

export function SettingsDenied(){return (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "5rem 2rem", textAlign: "center"}}>
          <div style={{width: "72px", height: "72px", borderRadius: "50%", background: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem", boxShadow: "0 4px 12px rgba(239,68,68,0.2)"}}>
            <Icon name="shield-alert" style={{width: "36px", height: "36px", color: "#DC2626"}} />
          </div>
          <h1 style={{fontSize: "1.8rem", fontWeight: "800", color: "#991B1B", margin: "0 0 0.75rem 0"}}>Access Denied</h1>
          <p style={{color: "#475569", fontSize: "1rem", maxWidth: "440px", margin: "0 auto 0.5rem auto", lineHeight: "1.6"}}>
            You are not authorized to access <strong>System Settings</strong>.
          </p>
          <p style={{color: "#64748B", fontSize: "0.875rem", maxWidth: "440px", margin: "0 auto 2rem auto", lineHeight: "1.6"}}>
            System Settings are restricted to <strong>Admin</strong> users only.
          </p>
          <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('dashboard') }} style={{fontWeight: "700"}}>
            <Icon name="arrow-left" /> Return to Dashboard
          </button>
        </div></>)}

export function PageNotFound(){return (<><div style={{textAlign: "center", padding: "4rem 2rem"}}>
        <div style={{fontSize: "4rem", color: "var(--color-text-light)", marginBottom: "1rem"}}>🔍</div>
        <h2 style={{fontSize: "1.5rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>Page Not Found</h2>
        <p style={{color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>The page you're looking for doesn't exist or has been moved.</p>
        <button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('dashboard') }}><Icon name="home" /> Return to Dashboard</button>
      </div></>)}
