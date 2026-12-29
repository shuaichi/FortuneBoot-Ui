import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrderDetailDrawer from "@/views/fortune/finance-order/order-detail-drawer.vue";
import OrderBill from "@/views/fortune/finance-order/order-bill.vue";
import OrderAudit from "@/views/fortune/finance-order/order-audit.vue";
import {
  ORDER_TYPE_LABELS,
  ORDER_TYPE_OPTIONS,
  resolveOrderComponentDisplay,
  sanitizeRawEnumLeak,
  translateAuditAction,
  translateReconciliationIssue
} from "@/views/fortune/finance-order/utils/order-contract";
import {
  confirmFinanceOrderReconciliationV2,
  getFinanceOrderAuditV2,
  getFinanceOrderDetailV2,
  getFinanceOrderEntriesV2,
  getFinanceOrderReconciliationV2,
  type FinanceOrderDetailVo
} from "@/api/fortune/finance-order-v2";

vi.mock("@/api/fortune/finance-order-v2", () => ({
  confirmFinanceOrderReconciliationV2: vi.fn(),
  getFinanceOrderDetailV2: vi.fn(),
  getFinanceOrderEntriesV2: vi.fn(),
  getFinanceOrderAuditV2: vi.fn(),
  getFinanceOrderReconciliationV2: vi.fn(),
  orderEntryActionV2: vi.fn(),
  transitionFinanceOrderV2: vi.fn()
}));
vi.mock("@/views/fortune/bill/bill-form.vue", () => ({
  default: defineComponent({
    name: "BillForm",
    setup: () => () => h("div")
  })
}));
vi.mock("@/api/fortune/book", () => ({
  getEnableBookList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));

const TableStub = defineComponent({
  name: "ElTable",
  props: {
    data: { type: Array, default: () => [] }
  },
  setup(props, { slots }) {
    return () =>
      h(
        "div",
        { class: "el-table-stub" },
        slots.default?.() ??
          (props.data as any[]).map((_, idx) => h("div", { key: idx }))
      );
  }
});

const TableColumnStub = defineComponent({
  name: "ElTableColumn",
  props: {
    label: { type: String, default: "" },
    prop: { type: String, default: "" }
  },
  setup(props, { slots }) {
    return () =>
      h("div", { class: "col-stub", "data-col-label": props.label }, [
        h("span", { class: "col-header" }, props.label),
        slots.default
          ? h(
              "div",
              { class: "col-cell-preview" },
              slots.default({
                row: {
                  billId: 201,
                  title: "差旅高铁垫付",
                  billType: 7,
                  orderComponent: null,
                  amount: "580.00",
                  accountName: "招行储蓄卡",
                  tradeTime: "2026-12-20 09:30:00",
                  confirm: false,
                  recycleBin: false,
                  hasFile: false,
                  allowedActions: ["CONFIRM"],
                  action: "RECONCILE_CONFIRM",
                  beforeJson: '{"reconciliationStatus":"REVIEW_REQUIRED"}',
                  afterJson: '{"reconciliationStatus":"READY"}'
                }
              })
            )
          : null
      ]);
  }
});

function collectFinanceOrderSourceFiles(dir: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectFinanceOrderSourceFiles(full));
    } else if (/\.(vue|ts|tsx)$/.test(entry.name)) {
      result.push(full);
    }
  }
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("v1.9.2 单据管理全栈命名统一、真实金额 KPI、一键核对闭环与款项性质门禁", () => {
  it("全平台单据三大类型严格统一为「报销单 / 债权单 / 债务单」，源码零禁用旧称呼与零组件表头", () => {
    expect(ORDER_TYPE_OPTIONS).toEqual([
      { value: 1, label: "报销单" },
      { value: 2, label: "债权单" },
      { value: 3, label: "债务单" }
    ]);
    expect(ORDER_TYPE_LABELS).toEqual({
      1: "报销单",
      2: "债权单",
      3: "债务单"
    });

    const financeOrderDir = resolve(
      process.cwd(),
      "src/views/fortune/finance-order"
    );
    const forbiddenTerms = [
      "费用报销单",
      "借出（别人欠我）",
      "借入（我欠别人）",
      "借出单",
      "借入单",
      "应收单",
      "应付单",
      'label="组件"'
    ];

    for (const file of collectFinanceOrderSourceFiles(financeOrderDir)) {
      const raw = readFileSync(file, "utf-8");
      // 剥离单行与块注释后检查运行时代码与模板字面量
      const codeWithoutComments = raw
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const term of forbiddenTerms) {
        expect(
          codeWithoutComments,
          `${file} 不得残留禁用命名: ${term}`
        ).not.toContain(term);
      }
    }
  });

  it("REVIEW_REQUIRED 待核对单据在详情页依然渲染真实金额数值（0 处将金额抹成『待核对』），顶部展示中文核对引导与一键确认核对闭环", async () => {
    const reviewOrder: FinanceOrderDetailVo = {
      orderId: 88,
      bookId: 2,
      title: "年终差旅报销",
      type: 1,
      typeDesc: "报销单",
      status: 200,
      statusDesc: "进行中",
      counterpartyName: "公司财务部",
      currencyCode: "CNY",
      dueDate: "2026-12-31",
      version: 3,
      reconciliationStatus: "REVIEW_REQUIRED",
      settlementState: "REVIEW_REQUIRED",
      reconciliationNote: "CLAIM_LEGACY_TYPE_UNKNOWN",
      // 模拟后端 C09 对 REVIEW_REQUIRED 单据返回 null 计算字段、仅保留 outAmount/inAmount
      outAmount: "1500.00",
      inAmount: "500.00",
      issuedAmount: null as unknown as string,
      settledAmount: null as unknown as string,
      adjustedAmount: "0.00",
      pendingAmount: null,
      interestIncome: null as unknown as string,
      interestExpense: null as unknown as string,
      feeAmount: null as unknown as string,
      netCostOrIncome: null as unknown as string,
      pendingEntryCount: 1,
      overdue: false,
      canEdit: false,
      canDelete: false,
      canClose: false,
      canReopen: false,
      allowedEntryActions: [],
      readOnlyReason: "REVIEW_REQUIRED"
    };

    const readyOrderAfterConfirm: FinanceOrderDetailVo = {
      ...reviewOrder,
      version: 4,
      reconciliationStatus: "READY",
      settlementState: "PARTIAL",
      issuedAmount: "1500.00",
      settledAmount: "500.00",
      pendingAmount: "1000.00",
      interestIncome: "0.00",
      interestExpense: "0.00",
      feeAmount: "0.00",
      netCostOrIncome: "0.00",
      canEdit: true,
      allowedEntryActions: ["ADVANCE", "REIMBURSE", "FEE", "WRITE_OFF"],
      readOnlyReason: null
    };

    vi.mocked(getFinanceOrderDetailV2)
      .mockResolvedValueOnce(reviewOrder)
      .mockResolvedValueOnce(readyOrderAfterConfirm);
    vi.mocked(getFinanceOrderEntriesV2).mockResolvedValue({
      rows: [],
      total: 2
    });
    vi.mocked(getFinanceOrderReconciliationV2).mockResolvedValue({
      rows: [
        {
          orderId: 88,
          bookId: 2,
          version: 3,
          issueCodes: ["CLAIM_LEGACY_TYPE_UNKNOWN"],
          originalOutAmount: "1500.00",
          originalInAmount: "500.00",
          candidateIssuedAmount: "1500.00",
          candidateSettledAmount: "500.00",
          candidatePendingAmount: "1000.00",
          accountIds: [11],
          currencyCodes: ["CNY"],
          cashEffectKnown: true,
          note: "CLAIM_LEGACY_TYPE_UNKNOWN"
        }
      ],
      total: 1
    });
    vi.mocked(confirmFinanceOrderReconciliationV2).mockResolvedValue({
      orderId: 88,
      version: 4,
      replayed: false
    });

    const wrapper = mount(OrderDetailDrawer, {
      props: {
        modelValue: true,
        bookId: 2,
        orderId: 88,
        groupId: 1
      },
      global: {
        stubs: {
          "el-drawer": {
            template: "<div><slot name='header' /><slot /></div>"
          },
          "el-button": {
            template: "<button @click='$emit(\"click\")'><slot /></button>"
          },
          "el-tag": { template: "<span><slot /></span>" },
          "el-alert": {
            props: ["title"],
            template: "<div>{{ title }}<slot /></div>"
          },
          "el-descriptions": { template: "<div><slot /></div>" },
          "el-descriptions-item": {
            props: ["label"],
            template: "<div>{{ label }}:<slot /></div>"
          },
          "el-tabs": { template: "<div><slot /></div>" },
          "el-tab-pane": {
            props: ["label"],
            template: "<section :data-tab='label'><slot /></section>"
          },
          "el-radio-group": true,
          "el-radio-button": true,
          "el-dropdown": true,
          "el-dropdown-menu": true,
          "el-dropdown-item": true,
          "order-bill": true,
          "order-audit": true,
          "order-reconciliation": true,
          "order-adjustment-dialog": true
        }
      }
    });

    await flushPromises();

    // 1. 严禁出现裸露英文枚举码 REVIEW_REQUIRED 或 CLAIM_LEGACY_TYPE_UNKNOWN
    const fullText = wrapper.text();
    expect(fullText).not.toContain("REVIEW_REQUIRED");
    expect(fullText).not.toContain("CLAIM_LEGACY_TYPE_UNKNOWN");

    // 2. 4 张核心大白话 KPI 卡必须全部渲染真实格式化金额（绝无将金额抹成“待核对”）
    const kpiValues = wrapper
      .findAll(".kpi-card .kpi-value strong")
      .map(node => node.text());
    expect(kpiValues).toEqual(["1,000.00", "1,500.00", "500.00", "0.00"]);
    for (const val of kpiValues) {
      expect(val).not.toContain("待核对");
    }

    // 3. 顶部渲染中文核对引导与「一键确认核对」操作按钮，三大底部 Tab 全中文命名
    expect(fullText).toContain("该单据存在待核对的关联流水或历史迁移账目");
    expect(fullText).toContain("历史报销流水类型待人工确认");
    expect(fullText).toContain("一键确认核对");
    const tabLabels = wrapper
      .findAll("section[data-tab]")
      .map(sec => sec.attributes("data-tab"));
    expect(tabLabels).toEqual(["关联流水", "核对与进度", "变更记录"]);

    // 4. 点击「一键确认核对」直接提交核对确认并自动刷新单据状态至已核对
    const vm = wrapper.vm as any;
    await vm.handleQuickConfirmReconciliation();
    await flushPromises();

    expect(confirmFinanceOrderReconciliationV2).toHaveBeenCalledWith(2, 88, {
      requestId: expect.any(String),
      expectedVersion: 3
    });
    expect(vm.isReviewRequired).toBe(false);
    expect(vm.quickEntryButtons.map((b: any) => b.label)).toEqual([
      "+ 记报销回款",
      "+ 记垫付支出"
    ]);
  });

  it("关联流水表头渲染为「款项性质」（0 处「组件」表头或裸露英文枚举码），且历史空字段智能推导中文性质", async () => {
    vi.mocked(getFinanceOrderEntriesV2).mockResolvedValue({
      rows: [],
      total: 1
    });

    const billWrapper = mount(OrderBill, {
      props: {
        bookId: 2,
        orderId: 88,
        orderType: 1,
        expectedVersion: 3
      },
      global: {
        stubs: {
          "el-table": TableStub,
          "el-table-column": TableColumnStub,
          "el-tag": { template: "<span><slot /></span>" },
          "el-button": { template: "<button><slot /></button>" },
          "el-pagination": true
        }
      }
    });
    await flushPromises();

    const headers = billWrapper
      .findAll(".col-header")
      .map(el => el.text().trim());
    expect(headers).toContain("款项性质");
    expect(headers).not.toContain("组件");
    expect(billWrapper.text()).toContain("垫付支出");
    expect(billWrapper.text()).toContain("默认推导");
    expect(billWrapper.text()).not.toMatch(
      /\b(PRINCIPAL|INTEREST|WRITE_OFF)\b/
    );

    // 校验报销单 / 债权单 / 债务单款项性质与方向绝不颠倒
    expect(
      resolveOrderComponentDisplay({
        orderType: 1,
        orderComponent: "PRINCIPAL",
        billType: 7
      }).label
    ).toBe("垫付支出");
    expect(
      resolveOrderComponentDisplay({
        orderType: 1,
        orderComponent: "PRINCIPAL",
        billType: 8
      }).label
    ).toBe("报销回款");
    expect(
      resolveOrderComponentDisplay({
        orderType: 2,
        orderComponent: "PRINCIPAL",
        billType: 9
      }).label
    ).toBe("借出本金");
    expect(
      resolveOrderComponentDisplay({
        orderType: 2,
        orderComponent: "PRINCIPAL",
        billType: 10
      }).label
    ).toBe("收回本金");
    expect(
      resolveOrderComponentDisplay({
        orderType: 3,
        orderComponent: "PRINCIPAL",
        billType: 11
      }).label
    ).toBe("借入本金");
    expect(
      resolveOrderComponentDisplay({
        orderType: 3,
        orderComponent: "PRINCIPAL",
        billType: 12
      }).label
    ).toBe("归还本金");
  });

  it("变更记录（OrderAudit）与异常枚举清洗器将所有英文枚举码与 JSON 快照完整翻译为中文", async () => {
    vi.mocked(getFinanceOrderAuditV2).mockResolvedValue({
      rows: [],
      total: 1
    });

    const auditWrapper = mount(OrderAudit, {
      props: { bookId: 2, orderId: 88 },
      global: {
        stubs: {
          "el-table": TableStub,
          "el-table-column": TableColumnStub,
          "el-tag": { template: "<span><slot /></span>" },
          "el-pagination": true
        }
      }
    });
    await flushPromises();

    const auditText = auditWrapper.text();
    expect(auditText).toContain("人工确认核对");
    expect(auditText).toContain("核对状态：待核对");
    expect(auditText).toContain("核对状态：已核对");
    expect(auditText).not.toContain("RECONCILE_CONFIRM");
    expect(auditText).not.toContain("REVIEW_REQUIRED");

    expect(translateAuditAction("RECONCILE")).toBe("系统自动核对");
    expect(translateReconciliationIssue("LEGACY_LOAN_ISOLATED")).toBe(
      "历史借贷流水需核对账户余额影响"
    );
    expect(sanitizeRawEnumLeak("状态异常: CLOSED_NOT_SETTLED")).not.toContain(
      "CLOSED_NOT_SETTLED"
    );
  });
});
