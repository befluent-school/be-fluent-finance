import { describe, it, expect } from "vitest";
import { Policies, type PolicyUser } from "@/lib/auth/policies";

const owner: PolicyUser = {
  role: "owner",
  permissions: [
    "view_students", "view_invoices", "view_cash_flow", "view_taxes",
    "view_annual_report", "view_net_profit", "view_payroll", "view_bank_accounts",
    "view_dashboards", "view_targets", "view_automation",
    "manage_users", "manage_invoices", "manage_students", "manage_plans",
    "manage_teachers", "manage_cash", "manage_bank", "manage_taxes",
    "manage_leads", "manage_automation", "manage_targets",
  ],
};

const socio: PolicyUser = {
  role: "socio",
  permissions: [
    "view_students", "view_invoices", "view_cash_flow", "view_taxes",
    "view_annual_report", "view_net_profit", "view_payroll", "view_bank_accounts",
    "view_dashboards", "view_targets", "view_automation",
    "manage_invoices", "manage_students", "manage_cash", "manage_bank",
    "manage_taxes", "manage_leads", "manage_targets",
  ],
};

const funcionario: PolicyUser = {
  role: "funcionario",
  permissions: ["view_students", "view_invoices", "view_dashboards"],
};

describe("Policies", () => {
  it("owner passes all policies", () => {
    expect(Policies.owner.check(owner)).toBe(true);
    expect(Policies.manageUsers.check(owner)).toBe(true);
    expect(Policies.viewNetProfit.check(owner)).toBe(true);
  });

  it("socio cannot manage users", () => {
    expect(Policies.manageUsers.check(socio)).toBe(false);
  });

  it("socio can view net profit", () => {
    expect(Policies.viewNetProfit.check(socio)).toBe(true);
  });

  it("funcionario has limited access", () => {
    expect(Policies.viewStudents.check(funcionario)).toBe(true);
    expect(Policies.viewCashFlow.check(funcionario)).toBe(false);
    expect(Policies.manageUsers.check(funcionario)).toBe(false);
    expect(Policies.manageBank.check(funcionario)).toBe(false);
  });

  it("ownerOrSocio passes for both roles", () => {
    expect(Policies.ownerOrSocio.check(owner)).toBe(true);
    expect(Policies.ownerOrSocio.check(socio)).toBe(true);
    expect(Policies.ownerOrSocio.check(funcionario)).toBe(false);
  });

  it("authenticated passes for everyone", () => {
    expect(Policies.authenticated.check(owner)).toBe(true);
    expect(Policies.authenticated.check(funcionario)).toBe(true);
  });
});
