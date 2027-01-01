import Axios, { type AxiosResponse } from "axios";
import { http } from "@/utils/http";
import type { TagVo } from "@/api/fortune/tag";
import type { DepositBillRole } from "@/utils/depositContract";
import { formatToken, getToken } from "@/utils/auth";

const blobAxios = Axios.create({
  baseURL: import.meta.env.VITE_APP_BASE_API,
  timeout: 60000,
  responseType: "blob",
  headers: {
    Accept: "application/json, text/plain, */*",
    "X-Requested-With": "XMLHttpRequest"
  }
});

blobAxios.interceptors.request.use(config => {
  const token = getToken()?.token;
  if (token) {
    config.headers.Authorization = formatToken(token);
  }
  return config;
});

// 账单数据模型
// 注意：文件上传需要单独处理，不包含在此接口中
// 如需上传文件，请将数据和文件一起组装成 FormData 后调用 addBillApi 或 modifyBillApi
export interface AddBillCommand {
  bookId?: number;
  title?: string;
  tradeTime?: string;
  accountId?: number;
  orderId?: number;
  goodsKeeperId?: number | null;
  amount?: number;
  convertedAmount?: number;
  tagIdList?: Array<number>;
  memberIdList?: Array<number>;
  payeeId?: number;
  billType?: number;
  toAccountId?: number;
  confirm: boolean;
  include: boolean;
  categoryAmountPair?: Array<CategoryAmountPairVo>;
  extras?: Array<BillExtraVo>;
  remark?: string;
}

export interface CategoryAmountPairVo {
  categoryId?: number;
  amount?: number;
}

// 附加费用/优惠
// extraType:   1=手续费，2=优惠
// accountSide: 账户方向，1=转出账户(from)，2=转入账户(to)
//              非转账账单默认 1；转账账单可指定从哪方扣/给
// categoryId:  所属分类（隐式继承所在分类金额组的 categoryId）
export interface BillExtraVo {
  extraType?: number;
  amount?: number;
  accountSide?: number;
  categoryId?: number | string;
  remark?: string;
}

export interface ModifyBillCommand extends AddBillCommand {
  billId?: number;
}

export interface RefundBillCommand {
  bookId: number;
  refundOfBillId: number;
  accountId?: number | null;
  amount: number;
  convertedAmount?: number | null;
  tradeTime?: string;
  title?: string;
  categoryId?: number | null;
  tagIds?: number[];
  payeeId?: number | null;
  confirm?: boolean;
  include?: boolean;
  remark?: string;
  requestId?: string;
}

export type BillRefundStatus = "NONE" | "PARTIAL" | "FULL";

export interface BillQuery extends BasePageQuery {
  groupId?: number;
  accountId?: number;
  bookId?: number;
  billIds?: number[];
  goodsKeeperId?: number;
  depositId?: number;
  billType?: number;
  title?: string;
  tradeTimeStartTime?: Date;
  tradeTimeEndTime?: Date;
  amountMin?: number;
  amountMax?: number;
  categoryIds?: number[];
  tagIds?: number[];
  memberIds?: number[];
  payeeId?: number;
  confirm?: boolean;
  include?: boolean;
  bookType?: number;
  tradeTimeRange?: [Date, Date];
  fileInclude?: boolean;
  remark?: string;
}

