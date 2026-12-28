/**
 * 家庭定存分享双引擎纯客户端渲染器（PRD v2.1 §1 #7 & §3.2 ~ §3.3）
 *
 * 【工程约束 / 防误报】
 * 1. 严禁在 Java 后端引入 AWT `Graphics2D`、iText 中文字体包或 Headless Chromium，100% 保护服务端 GraalVM `native-image`
 *    编译与小内存 NAS 零膨胀运行。
 * 2. 客户端双引擎职责：
 *    - 引擎 1（高清 3x Canvas 2D 海报引擎）：直接绘制 3 倍设备像素比（2280px 宽）高清 PNG Blob，支持 `ClipboardItem` 一键复制直发微信与本地下载；
 *    - 引擎 2（矢量分页 A4 PDF 引擎）：生成独立隔离的 `@page { size: A4 portrait; margin: 14mm; }` 矢量 HTML/SVG 打印文档，
 *      文字无限放大不失真、跨页表格表头自动重复（`thead { display: table-header-group; }`），并在黑金主题下支持“省墨浅底打印”自动映射。
 */

import type {
  FortuneDepositShareSnapshotVo,
  ShareSnapshotDepositItem
} from "@/api/fortune/deposit";
import {
  formatAnnualRate,
  isCnyCurrency,
  toChineseFinancialUppercase
} from "@/utils/chineseCurrency";
import {
  foldShareItemsForPoster,
  formatShareAccountDisplay,
  formatShareMoney,
  SHARE_THEMES,
  type SharePrivacyTier,
  type ShareThemeKey,
  type ShareThemeTokens
} from "@/utils/depositContract";

export type ShareRenderMode = "OVERVIEW" | "CERTIFICATE";

export interface DepositPosterRenderOptions {
  snapshot: FortuneDepositShareSnapshotVo;
  mode: ShareRenderMode;
  selectedDepositId?: number | null;
  themeKey: ShareThemeKey;
  privacyTier: SharePrivacyTier;
  compactPoster: boolean;
  familyNote?: string;
  scale?: number;
}

export interface DepositPdfPrintOptions extends DepositPosterRenderOptions {
  inkSavingLightPdf?: boolean;
}

const POSTER_BASE_WIDTH = 760;
const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_SERIF =
  '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", Georgia, serif';
const FONT_MONO =
  '"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (
    end > 1 &&
    ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth
  ) {
    end--;
  }
  return `${text.slice(0, end)}…`;
}

function drawGuillocheFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ShareThemeTokens
) {
  ctx.save();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 14);
  ctx.stroke();

  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = theme.isDark ? 0.45 : 0.32;
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 10);
  ctx.stroke();

  const corners = [
    [32, 32, 1, 1],
    [width - 32, 32, -1, 1],
    [32, height - 32, 1, -1],
    [width - 32, height - 32, -1, -1]
  ] as const;
  ctx.globalAlpha = theme.isDark ? 0.75 : 0.55;
  ctx.lineWidth = 1.6;
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 18);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 18, cy);
    ctx.stroke();
  });
  ctx.restore();
}

