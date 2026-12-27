const ROLE_CONFIG: Window['ROLE_CONFIG'] = {
  student: { dashboard: "dashboard", label: "Student" },
  faculty: { dashboard: "dashboard", label: "Faculty" },
  lab_assistant: { dashboard: "dashboard", label: "Lab Assistant" },
  proctor: { dashboard: "dashboard", label: "Proctor" },
  hod: { dashboard: "dashboard", label: "HOD" },
  principal: { dashboard: "dashboard", label: "Principal" },
  dean: { dashboard: "dashboard", label: "Dean" },
  registrar: { dashboard: "dashboard", label: "Registrar" },
  coe: { dashboard: "dashboard", label: "COE" },
  librarian: { dashboard: "dashboard", label: "Librarian" },
  finance_officer: { dashboard: "dashboard", label: "Finance Officer" },
  admin: { dashboard: "dashboard", label: "Administrator" },
  administrator: { dashboard: "dashboard", label: "Administrator" },
  it_support: { dashboard: "dashboard", label: "IT Support" },
  management: { dashboard: "dashboard", label: "Management" }
};

window.ROLE_CONFIG = ROLE_CONFIG;

window.getDashboardForRole = function(role: string | null | undefined): string | null {
  if (!role) return null;
  const config = window.ROLE_CONFIG[role.toLowerCase()];
  return config ? config.dashboard : null;
};
