import { studentDashboard } from '../dashboards/StudentData'
import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { router, type Screen } from '../routing/router'

type Details = {student?:DocumentFields|null; faculty?:DocumentFields|null; error?:string}
const display=(value:unknown)=>String(value ?? '')
let cached: {key:string; data:Details} | undefined
export function resetProfile(){cached=undefined}

async function fetchProfile(user:Screen['user']):Promise<Details> {

        const userEmail = (user.email || '').toLowerCase().trim();

        if (user.role === 'STUDENT') {
          let resolved = null;
          if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
            resolved = await studentService.resolveStudentProfile(user);
          }
          if (!resolved && typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
            const list = await studentService.getStudentsFromFirestore();
            resolved = (list || []).find(s =>
              (s.email && s.email.toLowerCase().trim() === userEmail) ||
              (user.uid && (s.uid === user.uid || s.userId === user.uid))
            ) || null;
          }
          return {student:resolved}
        } else if (user.role === 'FACULTY' || user.role === 'LAB_ASSISTANT') {
          let matchedFaculty = null;
          if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
            const facultyList = await facultyService.getFacultyFromFirestore();
            matchedFaculty = (facultyList || []).find(f =>
              (f.email && f.email.toLowerCase().trim() === userEmail) ||
              (user.uid && (f.uid === user.uid || f.userId === user.uid))
            ) || null;
          }
          return {faculty:matchedFaculty}
        }
        return {}
}

function copyEmail(email:string){
    if (!email || !navigator.clipboard) return;
    navigator.clipboard.writeText(email).then(() => {
      if (window.UIService) {
        UIService.showToast('Email copied', 'success');
      }
    }).catch(() => {});
}