export interface BillVo {
  billId: number;
  bookId: number;
  bookName?: string;
  title?: string;
  tradeTime: string;
  billType?: number;
  accountId?: number;
  accountName?: string;
  /** 账户图标（Iconify 图标名，如 ep:wallet） */
  accountIcon?: string;
  toAccountId?: number;
  toAccountName?: string;
  /** 转入账户图标（Iconify 图标名，如 ep:wallet） */
  toAccountIcon?: string;
  convertedAmount?: number;
  /** 9-12本金类流水金额；V2为十进制字符串 */
  amount?: number | string;
  orderId?: number | string;
  /** 关联存单 ID（存单派生流水专属，非空时禁止绑定关联归物） */
  depositId?: number | null;
  /** 存单派生流水角色枚举（驱动编辑与删除权限控制） */
  depositBillRole?: DepositBillRole | null;
  /** 关联同账本归物 ID（仅普通收支流水可绑定） */
  goodsKeeperId?: number | null;
  /** 关联归物名称 */
  goodsKeeperName?: string;
  /** 关联原支出账单 ID（billType=13 退款单专属） */
  refundOfBillId?: number | null;
  /** 关联原支出账单标题 */
  refundOfBillTitle?: string | null;
  /** 原支出账单累计有效已退原币金额 */
  refundedAmount?: number | string | null;
  /** 原支出账单剩余可退原币金额 = max(0, amount - refundedAmount) */
  refundableRemainingAmount?: number | string | null;
  /** 原支出账单退款状态：NONE=未退款 / PARTIAL=部分退款 / FULL=已全额退款 */
  refundStatus?: BillRefundStatus | null;
  categoryAmountPair?: Array<{
    categoryId?: number;
    categoryName: string;
    /** 分类图标（Iconify 图标名，如 ep:menu） */
    icon?: string;
    amount: number;
  }>;
  tagList?: Array<TagVo>;
  memberList?: Array<{ memberId: number; memberName: string; icon?: string }>; // 新增成员
  currencyCode?: string;
  payeeId?: number;
  payeeName?: string;
  /** 交易对象图标（Iconify 图标名，如 ep:shop） */
  payeeIcon?: string;
  hasFile?: boolean;
  confirm?: boolean;
  include?: boolean;
  remark?: string;
  extras?: Array<BillExtraVo>;
  /** 单据组件（关联流水）：PRINCIPAL / INTEREST / FEE / WRITE_OFF */
  orderComponent?: "PRINCIPAL" | "INTEREST" | "FEE" | "WRITE_OFF";
  /** 单据流水规则版本：0=旧规则，1=单据新规则 */
  orderLedgerVersion?: number;
  /** 是否已作废（回收站） */
  recycleBin?: boolean;
  /** V2流水允许动作；旧接口没有该字段时按旧能力处理 */
  allowedActions?: string[];
  readOnlyReason?: string | null;
}

// 分页查询
export const getBillPage = (params?: BillQuery) => {
  return http.request<ResponseData<PageDTO<BillVo>>>(
    "get",
    "/fortune/bill/getPage",
    { params }
  );
};

export const addBillApi = (data: FormData) => {
  return http.request("post", "/fortune/bill/add", {
    data,
    headers: {
      "Content-Type": "multipart/form-data" // 必须设置
    }
  });
};

// 修改账单
export const modifyBillApi = (data: Partial<FormData>) => {
  return http.request("put", "/fortune/bill/modify", {
    data,
    headers: {
      "Content-Type": "multipart/form-data" // 必须设置
    }
  });
};

// 发起关联原支出账单的退款（红字冲销）
export const refundBillApi = (data: RefundBillCommand) => {
  return http.request<ResponseData<number>>("post", "/fortune/bill/refund", {
    data
  });
};

// 查询原支出账单关联的全部有效退款单列表
export const getBillRefundsApi = (bookId: number, billId: number) => {
  return http.request<ResponseData<Array<BillVo>>>(
    "get",
    `/fortune/bill/${bookId}/${billId}/refunds`
  );
};

// 删除账单
export const deleteBillApi = (bookId: number, billId: number) => {
  return http.request("delete", `/fortune/bill/${bookId}/${billId}/remove`);
};

// 状态操作接口
export const confirmBillApi = (bookId: number, billId: number) => {
  return http.request("patch", `/fortune/bill/${bookId}/${billId}/confirm`);
};

export const unConfirmBillApi = (bookId: number, billId: number) => {
  return http.request("patch", `/fortune/bill/${bookId}/${billId}/unConfirm`);
};

export const includeBillApi = (bookId: number, billId: number) => {
  return http.request("patch", `/fortune/bill/${bookId}/${billId}/include`);
};

export const excludeBillApi = (bookId: number, billId: number) => {
  return http.request("patch", `/fortune/bill/${bookId}/${billId}/exclude`);
};

/** 批量导出用户 */
export const exportBillExcelApi = (params: BillQuery, fileName: string) => {
  return http.download("/fortune/bill/excel", fileName, {
    params
  });
};

/** 导出可再导入的账单Excel（与导入模板同构，可直接走导入流程回导） */
export const exportBillImportExcelApi = (
  params: BillQuery,
  fileName: string
) => {
  return http.download("/fortune/bill/import/excel", fileName, {
    params
  });
};

export interface FortuneBillImportResultVo {
  totalCount: number;
  successCount: number;
  failCount: number;
  billIdList: number[];
  message: string;
}

// 下载账单Excel导入模板
export const downloadBillExcelTemplateApi = (
  bookId: number
): Promise<AxiosResponse<Blob>> => {
  return blobAxios.get(`/fortune/bill/${bookId}/excelTemplate`);
};

// 账单Excel导入
export const importBillApi = (
  bookId: number,
  file: File
): Promise<AxiosResponse<Blob>> => {
  const formData = new FormData();
  formData.append("file", file);
  return blobAxios.post(`/fortune/bill/${bookId}/import`, formData, {
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
};
