import { http } from "@/utils/http";
import type { RouteRecordRaw } from "vue-router";

export type CaptchaDTO = {
  /** 验证码图片（data URI格式，如：data:image/svg+xml;base64,xxx） */
  captchaCodeImg: string;
  /** 验证码对应的缓存key */
  captchaCodeKey: string;
};

export type ConfigDTO = {
  /** 验证码开关 */
  isCaptchaOn: boolean;
  /** 是否开放公开注册（v1.8.2 新增） */
  registerEnabled?: boolean;
  /** 系统字典配置（下拉选项之类的） */
  dictionary: Map<string, Array<DictionaryData>>;
  /** 是否支持密码 RSA 公钥加密传输（v1.8.2 新增） */
  passwordRsaTransportSupported?: boolean;
  /** 服务端时区（v1.8.2 新增） */
  serverTimezone?: string;
};

export type LoginByPasswordDTO = {
  /** 用户名 */
  username: string;
  /**  密码 */
  password: string;
  /** 验证码 */
  captchaCode: string;
  /** 验证码对应的缓存key */
  captchaCodeKey: string;
};

export type RegisterDTO = {
  /** 用户名 */
  username?: string;
  /**  密码 */
  password?: string;
  /**  昵称 */
  nickname?: string;
  /**  角色 */
  roleId?: number;
  /**  电话 */
  phone?: string;
  verifyCode?: string;
  repeatPassword?: string;
  /** 图形验证码（验证码开启时后端 LoginRest.register 强制校验） */
  captchaCode?: string;
  /** 图形验证码缓存 key */
  captchaCodeKey?: string;
  /** 密码是否采用 RSA 公钥加密传输 */
  rsaEncrypted?: boolean;
};

/**
 * 后端token实现
 */
export type TokenDTO = {
  /** token */
  token: string;
  /** 当前登录的用户 */
  currentUser: CurrentLoginUserDTO;
};

export type CurrentLoginUserDTO = {
  userInfo: CurrentUserInfoDTO;
  roleKey: string;
  permissions: Set<string> | string[];
};

export interface RoleVo {
  roleId?: number;
  roleName?: string;
}

/**
 * 当前User
 */
export interface CurrentUserInfoDTO {
  avatar?: string;
  createTime?: Date;
  creatorId?: number;
  creatorName?: string;
  email?: string;
  loginDate?: Date;
  loginIp?: string;
  nickname?: string;
  phoneNumber?: string;
  postId?: number;
  postName?: string;
  remark?: string;
  roleId?: number;
  roleName?: string;
  sex?: number;
  status?: number;
  updaterId?: number;
  updaterName?: string;
  updateTime?: Date;
  userId?: number;
  username?: string;
  userType?: number;
}

export type DictionaryData = {
  label: string;
  value: number;
  cssTag: string;
};

/** 获取系统配置接口 */
export const getConfig = () => {
  return http.request<ResponseData<ConfigDTO>>("get", "/getConfig");
};

/** 验证码接口 */
export const getCaptchaCode = () => {
  return http.request<ResponseData<CaptchaDTO>>("get", "/captchaImage");
};

/** 登录接口 */
export const loginByPassword = (data: LoginByPasswordDTO) => {
  return http.request<ResponseData<TokenDTO>>("post", "/login", { data });
};

/** 退出登录接口（通知后端 SecurityConfig.logOutSuccessHandler 吊销服务端会话缓存） */
export const logoutApi = () => {
  return http.request<ResponseData<void>>("post", "/logout");
};

export const getAllowRegisterRoles = () => {
  return http.request<ResponseData<Array<RoleVo>>>(
    "get",
    "/getAllowRegisterRoles"
  );
};

export const register = (data: RegisterDTO) => {
  return http.request<ResponseData<any>>("post", "/register", { data: data });
};

/** 获取当前登录用户接口 */
export const getLoginUserInfo = () => {
  return http.request<ResponseData<TokenDTO>>("get", "/getLoginUserInfo");
};

export interface RouteMeta {
  id: string;
  title: string;
  icon?: string;
  showLink?: boolean;
  showParent?: boolean;
  auths?: string[];
  rank?: number;
  frameSrc?: string;
  isFrameSrcInternal?: boolean;
}

export type RouteItem = RouteRecordRaw & {
  name?: string;
  path: string;
  meta: RouteMeta;
  children?: RouteItem[];
};

type AsyncRoutesResponse = {
  code: number;
  msg: string;
  data: RouteItem[];
};

/**
 * 为后端返回的路由添加唯一id，后面我们在构建菜单树的层级结构时需要用到
 * 这里我们假设 name + path 是唯一的，若日后有 name + path 不唯一的情况，
 * 则需要修改此处的逻辑
 */
const addUniqueId = (routes: RouteItem[]): RouteItem[] => {
  return routes.map(route => {
    const id = `${route.name || ""}${route.path}`;

    if (route.children && route.children.length > 0) {
      route.children = addUniqueId(route.children);
    }

    return {
      ...route,
      meta: {
        ...route.meta,
        id
      }
    };
  });
};

function withId(result: AsyncRoutesResponse) {
  if (result.data) {
    result.data = addUniqueId(result.data);
  }

  return result;
}

/**
 * 获取动态菜单
 */
export const getAsyncRoutes = async () => {
  const result = await http.request<AsyncRoutesResponse>("get", "/getRouters");
  return withId(result);
};

export const getRsaPublicKey = () => {
  return http.request<ResponseData<string>>("get", "/getRsaPublicKey");
};
export const getApiVersion = () => {
  return http.request<ResponseData<string>>("get", "/getApiVersion");
};

export const getICP = () => {
  return http.request<ResponseData<string>>("get", "/getIcp");
};
