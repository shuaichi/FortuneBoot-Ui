import { http } from "@/utils/http";

export interface RoleQuery extends BasePageQuery {
  roleKey?: string;
  roleName?: string;
  status?: string;
  timeRangeColumn?: string;
}

export interface RoleDTO {
  allowRegister?: boolean;
  createTime: Date;
  dataScope: number;
  isAdmin?: boolean;
  remark: string;
  roleId: number;
  roleKey: string;
  roleName: string;
  roleSort: number;
  selectedMenuList: number[];
  status: number;
}

export function getRoleListApi(params: RoleQuery) {
  return http.request<ResponseData<PageDTO<RoleDTO>>>(
    "get",
    "/system/role/list",
    {
      params
    }
  );
}

export function getRoleInfoApi(roleId: number) {
  return http.request<ResponseData<RoleDTO>>("get", "/system/role/" + roleId);
}

export interface AddRoleCommand {
  /** 是否允许公开注册选择该角色（后端 AddRoleCommand.@NotNull 必填，非超管仅允许传 false） */
  allowRegister: boolean;
  dataScope?: string | number;
  menuIds: number[];
  remark?: string;
  roleKey: string;
  roleName: string;
  roleSort: number;
  /** 角色状态（后端 @PositiveOrZero String，提交时统一规范化为非负整数字符串） */
  status?: string | number;
}

export function addRoleApi(data: AddRoleCommand) {
  return http.request<void>("post", "/system/role", {
    data
  });
}

export interface UpdateRoleCommand extends AddRoleCommand {
  roleId: number;
}

export function updateRoleApi(data: UpdateRoleCommand) {
  return http.request<void>("put", "/system/role", {
    data
  });
}

export function deleteRoleApi(roleId: number) {
  return http.request<void>("delete", "/system/role/" + roleId);
}

export function updateRoleStatusApi(roleId: number, status: number) {
  return http.request<void>("put", `/system/role/${roleId}/status`, {
    data: { status }
  });
}
