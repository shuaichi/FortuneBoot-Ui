import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import Decimal from "decimal.js";

const mockEchartsClickHandlers: Array<(params: any) => void> = [];
const mockChartSetOption = vi.fn();

vi.mock("echarts", () => ({
  init: vi.fn(() => ({
    setOption: mockChartSetOption,
    resize: vi.fn(),
    on: vi.fn((event: string, cb: (params: any) => void) => {
      if (event === "click") {
        mockEchartsClickHandlers.push(cb);
      }
    }),
    off: vi.fn((event?: string) => {
      if (!event || event === "click") {
        mockEchartsClickHandlers.length = 0;
      }
    }),
    dispose: vi.fn(),
    getDataURL: vi.fn(() => "data:image/png;base64,")
  }))
}));

import {
  BILL_TYPE_LABELS,
  BILL_TYPE_OPTIONS,
  BILL_TYPE_REFUND,
  getCashDirection
} from "@/views/fortune/finance-order/utils/order-contract";
import {
  buildDefaultRefundTitle,
  canCopyOrdinaryBill,
  canInitiateRefund,
  REFUND_STATUS_META,
  resolveRefundMetrics
} from "@/views/fortune/bill/utils/refund-contract";
import {
  buildHierarchyDrilldownView,
  finalizeSafePieItems
} from "@/views/fortune/report/utils/hierarchy-drilldown";
import BillRefundDialog from "@/views/fortune/bill/components/bill-refund-dialog.vue";
import BillDetailDrawer from "@/views/fortune/bill/components/bill-detail-drawer.vue";
import Pie from "@/views/fortune/report/base/pie.vue";
import * as billApi from "@/api/fortune/bill";

vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: vi.fn(async () => ({
    data: [
      {
        accountId: 101,
        accountName: "招商信用卡",
        currencyCode: "CNY",
        canExpense: true,
        canIncome: false,
        canTransferOut: false,
        canTransferIn: true,
        include: true,
        enable: true
      },
      {
        accountId: 102,
        accountName: "微信零钱",
        currencyCode: "CNY",
        canExpense: true,
        canIncome: true,
        canTransferOut: true,
        canTransferIn: true,
        include: true,
        enable: true
      },
      {
        accountId: 103,
        accountName: "仅支出预付卡",
        currencyCode: "CNY",
        canExpense: true,
        canIncome: false,
        canTransferOut: false,
        canTransferIn: false,
        include: true,
        enable: true
      }
    ]
  }))
}));

vi.mock("@/api/fortune/category", () => ({
  getEnableCategoryList: vi.fn(async () => ({
    data: [
      {
        categoryId: 10,
        categoryName: "数码家电",
        parentId: -1,
        children: [{ categoryId: 11, categoryName: "电脑外设", parentId: 10 }]
      }
    ]
  })),
  getCategoryListApi: vi.fn(async () => ({ data: [] }))
}));

