import { http } from "@/utils/http";
import type { FileVo } from "@/api/fortune/file";
import type { BillQuery, BillVo } from "@/api/fortune/bill";

export interface GoodsKeeperQuery extends BasePageQuery {
  pageNum?: number;
  pageSize?: number;
  groupId?: number;
  bookId?: number;
  goodsName?: string;
}

export interface GoodsKeeperVo {
  goodsKeeperId: number;
  bookId: number;
  goodsName?: string;
  categoryId?: number;
  categoryName?: string;
  tagId?: number;
  tagName?: string;
  /** 购入原价 */
  price?: number;
  /** 关联有效已确认流水折算净投入（Σ支出 - Σ收入） */
  accumulatedCost?: number;
  /** 物品全周期综合净成本（price + accumulatedCost - soldDeduction） */
  netTotalCost?: number;
  /** 关联有效已确认流水笔数 */
  linkedBillCount?: number;
  /** 是否已关联收入类回血流水（供切换已出售填写售出价时防双计提醒） */
  hasLinkedIncome?: boolean;
  purchaseDate?: string;
  holdingTime?: number;
  warrantyDate?: string;
  isOverWarranty?: string;
  useByTimes?: boolean;
  useByTimesDesc?: string;
  usageNum?: number;
  status?: number;
  statusDesc?: string;
  retiredDate?: string;
  soldPrice?: number;
  remark?: string;
  hasFile?: boolean;
  fileList?: Array<FileVo>;
  dailyAverageCost?: number | string;
}

/** 归物下拉选项（附实时多币种折算后的关联净投入与综合净成本） */
export interface GoodsKeeperOptionVo {
  goodsKeeperId: number;
  goodsName?: string;
  status?: number;
  price?: number;
  accumulatedCost?: number;
  netTotalCost?: number;
}

export interface GoodsKeeperUsageIncrementVo {
  goodsKeeperId: number;
  usageNum: number;
  dailyAverageCost: number | string;
}

export interface AddGoodsKeeperCommand {
  bookId?: number;
  goodsName?: string;
  categoryId?: number;
  tagId?: number;
  price?: number;
  purchaseDate?: string;
  warrantyDate?: string;
  useByTimes?: boolean;
  usageNum?: number;
  status?: number;
  retiredDate?: string;
  soldPrice?: number;
  remark?: string;
}

export interface goodsKeeperStatistics {
  allPrice: number;
  allDailyPrice: number;
  activePrice: number;
  activeDailyPrice: number;
}

export interface ModifyGoodsKeeperCommand extends AddGoodsKeeperCommand {
  goodsKeeperId?: number;
}

export function getFortuneGoodsKeeperPage(params: GoodsKeeperQuery) {
  return http.request<ResponseData<PageDTO<GoodsKeeperVo>>>(
    "get",
    "/fortune/goods/keeper/getPage",
    {
      params
    }
  );
}

export function getGoodsKeeperStatistics(bookId: number) {
  return http.request<ResponseData<goodsKeeperStatistics>>(
    "get",
    `/fortune/goods/keeper/${bookId}/getGoodsKeeperStatistics`
  );
}

export function getGoodsKeeperOptions(bookId: number) {
  return http.request<ResponseData<Array<GoodsKeeperOptionVo>>>(
    "get",
    `/fortune/goods/keeper/${bookId}/options`
  );
}

export function getGoodsKeeperBills(
  bookId: number,
  goodsKeeperId: number,
  params?: BillQuery
) {
  return http.request<ResponseData<PageDTO<BillVo>>>(
    "get",
    `/fortune/goods/keeper/${bookId}/${goodsKeeperId}/bills`,
    {
      params
    }
  );
}

export function getGoodsKeeperFilesApi(bookId: number, keeperId: number) {
  return http.request<ResponseData<Array<FileVo>>>(
    "get",
    `/fortune/goods/keeper/${bookId}/${keeperId}/files`
  );
}

export function incrementGoodsKeeperUsageApi(
  bookId: number,
  goodsKeeperId: number
) {
  return http.request<ResponseData<GoodsKeeperUsageIncrementVo>>(
    "patch",
    `/fortune/goods/keeper/${bookId}/${goodsKeeperId}/incrementUsage`
  );
}

export function addGoodsKeeperApi(data: FormData) {
  return http.request("post", "/fortune/goods/keeper/add", {
    data,
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
}

export function modifyGoodsKeeperApi(data: FormData) {
  return http.request("put", "/fortune/goods/keeper/modify", {
    data,
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
}

export function removeGoodsKeeperApi(bookId: number, goodsKeeperId: number) {
  return http.request(
    "delete",
    `/fortune/goods/keeper/${bookId}/${goodsKeeperId}/remove`
  );
}
