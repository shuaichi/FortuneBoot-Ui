import { describe, expect, it } from "vitest";
import {
  formatAnnualRate,
  toChineseFinancialUppercase
} from "@/utils/chineseCurrency";
import {
  defaultDayCountByCurrency,
  foldShareItemsForPoster,
  formatShareAccountDisplay,
  formatShareMoney,
  getDepositBillPermissions
} from "@/utils/depositContract";
import { buildDepositVectorPdfHtml } from "@/views/fortune/deposit/utils/posterRenderer";
import type { FortuneDepositShareSnapshotVo } from "@/api/fortune/deposit";

describe("FortuneBoot Deposit PRD v2.1 UI Core Contract", () => {
  describe("toChineseFinancialUppercase & formatAnnualRate", () => {
    it("formats CNY amounts accurately across integer, zero-runs, jiao and fen", () => {
      expect(toChineseFinancialUppercase(0, "CNY")).toBe("人民币零元整");
      expect(toChineseFinancialUppercase(100000, "CNY")).toBe(
        "人民币壹拾万元整"
      );
      expect(toChineseFinancialUppercase(100200.5, "CNY")).toBe(
        "人民币壹拾万零贰佰元伍角"
      );
      expect(toChineseFinancialUppercase(100000.05, "CNY")).toBe(
        "人民币壹拾万元零伍分"
      );
      expect(toChineseFinancialUppercase(0.05, "CNY")).toBe("人民币零元零伍分");
    });

    it("strictly suppresses Chinese RMB uppercase for non-CNY currencies (USD/EUR/HKD/GBP)", () => {
      expect(toChineseFinancialUppercase(10000, "USD")).toBe("");
      expect(toChineseFinancialUppercase(50000, "EUR")).toBe("");
      expect(toChineseFinancialUppercase(88888.88, "HKD")).toBe("");
      expect(toChineseFinancialUppercase(1200, "GBP")).toBe("");
    });

    it("preserves 2 to 4 effective decimal places on annual interest rates", () => {
      expect(formatAnnualRate(2.4)).toBe("2.40%");
      expect(formatAnnualRate(0.35)).toBe("0.35%");
      expect(formatAnnualRate(1.855)).toBe("1.855%");
      expect(formatAnnualRate(1.7525)).toBe("1.7525%");
      expect(formatAnnualRate(null)).toBe("-");
    });
  });

  describe("defaultDayCountByCurrency & DepositBillRole matrix", () => {
    it("derives day-count convention from currency code", () => {
      expect(defaultDayCountByCurrency("CNY")).toBe(1);
      expect(defaultDayCountByCurrency("HKD")).toBe(2);
      expect(defaultDayCountByCurrency("GBP")).toBe(2);
      expect(defaultDayCountByCurrency("USD")).toBe(3);
      expect(defaultDayCountByCurrency("EUR")).toBe(3);
    });

    it("enforces exact edit/delete permissions across all 7 DepositBillRoleEnum values", () => {
      const normalPerm = getDepositBillPermissions(null, null);
      expect(normalPerm.isDepositBill).toBe(false);
      expect(normalPerm.allowCopy).toBe(true);
      expect(normalPerm.allowEdit).toBe(true);
      expect(normalPerm.allowDelete).toBe(true);

      for (const role of ["INTEREST_PERIODIC", "INTEREST_EXTRA"] as const) {
        const perm = getDepositBillPermissions(role, 101);
        expect(perm.isDepositBill).toBe(true);
        expect(perm.allowCopy).toBe(false);
        expect(perm.allowEdit).toBe(true);
        expect(perm.allowEditAmount).toBe(true);
        expect(perm.allowDelete).toBe(true);
        expect(perm.lockStructuralFields).toBe(true);
      }

      const maturityPerm = getDepositBillPermissions("PRINCIPAL_MATURITY", 101);
      expect(maturityPerm.allowEdit).toBe(false);
      expect(maturityPerm.allowDelete).toBe(true);
      expect(maturityPerm.deleteConfirmHint).toContain("原子联删");

      for (const lockedRole of [
        "PRINCIPAL_TRANSFER_IN",
        "PRINCIPAL_INIT",
        "PRINCIPAL_EARLY_WITHDRAW",
        "INTEREST_EARLY_SETTLE"
      ] as const) {
        const perm = getDepositBillPermissions(lockedRole, 101);
        expect(perm.allowCopy).toBe(false);
        expect(perm.allowEdit).toBe(false);
        expect(perm.allowDelete).toBe(false);
        expect(perm.disableDeleteReason.length).toBeGreaterThan(0);
      }
    });
  });

  describe("Family Share Poster Privacy Tiers, WeChat Anti-Blur Folding & Vector A4 PDF", () => {
    const sampleItems = Array.from({ length: 12 }, (_, idx) => ({
      depositId: idx + 1,
      certificateNo: `FB-CD-20261228-${String(idx + 1).padStart(4, "0")}`,
      depositName: `定存-${idx + 1}`,
      status: 1,
      statusDesc: "存续中",
      currencyCode: idx === 0 ? "USD" : "CNY",
      principal: 10000,
      convertedPrincipal: idx === 0 ? 72000 : 10000,
      sharePercent: 8.33,
      annualRate: 2.4,
      dayCountType: idx === 0 ? 3 : 1,
      dayCountTypeDesc: idx === 0 ? "Actual/360" : "对年对月(30/360)",
      fundingMode: 1,
      fundingModeDesc: "新购划转",
      interestType: 2,
      interestTypeDesc: "周期付息、到期还本",
      payFrequencyDesc: "按月付息",
      termMonths: 12,
      startDate: "2026-01-15",
      maturityDate: "2027-01-15",
      heldDays: 120,
      remainingDays: 245,
      progressPercent: 32.9,
      totalInterest: 240,
      receivedInterest: 80,
      maturityTotalAmount: 10240,
      institutionName: "招商银行",
      bankAccountName: "招行一卡通",
      bankCardTail4: "8848",
      bankCardNoFull: "6225880112348848",
      installmentCount: 12,
      confirmedInstallmentCount: 4,
      installments: [
        {
          seq: 1,
          periodStart: "2026-01-15",
          dueDate: "2026-02-15",
          days: 31,
          interestAmount: 20,
          principalAmount: 0,
          status: 2,
          statusDesc: "已确认"
        }
      ]
    }));

    it("applies 3 privacy tiers to money and card numbers accurately", () => {
      const card = sampleItems[0];
      expect(formatShareMoney(10000, "USD", "STANDARD")).toBe("$10,000.00");
      expect(formatShareMoney(10000, "USD", "STRUCTURE")).toBe("****");

      expect(formatShareAccountDisplay(card, "STANDARD")).toBe(
        "招行一卡通 (尾号 8848)"
      );
      expect(formatShareAccountDisplay(card, "ARCHIVE")).toBe(
        "招行一卡通 (6225880112348848)"
      );
      expect(formatShareAccountDisplay(card, "STRUCTURE")).toBe("账户已脱敏");
    });

    it("folds >10 deposits down to top 8 + aggregated rest in compactPoster mode", () => {
      const folded = foldShareItemsForPoster(sampleItems, true);
      expect(folded.isFolded).toBe(true);
      expect(folded.visibleItems).toHaveLength(8);
      expect(folded.foldedCount).toBe(4);
      expect(folded.foldedConvertedPrincipal).toBe(40000);

      const full = foldShareItemsForPoster(sampleItems, false);
      expect(full.isFolded).toBe(false);
      expect(full.visibleItems).toHaveLength(12);
    });

    it("builds paginated vector A4 PDF HTML with ink-saving light fallback and zero RMB uppercase on USD certificate", () => {
      const snapshot: FortuneDepositShareSnapshotVo = {
        bookId: 1,
        bookName: "家庭主账本",
        bookCurrency: "CNY",
        groupName: "幸福一家",
        generatedAt: "2026-12-28 12:00:00",
        totalCount: 12,
        activeCount: 12,
        totalPrincipalConverted: 182000,
        totalExpectedInterestConverted: 3920,
        totalReceivedInterestConverted: 960,
        totalMaturityAmountConverted: 185920,
        weightedAvgAnnualRate: 2.4,
        earliestMaturityDate: "2027-01-15",
        nextMaturityDepositName: "定存-1",
        nextMaturityDays: 18,
        currencyBreakdown: [],
        bankBreakdown: [],
        maturityTimeline: [],
        items: sampleItems
      };

      const usdCertHtml = buildDepositVectorPdfHtml({
        snapshot,
        mode: "CERTIFICATE",
        selectedDepositId: 1,
        themeKey: "OBSIDIAN",
        privacyTier: "STANDARD",
        compactPoster: true,
        familyNote: "美元备用金",
        inkSavingLightPdf: true
      });

      expect(usdCertHtml).toContain(
        "@page { size: A4 portrait; margin: 14mm; }"
      );
      expect(usdCertHtml).toContain("thead { display: table-header-group; }");
      expect(usdCertHtml).toContain("#FAF7F0"); // inkSavingLightPdf switched OBSIDIAN -> VERMILION paper bg
      expect(usdCertHtml).toContain("$10,000.00");
      expect(usdCertHtml).not.toContain("大写金额：人民币"); // USD must never render RMB uppercase!
    });
  });
});