describe("FortuneBoot v1.9.3 Linked Refund Engine & Report L1 Rollup Drilldown Suite", () => {
  describe("1. 关联退款契约、可退上限十进制核算与资格门禁", () => {
    it("registers BillType=13 (退款) with positive account balance restoration direction", () => {
      expect(BILL_TYPE_REFUND).toBe(13);
      expect(BILL_TYPE_LABELS[13]).toBe("退款");
      expect(
        BILL_TYPE_OPTIONS.some(o => o.value === 13 && o.label === "退款")
      ).toBe(true);
      expect(getCashDirection(13)).toBe(1);
    });

    it("computes originAmount / refundedAmount / remainingAmount accurately with Decimal.js", () => {
      const noneMetrics = resolveRefundMetrics({
        amount: "199.90",
        refundedAmount: "0.0000",
        refundStatus: "NONE"
      });
      expect(noneMetrics).toEqual({
        originAmount: 199.9,
        refundedAmount: 0,
        remainingAmount: 199.9,
        status: "NONE"
      });

      // 0.1 + 0.2 浮点陷阱防漂移验证：300.30 - 100.10 = 200.20
      const partialMetrics = resolveRefundMetrics({
        amount: "300.30",
        refundedAmount: "100.10"
      });
      expect(partialMetrics).toEqual({
        originAmount: 300.3,
        refundedAmount: 100.1,
        remainingAmount: 200.2,
        status: "PARTIAL"
      });
      expect(REFUND_STATUS_META[partialMetrics.status].label).toBe("部分退款");

      const fullMetrics = resolveRefundMetrics({
        amount: "300.30",
        refundedAmount: "300.30",
        refundableRemainingAmount: "0.0000",
        refundStatus: "FULL"
      });
      expect(fullMetrics.status).toBe("FULL");
      expect(fullMetrics.remainingAmount).toBe(0);
      expect(REFUND_STATUS_META[fullMetrics.status].label).toBe("已全额退款");
    });

    it("allows initiating refunds strictly on active non-full ordinary expense bills and blocks nested/order/deposit/recycled bills", () => {
      const baseExpense: billApi.BillVo = {
        billId: 1,
        bookId: 1,
        title: "机械键盘",
        tradeTime: "2026-12-30 12:00:00",
        billType: 1,
        amount: 500,
        refundedAmount: 120,
        refundableRemainingAmount: 380,
        refundStatus: "PARTIAL"
      };
      expect(canInitiateRefund(baseExpense)).toBe(true);

      // 已全额退款禁止继续退
      expect(
        canInitiateRefund({
          ...baseExpense,
          refundedAmount: 500,
          refundableRemainingAmount: 0,
          refundStatus: "FULL"
        })
      ).toBe(false);

      // 退款单禁止套娃退款，且禁止通过普通新增复制
      const refundBill: billApi.BillVo = {
        ...baseExpense,
        billId: 2,
        billType: 13,
        refundOfBillId: 1,
        refundStatus: "NONE"
      };
      expect(canInitiateRefund(refundBill)).toBe(false);
      expect(canCopyOrdinaryBill(refundBill, true)).toBe(false);

      // 单据流水、存单流水、回收站流水均不可发起退款
      expect(canInitiateRefund({ ...baseExpense, orderId: 88 })).toBe(false);
      expect(canInitiateRefund({ ...baseExpense, depositId: 9 })).toBe(false);
      expect(canInitiateRefund({ ...baseExpense, recycleBin: true })).toBe(
        false
      );
      expect(buildDefaultRefundTitle("京东自营显示器")).toBe(
        "退款 · 京东自营显示器"
      );
    });
  });

  describe("2. 关联退款弹窗与原单/子退款单双向互跳抽屉交互", () => {
    it("prefills remaining refundable amount, supports 全额退回 quick-fill,异户退回 and submits POST /fortune/bill/refund", async () => {
      const refundSpy = vi
        .spyOn(billApi, "refundBillApi")
        .mockResolvedValue({ code: 200, msg: "ok", data: 9001 } as any);

      const originBill: billApi.BillVo = {
        billId: 501,
        bookId: 10,
        title: "网购羽绒服",
        tradeTime: "2026-12-20 10:00:00",
        billType: 1,
        accountId: 101,
        accountName: "招商信用卡",
        currencyCode: "CNY",
        amount: 800,
        refundedAmount: 200,
        refundableRemainingAmount: 600,
        refundStatus: "PARTIAL",
        include: true
      };

      const wrapper = mount(BillRefundDialog, {
        global: {
          plugins: [ElementPlus],
          stubs: { teleport: true }
        },
        props: {
          modelValue: true,
          originBill,
          groupId: 1,
          bookId: 10,
          bookCurrency: "CNY"
        }
      });

      await (wrapper.vm as any).handleOpened();
      await flushPromises();

      // 初始自动填入剩余可退上限 600，支持改小后点「全额退回」一键恢复 600
      (wrapper.vm as any).formData.amount = 150;
      (wrapper.vm as any).handleFillFullRemaining();
      expect((wrapper.vm as any).formData.amount).toBe(600);

      // 异户退款：改退至微信零钱（102）并设置真实到账时间
      (wrapper.vm as any).formData.amount = 250.5;
      (wrapper.vm as any).formData.accountId = 102;
      (wrapper.vm as any).formData.tradeTime = "2026-12-31 18:30:00";

      await (wrapper.vm as any).handleSubmit();
      await flushPromises();

      expect(refundSpy).toHaveBeenCalledTimes(1);
      const submittedPayload = refundSpy.mock.calls[0][0];
      expect(submittedPayload.bookId).toBe(10);
      expect(submittedPayload.refundOfBillId).toBe(501);
      expect(submittedPayload.accountId).toBe(102);
      expect(submittedPayload.amount).toBe(250.5);
      expect(submittedPayload.tradeTime).toBe("2026-12-31 18:30:00");
      expect(submittedPayload.title).toBe("退款 · 网购羽绒服");
      expect(submittedPayload.requestId).toMatch(/^[0-9a-f-]{36}$/i);
      expect(wrapper.emitted("success")?.[0]).toEqual([9001]);

      refundSpy.mockRestore();
      wrapper.unmount();
    });

    it("loads linked refunds on original bill and jumps bidirectionally between refund bill and original bill", async () => {
      const originBill: billApi.BillVo = {
        billId: 501,
        bookId: 10,
        title: "网购羽绒服",
        tradeTime: "2026-12-20 10:00:00",
        billType: 1,
        accountId: 101,
        accountName: "招商信用卡",
        currencyCode: "CNY",
        amount: 800,
        refundedAmount: 200,
        refundableRemainingAmount: 600,
        refundStatus: "PARTIAL",
        confirm: true,
        include: true
      };
      const childRefund: billApi.BillVo = {
        billId: 901,
        bookId: 10,
        title: "退款 · 网购羽绒服",
        tradeTime: "2026-12-25 15:00:00",
        billType: 13,
        accountId: 102,
        accountName: "微信零钱",
        currencyCode: "CNY",
        amount: 200,
        refundOfBillId: 501,
        refundOfBillTitle: "网购羽绒服",
        confirm: true,
        include: true
      };

      const refundsSpy = vi
        .spyOn(billApi, "getBillRefundsApi")
        .mockResolvedValue({
          code: 200,
          msg: "ok",
          data: [childRefund]
        } as any);
      const pageSpy = vi.spyOn(billApi, "getBillPage").mockResolvedValue({
        code: 200,
        msg: "ok",
        data: { rows: [originBill], total: 1 }
      } as any);

      const drawer = mount(BillDetailDrawer, {
        global: {
          plugins: [ElementPlus],
          stubs: { teleport: true }
        },
        props: {
          modelValue: true,
          bill: originBill,
          canActor: true,
          defaultCurrency: "CNY"
        }
      });

      await flushPromises();
      expect(refundsSpy).toHaveBeenCalledWith(10, 501);
      expect((drawer.vm as any).linkedRefundList).toHaveLength(1);

      // 从原支出单点击跳至子退款单
      (drawer.vm as any).handleSelectLinkedBill(childRefund);
      await flushPromises();
      expect((drawer.vm as any).activeBill?.billId).toBe(901);
      expect((drawer.vm as any).activeBill?.billType).toBe(13);

      // 从子退款单一键回跳至原支出单
      await (drawer.vm as any).handleJumpToOriginBill();
      await flushPromises();
      expect(pageSpy).toHaveBeenCalledWith({
        bookId: 10,
        billIds: [501],
        pageNum: 1,
        pageSize: 1
      });
      expect((drawer.vm as any).activeBill?.billId).toBe(501);

      refundsSpy.mockRestore();
      pageSpy.mockRestore();
      drawer.unmount();
    });
  });

  describe("3. 报表中心一级根节点向上卷算汇总、三级平滑下钻、本级直记 100% 守恒与红字负净额安全截断", () => {
    const categoryForest = [
      {
        categoryId: 1,
        categoryName: "餐饮美食",
        parentId: -1,
        children: [
          {
            categoryId: 11,
            categoryName: "正餐外食",
            parentId: 1,
            children: [
              { categoryId: 111, categoryName: "火锅串串", parentId: 11 },
              { categoryId: 112, categoryName: "日料海鲜", parentId: 11 }
            ]
          },
          {
            categoryId: 12,
            categoryName: "咖啡茶饮",
            parentId: 1,
            children: []
          }
        ]
      },
      {
        categoryId: 2,
        categoryName: "交通出行",
        parentId: -1,
        children: [{ categoryId: 21, categoryName: "地铁公交", parentId: 2 }]
      },
      {
        categoryId: 3,
        categoryName: "居家物业",
        parentId: -1,
        children: []
      }
    ];

    const rawLeafAndDirectStats = [
      { id: 1, name: "餐饮美食", value: 30.5 }, // 一级父分类本级直记
      { id: 11, name: "正餐外食", value: 49.5 }, // 二级父分类本级直记
      { id: 111, name: "火锅串串", value: 200 }, // 三级末级（扣减部分退款后净额）
      { id: 112, name: "日料海鲜", value: 120 }, // 三级末级
      { id: 12, name: "咖啡茶饮", value: 100 }, // 二级无子项
      { id: 21, name: "地铁公交", value: 80 }, // 另一棵一级树下的二级
      { id: 3, name: "居家物业", value: 420 } // 一级叶子节点
    ];

    it("rolls up L2/L3 net amounts to L1 roots by default and drills down L1 -> L2 -> L3 with 100% conservation & breadcrumb rollback", () => {
      // 1) 默认顶层：全部向上卷算至一级根分类（餐饮美食 = 30.5 + 49.5 + 200 + 120 + 100 = 500，交通出行 = 80，居家物业 = 420，总计 = 1000）
      const l1View = buildHierarchyDrilldownView({
        rawItems: rawLeafAndDirectStats,
        treeNodes: categoryForest,
        idKey: "categoryId",
        nameKey: "categoryName",
        mode: "drilldown",
        drillPathIds: []
      });

      expect(l1View.breadcrumbs).toEqual([{ id: null, name: "全部一级" }]);
      expect(l1View.totalNetAmount).toBe(1000);
      expect(
        l1View.items.map(i => ({
          name: i.name,
          value: i.value,
          drillable: i.drillable
        }))
      ).toEqual([
        { name: "餐饮美食", value: 500, drillable: true },
        { name: "居家物业", value: 420, drillable: false },
        { name: "交通出行", value: 80, drillable: true }
      ]);

      // 2) 点击一级「餐饮美食」下钻至二级：正餐外食(49.5+200+120=369.5) + 咖啡茶饮(100) + 餐饮美食（本级直记）(30.5) === 500.00（100% 守恒！）
      const l2View = buildHierarchyDrilldownView({
        rawItems: rawLeafAndDirectStats,
        treeNodes: categoryForest,
        idKey: "categoryId",
        nameKey: "categoryName",
        mode: "drilldown",
        drillPathIds: [1]
      });

      expect(l2View.breadcrumbs).toEqual([
        { id: null, name: "全部一级" },
        { id: 1, name: "餐饮美食" }
      ]);
      expect(l2View.totalNetAmount).toBe(500);
      const l2Sum = l2View.items
        .reduce((acc, it) => acc.plus(it.value), new Decimal(0))
        .toNumber();
      expect(l2Sum).toBe(500);
      expect(
        l2View.items.map(i => ({
          name: i.name,
          value: i.value,
          drillable: i.drillable,
          isDirectSelf: i.isDirectSelf
        }))
      ).toEqual([
        {
          name: "正餐外食",
          value: 369.5,
          drillable: true,
          isDirectSelf: false
        },
        {
          name: "咖啡茶饮",
          value: 100,
          drillable: false,
          isDirectSelf: false
        },
        {
          name: "餐饮美食（本级直记）",
          value: 30.5,
          drillable: false,
          isDirectSelf: true
        }
      ]);

      // 3) 点击二级「正餐外食」继续下钻至三级：火锅串串(200) + 日料海鲜(120) + 正餐外食（本级直记）(49.5) === 369.50（100% 守恒！）
      const l3View = buildHierarchyDrilldownView({
        rawItems: rawLeafAndDirectStats,
        treeNodes: categoryForest,
        idKey: "categoryId",
        nameKey: "categoryName",
        mode: "drilldown",
        drillPathIds: [1, 11]
      });

      expect(l3View.breadcrumbs).toEqual([
        { id: null, name: "全部一级" },
        { id: 1, name: "餐饮美食" },
        { id: 11, name: "正餐外食" }
      ]);
      expect(l3View.totalNetAmount).toBe(369.5);
      expect(
        l3View.items.map(i => ({
          name: i.name,
          value: i.value,
          drillable: i.drillable
        }))
      ).toEqual([
        { name: "火锅串串", value: 200, drillable: false },
        { name: "日料海鲜", value: 120, drillable: false },
        { name: "正餐外食（本级直记）", value: 49.5, drillable: false }
      ]);

      // 4) 切换为「末级平铺」模式：保留全量原始入账节点不折叠且不可下钻
      const flatView = buildHierarchyDrilldownView({
        rawItems: rawLeafAndDirectStats,
        treeNodes: categoryForest,
        idKey: "categoryId",
        nameKey: "categoryName",
        mode: "flat",
        drillPathIds: [1, 11]
      });
      expect(flatView.items).toHaveLength(7);
      expect(flatView.items.every(i => !i.drillable)).toBe(true);
      expect(flatView.totalNetAmount).toBe(1000);
    });

    it("clamps pie angles and percentage denominator safely via max(0, netAmount) when cross-period refunds produce negative net expense", () => {
      // 跨期退货：上月买衣服 500，本月退货 300 且无新购衣服 -> 服饰净支出 -300；餐饮净支出 +400 -> 真实当期净支出合计 = +100
      const mixedSignResult = finalizeSafePieItems([
        { id: 1, name: "餐饮美食", value: new Decimal(400), drillable: true },
        { id: 2, name: "服饰鞋包", value: new Decimal(-300), drillable: false }
      ]);

      expect(mixedSignResult.totalNetAmount).toBe(100); // 真实有符号净额 400 + (-300) = 100
      expect(mixedSignResult.positiveDenominator).toBe(400); // 饼图基数 max(0, 400) + max(0, -300) = 400
      expect(mixedSignResult.items).toEqual([
        {
          id: 1,
          name: "餐饮美食",
          icon: null,
          value: 400,
          chartValue: 400,
          percent: "100.00",
          drillable: true,
          isDirectSelf: false
        },
        {
          id: 2,
          name: "服饰鞋包",
          icon: null,
          value: -300,
          chartValue: 0,
          percent: "0.00",
          drillable: false,
          isDirectSelf: false
        }
      ]);

      // 全部分类均为负净额极端场景：分母为 0，绝不产生 NaN / Infinity / 负占比
      const allNegativeResult = finalizeSafePieItems([
        { id: 2, name: "服饰鞋包", value: new Decimal(-300), drillable: false }
      ]);
      expect(allNegativeResult.totalNetAmount).toBe(-300);
      expect(allNegativeResult.positiveDenominator).toBe(0);
      expect(allNegativeResult.items[0].chartValue).toBe(0);
      expect(allNegativeResult.items[0].percent).toBe("0.00");
    });

    it("emits drilldown when clicking either a drillable ECharts pie sector or a drillable ranking row in Pie component", async () => {
      mockEchartsClickHandlers.length = 0;
      mockChartSetOption.mockClear();

      const wrapper = mount(Pie, {
        global: {
          plugins: [ElementPlus]
        },
        props: {
          title: "支出分类统计",
          semantic: "expense",
          data: [
            { id: 1, name: "餐饮美食", value: 500, drillable: true },
            { id: 3, name: "居家物业", value: -50, drillable: false }
          ]
        }
      });

      await flushPromises();
      // 验证传入 ECharts 的扇区几何值已截断负值（-50 -> value: 0, rawValue: -50）
      expect(mockChartSetOption).toHaveBeenCalled();
      const seriesData =
        mockChartSetOption.mock.calls[0][0].series[0].data;
      expect(seriesData[0]).toMatchObject({
        id: 1,
        value: 500,
        rawValue: 500
      });
      expect(seriesData[1]).toMatchObject({
        id: 3,
        value: 0,
        rawValue: -50
      });

      // 1) 点击排行列表行触发下钻（叶子节点不触发，含子级节点触发）
      const rows = wrapper.findAll(".pie-rank-row");
      expect(rows).toHaveLength(2);
      await rows[1].trigger("click");
      expect(wrapper.emitted("drilldown")).toBeUndefined();

      await rows[0].trigger("click");
      expect(wrapper.emitted("drilldown")).toHaveLength(1);
      expect((wrapper.emitted("drilldown")?.[0]?.[0] as any).id).toBe(1);

      // 2) 点击 ECharts 饼图扇区触发下钻
      expect(mockEchartsClickHandlers.length).toBeGreaterThan(0);
      mockEchartsClickHandlers[0]({
        data: { id: 3, name: "居家物业", value: 0, drillable: false }
      });
      expect(wrapper.emitted("drilldown")).toHaveLength(1);

      mockEchartsClickHandlers[0]({
        data: { id: 1, name: "餐饮美食", value: 500, drillable: true }
      });
      expect(wrapper.emitted("drilldown")).toHaveLength(2);
      expect((wrapper.emitted("drilldown")?.[1]?.[0] as any).id).toBe(1);

      wrapper.unmount();
    });
  });

  describe("4. Tailwind CSS v4 并排 el-button 间距红线静态门禁（flex/grid + gap-* + !ml-0）", () => {
    it("enforces parent flex/grid gap-* and child !ml-0 on all newly introduced or updated side-by-side el-buttons", () => {
      const rootDir = resolve(__dirname, "../..");
      const targetFiles = [
        "src/views/fortune/bill/index.vue",
        "src/views/fortune/bill/components/bill-refund-dialog.vue",
        "src/views/fortune/bill/components/bill-detail-drawer.vue",
        "src/views/fortune/report/base/pie.vue"
      ];

      for (const rel of targetFiles) {
        const content = readFileSync(resolve(rootDir, rel), "utf-8");
        expect(content).toMatch(/gap-\d/);
        expect(content).toContain("!ml-0");
      }

      const billIndexSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/bill/index.vue"),
        "utf-8"
      );
      expect(billIndexSrc).toContain(
        'class="flex items-center justify-center gap-2 whitespace-nowrap"'
      );
      expect(billIndexSrc).not.toContain("global-add-bill-button");
      expect(billIndexSrc).not.toContain("<GlobalAddBtn");
      expect(billIndexSrc).not.toContain('table-layout="auto"');
    });
  });
});
