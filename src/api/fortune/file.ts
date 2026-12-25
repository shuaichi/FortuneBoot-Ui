import { http } from "@/utils/http";

export interface FileVo {
  fileId: string | number;
  originalName: string;
  contentType: string;
  size: number;
  /** 后端 byte[] 经 Jackson 序列化为 Base64 字符串 */
  fileData: string;
}

export const getFileByBillId = (billId: number) => {
  return http.request<ResponseData<Array<FileVo>>>(
    "get",
    `/fortune/bill/file/${billId}/getByBillId`
  );
};
