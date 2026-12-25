import { getToken } from "@/utils/auth";
import { useUserStoreHook } from "@/store/modules/user";

const SUPER_ADMIN_ROLE_KEY = "admin";
const ALL_PERMISSION_TOKEN = "*:*:*";

/**
 * 判定当前登录用户是否具备超级管理员权限（对齐后端 SystemLoginUser.isAdmin / @permission.has('*:*:*')）。
 * 注意：后端 Set<String> permissions 经 JSON 反序列化后在运行时通常为 string[]，此处同时兼容 Array 与 Set。
 */
export function hasSuperAdminPermission(): boolean {
  const tokenData = getToken();
  const currentUser = tokenData?.currentUser;
  if (currentUser?.roleKey === SUPER_ADMIN_ROLE_KEY) {
    return true;
  }
  const perms = currentUser?.permissions as unknown;
  if (Array.isArray(perms) && perms.includes(ALL_PERMISSION_TOKEN)) {
    return true;
  }
  if (perms instanceof Set && perms.has(ALL_PERMISSION_TOKEN)) {
    return true;
  }
  return useUserStoreHook().roles.includes(SUPER_ADMIN_ROLE_KEY);
}

/**
 * 判定分组角色是否为分组管理员（对齐后端 RoleTypeEnum.OWNER = 1）。
 * 当上下文尚未携带 roleType（null/undefined）时默认放行展示，由后端 @PreAuthorize 兜底鉴权。
 */
export function isGroupOwnerRole(roleType?: string | number | null): boolean {
  if (roleType === null || roleType === undefined || roleType === "") {
    return true;
  }
  return String(roleType) === "1";
}

/**
 * 判定分组角色是否具备写操作权限（对齐后端 RoleTypeEnum.OWNER = 1 / ACTOR = 2；VISITOR = 3 只读）。
 */
export function canGroupActorRole(roleType?: string | number | null): boolean {
  if (roleType === null || roleType === undefined || roleType === "") {
    return true;
  }
  const normalized = String(roleType);
  return normalized === "1" || normalized === "2";
}
