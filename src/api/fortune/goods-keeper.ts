import { http } from "@/utils/http";
import type { FileVo } from "@/api/fortune/file";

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
  price?: number;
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
