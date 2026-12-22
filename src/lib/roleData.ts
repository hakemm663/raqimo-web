/**
 * Which owner-dashboard lists a role may load. Mirrors the backend @Roles gates
 * (raqimo-backend: customers GET viewer|sales|staff, invoices GET viewer|sales,
 * expenses + reports/home viewer; owner/admin/accountant always pass a 'viewer' gate).
 * Loading anything else only earns a 403 on every page for employees.
 * A null role is the owner's own freshly created business → full access.
 */
export interface RoleDataAccess { customers: boolean; invoices: boolean; expenses: boolean; home: boolean }

const FULL: RoleDataAccess = { customers: true, invoices: true, expenses: true, home: true };

export function roleDataAccess(role: string | null | undefined): RoleDataAccess {
  switch (role) {
    case null: case undefined: case 'owner': case 'admin': case 'accountant': case 'viewer':
      return FULL;
    case 'sales':
      return { customers: true, invoices: true, expenses: false, home: false };
    case 'staff':
      return { customers: true, invoices: false, expenses: false, home: false };
    default: // cashier, courier, unknown → nothing from the owner dashboard
      return { customers: false, invoices: false, expenses: false, home: false };
  }
}
