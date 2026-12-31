import { useLayoutEffect,useReducer,useState } from 'react'
import { field } from './Catalog'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'

export function HolidayCalendarView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    viewMode:'calendar',filterType:'ALL',currentMonth:new Date().getMonth(),currentYear:new Date().getFullYear(),
    active:false,isLoading:true,errorLoadingGoogleEvents:null as string|null,infoLoadingGoogleEvents:null as string|null
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    let cleanup:(()=>void)|undefined
    queueMicrotask(()=>{
      if(cancelled)return
      cleanup=HolidayService.subscribeHolidays(()=>{if(!cancelled)refresh()},'holiday-calendar')
      void fetchGoogleEvents()
    })
    return ()=>{cancelled=true;state.active=false;cleanup?.()}
  },[state])

  async function fetchGoogleEvents() {
    state.isLoading = true;
    if(state.active)refresh();

    try {
      if (typeof HolidayService !== 'undefined' && HolidayService.fetchHolidaysFromFirestore) {
        await HolidayService.fetchHolidaysFromFirestore();
      }
      if (window.GoogleCalendarService) {
        // Preserve the original unbounded sync when both optional dates are omitted.
        await Reflect.apply(window.GoogleCalendarService.syncEventsToMemory,window.GoogleCalendarService,[]);
        if (window.GoogleCalendarService.isConfigured === false) {
          state.infoLoadingGoogleEvents = "Google Calendar integration is not configured.";
          state.errorLoadingGoogleEvents = null;
        } else {
          state.infoLoadingGoogleEvents = null;
          state.errorLoadingGoogleEvents = null;
        }
      } else {
        state.infoLoadingGoogleEvents = null;
        state.errorLoadingGoogleEvents = null;
      }

    } catch (e) {

      state.infoLoadingGoogleEvents = null;
      state.errorLoadingGoogleEvents = "Unable to load calendar events. Please try again later.";
    }

    state.isLoading = false;
    if(state.active)refresh();
  }

  function changeMonth(delta:number) {
    state.currentMonth += delta;
    if (state.currentMonth > 11) {
      state.currentMonth = 0;
      state.currentYear++;
    } else if (state.currentMonth < 0) {
      state.currentMonth = 11;
      state.currentYear--;
    }
    if(state.active)refresh();
  }

  function setToday() {
    state.currentMonth = new Date().getMonth();
    state.currentYear = new Date().getFullYear();
    if(state.active)refresh();
  }

  function renderCalendarGrid(holidays:DocumentFields[]) {
    const monthNames = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

    // Calculate calendar days
    const firstDayObj = new Date(state.currentYear, state.currentMonth, 1);
    let startDayOffset = firstDayObj.getDay() - 1;
    if (startDayOffset === -1) startDayOffset = 6; // Make Monday=0, Sunday=6

    const daysInMonth = new Date(state.currentYear, state.currentMonth + 1, 0).getDate();
    const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    const monthStr = `${state.currentYear}-${String(state.currentMonth + 1).padStart(2, '0')}`;

    const monthHolidaysMap:Record<number,DocumentFields[]> = {};
    holidays.forEach(h => {
      if (h.date.startsWith(monthStr)) {
        const dayNum = parseInt(h.date.split('-')[2], 10);
        // Group by day to allow multiple events per day
        if (!monthHolidaysMap[dayNum]) monthHolidaysMap[dayNum] = [];
        monthHolidaysMap[dayNum].push(h);
      }
    });

    const now = new Date();
    const isCurrentMonth = now.getFullYear() === state.currentYear && now.getMonth() === state.currentMonth;
    const todayNum = now.getDate();

    return (<><div className="card">
        <div className="card-header" style={{textAlign: "center", display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "1rem"}}>
          <button type="button" className="btn-icon" aria-label="Previous Month" data-action="HolidayCalendarView.changeMonth" onClick={() => { changeMonth(-1) }} title="Previous Month"><Icon name="chevron-left" aria-hidden="true" /></button>
          <div style={{display: "flex", flexDirection: "column", alignItems: "center"}}>
             <h2 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>{monthNames[state.currentMonth]} {state.currentYear}</h2>
             <button className="btn-link" style={{color: "var(--color-primary)", border: "none", background: "none", cursor: "pointer"}} data-action="HolidayCalendarView.setToday" onClick={() => { setToday() }}>Go to Today</button>
          </div>
          <button type="button" className="btn-icon" aria-label="Next Month" data-action="HolidayCalendarView.changeMonth" onClick={() => { changeMonth(1) }} title="Next Month"><Icon name="chevron-right" aria-hidden="true" /></button>
        </div>

        <div className="calendar-grid-container" style={{overflowX: "auto"}}>
          <div style={{display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px", minWidth: "320px", textAlign: "center"}}>
            {weekDays.map(d => (<div key={d} style={{fontWeight: "700", fontSize: "0.8rem", color: "var(--color-text-muted)", padding: "0.5rem", background: "#F8FAFC", borderRadius: "4px"}}>{d}</div>))}

            {Array(startDayOffset).fill(0).map((_,offset) => (<div key={offset} style={{padding: "1rem", background: "#FAFAFA", borderRadius: "6px", opacity: "0.3"}}></div>))}

            {Array(daysInMonth).fill(0).map((_, i) => {
              const day = i + 1;
              const hols = monthHolidaysMap[day] || [];
              const isToday = isCurrentMonth && day === todayNum;

              // Weekend (Sat/Sun) = Red, Official Holiday = Yellow, Regular Working Day = White
              const dow = (startDayOffset + i) % 7;
              const isWeekend = (dow === 5 || dow === 6);
              const hasEvents = hols.length > 0;

              let bg = '#FFFFFF';
              let border = '#E2E8F0';
              let numColor = '#0F172A';

              if (hasEvents) {
                bg = '#FEF3C7';
                border = '#F59E0B';
                numColor = '#92400E';
              } else if (isWeekend) {
                bg = '#FEE2E2';
                border = '#FCA5A5';
                numColor = '#991B1B';
              }

              const todayRing = isToday ? 'inset 0 0 0 2px #2563EB' : undefined;

              return (<div key={monthStr+day}
                  style={{minHeight: "62px", padding: "0.4rem", borderRadius: "8px", border: `1px solid ${border}`, background: bg, boxShadow: todayRing, display: "flex", flexDirection: "column", textAlign: "left", overflow: "hidden"}}
                >
                  <div style={{fontWeight: "700", fontSize: "0.82rem", color: numColor, display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <span>{day}</span>
                    {isToday ? (<><span style={{fontSize: "0.6rem", background: "#2563EB", color: "#FFF", padding: "1px 4px", borderRadius: "4px"}}>TODAY</span></>) : ''}
                  </div>

                  <div style={{flex: "1", marginTop: "3px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "3px"}}>
                    {isWeekend && !hasEvents ? (<><div style={{fontSize: "0.65rem", fontWeight: "700", color: "#B91C1C", textAlign: "center", marginTop: "4px"}}>WEEKLY OFF</div></>) : ''}

                    {hols.map(hol => (<div key={hol.id}
                        data-action="HolidayCalendarView.openHolidayDetails" onClick={() => { openHolidayDetails(hol.id) }}
                        style={{fontSize: "0.68rem", fontWeight: "700", color: hol.source === 'GOOGLE_CALENDAR' ? '#1D4ED8' : '#92400E', background: hol.source === 'GOOGLE_CALENDAR' ? '#DBEAFE' : 'rgba(255,255,255,0.65)', padding: "2px 4px", borderRadius: "4px", lineHeight: "1.2", wordBreak: "break-word", cursor: "pointer"}}>
                        {hol.source === 'GOOGLE_CALENDAR' ? '📅' : '🎉'} {hol.name}
                      </div>))}
                  </div>
                </div>);
            })}
          </div>
        </div>
      </div></>);
  }

  function renderHolidayList(holidays:DocumentFields[], isAdmin:boolean) {
    return (<><div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="calendar" /> Holiday List ({holidays.length})</h3>
        </div>

        {holidays.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            No holidays found.
          </div></>) : (<><div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Holiday Name</th>
                  <th>Type</th>
                  <th>Description</th>
                  {isAdmin ? (<><th>Status</th><th>Actions</th></>) : ''}
                </tr>
              </thead>
              <tbody>
                {holidays.map(h => (<tr key={h.id}>
                    <td><strong>{h.date}</strong></td>
                    <td><strong style={{color: "var(--color-navy-dark)"}}>{h.name}</strong></td>
                    <td><span className="status-badge active" style={{fontSize: "0.75rem"}}>{h.type}</span></td>
                    <td>{h.description || 'Institutional Holiday'}</td>
                    {isAdmin ? (<><td><span className={`status-badge ${h.status.toLowerCase()}`}>{h.status}</span></td>
                      <td>
                        <button type="button" className="btn-icon" aria-label="Edit holiday" title="Edit" data-action="HolidayCalendarView.openEditModal" onClick={() => { openEditModal(h.id) }}><Icon name="edit-2" aria-hidden="true" /></button>
                        <button type="button" className="btn-icon" style={{color: "var(--color-danger)"}} aria-label="Delete holiday" title="Delete" data-action="HolidayCalendarView.deleteHoliday" onClick={() => { deleteHoliday(h.id) }}><Icon name="trash-2" aria-hidden="true" /></button>
                      </td></>) : ''}
                  </tr>))}
              </tbody>
            </table>
          </div></>)}
      </div></>);
  }

  function setViewMode(mode:string) {
    state.viewMode = mode;
    if(state.active)refresh();
  }

  function setFilter(type:string) {
    state.filterType = type;
    if(state.active)refresh();
  }

  function openHolidayDetails(id:string) {
    const hol = HolidayService.getHolidayById(id);
    if (!hol) return;

    openReactModal(
      `🎉 ${hol.name}`,
      (<><div style={{lineHeight: "1.6"}}>
          <p><strong>Date:</strong> {hol.date}</p>
          <p><strong>Category:</strong> <span className="status-badge active">{hol.type}</span></p>
          <p><strong>Description:</strong></p>
          <div style={{background: "#F8FAFC", padding: "0.75rem", borderRadius: "6px", fontSize: "0.9rem"}}>
            {hol.description || 'No specific details.'}
          </div>
        </div></>)
    );
  }

  function openAddModal() {
    const modalHtml = (<><form id="add-holiday-form" onSubmit={event => { event.preventDefault() }}>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Holiday Name *</label>
            <input type="text" id="hol-name" className="form-input" placeholder="e.g. Republic Day" required style={{paddingLeft: "1rem"}} />
          </div>
          <div className="form-group">
            <label className="form-label">Date *</label>
            <input type="date" id="hol-date" className="form-input" required style={{paddingLeft: "1rem", width: "100%", fontFamily: "inherit"}} />
          </div>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Type *</label>
            <select id="hol-type" defaultValue="" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}} required>
              <option value="" disabled>Select Type ▼</option>
              <option value="NATIONAL">NATIONAL</option>
              <option value="FESTIVAL">FESTIVAL</option>
              <option value="COLLEGE">COLLEGE</option>
              <option value="ACADEMIC">ACADEMIC</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Applicable To *</label>
            <select id="hol-applicable" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}}>
              <option value="ALL">All (Students & Faculty)</option>
              <option value="STUDENTS">Students Only</option>
              <option value="FACULTY">Faculty Only</option>
            </select>
          </div>
        </div>
        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Description</label>
          <textarea id="hol-desc" className="form-input" rows={2} placeholder="Brief event notes..." style={{paddingLeft: "1rem", width: "100%"}}></textarea>
        </div>
      </form></>);

    openReactModal(
      "Add New Holiday",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Add Holiday',
          className: 'btn-primary',
          onClick: async () => {
            const name = field('hol-name');
            const date = field('hol-date');
            const type = field('hol-type');
            const description = field('hol-desc');

            try {
              await HolidayService.createHoliday({ name, date, type, description });
              UIService.showToast("Holiday added to calendar!", "success");
              UIService.closeModal();
              if(state.active)refresh();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  function openEditModal(id:string) {
    const hol = HolidayService.getHolidayById(id);
    if (!hol) return;

    const modalHtml = (<><form id="edit-holiday-form">
        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Holiday Name</label>
          <input type="text" id="edit-hol-name" className="form-control" defaultValue={hol.name} required />
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label">Date</label>
            <input type="date" id="edit-hol-date" className="form-control" defaultValue={hol.date} />
          </div>
          <div>
            <label className="form-label">Type</label>
            <select id="edit-hol-type" defaultValue={hol.type} className="form-control">
              <option value="NATIONAL">NATIONAL</option>
              <option value="FESTIVAL">FESTIVAL</option>
              <option value="COLLEGE">COLLEGE</option>
              <option value="ACADEMIC">ACADEMIC</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Description</label>
          <textarea id="edit-hol-desc" className="form-control" rows={2} defaultValue={hol.description || ''} />
        </div>
      </form></>);

    openReactModal(
      "EDIT HOLIDAY",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: async () => {
            const name = field('edit-hol-name');
            const date = field('edit-hol-date');
            const type = field('edit-hol-type');
            const description = field('edit-hol-desc');

            try {
              await HolidayService.updateHoliday(id, { name, date, type, description });
              UIService.showToast("Holiday updated successfully!", "success");
              UIService.closeModal();
              if(state.active)refresh();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  function deleteHoliday(id:string) {
    UIService.showConfirm("Delete Holiday", "Are you sure you want to remove this holiday?", async () => {
      try {
        await HolidayService.deleteHoliday(id);
        UIService.showToast("Holiday deleted.", "info");
        if(state.active)refresh();
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)) || "Failed to delete holiday.", "danger");
      }
    });
  }    const user = authService.getCurrentUser();
    if (!user) return (<><div>Please log in.</div></>);
    if (state.isLoading) {
      return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem"}}>
          <div>
            <h1>HOLIDAY CALENDAR</h1>
            <p>Official Academic & Institutional Holidays list for Poornima Group of Education.</p>
          </div>
        </div>
        <div style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
           <Icon name="loader" className="spin" style={{width: "32px", height: "32px", marginBottom: "1rem", display: "inline-block", animation: "spin 2s linear infinite"}} />
           <p style={{fontSize: "1.1rem", fontWeight: "600"}}>Loading academic calendar...</p>
        </div>
        <style>{"@keyframes spin { 100% { transform: rotate(360deg); } }"}</style></>);
    }

    const holidays = HolidayService.getAllHolidays();
    const isAdmin = user.role === 'ADMIN';

    let filtered = holidays.filter(h => isAdmin || h.status === 'ACTIVE' || h.status === 'GOOGLE_EVENT');
    if (state.filterType !== 'ALL') {
      filtered = filtered.filter(h => h.type === state.filterType);
    }

    return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem"}}>
        <div>
          <h1>HOLIDAY CALENDAR</h1>
          <p>Official Academic & Institutional Holidays list for Poornima Group of Education.</p>
        </div>

        <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
          {isAdmin ? (<><button className="btn-primary" data-action="HolidayCalendarView.openAddModal" onClick={() => { openAddModal() }}>
              <Icon name="plus-circle" /> Add Holiday
            </button></>) : ''}
          <button className={`btn-secondary ${state.viewMode === 'calendar' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setViewMode" onClick={() => { setViewMode('calendar') }}>
            <Icon name="calendar" /> Calendar View
          </button>
          <button className={`btn-secondary ${state.viewMode === 'list' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setViewMode" onClick={() => { setViewMode('list') }}>
            <Icon name="list" /> List View
          </button>
        </div>
      </div>

      {state.errorLoadingGoogleEvents ? (<><div style={{background: "#FEE2E2", color: "#B91C1C", padding: "1rem", borderRadius: "8px", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600"}}>
          <Icon name="alert-triangle" />
          {state.errorLoadingGoogleEvents}
        </div></>) : ''}

      {state.infoLoadingGoogleEvents ? (<><div style={{background: "#EFF6FF", color: "#1E3A8A", padding: "1rem", borderRadius: "8px", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600"}}>
          <Icon name="info" />
          {state.infoLoadingGoogleEvents}
        </div></>) : ''}


      <div className="card" style={{marginBottom: "1rem"}}>
        <div style={{display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", justifyContent: "space-between"}}>
          <div style={{display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center"}}>
            <span style={{fontWeight: "600", fontSize: "0.82rem", marginRight: "0.25rem"}}>Filter:</span>
            <button className={`btn-secondary btn-sm ${state.filterType === 'ALL' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('ALL') }}>All Events</button>
            <button className={`btn-secondary btn-sm ${state.filterType === 'NATIONAL' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('NATIONAL') }}>National</button>
            <button className={`btn-secondary btn-sm ${state.filterType === 'FESTIVAL' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('FESTIVAL') }}>Festivals</button>
            <button className={`btn-secondary btn-sm ${state.filterType === 'COLLEGE' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('COLLEGE') }}>College Events</button>
            <button className={`btn-secondary btn-sm ${state.filterType === 'ACADEMIC' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('ACADEMIC') }}>Academic</button>
            <button className={`btn-secondary btn-sm ${state.filterType === 'OTHER' ? 'active-filter' : ''}`} data-action="HolidayCalendarView.setFilter" onClick={() => { setFilter('OTHER') }}>Other</button>
          </div>
          <div style={{display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", fontSize: "0.78rem", fontWeight: "700"}} aria-label="Calendar Colour Key">
            <span style={{display: "inline-flex", alignItems: "center", gap: "5px", color: "#991B1B"}}>
              <span style={{width: "14px", height: "14px", borderRadius: "4px", background: "#FEE2E2", border: "1px solid #FCA5A5", display: "inline-block"}}></span>
              Weekend / Weekly Off
            </span>
            <span style={{display: "inline-flex", alignItems: "center", gap: "5px", color: "#92400E"}}>
              <span style={{width: "14px", height: "14px", borderRadius: "4px", background: "#FEF3C7", border: "1px solid #F59E0B", display: "inline-block"}}></span>
              Official College Holidays
            </span>
            <span style={{display: "inline-flex", alignItems: "center", gap: "5px", color: "#0F172A"}}>
              <span style={{width: "14px", height: "14px", borderRadius: "4px", background: "#FFFFFF", border: "1px solid #CBD5E1", display: "inline-block"}}></span>
              Regular Working Days
            </span>
          </div>
        </div>
      </div>


      {state.viewMode === 'calendar' ? renderCalendarGrid(filtered) : renderHolidayList(filtered, isAdmin)}</>);

}