function drawSealStamp(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  theme: ShareThemeTokens
) {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(-0.18);
  ctx.globalAlpha = theme.isDark ? 0.85 : 0.78;
  ctx.strokeStyle = theme.stampColor;
  ctx.fillStyle = theme.stampColor;

  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 39, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = `700 12px ${FONT_SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("好记财富", 0, -13);
  ctx.font = `600 14px ${FONT_SERIF}`;
  ctx.fillText("★", 0, 2);
  ctx.font = `700 11px ${FONT_SERIF}`;
  ctx.fillText("定存核讫", 0, 17);
  ctx.restore();
}

export function resolveTargetCertificateItem(
  snapshot: FortuneDepositShareSnapshotVo,
  selectedDepositId?: number | null
): ShareSnapshotDepositItem | null {
  const items = snapshot?.items ?? [];
  if (items.length === 0) return null;
  if (selectedDepositId != null) {
    const matched = items.find(
      item => Number(item.depositId) === Number(selectedDepositId)
    );
    if (matched) return matched;
  }
  return items[0];
}

export function renderDepositPosterCanvas(
  options: DepositPosterRenderOptions
): HTMLCanvasElement {
  const {
    snapshot,
    mode,
    selectedDepositId,
    themeKey,
    privacyTier,
    compactPoster,
    familyNote = "",
    scale = 3
  } = options;
  const theme = SHARE_THEMES[themeKey] || SHARE_THEMES.VERMILION;
  const cleanNote = familyNote.trim().slice(0, 40);

  const folded = foldShareItemsForPoster(snapshot.items, compactPoster);
  const certItem = resolveTargetCertificateItem(snapshot, selectedDepositId);

  let totalHeight = 560;
  if (mode === "OVERVIEW") {
    const timelineBlockHeight =
      (snapshot.maturityTimeline?.length ?? 0) > 0 ? 94 : 0;
    const bankBlockHeight = (snapshot.bankBreakdown?.length ?? 0) > 0 ? 84 : 0;
    const rowCount = Math.max(folded.visibleItems.length, 1);
    const foldBarHeight = folded.isFolded ? 52 : 0;
    const noteHeight = cleanNote ? 48 : 0;
    totalHeight =
      350 +
      bankBlockHeight +
      timelineBlockHeight +
      noteHeight +
      rowCount * 68 +
      foldBarHeight +
      88;
  } else {
    const instRows = Math.min(certItem?.installments?.length ?? 0, 6);
    const hasCnyUpper = certItem && isCnyCurrency(certItem.currencyCode);
    totalHeight =
      520 +
      (hasCnyUpper ? 30 : 0) +
      (cleanNote ? 48 : 0) +
      (instRows > 0 ? 64 + instRows * 34 : 0) +
      86;
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(POSTER_BASE_WIDTH * scale);
  canvas.height = Math.round(totalHeight * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }
  ctx.scale(scale, scale);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, totalHeight);
  bgGrad.addColorStop(0, theme.bgStart);
  bgGrad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, POSTER_BASE_WIDTH, totalHeight);

  drawGuillocheFrame(ctx, POSTER_BASE_WIDTH, totalHeight, theme);

  if (mode === "CERTIFICATE" && certItem) {
    renderCertificateOnCanvas(
      ctx,
      snapshot,
      certItem,
      theme,
      privacyTier,
      cleanNote,
      totalHeight
    );
  } else {
    renderOverviewOnCanvas(
      ctx,
      snapshot,
      folded,
      theme,
      privacyTier,
      cleanNote,
      totalHeight
    );
  }

  return canvas;
}

function renderOverviewOnCanvas(
  ctx: CanvasRenderingContext2D,
  snapshot: FortuneDepositShareSnapshotVo,
  folded: ReturnType<typeof foldShareItemsForPoster<ShareSnapshotDepositItem>>,
  theme: ShareThemeTokens,
  privacyTier: SharePrivacyTier,
  cleanNote: string,
  totalHeight: number
) {
  const padX = 44;
  const contentW = POSTER_BASE_WIDTH - padX * 2;
  let y = 52;

  ctx.fillStyle = theme.accent;
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.fillText(
    `FORTUNEBOOT FAMILY WEALTH · ${snapshot.groupName || "家庭资产分组"}`,
    padX,
    y
  );

  y += 30;
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 26px ${FONT_SERIF}`;
  ctx.fillText(
    `${snapshot.bookName || "家庭默认账本"} · 定期存单总览`,
    padX,
    y
  );

  y += 22;
  ctx.fillStyle = theme.textMuted;
  ctx.font = `400 12px ${FONT_SANS}`;
  const fxTag = snapshot.fxConversionIncomplete
    ? " · 部分外币缺汇率按原值汇总"
    : "";
  ctx.fillText(
    `统计币种：${snapshot.bookCurrency || "CNY"} · 共 ${snapshot.totalCount ?? 0} 笔（存续 ${snapshot.activeCount ?? 0} 笔）${fxTag}`,
    padX,
    y
  );

  drawSealStamp(ctx, POSTER_BASE_WIDTH - 92, 82, theme);

  if (cleanNote) {
    y += 18;
    drawRoundedRect(ctx, padX, y, contentW, 34, 8);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.font = `500 13px ${FONT_SERIF}`;
    ctx.fillText(`“ ${cleanNote} ”`, padX + 14, y + 22);
    y += 38;
  } else {
    y += 18;
  }

  // 4 核心指标卡 (2x2)
  const cardGap = 14;
  const cardW = (contentW - cardGap) / 2;
  const cardH = 78;
  const upperPrincipal =
    privacyTier !== "STRUCTURE" && isCnyCurrency(snapshot.bookCurrency)
      ? toChineseFinancialUppercase(
          snapshot.totalPrincipalConverted,
          snapshot.bookCurrency
        )
      : "";

  const kpis = [
    {
      label: `存单总本金 (${snapshot.bookCurrency || "CNY"})`,
      value: formatShareMoney(
        snapshot.totalPrincipalConverted,
        snapshot.bookCurrency,
        privacyTier
      ),
      sub:
        upperPrincipal ||
        `到期本息合计 ${formatShareMoney(snapshot.totalMaturityAmountConverted, snapshot.bookCurrency, privacyTier)}`
    },
    {
      label: "加权平均年化利率",
      value: formatAnnualRate(snapshot.weightedAvgAnnualRate),
      sub: `涵盖 ${(snapshot.currencyBreakdown ?? []).length || 1} 种币种配置`
    },
    {
      label: `预计总利息 (${snapshot.bookCurrency || "CNY"})`,
      value: formatShareMoney(
        snapshot.totalExpectedInterestConverted,
        snapshot.bookCurrency,
        privacyTier
      ),
      sub: `已确认落袋 ${formatShareMoney(snapshot.totalReceivedInterestConverted, snapshot.bookCurrency, privacyTier)}`
    },
    {
      label: "最近到期节点",
      value: snapshot.earliestMaturityDate || "暂无待到期",
      sub: snapshot.nextMaturityDepositName
        ? `${snapshot.nextMaturityDepositName}（${snapshot.nextMaturityDays ?? 0} 天）`
        : "所有存单均已结清"
    }
  ];

  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = padX + col * (cardW + cardGap);
    const cy = y + row * (cardH + 12);

    drawRoundedRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.fillStyle = theme.surfaceBg;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = theme.textMuted;
    ctx.font = `500 12px ${FONT_SANS}`;
    ctx.fillText(kpi.label, cx + 16, cy + 22);

    ctx.fillStyle = idx === 0 ? theme.accent : theme.textPrimary;
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillText(
      truncateCanvasText(ctx, kpi.value, cardW - 32),
      cx + 16,
      cy + 48
    );

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `400 11px ${FONT_SANS}`;
    ctx.fillText(
      truncateCanvasText(ctx, kpi.sub, cardW - 32),
      cx + 16,
      cy + 67
    );
  });

  y += cardH * 2 + 30;

  // 机构分布条
  if ((snapshot.bankBreakdown ?? []).length > 0) {
    drawRoundedRect(ctx, padX, y, contentW, 68, 10);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillText("存放机构分布", padX + 16, y + 22);

    const banks = snapshot.bankBreakdown.slice(0, 4);
    const chipW = (contentW - 32) / Math.max(banks.length, 1);
    banks.forEach((b, idx) => {
      const bx = padX + 16 + idx * chipW;
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `600 13px ${FONT_SANS}`;
      ctx.fillText(
        truncateCanvasText(
          ctx,
          `${b.institutionName} (${b.count}笔)`,
          chipW - 10
        ),
        bx,
        y + 43
      );
      ctx.fillStyle = theme.accent;
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.fillText(
        `占比 ${Number(b.sharePercent ?? 0).toFixed(1)}%`,
        bx,
        y + 58
      );
    });
    y += 84;
  }

  // 到期时间轴
  if ((snapshot.maturityTimeline ?? []).length > 0) {
    drawRoundedRect(ctx, padX, y, contentW, 78, 10);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillText("近期到期时间轴", padX + 16, y + 22);

    const slots = snapshot.maturityTimeline.slice(0, 5);
    const slotW = (contentW - 32) / Math.max(slots.length, 1);
    slots.forEach((slot, idx) => {
      const sx = padX + 16 + idx * slotW;
      ctx.fillStyle = theme.accent;
      ctx.font = `700 13px ${FONT_MONO}`;
      ctx.fillText(slot.yearMonth, sx, y + 44);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `400 11px ${FONT_SANS}`;
      const amtStr = formatShareMoney(
        slot.convertedPrincipal,
        snapshot.bookCurrency,
        privacyTier
      );
      ctx.fillText(
        truncateCanvasText(ctx, `${slot.count}笔 · ${amtStr}`, slotW - 10),
        sx,
        y + 62
      );
    });
    y += 94;
  }

  // 明细列表标题
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillText("存单持仓明细", padX, y + 12);
  y += 24;

  if (folded.visibleItems.length === 0) {
    drawRoundedRect(ctx, padX, y, contentW, 56, 8);
    ctx.fillStyle = theme.surfaceBg;
    ctx.fill();
    ctx.fillStyle = theme.textMuted;
    ctx.font = `400 13px ${FONT_SANS}`;
    ctx.fillText("当前筛选条件下暂无存单记录", padX + 20, y + 33);
    y += 68;
  } else {
    folded.visibleItems.forEach(item => {
      drawRoundedRect(ctx, padX, y, contentW, 58, 8);
      ctx.fillStyle = theme.surfaceBg;
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = theme.textPrimary;
      ctx.font = `600 14px ${FONT_SANS}`;
      const titleText = `${item.institutionName ? `[${item.institutionName}] ` : ""}${item.depositName}`;
      ctx.fillText(truncateCanvasText(ctx, titleText, 330), padX + 14, y + 23);

      ctx.fillStyle = theme.textMuted;
      ctx.font = `400 11px ${FONT_SANS}`;
      const accText = formatShareAccountDisplay(item, privacyTier);
      ctx.fillText(
        truncateCanvasText(
          ctx,
          `${accText} · ${item.startDate} 至 ${item.maturityDate} · ${item.statusDesc}`,
          410
        ),
        padX + 14,
        y + 44
      );

      ctx.textAlign = "right";
      ctx.fillStyle = theme.accent;
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillText(
        formatShareMoney(item.principal, item.currencyCode, privacyTier),
        padX + contentW - 14,
        y + 23
      );

      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.fillText(
        `年化 ${formatAnnualRate(item.annualRate)} · 进度 ${Number(item.progressPercent ?? 0).toFixed(0)}%`,
        padX + contentW - 14,
        y + 44
      );
      ctx.textAlign = "left";
      y += 68;
    });
  }

  if (folded.isFolded) {
    drawRoundedRect(ctx, padX, y, contentW, 42, 8);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.font = `600 12px ${FONT_SANS}`;
    const restText =
      privacyTier === "STRUCTURE"
        ? `其余 ${folded.foldedCount} 笔存单已折叠展示（导出 PDF 可查看完整台账）`
        : `其余 ${folded.foldedCount} 笔存单合计本金 ${formatShareMoney(folded.foldedConvertedPrincipal, snapshot.bookCurrency, privacyTier)}（切换完整长图或导出 A4 PDF 查看全部）`;
    ctx.fillText(restText, padX + 14, y + 25);
  }

  // 页脚
  ctx.fillStyle = theme.textMuted;
  ctx.font = `400 11px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.fillText(
    `生成时间：${snapshot.generatedAt || "-"} · 好记 (FortuneBoot) 纯本地渲染分享海报`,
    padX,
    totalHeight - 36
  );
}

function renderCertificateOnCanvas(
  ctx: CanvasRenderingContext2D,
  snapshot: FortuneDepositShareSnapshotVo,
  item: ShareSnapshotDepositItem,
  theme: ShareThemeTokens,
  privacyTier: SharePrivacyTier,
  cleanNote: string,
  totalHeight: number
) {
  const padX = 48;
  const contentW = POSTER_BASE_WIDTH - padX * 2;
  let y = 56;

  ctx.fillStyle = theme.accent;
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = "left";
  ctx.fillText(`凭证编号：${item.certificateNo || "-"}`, padX, y);

  ctx.textAlign = "right";
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.fillText(`状态：${item.statusDesc || "存续中"}`, padX + contentW, y);
  ctx.textAlign = "left";

  y += 36;
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 28px ${FONT_SERIF}`;
  ctx.textAlign = "center";
  ctx.fillText("家庭定期存款电子存单凭证", POSTER_BASE_WIDTH / 2, y);

  y += 24;
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `500 14px ${FONT_SANS}`;
  ctx.fillText(
    `${item.institutionName ? `${item.institutionName} · ` : ""}${item.depositName}`,
    POSTER_BASE_WIDTH / 2,
    y
  );
  ctx.textAlign = "left";

  drawSealStamp(ctx, POSTER_BASE_WIDTH - 96, 110, theme);

  y += 24;
  const hasCnyUpper =
    privacyTier !== "STRUCTURE" && isCnyCurrency(item.currencyCode);
  const principalBoxH = hasCnyUpper ? 112 : 84;
  drawRoundedRect(ctx, padX, y, contentW, principalBoxH, 12);
  ctx.fillStyle = theme.surfaceBg;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = theme.textMuted;
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillText(`存入本金 (${item.currencyCode})`, padX + 20, y + 26);

  ctx.fillStyle = theme.accent;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText(
    formatShareMoney(item.principal, item.currencyCode, privacyTier),
    padX + 20,
    y + 62
  );

  ctx.textAlign = "right";
  ctx.fillStyle = theme.textMuted;
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillText("执行年利率", padX + contentW - 20, y + 26);
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 26px ${FONT_MONO}`;
  ctx.fillText(formatAnnualRate(item.annualRate), padX + contentW - 20, y + 60);
  ctx.textAlign = "left";

  if (hasCnyUpper) {
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `500 13px ${FONT_SERIF}`;
    ctx.fillText(
      `大写金额：${toChineseFinancialUppercase(item.principal, item.currencyCode)}`,
      padX + 20,
      y + 92
    );
  }

  y += principalBoxH + 16;

  // 6 要素网格 (2列 x 3行)
  const fields = [
    ["关联储蓄账户", formatShareAccountDisplay(item, privacyTier)],
    ["存期与计息基准", `${item.termMonths} 个月 · ${item.dayCountTypeDesc}`],
    [
      "付息方式",
      `${item.interestTypeDesc}${item.payFrequencyDesc ? ` (${item.payFrequencyDesc})` : ""}`
    ],
    ["起存日 / 到期日", `${item.startDate}  →  ${item.maturityDate}`],
    [
      "预计总利息 / 已落袋",
      `${formatShareMoney(item.totalInterest, item.currencyCode, privacyTier)} / ${formatShareMoney(item.receivedInterest, item.currencyCode, privacyTier)}`
    ],
    [
      "到期本息合计",
      formatShareMoney(item.maturityTotalAmount, item.currencyCode, privacyTier)
    ]
  ];

  const cellW = (contentW - 12) / 2;
  const cellH = 56;
  fields.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const fx = padX + col * (cellW + 12);
    const fy = y + row * (cellH + 10);

    drawRoundedRect(ctx, fx, fy, cellW, cellH, 8);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();

    ctx.fillStyle = theme.textMuted;
    ctx.font = `400 11px ${FONT_SANS}`;
    ctx.fillText(label, fx + 14, fy + 20);

    ctx.fillStyle = theme.textPrimary;
    ctx.font = `600 13px ${FONT_SANS}`;
    ctx.fillText(truncateCanvasText(ctx, val, cellW - 28), fx + 14, fy + 42);
  });

  y += (cellH + 10) * 3 + 8;

  // 持有进度条
  const pct = Math.max(0, Math.min(100, Number(item.progressPercent ?? 0)));
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillText(
    `持有进度：已持有 ${item.heldDays ?? 0} 天 · 剩余 ${item.remainingDays ?? 0} 天 (${pct.toFixed(1)}%)`,
    padX,
    y + 14
  );
  drawRoundedRect(ctx, padX, y + 22, contentW, 10, 5);
  ctx.fillStyle = theme.cardBg;
  ctx.fill();
  if (pct > 0) {
    drawRoundedRect(
      ctx,
      padX,
      y + 22,
      Math.max(10, (contentW * pct) / 100),
      10,
      5
    );
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }
  y += 46;

  if (cleanNote) {
    drawRoundedRect(ctx, padX, y, contentW, 34, 8);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.font = `500 13px ${FONT_SERIF}`;
    ctx.fillText(`家庭寄语：“ ${cleanNote} ”`, padX + 14, y + 22);
    y += 46;
  }

  // 分期派息计划摘要（最多展示前 6 期）
  const installments = (item.installments ?? []).slice(0, 6);
  if (installments.length > 0) {
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 12px ${FONT_SANS}`;
    const totalInst = item.installments?.length ?? installments.length;
    ctx.fillText(
      `付息计划表摘要（共 ${totalInst} 期${totalInst > 6 ? "，完整期次请导出 A4 PDF 查看" : ""}）`,
      padX,
      y + 14
    );
    y += 24;

    installments.forEach(inst => {
      drawRoundedRect(ctx, padX, y, contentW, 28, 6);
      ctx.fillStyle = theme.surfaceBg;
      ctx.fill();

      ctx.fillStyle = theme.textPrimary;
      ctx.font = `500 12px ${FONT_MONO}`;
      ctx.fillText(
        `第 ${inst.seq} 期  ${inst.periodStart} ~ ${inst.dueDate} (${inst.days}天)`,
        padX + 12,
        y + 18
      );

      ctx.textAlign = "right";
      ctx.fillStyle = theme.accent;
      ctx.fillText(
        `利息 ${formatShareMoney(inst.interestAmount, item.currencyCode, privacyTier)} · ${inst.statusDesc}`,
        padX + contentW - 12,
        y + 18
      );
      ctx.textAlign = "left";
      y += 34;
    });
  }

  ctx.fillStyle = theme.textMuted;
  ctx.font = `400 11px ${FONT_SANS}`;
  ctx.fillText(
    `所属账本：${snapshot.bookName || "-"} · 生成时间：${snapshot.generatedAt || "-"} · 好记家庭财富凭证`,
    padX,
    totalHeight - 36
  );
}

