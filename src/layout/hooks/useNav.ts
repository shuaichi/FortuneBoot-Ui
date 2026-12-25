import { storeToRefs } from "pinia";
import { getConfig } from "@/config";
import { emitter } from "@/utils/mitt";
import type { routeMetaType } from "../types";
import defaultUserAvatar from "@/assets/user.jpg";
import { getTopMenu } from "@/router/utils";
import { useGlobal } from "@pureadmin/utils";
import { useRouter, useRoute } from "vue-router";
import { router, remainingPaths } from "@/router";
import { computed, type CSSProperties } from "vue";
import { useAppStoreHook } from "@/store/modules/app";
import { useUserStoreHook } from "@/store/modules/user";
import { usePermissionStoreHook } from "@/store/modules/permission";
import { getToken } from "@/utils/auth";
import { logoutApi } from "@/api/common/login";

const errorInfo = "当前路由配置不正确，请检查配置";

export function resolveAvatarUrl(rawAvatar?: string | null): string {
  const trimmed = rawAvatar?.trim();
  if (!trimmed) {
    return defaultUserAvatar;
  }
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  const baseApi = (import.meta.env.VITE_APP_BASE_API ?? "").replace(/\/+$/, "");
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${baseApi}${normalizedPath}`;
}

export function useNav() {
  const route = useRoute();
  const pureApp = useAppStoreHook();
  const routers = useRouter().options.routes;
  const { wholeMenus } = storeToRefs(usePermissionStoreHook());
  /** 平台`layout`中所有`el-tooltip`的`effect`配置，默认`light` */
  const tooltipEffect = getConfig()?.TooltipEffect ?? "light";

  const getDivStyle = computed((): CSSProperties => {
    return {
      width: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      overflow: "hidden"
    };
  });

  /** 昵称：使用全局 Store，接口请求在 Store 内统一保证单次 */
  const userStore = useUserStoreHook();
  // 触发一次性资料初始化（内部含单例Promise与缓存，避免重复请求）
  userStore.ensureUserProfile();
  const nickname = computed(() => userStore.nickname);
  const username = computed(() => userStore.nickname || userStore.username);
  const userAvatar = computed(() =>
    resolveAvatarUrl(userStore.currentUserInfo?.avatar)
  );

  const avatarsStyle = computed(() => {
    return nickname.value ? { marginRight: "10px" } : "";
  });

  const isCollapse = computed(() => {
    return !pureApp.getSidebarStatus;
  });

  const device = computed(() => {
    return pureApp.getDevice;
  });

  const { $storage, $config } = useGlobal<GlobalPropertiesApi>();
  const layout = computed(() => {
    return $storage?.layout?.layout;
  });

  const title = computed(() => {
    return $config.Title;
  });

  /** 动态title */
  function changeTitle(meta: routeMetaType) {
    const Title = getConfig().Title;
    if (Title) document.title = `${meta.title} | ${Title}`;
    else document.title = meta.title;
  }

  /** 退出登录（调用后端 /logout 吊销服务端会话缓存，并重置前端用户单例缓存） */
  function logout() {
    const hasToken = Boolean(getToken()?.token);
    const request = hasToken ? logoutApi().catch(() => {}) : Promise.resolve();
    request.finally(() => {
      userStore.logOut();
    });
  }

  /** 个人中心 */
  function userProfile() {
    router.push("/global/user/profile");
  }

  function backTopMenu() {
    router.push(getTopMenu()?.path);
  }

  function onPanel() {
    emitter.emit("openPanel");
  }

  function toggleSideBar() {
    pureApp.toggleSideBar();
  }

  function handleResize(menuRef) {
    menuRef?.handleResize();
  }

  function resolvePath(route) {
    if (!route.children) return console.error(errorInfo);
    const httpReg = /^http(s?):\/\//;
    const routeChildPath = route.children[0]?.path;
    if (httpReg.test(routeChildPath)) {
      return route.path + "/" + routeChildPath;
    } else {
      return routeChildPath;
    }
  }

  function menuSelect(indexPath: string) {
    if (wholeMenus.value.length === 0 || isRemaining(indexPath)) return;
    emitter.emit("changLayoutRoute", indexPath);
  }

  /** 判断路径是否参与菜单 */
  function isRemaining(path: string) {
    return remainingPaths.includes(path);
  }

  return {
    route,
    title,
    device,
    layout,
    logout,
    userProfile,
    routers,
    $storage,
    backTopMenu,
    onPanel,
    getDivStyle,
    changeTitle,
    toggleSideBar,
    menuSelect,
    handleResize,
    resolvePath,
    isCollapse,
    pureApp,
    nickname,
    username,
    userAvatar,
    avatarsStyle,
    tooltipEffect
  };
}
