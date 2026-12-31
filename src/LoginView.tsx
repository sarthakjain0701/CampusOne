import { useRef, useState, type SyntheticEvent } from 'react'
import { Icon, logoFallback as fallback } from './ui/Icon'
import { openReactModal } from './ui/Overlays'

function showFailure(error: unknown) {
  UIService.showToast(error instanceof Error ? error.message : String(error), 'danger')
}

export function LoginView() {
  const email = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const [visible, setVisible] = useState(false)
  const [status, setStatus] = useState<'ready' | 'pending' | 'failed'>('ready')

  function reset(event: SyntheticEvent) {
    event.preventDefault()
    let submitting = false
    const handleResetSubmit = async () => {
      if (submitting) return
      const input = document.getElementById('reset-password-email') as HTMLInputElement | null
      const address = String(input?.value || '').trim().toLowerCase()
      if (!address) {
        UIService.showToast('Please enter your official @poornima.org email address.', 'warning')
        input?.focus()
        return
      }
      if (!/^[^\s@]+@poornima\.org$/i.test(address)) {
        UIService.showToast('Password reset is restricted to official @poornima.org email addresses.', 'danger')
        input?.focus()
        return
      }
      if (!window.authService?.resetPassword) {
        UIService.showToast('Auth service is not available.', 'danger')
        return
      }
      submitting = true
      try {
        await authService.resetPassword(address)
        UIService.closeModal()
        UIService.showToast('Password reset email sent! Check your inbox.', 'success')
      } catch (error) {
        showFailure(error)
      } finally {
        submitting = false
      }
    }
    openReactModal(
      'Reset Password',
      <form id="reset-password-form" onSubmit={e => { e.preventDefault(); void handleResetSubmit() }}>
        <p style={{fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 0, marginBottom: '0.85rem'}}>
          Enter your official <strong>@poornima.org</strong> email address to receive a password reset link.
        </p>
        <div className="form-group" style={{marginBottom: 0}}>
          <label htmlFor="reset-password-email" className="form-label">Official Email Address</label>
          <input
            id="reset-password-email"
            type="email"
            className="form-control"
            placeholder="name@poornima.org"
            defaultValue={email.current?.value.trim() || ''}
            autoComplete="email"
            required
          />
        </div>
      </form>,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Send Reset Link', className: 'btn-primary', onClick: () => { void handleResetSubmit() } }
      ]
    )
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || !email.current || !password.current) return
    pending.current = true
    setStatus('pending')
    try {
      // The centralized observer handles navigation, including session restores.
      const user = await authService.login(email.current.value, password.current.value)
      if (FirebaseService.currentUser?.uid === user.uid)
        UIService.showToast(`Welcome back, ${user.name}!`, 'success')
    } catch (error) {
      pending.current = false
      if (!email.current) return
      showFailure(error)
      setStatus('failed')
    }
  }

  return (
    <div className="login-page">
      <div className="login-blob login-blob-1"></div>
      <div className="login-blob login-blob-2"></div>
      <div className="login-layout">
        <div className="login-branding">
          <div className="login-brand-header" style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.45rem'}}>
            <img src="assets/logo/CampusOne_Wordmark.png" alt="CampusOne Logo" className="login-brand-logo" style={{objectFit: 'contain'}} onError={fallback} />
            <p style={{margin: '0', fontSize: '0.9rem', fontWeight: '700', color: '#1E40AF', letterSpacing: '0.04em', textTransform: 'uppercase'}}>One Campus, One Platform &bull; Poornima Group of College</p>
          </div>
          <div className="login-headline">
            <div className="login-headline-dark">Learn Today,</div>
            <div className="login-headline-gradient">Lead Tomorrow</div>
          </div>
          <div className="login-supporting">
            <p>Empowering students, faculty and staff with a</p>
            <p>smarter, simpler and more connected learning experience.</p>
          </div>
          <div className="login-features">
            <div className="login-feature-item">
              <div className="login-feature-icon">
                <Icon name="graduation-cap" />
              </div>
              <div className="login-feature-text">Quality<br/>Education</div>
            </div>
            <div className="login-feature-divider"></div>
            <div className="login-feature-item">
              <div className="login-feature-icon">
                <Icon name="users" />
              </div>
              <div className="login-feature-text">Experienced<br/>Faculty</div>
            </div>
            <div className="login-feature-divider"></div>
            <div className="login-feature-item">
              <div className="login-feature-icon">
                <Icon name="trending-up" />
              </div>
              <div className="login-feature-text">Holistic<br/>Development</div>
            </div>
          </div>
          <div className="login-quote">
            <span>Together Towards Excellence</span>
            <div className="login-quote-line"></div>
          </div>
        </div>
        <div className="login-panel-wrapper">
          <div className="login-card">
            <div className="login-header" style={{textAlign: 'left'}}>
              <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', marginBottom: '1.5rem'}}>
                <img src="assets/logo/CampusOne_Wordmark.png" alt="CampusOne Logo" style={{height: '62px', width: 'auto', maxWidth: '100%', objectFit: 'contain'}} onError={fallback} />
                <span style={{fontSize: '0.68rem', fontWeight: '700', color: '#163A8A', letterSpacing: '0.04em', textTransform: 'uppercase', textAlign: 'center', lineHeight: '1.4'}}>One Campus, One Platform &bull; Poornima Group of College</span>
              </div>
              <h1 style={{textAlign: 'left', marginBottom: '0.4rem', color: '#071D49', fontSize: '1.65rem', letterSpacing: '-0.02em'}}>Welcome Back!</h1>
              <p style={{textAlign: 'left', color: '#475569', fontSize: '0.9rem', lineHeight: '1.5', marginBottom: '1.75rem'}}>Sign in to access your dashboard and continue your learning journey.</p>
            </div>
            <form id="login-form" onSubmit={submit}>
              <div className="form-group" style={{marginBottom: '1.25rem'}}>
                <label className="form-label login-label" htmlFor="login-email" style={{textAlign: 'left', display: 'block', marginBottom: '0.5rem', color: '#1E3A8A'}}>Email Address</label>
                <div className="input-container" style={{position: 'relative'}}>
                  <Icon name="mail" className="input-icon" style={{position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#3B82F6'}} />
                  <input type="email" id="login-email" autoComplete="username" className="form-input login-input" placeholder="name@poornima.org" required ref={email} defaultValue="" style={{width: '100%', paddingLeft: '2.75rem', paddingRight: '1rem', height: '46px', borderRadius: '10px', border: '1px solid #CBD5E1'}} />
                </div>
              </div>
              <div className="form-group" id="password-group" style={{marginBottom: '1.5rem'}}>
                <label className="form-label login-label" htmlFor="login-password" style={{textAlign: 'left', display: 'block', marginBottom: '0.5rem', color: '#1E3A8A'}}>Password</label>
                <div className="input-container" style={{position: 'relative'}}>
                  <Icon name="lock" className="input-icon" style={{position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#3B82F6'}} />
                  <input ref={password} type={visible ? 'text' : 'password'} id="login-password" autoComplete="current-password" className="form-input login-input" placeholder="••••••••" required style={{width: '100%', paddingLeft: '2.75rem', paddingRight: '3rem', height: '46px', borderRadius: '10px', border: '1px solid #CBD5E1'}} />
                  <button type="button" id="toggle-pw-btn" className="toggle-password login-toggle-pw" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'} style={{position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#3B82F6', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '0 0.25rem'}}>
                    <Icon name={visible ? 'eye-off' : 'eye'} id="toggle-pw-icon" />
                  </button>
                </div>
              </div>
              <button type="submit" disabled={status === 'pending'} id="btn-login-submit" className="btn-primary login-btn" style={{width: '100%', height: '48px', borderRadius: '8px', marginTop: '0.5rem', marginBottom: '1.5rem', fontSize: '1rem', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'}}>
                {status === 'pending' ? <><Icon name="loader" className="spin" /> LOGGING IN...</>
                  : status === 'failed' ? 'LOG IN' : <>LOG IN <Icon name="arrow-right" style={{width: '18px', height: '18px'}} /></>}
              </button>
              <div style={{textAlign: 'center', marginBottom: '1.25rem'}}>
                <a href="#" onClick={reset} style={{color: '#1D4ED8', fontSize: '0.9rem', fontWeight: '600', textDecoration: 'none'}}>Forgot Password?</a>
              </div>
            </form>
            <div style={{borderTop: '1px solid #DCE5F0', paddingTop: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: '#475569', fontSize: '0.78rem', fontWeight: '500'}}>
              <Icon name="shield-check" style={{width: '14px', height: '14px', color: '#1D4ED8'}} />
              <span>Secure &bull; Trusted &bull; Always</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