export function ProfileView({screen}:{screen:Screen}){
  const user:Screen['user'] & {phone?:string}=screen.user
  const key=user.role+':'+(user.email || user.uid).toLowerCase().trim()
  const [profile,setProfile]=useState<Details|undefined>(()=>cached?.key===key ? cached.data : undefined)
  function retry(){resetProfile();setProfile(undefined)}
  useEffect(()=>{
    if(profile) return
    let cancelled=false
    let timer:number|undefined
    queueMicrotask(async ()=>{
      if(cancelled || router.currentView!=='profile')return
      try {
        const deadline=new Promise<never>((_,reject)=>{
          timer=window.setTimeout(()=>reject(Error('Request timed out')),10000)
        })
        const data=await Promise.race([fetchProfile(user),deadline])
        if(cancelled || authService.getCurrentUser()?.uid!==user.uid)return
        cached={key,data}
        setProfile(data)
        if(data.student && !studentDashboard.myStudent){
          studentDashboard.myStudent=data.student
          studentDashboard.profileMissing=false
          void router.renderCurrentView()
        }
      } catch(error) {
        if(cancelled)return
        console.error('ProfileView fetchData error:',error)
        setProfile({error:'Unable to load profile details from Firestore.'})
      } finally {clearTimeout(timer)}
    })
    return ()=>{cancelled=true;clearTimeout(timer)}
  },[key,profile])
    if (!profile) {
      return (<><style>{profileStyles}</style>
        <div className="page-header">
          <h1>User Profile</h1>
          <p>Personal details, role credentials, and contact information.</p>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "var(--color-primary, #1D4ED8)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted, #64748B)"}}>Loading your profile...</p>
        </div></>);
    }

    const displayName = (user.role === 'STUDENT' && profile.student && profile.student.name)
      || (profile.faculty && profile.faculty.name)
      || user.name
      || 'User';
    const displayEmail = user.email || '';
    const contactPhone = (user.role === 'STUDENT' && profile.student
      ? (profile.student.phone || profile.student.mobile || profile.student.contactNumber)
      : (profile.faculty && profile.faculty.phone))
      || user.phone
      || 'Not Provided';

    let roleDetails:React.ReactNode;
    if (user.role === 'STUDENT') {
      const s = profile.student;
      if (profile.error) {
        roleDetails = (<><div className="info-group" style={{gridColumn: "1 / -1"}}>
            <label>Profile Status</label>
            <p style={{color: "#DC2626"}}>{display(profile.error)}</p>
            <button type="button" className="btn-secondary btn-sm" style={{marginTop: "0.75rem"}} data-action="ProfileView.retry" onClick={() => { retry() }}>Retry</button>
          </div></>);
      } else if (s) {
        const regNo = s.registrationNumber || s.registrationNo || s.regNo || 'Not Available';
        const rollNo = s.rollNumber || s.rollNo || 'Not Available';
        const dept = s.department || 'Not Available';
        const sem = s.semester ? `Semester ${s.semester}` : 'Not Available';
        const sec = s.section ? `Section ${s.section}` : 'Not Available';
        const batchOrYear = s.enrollmentYear || s.batch || 'Not Available';

        roleDetails = (<><div className="info-group">
            <label>Roll Number</label>
            <p>{display(rollNo)}</p>
          </div>
          <div className="info-group">
            <label>Registration Number</label>
            <p><code>{display(regNo)}</code></p>
          </div>
          <div className="info-group">
            <label>Enrollment Number</label>
            <p>{display(s.enrollmentNumber || regNo)}</p>
          </div>
          <div className="info-group">
            <label>Programme &amp; Branch</label>
            <p>{display(s.programme || 'B.Tech')} — {display(s.branch || dept)}</p>
          </div>
          <div className="info-group">
            <label>Department</label>
            <p>{display(dept)}</p>
          </div>
          <div className="info-group">
            <label>Semester</label>
            <p>{display(sem)}</p>
          </div>
          <div className="info-group">
            <label>Section</label>
            <p>{display(sec)}</p>
          </div>
          <div className="info-group">
            <label>Academic Year / Batch</label>
            <p>{display(s.academicYear || batchOrYear)}</p>
          </div>
          {s.dob || s.dateOfBirth ? (<><div className="info-group"><label>Date of Birth</label><p>{display(s.dob || s.dateOfBirth)}</p></div></>) : ''}
          {s.gender ? (<><div className="info-group"><label>Gender</label><p>{display(s.gender)}</p></div></>) : ''}
          {s.fatherName ? (<><div className="info-group"><label>Father's Name</label><p>{display(s.fatherName)}{s.fatherPhone ? ` (${display(s.fatherPhone)})` : ''}</p></div></>) : ''}
          {s.motherName ? (<><div className="info-group"><label>Mother's Name</label><p>{display(s.motherName)}{s.motherPhone ? ` (${display(s.motherPhone)})` : ''}</p></div></>) : ''}
          {s.permanentAddress ? (<><div className="info-group"><label>Permanent Address</label><p>{display(s.permanentAddress)}</p></div></>) : ''}
          {s.city || s.state || s.pinCode ? (<><div className="info-group"><label>City / State / PIN</label><p>{display([s.city, s.state, s.pinCode].filter(Boolean).join(', '))}</p></div></>) : ''}
          {s.admissionNumber ? (<><div className="info-group"><label>Admission No / Date</label><p>{display(s.admissionNumber)}{s.admissionDate ? ` (${display(s.admissionDate)})` : ''}</p></div></>) : ''}</>);
      } else {
        roleDetails = (<><div className="info-group" style={{gridColumn: "1 / -1"}}>
            <label>Student Record</label>
            <p style={{color: "var(--color-text-muted, #64748B)"}}>Student profile record is unavailable for this account.</p>
          </div></>);
      }
    } else if (user.role === 'FACULTY' || user.role === 'LAB_ASSISTANT') {
      const f = profile.faculty;
      const roleLabel = user.role === 'LAB_ASSISTANT' ? 'Lab Assistant' : 'Faculty';
      if (f) {
        roleDetails = (<><div className="info-group">
            <label>Staff Type</label>
            <p>{display(roleLabel)}</p>
          </div>
          <div className="info-group">
            <label>Employee ID</label>
            <p>{display(f.employeeId || 'Not Available')}</p>
          </div>
          <div className="info-group">
            <label>Department</label>
            <p>{display(f.department || 'Not Available')}</p>
          </div>
          <div className="info-group">
            <label>Designation</label>
            <p>{display(f.designation || roleLabel)}</p>
          </div></>);
      } else {
        roleDetails = (<><div className="info-group">
            <label>Staff Type</label>
            <p>{display(roleLabel)}</p>
          </div></>);
      }
    } else if (user.role === 'LIBRARIAN') {
      roleDetails = (<><div className="info-group">
          <label>Staff Type</label>
          <p>Librarian</p>
        </div>
        <div className="info-group">
          <label>Access Level</label>
          <p>Library Management</p>
        </div></>);
    } else {
      roleDetails = (<><div className="info-group">
          <label>Admin Level</label>
          <p>System Administrator</p>
        </div></>);
    }

    return (<><style>{profileStyles}</style>
      <div className="page-header">
        <h1>User Profile</h1>
        <p>Personal details, role credentials, and contact information.</p>
      </div>

      <div className="profile-layout">
        
        <div className="card" style={{textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2.5rem 1rem"}}>
          <div className="avatar" style={{width: "110px", height: "110px", fontSize: "2.5rem", marginBottom: "1.25rem", boxShadow: "0 10px 25px rgba(37,99,235,0.15)"}}>
            {display(displayName.trim().charAt(0).toUpperCase() || 'U')}
          </div>
          <h2 style={{fontSize: "1.4rem", fontWeight: "800", color: "var(--color-navy-dark, #0F172A)", marginBottom: "0.25rem"}}>{display(displayName)}</h2>
          <span className={`role-badge ${display(user.role.toLowerCase().replace('_', '-'))}`} style={{marginBottom: "1rem"}}>{display(user.role.replace('_', ' '))}</span>
          <div className="profile-email-pill">
            <Icon name="mail" style={{width: "13px", height: "13px", flexShrink: "0"}} aria-hidden="true" />
            <span className="profile-email-text" title={display(displayEmail)}>{display(displayEmail)}</span>
            <button type="button" data-action="ProfileView.copyEmail" onClick={() => { copyEmail(authService.getCurrentUser()?.email || '') }} style={{background: "none", border: "none", cursor: "pointer", color: "var(--color-primary, #1D4ED8)", padding: "0", display: "flex", flexShrink: "0"}} title="Copy Email" aria-label="Copy Email">
              <Icon name="copy" style={{width: "13px", height: "13px"}} aria-hidden="true" />
            </button>
          </div>
        </div>

        
        <div className="card profile-details-card">
          <div className="card-header" style={{borderBottom: "1px solid var(--color-border, #E2E8F0)", paddingBottom: "1rem", marginBottom: "1rem"}}>
            <h3 className="card-title" style={{display: "flex", alignItems: "center", gap: "0.5rem", margin: "0"}}><Icon name="user-circle" /> Profile Information</h3>
          </div>

          <div className="profile-info-grid">
            <div className="info-group">
              <label>Institution</label>
              <p>POORNIMA GROUP OF COLLEGE</p>
            </div>
            <div className="info-group">
              <label>Contact Phone</label>
              <p>{display(contactPhone)}</p>
            </div>

            {roleDetails}
          </div>

          <div style={{marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px dashed var(--color-border, #E2E8F0)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem"}}>
            <div className="info-group" style={{display: "flex", alignItems: "center", gap: "0.75rem"}}>
              <div style={{background: "rgba(16, 185, 129, 0.1)", padding: "0.75rem", borderRadius: "50%", color: "var(--color-success, #10B981)"}}>
                <Icon name="shield-check" />
              </div>
              <div>
                <label>Security Status</label>
                <p style={{color: "var(--color-success, #10B981)", fontSize: "0.95rem"}}>Session Active — Authenticated</p>
              </div>
            </div>
            {['FACULTY', 'LIBRARIAN', 'LAB_ASSISTANT'].includes(user.role) ? (
              <button
                type="button"
                className="btn-secondary"
                style={{minHeight: "44px", display: "inline-flex", alignItems: "center", gap: "0.5rem"}}
                data-action="ProfileView.changePassword"
                onClick={() => { router.navigateTo('change-password') }}
              >
                <Icon name="key-round" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                <span>Update Password</span>
              </button>
            ) : null}
          </div>
        </div>
      </div></>);
}

const profileStyles = `
        .profile-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.5rem;
        }
        .profile-layout > * {
          min-width: 0;
        }
        @media (min-width: 768px) {
          .profile-layout {
            grid-template-columns: 300px minmax(0, 1fr);
          }
        }
        @media (min-width: 900px) {
          .profile-layout {
            grid-template-columns: 336px minmax(0, 1fr);
          }
        }
        .profile-email-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          max-width: 100%;
          height: 34px;
          padding: 0 0.75rem;
          margin: 0;
          border-radius: 999px;
          background: #F8FAFC;
          border: 1px solid var(--color-border, #E2E8F0);
          color: var(--color-text-muted, #64748B);
          font-size: 0.78rem;
          font-weight: 500;
          white-space: nowrap;
          box-sizing: border-box;
        }
        .profile-email-text {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .profile-details-card {
          padding: 1.25rem;
          box-sizing: border-box;
        }
        @media (min-width: 640px) {
          .profile-details-card {
            padding: 1.75rem 2rem;
          }
        }
        .profile-info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1.5rem;
          margin-top: 1rem;
        }
        .info-group label {
          display: block;
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--color-text-muted, #64748B);
          text-transform: uppercase;
          margin-bottom: 0.25rem;
          letter-spacing: 0.05em;
        }
        .info-group p {
          margin: 0;
          font-size: 1rem;
          font-weight: 600;
          color: var(--color-navy-dark, #0F172A);
          word-break: break-word;
        }
        .info-group code {
          background: #F1F5F9;
          padding: 0.2rem 0.5rem;
          border-radius: 6px;
          color: var(--color-primary, #1D4ED8);
          font-weight: 700;
        }
      `
