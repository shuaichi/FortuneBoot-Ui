/**
 * 账户图标工具
 *
 * 账户图标由用户在「账户管理」中自定义（Iconify 图标名，如 ep:wallet）。
 * 未自定义时按账户类型回退到默认图标，保证各业务页面展示一致。
 * 图标映射统一来自 accountTypes，避免两处定义。
 */
import {
  ACCOUNT_FALLBACK_ICON,
  ACCOUNT_TYPE_DEFAULT_ICON
} from "@/utils/accountTypes";

export { ACCOUNT_TYPE_DEFAULT_ICON, ACCOUNT_FALLBACK_ICON };

interface AccountIconSource {
  /** 用户自定义图标 */
  icon?: string;
  /** 账户类型 */
  accountType?: number;
}

/**
 * 取账户展示图标：优先用户自定义图标，其次按账户类型回退，最后用兜底图标
 */
export function getAccountIcon(account?: AccountIconSource | null): string {
  if (!account) {
    return ACCOUNT_FALLBACK_ICON;
  }
  return (
    account.icon ||
    ACCOUNT_TYPE_DEFAULT_ICON[account.accountType as number] ||
    ACCOUNT_FALLBACK_ICON
  );
}
