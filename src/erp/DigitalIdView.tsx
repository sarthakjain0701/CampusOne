import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { router,type Screen } from '../routing/router'

export function DigitalIdView({screen}:{screen:Screen}){
  const user=screen.user
  const [{tab:activeTab},setTab]=useState({tab:String(router.viewParams.tab || 'STUDENT')})
  const [card,setCard]=useState<React.ReactNode>(null)
  const [revision,retry]=useState(0)
  function switchTab(tab:string){setCard(null);setTab({tab});retry(n=>n+1)}
  useEffect(()=>{
    let cancelled=false
    queueMicrotask(async ()=>{
      if(cancelled)return
      try{
        const result=await load()
        if(!cancelled)setCard(result)
      }catch(err){
        if(cancelled)return
        console.error("ID Card load error:",err)
      const failure = (<><div style={{textAlign: "center", padding: "3rem", background: "rgba(220,38,38,0.1)", borderRadius: "12px", border: "1px solid rgba(220,38,38,0.3)", maxWidth: "400px", margin: "0 auto"}}>
          <Icon name="alert-circle" style={{width: "48px", height: "48px", color: "#EF4444", marginBottom: "1rem"}} />
          <div style={{color: "#EF4444", fontWeight: "700", fontSize: "1.1rem", marginBottom: "0.5rem"}}>
            Unable to load ID Card information.
          </div>
          <div style={{color: "var(--color-text-muted, rgba(255,255,255,0.7))", fontSize: "0.9rem", marginBottom: "1.5rem"}}>
            Please try again.
          </div>
          <button className="btn-primary" data-action="DigitalIdView.switchTab" onClick={() => { switchTab(activeTab) }} style={{margin: "0 auto"}}>
            <Icon name="refresh-cw" /> Retry
          </button>
        </div></>);

        setCard(failure)
      }
    })
    return ()=>{cancelled=true}
  },[revision])
  async function load(){
      const userRole = user.role;
      let isStudentView = userRole === 'STUDENT';
      let isFacultyView = userRole === 'FACULTY' || userRole === 'LAB_ASSISTANT';

      if (userRole === 'ADMIN' || userRole === 'LIBRARIAN') {
        isStudentView = activeTab === 'STUDENT';
        isFacultyView = activeTab === 'FACULTY';
      }

      let tabs:React.ReactNode;

      if (userRole === 'ADMIN' || userRole === 'LIBRARIAN') {
        tabs = (<><div style={{display: "flex", justifyContent: "center", marginBottom: "1.5rem"}}>
            <div style={{background: "var(--color-bg-light, rgba(0,0,0,0.1))", padding: "0.25rem", borderRadius: "10px", display: "inline-flex", border: "1px solid rgba(255,255,255,0.1)"}}>
              <button className={`btn-sm ${isStudentView ? 'btn-primary' : 'btn-secondary'}`} data-action="DigitalIdView.switchTab" onClick={() => { switchTab('STUDENT') }} style={{border: "none"}}>
                <Icon name="graduation-cap" /> Student Digital ID
              </button>
              <button className={`btn-sm ${isFacultyView ? 'btn-primary' : 'btn-secondary'}`} data-action="DigitalIdView.switchTab" onClick={() => { switchTab('FACULTY') }} style={{border: "none", marginLeft: "0.25rem"}}>
                <Icon name="users" /> Faculty Digital ID
              </button>
            </div>
          </div></>);
      }

    const result=isFacultyView ? await getFacultyCardHtml(user) : await getStudentCardHtml(user)
    return <>{tabs}{result}</>
  }
  async function getStudentCardHtml(currentUser:Screen['user']) {
    let student = null;
    if (currentUser.role === 'STUDENT') {
      student = await window.studentService.resolveStudentProfile(currentUser);
      if (!student) throw new Error("Student profile not found.");
    } else {
      const res = await window.studentService.loadStudents(null, 1);
      if (res && res.students && res.students.length > 0) {
        student = res.students[0];
      } else {
        throw new Error("No students found for preview.");
      }
    }

    const qrCodeString = QRService.generateStudentQR(student.id || student.uid);
    const qrSvg = window.QRGenerator.generateSVG(qrCodeString, { size: 160, padding: 8 });

    const name = student.name || student.firstName || currentUser.name || "Student Name";
    const regNo = student.registrationNumber || student.rollNo || student.rollNumber || "N/A";
    const email = student.email || currentUser.email || "N/A";
    const department = student.department || "N/A";
    const course = student.course || "B.Tech";
    const section = student.section || "A";
    const batch = student.batch || "N/A";
    const semester = student.semester || "N/A";
    const session = student.academicSession || student.academicYear || "2026–27";
    const photoURL = student.photoURL || student.profilePhoto || null;

    const fallback = (<><div style={{width: "105px", height: "120px", background: "linear-gradient(135deg, #334155, #475569)", borderRadius: "10px", border: "2px solid rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(0,0,0,0.3)"}}>
          <div style={{fontSize: "2.8rem", fontWeight: "800", color: "rgba(255,255,255,0.85)"}}>{name.charAt(0)}</div>
        </div></>);

    return (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", padding: "1rem 0"}}>


        <div id="digital-id-card" className="printable-area" style={{width: "420px", maxWidth: "100%", background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 60%, #0F172A 100%)", borderRadius: "18px", boxShadow: "0 20px 40px rgba(15,23,42,0.3)", overflow: "hidden", position: "relative", color: "white", fontFamily: "Inter, sans-serif", border: "1px solid rgba(255,255,255,0.15)"}}>


          <div style={{background: "linear-gradient(90deg, #1E3A8A 0%, #3B82F6 100%)", padding: "1.1rem 1.5rem", display: "flex", alignItems: "center", gap: "0.85rem", borderBottom: "2px solid rgba(255,255,255,0.15)"}}>
            <div style={{width: "44px", height: "44px", background: "white", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "900", fontSize: "0.85rem", color: "#1E40AF", boxShadow: "0 2px 8px rgba(0,0,0,0.2)"}}>PAS</div>
            <div>
              <div style={{fontSize: "0.7rem", fontWeight: "700", color: "rgba(255,255,255,0.85)", textTransform: "uppercase", letterSpacing: "1px"}}>POORNIMA ATTENDANCE SYSTEM</div>
              <div style={{fontSize: "1.05rem", fontWeight: "800", color: "white", letterSpacing: "0.5px"}}>DIGITAL STUDENT ID CARD</div>
            </div>
          </div>


          <div style={{padding: "1.5rem", display: "grid", gridTemplateColumns: "1fr 140px", gap: "1.25rem", alignItems: "flex-start"}}>


            <div style={{fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: "0.35rem"}}>
              <div style={{fontSize: "1.2rem", fontWeight: "800", color: "#F8FAFC", marginBottom: "0.4rem", borderBottom: "1px solid rgba(255,255,255,0.15)", paddingBottom: "0.4rem"}}>
                {name}
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Registration No:</span>
                <strong style={{color: "#93C5FD"}}>{regNo}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Email:</span>
                <strong style={{color: "#E2E8F0", fontSize: "0.75rem", wordBreak: "break-all"}}>{email}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Department:</span>
                <strong style={{color: "#E2E8F0", textAlign: "right"}}>{department}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Course:</span>
                <strong style={{color: "#E2E8F0"}}>{course}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Section:</span>
                <strong style={{color: "#E2E8F0"}}>{section}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Batch:</span>
                <strong style={{color: "#E2E8F0"}}>{batch}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Semester:</span>
                <strong style={{color: "#E2E8F0"}}>Semester {semester}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Academic Session:</span>
                <strong style={{color: "#E2E8F0"}}>{session}</strong>
              </div>
            </div>


            <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.85rem"}}>


              <Photo url={photoURL} alt="Student Photo" fallback={fallback} />


              <div style={{background: "white", padding: "6px", borderRadius: "8px", border: "2px solid #3B82F6", boxShadow: "0 4px 12px rgba(0,0,0,0.2)", textAlign: "center"}}>
                <Qr svg={qrSvg}/>
                <div style={{fontSize: "0.58rem", fontWeight: "800", color: "#0F172A", marginTop: "2px", letterSpacing: "0.5px"}}>VERIFY ID QR</div>
              </div>

            </div>

          </div>


          <div style={{background: "rgba(0,0,0,0.3)", padding: "0.6rem 1.5rem", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.7rem", color: "rgba(255,255,255,0.6)"}}>
            <div>Status: <span style={{color: "#4ADE80", fontWeight: "700"}}>● VERIFIED ACTIVE</span></div>
            <div>Valid for Academic Session {session}</div>
          </div>

        </div>


        <div style={{display: "flex", gap: "1rem", marginTop: "1.5rem"}}>
          <button className="btn-primary" data-action="DigitalIdView.printCard" onClick={() => { printCard() }}>
            <Icon name="printer" /> Print ID Card
          </button>
          <button className="btn-secondary" data-action="DigitalIdView.downloadCard" onClick={() => { downloadCard() }}>
            <Icon name="download" /> Download Digital ID
          </button>
        </div>

      </div></>);
  }

  async function getFacultyCardHtml(currentUser:Screen['user']) {
    let fac = null;
    if (currentUser.role === 'FACULTY' || currentUser.role === 'LAB_ASSISTANT') {
      fac = await window.facultyService.getFacultyById(currentUser.email!);
      if (!fac) {
        const list = await window.facultyService.getFacultyFromFirestore();
        fac = list.find(f => f.email === currentUser.email || f.id === currentUser.id);
      }
      if (!fac) throw new Error("Faculty profile not found.");
    } else {
      const res = await window.facultyService.loadFaculty(null, 1);
      if (res && res.facultyList && res.facultyList.length > 0) {
        fac = res.facultyList[0];
      } else {
        throw new Error("No faculty found for preview.");
      }
    }

    const qrCodeString = QRService.generateFacultyQR(fac.id || fac.uid);
    const qrSvg = window.QRGenerator.generateSVG(qrCodeString, { size: 160, padding: 8 });

    const name = fac.name || currentUser.name || "Faculty Name";
    const facultyId = fac.facultyId || fac.id || "N/A";
    const email = fac.email || currentUser.email || "N/A";
    const department = fac.department || "N/A";
    const designation = fac.designation || "Faculty";
    const empNo = fac.employeeNumber || fac.employeeId || "N/A";
    const photoURL = fac.photoURL || fac.profilePhoto || null;

    const fallback = (<><div style={{width: "105px", height: "120px", background: "linear-gradient(135deg, #475569, #334155)", borderRadius: "10px", border: "2px solid rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(0,0,0,0.3)"}}>
          <div style={{fontSize: "2.8rem", fontWeight: "800", color: "rgba(255,255,255,0.85)"}}>{name.charAt(0)}</div>
        </div></>);

    return (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", padding: "1rem 0"}}>


        <div id="digital-id-card" className="printable-area" style={{width: "420px", maxWidth: "100%", background: "linear-gradient(135deg, #1E1B4B 0%, #312E81 60%, #1E1B4B 100%)", borderRadius: "18px", boxShadow: "0 20px 40px rgba(30,27,75,0.35)", overflow: "hidden", position: "relative", color: "white", fontFamily: "Inter, sans-serif", border: "1px solid rgba(255,255,255,0.15)"}}>


          <div style={{background: "linear-gradient(90deg, #4338CA 0%, #6366F1 100%)", padding: "1.1rem 1.5rem", display: "flex", alignItems: "center", gap: "0.85rem", borderBottom: "2px solid rgba(255,255,255,0.15)"}}>
            <div style={{width: "44px", height: "44px", background: "white", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "900", fontSize: "0.85rem", color: "#4338CA", boxShadow: "0 2px 8px rgba(0,0,0,0.2)"}}>PAS</div>
            <div>
              <div style={{fontSize: "0.7rem", fontWeight: "700", color: "rgba(255,255,255,0.85)", textTransform: "uppercase", letterSpacing: "1px"}}>POORNIMA ATTENDANCE SYSTEM</div>
              <div style={{fontSize: "1.05rem", fontWeight: "800", color: "white", letterSpacing: "0.5px"}}>FACULTY DIGITAL ID CARD</div>
            </div>
          </div>


          <div style={{padding: "1.5rem", display: "grid", gridTemplateColumns: "1fr 140px", gap: "1.25rem", alignItems: "flex-start"}}>


            <div style={{fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "0.45rem"}}>
              <div style={{fontSize: "1.2rem", fontWeight: "800", color: "#F8FAFC", marginBottom: "0.4rem", borderBottom: "1px solid rgba(255,255,255,0.15)", paddingBottom: "0.4rem"}}>
                {name}
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Faculty ID:</span>
                <strong style={{color: "#C7D2FE"}}>{facultyId}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Employee No:</span>
                <strong style={{color: "#A5B4FC"}}>{empNo}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Email:</span>
                <strong style={{color: "#E2E8F0", fontSize: "0.75rem", wordBreak: "break-all"}}>{email}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Department:</span>
                <strong style={{color: "#E2E8F0", textAlign: "right"}}>{department}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Designation:</span>
                <strong style={{color: "#E2E8F0"}}>{designation}</strong>
              </div>

              <div style={{display: "flex", justifyContent: "space-between", gap: "0.5rem"}}>
                <span style={{color: "rgba(255,255,255,0.6)"}}>Access Level:</span>
                <strong style={{color: "#4ADE80"}}>FACULTY AUTHORIZED</strong>
              </div>
            </div>


            <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.85rem"}}>


              <Photo url={photoURL} alt="Faculty Photo" fallback={fallback} />


              <div style={{background: "white", padding: "6px", borderRadius: "8px", border: "2px solid #6366F1", boxShadow: "0 4px 12px rgba(0,0,0,0.2)", textAlign: "center"}}>
                <Qr svg={qrSvg}/>
                <div style={{fontSize: "0.58rem", fontWeight: "800", color: "#0F172A", marginTop: "2px", letterSpacing: "0.5px"}}>FACULTY QR</div>
              </div>

            </div>

          </div>


          <div style={{background: "rgba(0,0,0,0.3)", padding: "0.6rem 1.5rem", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.7rem", color: "rgba(255,255,255,0.6)"}}>
            <div>Status: <span style={{color: "#4ADE80", fontWeight: "700"}}>● VERIFIED ACTIVE</span></div>
            <div>Poornima Attendance System v2.0</div>
          </div>

        </div>


        <div style={{display: "flex", gap: "1rem", marginTop: "1.5rem"}}>
          <button className="btn-primary" data-action="DigitalIdView.printCard" onClick={() => { printCard() }}>
            <Icon name="printer" /> Print ID Card
          </button>
          <button className="btn-secondary" data-action="DigitalIdView.downloadCard" onClick={() => { downloadCard() }}>
            <Icon name="download" /> Download Digital ID
          </button>
        </div>

      </div></>);
  }
    return (<><div className="page-header">
        <div>
          <h1>Digital ID Card</h1>
          <p>Official Poornima Institute digital identity card with QR verification code.</p>
        </div>
      </div>
      <div id="digital-id-container" style={{display: "flex", justifyContent: "center", alignItems: "center", padding: "4rem 1rem"}}>{card ?? <>
          <div style={{textAlign: "center"}}>
              <Icon name="loader-2" className="spin" style={{width: "32px", height: "32px", color: "#3B82F6"}} />
              <div style={{marginTop: "1rem", color: "var(--color-text-muted, rgba(255,255,255,0.7))", fontWeight: "600"}}>Loading ID Card...</div>
          </div></>}
      </div></>);

}

function Photo({url,alt,fallback}:{url?:string; alt:string; fallback:React.ReactNode}){
  const [failed,setFailed]=useState(false)
  if(!url || failed)return fallback
  return <img src={url} alt={alt} style={{width:105,height:120,borderRadius:10,border:'2px solid rgba(255,255,255,0.25)',boxShadow:'0 4px 10px rgba(0,0,0,0.3)',objectFit:'cover'}} onError={()=>setFailed(true)}/>
}

// Retain the exact matrix and decimal coordinates from the migrated QR utility.
function Qr({svg}:{svg:string}){
  const source=new DOMParser().parseFromString(svg,'image/svg+xml')
  return <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    {Array.from(source.querySelectorAll('rect'),rect=>{
      const attr=(key:string)=>rect.getAttribute(key) ?? undefined
      return <rect key={attr('x')+','+attr('y')} x={attr('x')} y={attr('y')} width={attr('width')} height={attr('height')} fill={attr('fill')} rx={attr('rx')}/>
    })}
  </svg>
}

function printCard(){
  const card=document.getElementById('digital-id-card')
  if(!card)return
  const printWindow=window.open('', '_blank', 'width=600,height=600')
  if(!printWindow)return
  const doc=printWindow.document
  doc.title='PAMS Digital ID Card'
  const font=doc.createElement('link')
  font.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap'
  font.rel='stylesheet'
  const style=doc.createElement('style')
  style.textContent=`
          body { margin:0; padding:40px; font-family:'Inter', sans-serif; display:flex; justify-content:center; background:#F8FAFC; }
          .printable-area { width: 440px !important; margin: 0 auto; box-shadow: none !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        `
  doc.head.append(font,style)
  doc.body.append(doc.importNode(card,true))
  printWindow.focus()
  setTimeout(()=>{printWindow.print();printWindow.close()},500)
}
function downloadCard(){
    UIService.showToast("Initiating Digital ID download. Select 'Save as PDF' in the print dialog for high resolution.", "info");
    printCard();
}
