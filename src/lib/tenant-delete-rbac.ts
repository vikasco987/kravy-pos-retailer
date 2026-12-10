export type DeletePermissionKey =
  | "DELETE_DRAFT_BILLS"
  | "CANCEL_FINAL_BILLS"
  | "ARCHIVE_CUSTOMERS"
  | "ARCHIVE_ITEMS"
  | "DELETE_ESTIMATES"
  | "DELETE_EXPENSES"
  | "DELETE_PURCHASES"
  | "DELETE_CATEGORIES"
  | "RESTORE_RECORDS"
  | "VIEW_DELETE_HISTORY";

export type DeleteRecordType =
  | "DRAFT_BILL"
  | "FINAL_BILL"
  | "CUSTOMER"
  | "ITEM"
  | "ESTIMATE"
  | "EXPENSE"
  | "PURCHASE"
  | "CATEGORY";

export const ALL_DELETE_PERMISSIONS: { key: DeletePermissionKey; label: string; description: string }[] = [
  { key: "DELETE_DRAFT_BILLS", label: "Delete Draft Bills", description: "Soft-delete unsaved or draft bills" },
  { key: "CANCEL_FINAL_BILLS", label: "Cancel Final Bills", description: "Cancel / void finalized invoices with audit trail" },
  { key: "ARCHIVE_CUSTOMERS", label: "Delete / Archive Customers", description: "Archive customers while preserving ledger history" },
  { key: "ARCHIVE_ITEMS", label: "Delete / Archive Items", description: "Archive products/items referenced in invoices" },
  { key: "DELETE_ESTIMATES", label: "Delete Estimates", description: "Soft-delete rough estimates (restorable)" },
  { key: "DELETE_EXPENSES", label: "Delete Expenses", description: "Soft-delete expense entries" },
  { key: "DELETE_PURCHASES", label: "Delete Purchase Records", description: "Soft-delete purchase entries" },
  { key: "DELETE_CATEGORIES", label: "Delete Categories", description: "Remove unused item categories" },
  { key: "RESTORE_RECORDS", label: "Restore Deleted Records", description: "Restore eligible soft-deleted or archived records" },
  { key: "VIEW_DELETE_HISTORY", label: "View Delete History", description: "Access Recovery Center & audit logs" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, DeletePermissionKey[]> = {
  OWNER: ALL_DELETE_PERMISSIONS.map((p) => p.key),
  ADMIN: ALL_DELETE_PERMISSIONS.map((p) => p.key),
  MANAGER: [
    "DELETE_DRAFT_BILLS",
    "CANCEL_FINAL_BILLS",
    "ARCHIVE_CUSTOMERS",
    "ARCHIVE_ITEMS",
    "DELETE_ESTIMATES",
    "RESTORE_RECORDS",
    "VIEW_DELETE_HISTORY",
  ],
  CASHIER: ["DELETE_DRAFT_BILLS", "DELETE_ESTIMATES"],
  SELLER: ["DELETE_DRAFT_BILLS", "DELETE_ESTIMATES"],
  STAFF: [],
};

export function getRequiredPermissionForRecord(recordType: DeleteRecordType): DeletePermissionKey {
  switch (recordType) {
    case "DRAFT_BILL":
      return "DELETE_DRAFT_BILLS";
    case "FINAL_BILL":
      return "CANCEL_FINAL_BILLS";
    case "CUSTOMER":
      return "ARCHIVE_CUSTOMERS";
    case "ITEM":
      return "ARCHIVE_ITEMS";
    case "ESTIMATE":
      return "DELETE_ESTIMATES";
    case "EXPENSE":
      return "DELETE_EXPENSES";
    case "PURCHASE":
      return "DELETE_PURCHASES";
    case "CATEGORY":
      return "DELETE_CATEGORIES";
  }
}

export function hasDeletePermission(
  userRole: string,
  configuredPermissions: string[] | null | undefined,
  required: DeletePermissionKey
): boolean {
  const roleUpper = (userRole || "OWNER").toUpperCase();
  if (roleUpper === "OWNER" || roleUpper === "BUSINESS_OWNER") return true;
  if (Array.isArray(configuredPermissions)) {
    return configuredPermissions.includes(required);
  }
  const defaults = DEFAULT_ROLE_PERMISSIONS[roleUpper] || [];
  return defaults.includes(required);
}
