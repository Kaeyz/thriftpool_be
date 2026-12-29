export const generalAdminPermissionCodes = {
  viewPermissions: "ad:per:vw",
  viewRoles: "ad:rls:vw",
  manageRoles: "ad:rls:mg",
  viewUsers: "ad:usr:vw",
  manageUsers: "ad:usr:mg",
  viewPricingPlans: "ad:prn:vw",
  managePricingPlans: "ad:prn:mg",
  viewSubscriptions: "ad:sub:vw",
  manageSubscriptions: "ad:sub:mg",
  viewWallets: "ad:wlt:vw",
  all: "ad:gen:*",
};

export const generalAdminPermissionsData = [
  {
    label: "View Permissions",
    code: generalAdminPermissionCodes.viewPermissions,
    description: "View all permissions",
  },
  {
    label: "View Roles",
    code: generalAdminPermissionCodes.viewRoles,
    description: "View all roles",
  },
  {
    label: "Manage Roles",
    code: generalAdminPermissionCodes.manageRoles,
    description: "Create, update, or delete roles",
  },
  {
    label: "View Users",
    code: generalAdminPermissionCodes.viewUsers,
    description: "View all users",
  },
  {
    label: "Manage Users",
    code: generalAdminPermissionCodes.manageUsers,
    description: "Create, update, or suspend users",
  },
  {
    label: "View Pricing Plans",
    code: generalAdminPermissionCodes.viewPricingPlans,
    description: "View all pricing plans",
  },
  {
    label: "Manage Pricing Plans",
    code: generalAdminPermissionCodes.managePricingPlans,
    description: "Create, update, or delete Pricing Plans",
  },
  {
    label: "View Subscriptions",
    code: generalAdminPermissionCodes.viewSubscriptions,
    description: "View community subscriptions",
  },
  {
    label: "Manage Subscriptions",
    code: generalAdminPermissionCodes.manageSubscriptions,
    description: "Create community subscriptions",
  },
  {
    label: "View Wallets",
    code: generalAdminPermissionCodes.viewWallets,
    description: "View platform, community, and user wallets",
  },
  {
    label: "General Config Admin",
    code: generalAdminPermissionCodes.all,
    description: "Admin access to General module",
  },
];
