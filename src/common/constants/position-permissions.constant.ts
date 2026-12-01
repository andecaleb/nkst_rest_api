export const POSITION_PERMISSIONS = {
  MEMBERS_VIEW: 'members.view',
  MEMBERS_EDIT: 'members.edit',
  MEMBERS_VERIFY: 'members.verify',
  POSITIONS_ASSIGN: 'positions.assign',
  JOBS_REVIEW: 'jobs.review',
  JOBS_MANAGE: 'jobs.manage',
  MEDIA_GALLERY_MODERATE: 'media_gallery.moderate',
  BRANCH_SUPER_ADMIN: 'branch.super_admin',
} as const;

export type PositionPermissionKey =
  (typeof POSITION_PERMISSIONS)[keyof typeof POSITION_PERMISSIONS];

export interface PermissionCatalogItem {
  key: PositionPermissionKey;
  label: string;
  description: string;
  warning?: string;
}

export const POSITION_PERMISSION_CATALOG: readonly PermissionCatalogItem[] = [
  {
    key: POSITION_PERMISSIONS.MEMBERS_VIEW,
    label: 'View Branch Members',
    description: 'View the member directory and profiles within this church.',
  },
  {
    key: POSITION_PERMISSIONS.MEMBERS_EDIT,
    label: 'Edit Branch Members',
    description: 'Edit member profile details and manage member status within this church.',
  },
  {
    key: POSITION_PERMISSIONS.MEMBERS_VERIFY,
    label: 'Verify / Unverify Members',
    description:
      'Approve or reject membership verification requests, directly validate members, or revoke verification within this church.',
  },
  {
    key: POSITION_PERMISSIONS.POSITIONS_ASSIGN,
    label: 'Assign Church Positions',
    description: 'Assign and unassign members to active HQ positions within this church.',
  },
  {
    key: POSITION_PERMISSIONS.JOBS_REVIEW,
    label: 'Review Job Submissions',
    description: 'Review, request info, approve, or reject member-submitted job opportunities within this church.',
  },
  {
    key: POSITION_PERMISSIONS.JOBS_MANAGE,
    label: 'Manage Vacancies & Publication',
    description: 'Create admin vacancies, edit listings, and publish or archive job opportunities within this church.',
  },
  {
    key: POSITION_PERMISSIONS.MEDIA_GALLERY_MODERATE,
    label: 'Manage Media Gallery',
    description: 'Create church albums, upload media, approve/reject or verify/unverify media, and report albums within this church.',
  },
  {
    key: POSITION_PERMISSIONS.BRANCH_SUPER_ADMIN,
    label: 'Branch Super Admin',
    description:
      'Grants all branch-scoped permissions, including managing position permissions for this church (never grants HQ privileges).',
    warning: "Holders get full control of this church's settings and members.",
  },
] as const;

export const ALL_POSITION_PERMISSION_KEYS: readonly PositionPermissionKey[] =
  POSITION_PERMISSION_CATALOG.map((item) => item.key);

export function isValidPositionPermissionKey(key: string): key is PositionPermissionKey {
  return (ALL_POSITION_PERMISSION_KEYS as readonly string[]).includes(key);
}
