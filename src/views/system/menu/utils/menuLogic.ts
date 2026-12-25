import type { MenuRequest } from "@/api/system/menu";
import { getNodeByUniqueId } from "@/utils/tree";
import { CommonUtils } from "@/utils/common";

/**
 * 因为动态路由的逻辑基本上完全依赖前端
 * 所以需要将菜单的数据转换为标准的路由数据
 * @param data
 * @param menuTree
 */
export function transferToStandardRouterData(data: MenuRequest, menuTree: any) {
  // 将菜单名称赋值给meta.title
  if (data.menuName && data.meta) {
    data.meta.title = data.menuName;
  }

  // 如果是页面和目录的话  path如果没有/开头 就自动加上
  if (data.menuType == 1 || data.menuType == 2) {
    if (data.path && !data.path.startsWith("/")) {
      data.path = `/${data.path}`;
    }
  }

  // 如果当前菜单是父菜单的唯一节点  记得将当前菜单的showParent=true
  const parentMenu = getNodeByUniqueId(menuTree, data.parentId);
  // 按钮不需要显示父菜单
  if (parentMenu && !data.isButton) {
    if (!parentMenu.children || parentMenu.children.length === 0) {
      data.meta.showParent = true;
    }
  }

  // 如果是内嵌iframe的话
  if (data.menuType == 3) {
    //检测meta.frameSrc是否是以Http/Https开头的 如果不是的话自动补全
    if (data.menuType == 3 && data.meta && data.meta.frameSrc) {
      // @pureadmin/utils 的 isUrl 对无协议裸域名返回 true，此处必须显式校验 http(s):// 前缀
      if (!/^https?:\/\//i.test(data.meta.frameSrc.trim())) {
        // 如果链接是/开头  则认为是内部链接, 打上内部链接标记即可
        if (data.meta.frameSrc.startsWith("/")) {
          data.meta.isFrameSrcInternal = true;
        } else {
          data.meta.frameSrc = `http://${data.meta.frameSrc}`;
        }
      }
    }

    const pinyinStr = CommonUtils.toPinyin(data.menuName);
    data.path = `/${pinyinStr}IframeLink`;
    data.routerName = `${pinyinStr}IframeRouter`;
  }

  // 对齐后端 MenuModel.checkExternalLink()：外链跳转菜单（menuType == 4）要求持久化提交的 path 必须为 http:// 或 https://，
  // 同时保留 routerName 存储完整 URL 供前端 normalizeBackendRoutes 转换为合法客户端路由并新窗口打开。
  if (data.meta && data.menuType == 4) {
    const rawTarget = (data.routerName || data.path || "").trim();
    const normalizedUrl = /^https?:\/\//i.test(rawTarget)
      ? rawTarget
      : `http://${rawTarget.replace(/^\/+/, "")}`;
    data.routerName = normalizedUrl;
    data.path = normalizedUrl;
  }
}