export function renderDepositPosterToBlob(
  options: DepositPosterRenderOptions
): Promise<Blob> {
  const canvas = renderDepositPosterCanvas(options);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("生成高清 PNG 海报失败"));
        }
      },
      "image/png",
      1.0
    );
  });
}

/**
 * 构建独立隔离的矢量分页 A4 PDF HTML 文档（PRD v2.1 §3.3.2）
 */
export function buildDepositVectorPdfHtml(
  options: DepositPdfPrintOptions
): string {
  const {
    snapshot,
    mode,
    selectedDepositId,
    themeKey,
    privacyTier,
    familyNote = "",
    inkSavingLightPdf = true
  } = options;

  const effectiveThemeKey: ShareThemeKey =
    themeKey === "OBSIDIAN" && inkSavingLightPdf ? "VERMILION" : themeKey;
  const theme = SHARE_THEMES[effectiveThemeKey] || SHARE_THEMES.VERMILION;
  const cleanNote = familyNote.trim().slice(0, 40);
  const certItem = resolveTargetCertificateItem(snapshot, selectedDepositId);

  const stampSvg = `
    <svg width="88" height="88" viewBox="0 0 96 96" style="transform: rotate(-11deg); opacity: 0.85;">
      <circle cx="48" cy="48" r="43" fill="none" stroke="${theme.stampColor}" stroke-width="2.6" />
      <circle cx="48" cy="48" r="38" fill="none" stroke="${theme.stampColor}" stroke-width="1" stroke-dasharray="3,2" />
      <text x="48" y="34" text-anchor="middle" fill="${theme.stampColor}" font-size="12" font-weight="700">好记财富</text>
      <text x="48" y="51" text-anchor="middle" fill="${theme.stampColor}" font-size="14" font-weight="700">★</text>
      <text x="48" y="67" text-anchor="middle" fill="${theme.stampColor}" font-size="11" font-weight="700">定存核讫</text>
    </svg>
  `;

  let bodyInner = "";
  if (mode === "CERTIFICATE" && certItem) {
    const hasCnyUpper =
      privacyTier !== "STRUCTURE" && isCnyCurrency(certItem.currencyCode);
    const instRowsHtml = (certItem.installments ?? [])
      .map(
        inst => `
        <tr>
          <td>第 ${inst.seq} 期</td>
          <td>${escapeHtml(inst.periodStart)} ~ ${escapeHtml(inst.dueDate)}</td>
          <td style="text-align:right">${inst.days}</td>
          <td style="text-align:right">${escapeHtml(formatShareMoney(inst.interestAmount, certItem.currencyCode, privacyTier))}</td>
          <td style="text-align:right">${Number(inst.principalAmount) > 0 ? escapeHtml(formatShareMoney(inst.principalAmount, certItem.currencyCode, privacyTier)) : "-"}</td>
          <td>${escapeHtml(inst.statusDesc)}</td>
        </tr>
      `
      )
      .join("");

    bodyInner = `
      <div class="cert-shell">
        <div class="header-row">
          <div>
            <div class="eyebrow">凭证编号：${escapeHtml(certItem.certificateNo)} · 状态：${escapeHtml(certItem.statusDesc)}</div>
            <h1>家庭定期存款电子存单凭证</h1>
            <div class="subtitle">${escapeHtml(certItem.institutionName ? `${certItem.institutionName} · ` : "")}${escapeHtml(certItem.depositName)}</div>
          </div>
          <div>${stampSvg}</div>
        </div>

        <div class="hero-box">
          <div>
            <div class="kpi-label">存入本金 (${escapeHtml(certItem.currencyCode)})</div>
            <div class="hero-amount">${escapeHtml(formatShareMoney(certItem.principal, certItem.currencyCode, privacyTier))}</div>
            ${hasCnyUpper ? `<div class="cny-upper">大写金额：${escapeHtml(toChineseFinancialUppercase(certItem.principal, certItem.currencyCode))}</div>` : ""}
          </div>
          <div style="text-align:right">
            <div class="kpi-label">执行年利率</div>
            <div class="hero-rate">${escapeHtml(formatAnnualRate(certItem.annualRate))}</div>
            <div class="kpi-sub">${escapeHtml(certItem.dayCountTypeDesc)}</div>
          </div>
        </div>

        ${cleanNote ? `<div class="note-banner">家庭寄语：“ ${escapeHtml(cleanNote)} ”</div>` : ""}

        <div class="meta-grid">
          <div class="meta-cell"><div class="kpi-label">关联储蓄账户</div><div class="meta-val">${escapeHtml(formatShareAccountDisplay(certItem, privacyTier))}</div></div>
          <div class="meta-cell"><div class="kpi-label">存期与付息方式</div><div class="meta-val">${certItem.termMonths} 个月 · ${escapeHtml(certItem.interestTypeDesc)}${certItem.payFrequencyDesc ? ` (${escapeHtml(certItem.payFrequencyDesc)})` : ""}</div></div>
          <div class="meta-cell"><div class="kpi-label">起存日 / 到期日</div><div class="meta-val">${escapeHtml(certItem.startDate)} → ${escapeHtml(certItem.maturityDate)}</div></div>
          <div class="meta-cell"><div class="kpi-label">预计总利息 / 已落袋</div><div class="meta-val">${escapeHtml(formatShareMoney(certItem.totalInterest, certItem.currencyCode, privacyTier))} / ${escapeHtml(formatShareMoney(certItem.receivedInterest, certItem.currencyCode, privacyTier))}</div></div>
          <div class="meta-cell"><div class="kpi-label">到期本息合计</div><div class="meta-val">${escapeHtml(formatShareMoney(certItem.maturityTotalAmount, certItem.currencyCode, privacyTier))}</div></div>
          <div class="meta-cell"><div class="kpi-label">持有进度</div><div class="meta-val">已持有 ${certItem.heldDays} 天 / 剩余 ${certItem.remainingDays} 天 (${Number(certItem.progressPercent ?? 0).toFixed(1)}%)</div></div>
        </div>

        ${
          privacyTier === "ARCHIVE" && certItem.remark
            ? `<div class="meta-cell" style="margin-bottom:14px"><div class="kpi-label">档案备注</div><div class="meta-val">${escapeHtml(certItem.remark)}</div></div>`
            : ""
        }

        <h3>全周期派息与还本计划表（共 ${(certItem.installments ?? []).length} 期）</h3>
        <table>
          <thead>
            <tr>
              <th>期次</th>
              <th>计息区间</th>
              <th style="text-align:right">计息天数</th>
              <th style="text-align:right">计划利息</th>
              <th style="text-align:right">到期还本</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            ${instRowsHtml || `<tr><td colspan="6" style="text-align:center">暂无分期记录</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else {
    const upperTotal =
      privacyTier !== "STRUCTURE" && isCnyCurrency(snapshot.bookCurrency)
        ? toChineseFinancialUppercase(
            snapshot.totalPrincipalConverted,
            snapshot.bookCurrency
          )
        : "";
    const rowsHtml = (snapshot.items ?? [])
      .map(
        item => `
        <tr>
          <td>${escapeHtml(item.certificateNo)}</td>
          <td><strong>${escapeHtml(item.depositName)}</strong><br/><span class="muted">${escapeHtml(item.institutionName || "-")} · ${escapeHtml(formatShareAccountDisplay(item, privacyTier))}</span></td>
          <td style="text-align:right">${escapeHtml(formatShareMoney(item.principal, item.currencyCode, privacyTier))}</td>
          <td style="text-align:right">${escapeHtml(formatAnnualRate(item.annualRate))}<br/><span class="muted">${escapeHtml(item.dayCountTypeDesc)}</span></td>
          <td>${escapeHtml(item.startDate)}<br/>→ ${escapeHtml(item.maturityDate)}</td>
          <td style="text-align:right">${escapeHtml(formatShareMoney(item.totalInterest, item.currencyCode, privacyTier))}</td>
          <td>${escapeHtml(item.statusDesc)}</td>
        </tr>
      `
      )
      .join("");

    bodyInner = `
      <div class="cert-shell">
        <div class="header-row">
          <div>
            <div class="eyebrow">FORTUNEBOOT FAMILY WEALTH · ${escapeHtml(snapshot.groupName || "家庭分组")}</div>
            <h1>${escapeHtml(snapshot.bookName || "家庭账本")} · 定期存单资产档案</h1>
            <div class="subtitle">统计基准币种：${escapeHtml(snapshot.bookCurrency || "CNY")} · 共 ${snapshot.totalCount} 笔存单（存续中 ${snapshot.activeCount} 笔）</div>
          </div>
          <div>${stampSvg}</div>
        </div>

        ${cleanNote ? `<div class="note-banner">家庭寄语：“ ${escapeHtml(cleanNote)} ”</div>` : ""}

        <div class="meta-grid">
          <div class="meta-cell">
            <div class="kpi-label">存单总本金 (${escapeHtml(snapshot.bookCurrency)})</div>
            <div class="hero-rate" style="color:${theme.accent}">${escapeHtml(formatShareMoney(snapshot.totalPrincipalConverted, snapshot.bookCurrency, privacyTier))}</div>
            ${upperTotal ? `<div class="kpi-sub">${escapeHtml(upperTotal)}</div>` : ""}
          </div>
          <div class="meta-cell">
            <div class="kpi-label">综合加权年化利率</div>
            <div class="hero-rate">${escapeHtml(formatAnnualRate(snapshot.weightedAvgAnnualRate))}</div>
            <div class="kpi-sub">最近到期：${escapeHtml(snapshot.earliestMaturityDate || "暂无")}</div>
          </div>
          <div class="meta-cell">
            <div class="kpi-label">预计总利息 / 已落袋</div>
            <div class="meta-val">${escapeHtml(formatShareMoney(snapshot.totalExpectedInterestConverted, snapshot.bookCurrency, privacyTier))} / ${escapeHtml(formatShareMoney(snapshot.totalReceivedInterestConverted, snapshot.bookCurrency, privacyTier))}</div>
          </div>
          <div class="meta-cell">
            <div class="kpi-label">到期本息总规模</div>
            <div class="meta-val">${escapeHtml(formatShareMoney(snapshot.totalMaturityAmountConverted, snapshot.bookCurrency, privacyTier))}</div>
          </div>
        </div>

        <h3>家庭定期存单完整台账明细</h3>
        <table>
          <thead>
            <tr>
              <th>凭证编号</th>
              <th>存单名称 / 机构账户</th>
              <th style="text-align:right">本金</th>
              <th style="text-align:right">年利率 / 基准</th>
              <th>起存 / 到期日</th>
              <th style="text-align:right">预计总利息</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="7" style="text-align:center">暂无存单明细</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(snapshot.bookName || "好记")} - 家庭定期存单档案</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: ${FONT_SANS};
      color: ${theme.textPrimary};
      background: ${theme.bgStart};
      font-size: 12px;
      line-height: 1.5;
    }
    .cert-shell {
      border: 2px solid ${theme.border};
      outline: 1px solid ${theme.accent};
      outline-offset: -6px;
      border-radius: 12px;
      padding: 22px 24px;
      background: ${theme.surfaceBg};
    }
    .header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1px solid ${theme.border}; padding-bottom: 12px; }
    .eyebrow { font-size: 11px; font-weight: 600; color: ${theme.accent}; letter-spacing: 0.5px; }
    h1 { margin: 4px 0; font-family: ${FONT_SERIF}; font-size: 22px; color: ${theme.textPrimary}; }
    h3 { margin: 16px 0 8px; font-size: 14px; color: ${theme.textPrimary}; }
    .subtitle { font-size: 12px; color: ${theme.textSecondary}; }
    .hero-box {
      display: flex; justify-content: space-between; align-items: center;
      padding: 14px 18px; border-radius: 10px; background: ${theme.cardBg}; border: 1px solid ${theme.border}; margin-bottom: 14px;
    }
    .hero-amount { font-family: ${FONT_MONO}; font-size: 26px; font-weight: 700; color: ${theme.accent}; }
    .hero-rate { font-family: ${FONT_MONO}; font-size: 20px; font-weight: 700; color: ${theme.textPrimary}; }
    .cny-upper { margin-top: 4px; font-family: ${FONT_SERIF}; font-size: 12px; color: ${theme.textSecondary}; }
    .note-banner {
      padding: 8px 14px; border-radius: 8px; background: ${theme.accentSoft}; color: ${theme.accent};
      font-family: ${FONT_SERIF}; font-weight: 600; margin-bottom: 14px;
    }
    .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 14px; }
    .meta-cell { padding: 10px 14px; border-radius: 8px; background: ${theme.cardBg}; border: 1px solid ${theme.border}; break-inside: avoid; }
    .kpi-label { font-size: 11px; color: ${theme.textMuted}; }
    .kpi-sub { font-size: 11px; color: ${theme.textSecondary}; margin-top: 2px; }
    .meta-val { font-size: 13px; font-weight: 600; color: ${theme.textPrimary}; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td { border: 1px solid ${theme.border}; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: ${theme.cardBg}; color: ${theme.textSecondary}; font-weight: 600; }
    .muted { color: ${theme.textMuted}; font-size: 10.5px; }
    .footer { margin-top: 14px; font-size: 10.5px; color: ${theme.textMuted}; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  ${bodyInner}
  <div class="footer">
    <span>生成时间：${escapeHtml(snapshot.generatedAt || "-")}</span>
    <span>由 FortuneBoot（好记）家庭财富中心纯本地矢量生成</span>
  </div>
</body>
</html>`;
}

export function openDepositVectorPdfPrint(options: DepositPdfPrintOptions) {
  const html = buildDepositVectorPdfHtml(options);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error("当前浏览器不支持本地打印容器");
  }
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    cleanup();
  }, 250);
}
