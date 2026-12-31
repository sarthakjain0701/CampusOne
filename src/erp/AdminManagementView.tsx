import { useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'
import { useRoster } from './useRoster'

export function AdminManagementView() {
  const [_searchQuery,setSearch] = useState('')
  const [_activeRoleFilter,onRoleFilter] = useState('ALL')
  const [_activeStatusFilter,onStatusFilter] = useState('ALL')
  const {rows,menu,loading,more,hasMore,error,active,load,toggleActionMenu} =
    useRoster<NonNullable<UserPageRequest['lastDocs']>>(async (lastDocs,append)=>{
      const result=await adminService.getUsers({forceRefresh:!append,limit:50,lastDocs,roleFilter:_activeRoleFilter})
      return {rows:result.users || [],lastDoc:result.lastDocs,hasMore:result.hasMore}
    })
  function onSearch(value:string){setSearch(value.trim())}
  let filtered = rows
    // Search query filter
    if (_searchQuery) {
      const q = _searchQuery.toLowerCase();
          if (!active.current) return
      filtered = filtered.filter(u =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || u.id || '').toLowerCase().includes(q) ||
        (u.employeeId || '').toLowerCase().includes(q) ||
        (u.rollNumber || '').toLowerCase().includes(q)
      );
    }

    // Role filter
    if (_activeRoleFilter !== 'ALL') {
      filtered = filtered.filter(u => (u.role || '').toUpperCase() === _activeRoleFilter);
    }

    // Status filter
    if (_activeStatusFilter !== 'ALL') {
      filtered = filtered.filter(u => (u.status || 'ACTIVE').toUpperCase() === _activeStatusFilter);
    }

  function openAddModal() {
    const html = (<><form id="add-admin-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-group">
          <label className="form-label">Full Name *</label>
          <input type="text" id="m-admin-name" className="form-input" placeholder="e.g. John Doe" required />
        </div>

        <div className="form-group">
          <label className="form-label">Official Email Address *</label>
          <div className="input-container">
            <Icon name="mail" className="input-icon" />
            <input type="email" id="m-admin-email" className="form-input" placeholder="name@poornima.org" required />
          </div>
          <p style={{fontSize: "0.75rem", color: "#64748B", marginTop: "4px"}}>Must be a valid @poornima.org email address.</p>
        </div>

        <div className="form-group">
          <label className="form-label">System Role *</label>
          <div className="input-container">
            <Icon name="shield" className="input-icon" />
            <select id="m-admin-role" className="form-input" required>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="lab_assistant">Lab Assistant</option>
              <option value="librarian">Librarian</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
        </div>
      </form></>);

    openReactModal("Provision System User", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Provision User", className: "btn-primary", onClick: async () => {
        const name = field('m-admin-name');
        const email = field('m-admin-email');
        const role = field('m-admin-role');

        try {
          const addedUser = await window.adminService.addUser({ name, email, role });
          if (!active.current) return
          UIService.closeModal();
          if (addedUser.tempPassword) {
            const pwdHtml = (<><div style={{textAlign: "center", padding: "1rem"}}>
                <h2 style={{marginBottom: "1rem", color: "var(--color-navy-dark)"}}>Temporary Password</h2>
                <div style={{fontFamily: "monospace", fontSize: "1.5rem", background: "#F1F5F9", padding: "1rem", borderRadius: "8px", fontWeight: "bold", color: "var(--color-primary)", letterSpacing: "2px"}}>
                  {addedUser.tempPassword}
                </div>
                <p style={{marginTop: "1rem", color: "var(--color-danger)", fontSize: "0.9rem"}}>The user must change this password after first login.</p>
              </div></>);
            openReactModal("User Provisioned", pwdHtml, [
              { text: "Copy & Close", className: "btn-primary", onClick: () => {
                navigator.clipboard.writeText(addedUser.tempPassword);
                UIService.closeModal();
              }}
            ]);
            UIService.showToast("User provisioned successfully.", "success");
          } else {
            UIService.showToast("User provisioned successfully.", "success");
          }
          load();
        } catch (err) {
          UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
        }
      }}
    ]);

  }

  async function openEditModal(docId:string) {
    let user;
    try {
      user = await adminService.getUserById(docId);
          if (!active.current) return
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      return;
    }
    if (!user) {
      UIService.showToast("User record not found.", "danger");
      return;
    }

    const currentStatus = (user.status || 'ACTIVE').toUpperCase();

    const html = (<><form id="edit-admin-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input type="text" id="m-edit-admin-name" className="form-input" defaultValue={user.name || ''} />
        </div>
        <div className="form-group">
          <label className="form-label">Email (Read-only)</label>
          <input type="text" className="form-input" defaultValue={user.email || user.id} disabled style={{background: "#F1F5F9"}} />
        </div>
        <div className="form-group">
          <label className="form-label">System Role</label>
          <input type="text" className="form-input" defaultValue={(user.role || 'USER').toUpperCase()} disabled style={{background: "#F1F5F9"}} />
        </div>
        <div className="form-group">
          <label className="form-label">Status</label>
          <select id="m-edit-admin-status" defaultValue={currentStatus} className="form-select">
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </form></>);

    openReactModal("Edit User Account", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Update User", className: "btn-primary", onClick: async () => {
        try {
          await adminService.updateUser(docId, {
            name: field('m-edit-admin-name').trim(),
            status: field('m-edit-admin-status')
          });
          if (!active.current) return
          UIService.closeModal();
          UIService.showToast("User updated successfully.", "success");
          load();
        } catch (e) {
          UIService.showToast((e instanceof Error ? e.message : String(e)), "danger");
        }
      }}
    ]);
  }

  function toggleStatus(docId:string,currentStatus:string) {
    const isCurrentlyActive = (currentStatus || 'ACTIVE').toUpperCase() === 'ACTIVE';
    const newStatus = isCurrentlyActive ? 'INACTIVE' : 'ACTIVE';
    const action = isCurrentlyActive ? 'deactivate' : 'activate';

    UIService.showConfirm(
      `${action.charAt(0).toUpperCase() + action.slice(1)} User Account?`,
      `Are you sure you want to ${action} this user account?`,
      async () => {
        try {
          await adminService.updateUserStatus(docId, newStatus);
          if (!active.current) return
          UIService.showToast(`User account ${action}d.`, "success");
          load();
        } catch (err) {
          UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
        }
      }
    );
  }

  async function confirmDeleteUser(docId:string) {
    let user;
    try {
      user = await adminService.getUserById(docId);
          if (!active.current) return
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      return;
    }

    if (!user) {
      UIService.showToast("User not found or already deleted.", "danger");
      load();
      return;
    }

    const html = (<><div style={{marginBottom: "1rem"}}>
        <p>Are you sure you want to permanently delete this user?</p>
        <div style={{background: "#F1F5F9", padding: "1rem", borderRadius: "8px", marginTop: "1rem"}}>
          <p style={{marginBottom: "0.25rem"}}><strong>Name:</strong> {user.name || 'N/A'}</p>
          <p style={{marginBottom: "0.25rem"}}><strong>Email:</strong> {user.email || user.id}</p>
          <p style={{marginBottom: "0"}}><strong>Role:</strong> {(user.role || 'USER').toUpperCase()}</p>
        </div>
        <p style={{marginTop: "1rem", color: "var(--color-danger)", fontWeight: "bold"}}>This action cannot be undone.</p>
      </div></>);

    openReactModal("Delete User?", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Delete User", className: "btn-primary danger", onClick: async () => {

        try {
          await adminService.deleteUser(docId);
          if (!active.current) return
          UIService.closeModal();
          UIService.showToast("User deleted successfully.", "success");
          load();
        } catch (err) {
          UIService.showToast((err instanceof Error ? err.message : String(err)) || "Unable to delete user. Please try again.", "danger");
        }
      }}
    ]);
  }
    return (<><div className="page-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem"}}>
        <div>
          <h1>User Management</h1>
          <p>Manage all users, roles, and access credentials across the institution.</p>
        </div>
        <button className="btn-primary" data-action="AdminManagementView.openAddModal" onClick={() => { openAddModal() }}>
          <Icon name="shield-plus" /> Provision New User
        </button>
      </div>

      <div className="toolbar">
        <div className="filter-group" style={{display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center"}}>
          <input type="text" id="admin-user-search" className="search-input" style={{width: "240px", background: "white"}} placeholder="Search user name, email..." data-action="AdminManagementView.onSearch" onKeyUp={event => { onSearch(event.currentTarget.value) }} defaultValue="" />

          <select id="admin-role-filter" className="form-select" data-action="AdminManagementView.onRoleFilter" onChange={event => { onRoleFilter(event.currentTarget.value) }}>
            <option value="ALL">All Roles</option>
            <option value="ADMIN">Administrator</option>
            <option value="FACULTY">Faculty</option>
            <option value="LAB_ASSISTANT">Lab Assistant</option>
            <option value="LIBRARIAN">Librarian</option>
            <option value="STUDENT">Student</option>
          </select>

          <select id="admin-status-filter" className="form-select" data-action="AdminManagementView.onStatusFilter" onChange={event => { onStatusFilter(event.currentTarget.value) }}>
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table" id="admin-table">
          <thead>
            <tr>
              <th>User Info</th>
              <th>Official Email</th>
              <th>System Role</th>
              <th>Status</th>
              <th style={{width: "50px"}}></th>
            </tr>
          </thead>
          <tbody id="admin-table-body">
{loading ? (<><tr>
          <td colSpan={5} style={{textAlign: "center"}}>
            <div className="skeleton" style={{height: "36px", margin: "10px"}}></div>
          </td>
        </tr></>) : error !== undefined ? (<><tr>
            <td colSpan={5} style={{textAlign: "center"}}>
              <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem"}}>
                <Icon name="alert-circle" style={{width: "32px", height: "32px"}} />
                <div>
                  <strong>Unable to load user records</strong>
                  <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "0.25rem"}}>{error || "Please check your network connection."}</div>
                </div>
                <button className="btn-primary" data-action="AdminManagementView.load" onClick={() => { load() }} style={{marginTop: "0.5rem"}}>
                  <Icon name="refresh-cw" /> Retry
                </button>
              </div>
            </td>
          </tr></>) : filtered.length===0 ? (<><tr>
          <td colSpan={5} style={{textAlign: "center"}}>
            <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem"}}>
              <Icon name="users" style={{width: "36px", height: "36px", color: "#CBD5E1"}} />
              <strong style={{fontSize: "1rem", color: "var(--color-navy-dark)"}}>No users found</strong>
              <span style={{fontSize: "0.85rem"}}>No matching user records match your filter criteria.</span>
            </div>
          </td>
        </tr></>) : filtered.map(a=>{        const role = (a.role || 'USER').toUpperCase();
        const roleBadgeClass = role.toLowerCase().replace('_', '-');
        const roleLabel = window.AuthorizationService ? AuthorizationService.getRoleDisplayName(role) : role;
        const isActive = (a.status || 'ACTIVE').toUpperCase() === 'ACTIVE';

        return (<tr key={a.id}>
            <td>
              <div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{a.name || 'N/A'}</div>
              {a.department ? (<><div style={{fontSize: "0.75rem", color: "var(--color-text-muted)"}}>{a.department}</div></>) : ''}
            </td>
            <td>
              <span style={{fontFamily: "monospace", fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>{a.email || a.id}</span>
            </td>
            <td><span className={`role-badge ${roleBadgeClass}`}>{roleLabel}</span></td>
            <td><span className={`status-badge ${isActive ? 'present' : 'absent'}`}>{isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
            <td>
              <div className="action-menu-container">
                <button type="button" className="btn-icon" aria-label="More actions" title="More actions" data-action="AdminManagementView.toggleActionMenu" onClick={event => { toggleActionMenu(a.id, event) }}>
                  <Icon name="more-vertical" />
                </button>
                <div className={menu === a.id ? "action-menu-dropdown active" : "action-menu-dropdown"} id={`action-menu-${a.id}`}>
                  <button className="action-menu-item" data-action="AdminManagementView.openEditModal" onClick={() => { openEditModal(a.id) }}>
                    <Icon name="edit-2" style={{width: "16px"}} /> Edit Profile
                  </button>
                  <button className={`action-menu-item ${isActive ? 'danger' : ''}`} data-action="AdminManagementView.toggleStatus" onClick={() => { toggleStatus(a.id, a.status || 'ACTIVE') }}>
                    <Icon name="power" style={{width: "16px"}} /> {isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button className="action-menu-item danger" data-action="AdminManagementView.confirmDeleteUser" onClick={() => { confirmDeleteUser(a.id) }}>
                    <Icon name="trash-2" style={{width: "16px"}} /> Delete User
                  </button>
                </div>
              </div>
            </td>
          </tr>);
})}
          </tbody>
        </table>
        <div id="admin-load-more-container" style={{textAlign: "center", padding: "1rem", display: hasMore ? "block" : "none"}}>
          <button id="admin-load-more-btn" className="btn-secondary" data-action="AdminManagementView.load" onClick={() => { load(true) }}>{more ? (<><Icon name="loader" className="spin" style={{width: "16px", height: "16px"}} /> Loading...</>) : 'Load More'}</button>
        </div>
      </div></>);
}
