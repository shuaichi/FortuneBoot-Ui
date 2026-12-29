import { http } from "@/utils/http";

export interface ConfigQuery extends BasePageQuery {
  /**
   * 配置key
   */
  configKey?: string;
  /**
   * 配置名称
   */
  configName?: string;
  /**
   * 是否允许更改配置
   */
  isAllowChange?: string;
}

/**
 * ConfigDTO, 配置信息（注意：后端 ConfigDTO.isAllowChange 为 Integer 0/1）
 */
export interface ConfigDTO {
  configId?: string;
  configKey?: string;
  configName?: string;
  configOptions?: string[];
  configValue?: string;
  createTime?: Date;
  isAllowChange?: number | string | boolean;
  isAllowChangeStr?: string;
  remark?: string;
}

/**
 * configKeyDTO, 内置参数选项
 */
export interface configKeyDTO {
  value: string;
  description: string;
  option?: string | null;
  defaultValue?: string | null;
  isAllowChange?: boolean;
  remark?: string | null;
  required?: boolean;
}

export interface ConfigRequest {
  configName: string;
  configKey: string;
  configValue: string;
  configOptions: string;
  isAllowChange: boolean;
  remark: string;
  type?: string;
}
/**
 * ConfigUpdateCommand
 */
export interface UpdateConfigRequest {
  configValue: string;
}

export type AvatarStorageMode = "DATABASE" | "LOCAL_DISK";

export interface AvatarStorageConfigDTO {
  storageMode: AvatarStorageMode;
  baseRootDir: string;
  diskSubDir: string;
  effectiveDiskDir: string;
  legacyDiskDir: string;
  dbAvatarCount: number;
  diskAvatarCount: number;
  legacyDiskAvatarCount: number;
}

export interface AvatarStorageConfigUpdateRequest {
  storageMode: AvatarStorageMode;
  diskSubDir?: string;
}

export interface AvatarStorageMigrateResultDTO {
  targetMode: AvatarStorageMode;
  targetLocation: string;
  scannedCount: number;
  migratedCount: number;
  skippedExistingCount: number;
  failedCount: number;
}

/** 获取配置列表 */
export const getConfigListApi = (params?: ConfigQuery) => {
  return http.request<ResponseData<PageDTO<ConfigDTO>>>(
    "get",
    "/system/configs",
    {
      params
    }
  );
};

/** 获取配置信息 */
export const getConfigInfoApi = (configId: string) => {
  return http.request<ResponseData<ConfigDTO>>(
    "get",
    `/system/config/${configId}`
  );
};

/** 修改参数配置 */
export const updateConfigApi = (
  configId: number,
  data: UpdateConfigRequest
) => {
  return http.request<ResponseData<PageDTO<ConfigDTO>>>(
    "put",
    `/system/config/${configId}`,
    {
      data
    }
  );
};

/** 刷新配置缓存 */
export const refreshConfigCacheApi = () => {
  return http.request<ResponseData<void>>("delete", "/system/configs/cache");
};

// 获取内置参数选项
export const getParamEnums = () => {
  return http.request<ResponseData<configKeyDTO[]>>(
    "get",
    "/system/config/getSystemConfigOptions"
  );
};

/** 新增参数 */
export const saveSystemConfig = (data: ConfigRequest) => {
  return http.request<ResponseData<void>>(
    "post",
    "/system/config/addSystemConfig",
    { data }
  );
};

/** 删除参数 */
export const deleteSystemConfig = (configId: string) => {
  return http.request<ResponseData<void>>(
    "delete",
    `/system/config/${configId}`
  );
};

/** 超管专属：获取头像存储策略与各介质存量统计 */
export const getAvatarStorageConfigApi = () => {
  return http.request<ResponseData<AvatarStorageConfigDTO>>(
    "get",
    "/system/config/avatarStorage"
  );
};

/** 超管专属：更新头像存储策略（数据库 BLOB / 容器安全子目录） */
export const updateAvatarStorageConfigApi = (
  data: AvatarStorageConfigUpdateRequest
) => {
  return http.request<ResponseData<AvatarStorageConfigDTO>>(
    "put",
    "/system/config/avatarStorage",
    { data }
  );
};

/** 超管专属：一键将存量头像归集迁移至当前所选存储介质 */
export const migrateAvatarStorageApi = () => {
  return http.request<ResponseData<AvatarStorageMigrateResultDTO>>(
    "post",
    "/system/config/avatarStorage/migrate"
  );
};
