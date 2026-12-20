/**
 * Autorização no código — a mesma matriz que as policies de RLS do banco
 * aplicam (db/migrations). As duas camadas são independentes de propósito:
 * se uma falhar, a outra ainda barra.
 *
 * Fase 2: permissões granulares. O check agora usa `permissions[]` que
 * vem da função `effective_permissions(user_id)` do banco — reflete
 * papel + overrides individuais (grants e revokes).
 */
export type PolicyUser = { role: "owner" | "socio" | "funcionario"; permissions: string[] };

export type Policy = { name: string; check: (user: PolicyUser) => boolean };

const policy = (name: string, check: Policy["check"]): Policy => ({ name, check });

const hasPermission = (code: string) => (u: PolicyUser) => u.permissions.includes(code);

export const Policies = {
  authenticated: policy("authenticated", () => true),
  owner: policy("owner", (u) => u.role === "owner"),
  ownerOrSocio: policy("ownerOrSocio", (u) => u.role === "owner" || u.role === "socio"),

  // Granulares — cada uma mapeia para uma permissão no banco
  viewStudents: policy("viewStudents", hasPermission("view_students")),
  viewInvoices: policy("viewInvoices", hasPermission("view_invoices")),
  viewCashFlow: policy("viewCashFlow", hasPermission("view_cash_flow")),
  viewTaxes: policy("viewTaxes", hasPermission("view_taxes")),
  viewAnnualReport: policy("viewAnnualReport", hasPermission("view_annual_report")),
  viewNetProfit: policy("viewNetProfit", hasPermission("view_net_profit")),
  viewPayroll: policy("viewPayroll", hasPermission("view_payroll")),
  viewBankAccounts: policy("viewBankAccounts", hasPermission("view_bank_accounts")),
  viewDashboards: policy("viewDashboards", hasPermission("view_dashboards")),
  viewTargets: policy("viewTargets", hasPermission("view_targets")),
  viewAutomation: policy("viewAutomation", hasPermission("view_automation")),

  manageUsers: policy("manageUsers", hasPermission("manage_users")),
  manageInvoices: policy("manageInvoices", hasPermission("manage_invoices")),
  manageStudents: policy("manageStudents", hasPermission("manage_students")),
  managePlans: policy("managePlans", hasPermission("manage_plans")),
  manageTeachers: policy("manageTeachers", hasPermission("manage_teachers")),
  manageCash: policy("manageCash", hasPermission("manage_cash")),
  manageBank: policy("manageBank", hasPermission("manage_bank")),
  manageTaxes: policy("manageTaxes", hasPermission("manage_taxes")),
  manageLeads: policy("manageLeads", hasPermission("manage_leads")),
  manageAutomation: policy("manageAutomation", hasPermission("manage_automation")),
  manageTargets: policy("manageTargets", hasPermission("manage_targets")),

  /** Alias para retrocompatibilidade com código existente */
  manageFinance: policy("manageFinance", (u) =>
    u.permissions.includes("manage_cash") || u.role === "owner" || u.role === "socio"
  ),
} as const;
