<template>
  <el-dialog
    v-model="visible"
    title="家庭财富分享海报与电子存单工作台"
    width="1020px"
    top="4vh"
    destroy-on-close
    append-to-body
  >
    <div
      v-loading="loading"
      class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      <!-- 左侧：实时高保真预览画板（<16ms 响应式切换） -->
      <div
        class="lg:col-span-7 rounded-xl border border-[var(--el-border-color)] bg-[var(--el-fill-color-lighter)] p-4 max-h-[74vh] overflow-y-auto"
      >
        <div class="flex items-center justify-between text-xs mb-3">
          <span class="text-[var(--el-text-color-secondary)]">
            实时矢量预览（点击右侧按钮输出 3x 高清 PNG 或矢量分页 A4 PDF）
          </span>
          <el-tag size="small" effect="plain">
            {{
              mode === "CERTIFICATE" ? "单张拟真电子存单" : "家庭定存资产总览卡"
            }}
          </el-tag>
        </div>

        <div
          v-if="snapshot"
          class="share-preview-sheet relative mx-auto rounded-xl p-6 transition-colors duration-150"
          :style="sheetStyle"
        >
          <!-- 拟真双线防伪角花边框 -->
          <div
            class="pointer-events-none absolute inset-2.5 rounded-lg border"
            :style="{ borderColor: activeTheme.border }"
          />
          <div
            class="pointer-events-none absolute inset-3.5 rounded-md border opacity-40"
            :style="{ borderColor: activeTheme.accent }"
          />

          <!-- 矢量核讫印章 -->
          <svg
            class="pointer-events-none absolute right-7 top-6 w-20 h-20 -rotate-12 opacity-85"
            viewBox="0 0 96 96"
          >
            <circle
              cx="48"
              cy="48"
              r="43"
              fill="none"
              :stroke="activeTheme.stampColor"
              stroke-width="2.5"
            />
            <circle
              cx="48"
              cy="48"
              r="38"
              fill="none"
              :stroke="activeTheme.stampColor"
              stroke-width="1"
              stroke-dasharray="3,2"
            />
            <text
              x="48"
              y="34"
              text-anchor="middle"
              :fill="activeTheme.stampColor"
              font-size="11.5"
              font-weight="700"
            >
              好记财富
            </text>
            <text
              x="48"
              y="50"
              text-anchor="middle"
              :fill="activeTheme.stampColor"
              font-size="13"
              font-weight="700"
            >
              ★
            </text>
            <text
              x="48"
              y="66"
              text-anchor="middle"
              :fill="activeTheme.stampColor"
              font-size="10.5"
              font-weight="700"
            >
              定存核讫
            </text>
          </svg>

          <!-- 模式一：家庭定存资产总览卡 -->
          <div v-if="mode === 'OVERVIEW'" class="relative z-10 space-y-3.5">
            <div class="pr-20">
              <div
                class="text-[11px] font-semibold tracking-wider uppercase"
                :style="{ color: activeTheme.accent }"
              >
                FORTUNEBOOT FAMILY WEALTH ·
                {{ snapshot.groupName || "家庭分组" }}
              </div>
              <div
                class="text-xl font-bold font-serif mt-1"
                :style="{ color: activeTheme.textPrimary }"
              >
                {{ snapshot.bookName || "家庭账本" }} · 定期存单总览
              </div>
              <div
                class="text-xs mt-1"
                :style="{ color: activeTheme.textMuted }"
              >
                统计币种：{{ snapshot.bookCurrency || "CNY" }} · 共
                {{ snapshot.totalCount }} 笔（存续 {{ snapshot.activeCount }}
                笔）
                <span v-if="snapshot.fxConversionIncomplete">
                  · 部分外币缺汇率按原值汇总
                </span>
              </div>
            </div>

            <div
              v-if="familyNote.trim()"
              class="rounded-lg px-3 py-2 text-xs font-serif font-medium"
              :style="{
                background: activeTheme.accentSoft,
                color: activeTheme.accent
              }"
            >
              “ {{ familyNote.trim() }} ”
            </div>

            <!-- 4 KPI -->
            <div class="grid grid-cols-2 gap-2.5">
              <div
                class="rounded-lg p-3 border"
                :style="{
                  background: activeTheme.surfaceBg,
                  borderColor: activeTheme.border
                }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  存单总本金 ({{ snapshot.bookCurrency }})
                </div>
                <div
                  class="text-lg font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.accent }"
                >
                  {{
                    formatShareMoney(
                      snapshot.totalPrincipalConverted,
                      snapshot.bookCurrency,
                      privacyTier
                    )
                  }}
                </div>
                <div
                  class="text-[11px] truncate mt-0.5"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  {{
                    overviewCnyUppercase ||
                    `到期本息 ${formatShareMoney(snapshot.totalMaturityAmountConverted, snapshot.bookCurrency, privacyTier)}`
                  }}
                </div>
              </div>

              <div
                class="rounded-lg p-3 border"
                :style="{
                  background: activeTheme.surfaceBg,
                  borderColor: activeTheme.border
                }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  加权平均年化利率
                </div>
                <div
                  class="text-lg font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ formatAnnualRate(snapshot.weightedAvgAnnualRate) }}
                </div>
                <div
                  class="text-[11px] mt-0.5"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  覆盖 {{ snapshot.currencyBreakdown?.length || 1 }} 种币种配置
                </div>
              </div>

              <div
                class="rounded-lg p-3 border"
                :style="{
                  background: activeTheme.surfaceBg,
                  borderColor: activeTheme.border
                }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  预计总利息 ({{ snapshot.bookCurrency }})
                </div>
                <div
                  class="text-base font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{
                    formatShareMoney(
                      snapshot.totalExpectedInterestConverted,
                      snapshot.bookCurrency,
                      privacyTier
                    )
                  }}
                </div>
                <div
                  class="text-[11px] mt-0.5"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  已确认落袋
                  {{
                    formatShareMoney(
                      snapshot.totalReceivedInterestConverted,
                      snapshot.bookCurrency,
                      privacyTier
                    )
                  }}
                </div>
              </div>

              <div
                class="rounded-lg p-3 border"
                :style="{
                  background: activeTheme.surfaceBg,
                  borderColor: activeTheme.border
                }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  最近到期提醒
                </div>
                <div
                  class="text-base font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ snapshot.earliestMaturityDate || "暂无待到期" }}
                </div>
                <div
                  class="text-[11px] truncate mt-0.5"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  {{
                    snapshot.nextMaturityDepositName
                      ? `${snapshot.nextMaturityDepositName}（${snapshot.nextMaturityDays ?? 0} 天）`
                      : "所有存单均已结清"
                  }}
                </div>
              </div>
            </div>

            <!-- 机构分布 -->
            <div
              v-if="snapshot.bankBreakdown?.length"
              class="rounded-lg p-2.5"
              :style="{ background: activeTheme.cardBg }"
            >
              <div
                class="text-[11px] font-semibold mb-1.5"
                :style="{ color: activeTheme.textSecondary }"
              >
                存放机构分布
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div
                  v-for="b in snapshot.bankBreakdown.slice(0, 4)"
                  :key="b.institutionName"
                >
                  <div
                    class="font-semibold truncate"
                    :style="{ color: activeTheme.textPrimary }"
                  >
                    {{ b.institutionName }} ({{ b.count }}笔)
                  </div>
                  <div
                    class="font-mono text-[11px]"
                    :style="{ color: activeTheme.accent }"
                  >
                    占比 {{ Number(b.sharePercent ?? 0).toFixed(1) }}%
                  </div>
                </div>
              </div>
            </div>

            <!-- 存单明细 -->
            <div class="space-y-2">
              <div
                class="text-xs font-semibold"
                :style="{ color: activeTheme.textSecondary }"
              >
                存单持仓明细
              </div>
              <div
                v-for="item in foldedItems.visibleItems"
                :key="item.depositId"
                class="rounded-lg px-3 py-2 border flex items-center justify-between gap-2"
                :style="{
                  background: activeTheme.surfaceBg,
                  borderColor: activeTheme.border
                }"
              >
                <div class="min-w-0">
                  <div
                    class="text-xs font-semibold truncate"
                    :style="{ color: activeTheme.textPrimary }"
                  >
                    <span v-if="item.institutionName"
                      >[{{ item.institutionName }}]
                    </span>
                    {{ item.depositName }}
                  </div>
                  <div
                    class="text-[11px] truncate mt-0.5"
                    :style="{ color: activeTheme.textMuted }"
                  >
                    {{ formatShareAccountDisplay(item, privacyTier) }} ·
                    {{ item.startDate }} ~ {{ item.maturityDate }} ·
                    {{ item.statusDesc }}
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div
                    class="text-sm font-bold font-mono"
                    :style="{ color: activeTheme.accent }"
                  >
                    {{
                      formatShareMoney(
                        item.principal,
                        item.currencyCode,
                        privacyTier
                      )
                    }}
                  </div>
                  <div
                    class="text-[11px] font-mono"
                    :style="{ color: activeTheme.textSecondary }"
                  >
                    {{ formatAnnualRate(item.annualRate) }} · 进度
                    {{ Number(item.progressPercent ?? 0).toFixed(0) }}%
                  </div>
                </div>
              </div>

              <div
                v-if="foldedItems.isFolded"
                class="rounded-lg px-3 py-2 text-xs font-medium"
                :style="{
                  background: activeTheme.accentSoft,
                  color: activeTheme.accent
                }"
              >
                其余 {{ foldedItems.foldedCount }} 笔存单合计本金
                {{
                  formatShareMoney(
                    foldedItems.foldedConvertedPrincipal,
                    snapshot.bookCurrency,
                    privacyTier
                  )
                }}（已自动折叠防微信压缩糊图，切换完整长图或导出 PDF 查看全部）
              </div>
            </div>
          </div>

          <!-- 模式二：单张拟真电子存单凭证 -->
          <div v-else-if="activeCertItem" class="relative z-10 space-y-3.5">
            <div class="flex items-center justify-between text-xs pr-20">
              <span
                class="font-mono font-semibold"
                :style="{ color: activeTheme.accent }"
              >
                凭证编号：{{ activeCertItem.certificateNo }}
              </span>
              <span :style="{ color: activeTheme.textSecondary }">
                状态：{{ activeCertItem.statusDesc }}
              </span>
            </div>

            <div class="text-center py-1">
              <div
                class="text-xl font-bold font-serif"
                :style="{ color: activeTheme.textPrimary }"
              >
                家庭定期存款电子存单凭证
              </div>
              <div
                class="text-xs mt-1"
                :style="{ color: activeTheme.textSecondary }"
              >
                {{
                  activeCertItem.institutionName
                    ? `${activeCertItem.institutionName} · `
                    : ""
                }}{{ activeCertItem.depositName }}
              </div>
            </div>

            <div
              class="rounded-xl p-4 border flex items-center justify-between gap-3"
              :style="{
                background: activeTheme.surfaceBg,
                borderColor: activeTheme.border
              }"
            >
              <div>
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  存入本金 ({{ activeCertItem.currencyCode }})
                </div>
                <div
                  class="text-2xl font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.accent }"
                >
                  {{
                    formatShareMoney(
                      activeCertItem.principal,
                      activeCertItem.currencyCode,
                      privacyTier
                    )
                  }}
                </div>
                <div
                  v-if="certCnyUppercase"
                  class="text-xs font-serif mt-1"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  大写金额：{{ certCnyUppercase }}
                </div>
              </div>
              <div class="text-right">
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  执行年利率
                </div>
                <div
                  class="text-xl font-bold font-mono mt-0.5"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ formatAnnualRate(activeCertItem.annualRate) }}
                </div>
                <div
                  class="text-[11px] mt-1"
                  :style="{ color: activeTheme.textSecondary }"
                >
                  {{ activeCertItem.dayCountTypeDesc }}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 text-xs">
              <div
                class="rounded-lg p-2.5"
                :style="{ background: activeTheme.cardBg }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  关联储蓄账户
                </div>
                <div
                  class="font-semibold mt-0.5 truncate"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ formatShareAccountDisplay(activeCertItem, privacyTier) }}
                </div>
              </div>
              <div
                class="rounded-lg p-2.5"
                :style="{ background: activeTheme.cardBg }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  存期与付息方式
                </div>
                <div
                  class="font-semibold mt-0.5 truncate"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ activeCertItem.termMonths }} 个月 ·
                  {{ activeCertItem.interestTypeDesc }}
                </div>
              </div>
              <div
                class="rounded-lg p-2.5"
                :style="{ background: activeTheme.cardBg }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  起存日 / 到期日
                </div>
                <div
                  class="font-mono font-semibold mt-0.5"
                  :style="{ color: activeTheme.textPrimary }"
                >
                  {{ activeCertItem.startDate }} →
                  {{ activeCertItem.maturityDate }}
                </div>
              </div>
              <div
                class="rounded-lg p-2.5"
                :style="{ background: activeTheme.cardBg }"
              >
                <div
                  class="text-[11px]"
                  :style="{ color: activeTheme.textMuted }"
                >
                  到期本息合计
                </div>
                <div
                  class="font-mono font-semibold mt-0.5"
                  :style="{ color: activeTheme.accent }"
                >
                  {{
                    formatShareMoney(
                      activeCertItem.maturityTotalAmount,
                      activeCertItem.currencyCode,
                      privacyTier
                    )
                  }}
                </div>
              </div>
            </div>

            <div
              v-if="familyNote.trim()"
              class="rounded-lg px-3 py-2 text-xs font-serif font-medium"
              :style="{
                background: activeTheme.accentSoft,
                color: activeTheme.accent
              }"
            >
              家庭寄语：“ {{ familyNote.trim() }} ”
            </div>
          </div>

          <div
            class="relative z-10 mt-4 pt-2 border-t text-[11px] flex justify-between"
            :style="{
              borderColor: activeTheme.border,
              color: activeTheme.textMuted
            }"
          >
            <span>生成时间：{{ snapshot.generatedAt }}</span>
            <span>好记 (FortuneBoot) 纯本地渲染 · 零云端上传</span>
          </div>
        </div>
      </div>

      <!-- 右侧：定制控制与一键分享面板 -->
      <div class="lg:col-span-5 flex flex-col gap-4">
        <div>
          <div class="text-xs font-semibold mb-1.5">1. 分享卡片模式</div>
          <el-radio-group v-model="mode" class="w-full">
            <el-radio-button value="OVERVIEW" label="OVERVIEW">
              家庭定存资产总览卡
            </el-radio-button>
            <el-radio-button value="CERTIFICATE" label="CERTIFICATE">
              单张拟真电子存单
            </el-radio-button>
          </el-radio-group>
        </div>

        <div
          v-if="mode === 'CERTIFICATE' && (snapshot?.items?.length ?? 0) > 1"
        >
          <div class="text-xs font-semibold mb-1.5">选择要出证的存单</div>
          <el-select v-model="selectedDepositId" filterable style="width: 100%">
            <el-option
              v-for="it in snapshot?.items ?? []"
              :key="it.depositId"
              :label="`${it.depositName} (${formatMoneyByCurrency(it.principal, it.currencyCode)})`"
              :value="it.depositId"
            />
          </el-select>
        </div>

        <div v-if="!hasLockedIds">
          <div class="text-xs font-semibold mb-1.5">2. 存单统计范围</div>
          <el-radio-group v-model="statusScope" @change="fetchSnapshot">
            <el-radio :value="1" :label="1">仅存续中存单（推荐）</el-radio>
            <el-radio :value="0" :label="0">含历史已到期/已支取</el-radio>
          </el-radio-group>
        </div>

        <div>
          <div class="text-xs font-semibold mb-1.5">3. 视觉皮肤主题</div>
          <div class="grid grid-cols-3 gap-2">
            <div
              v-for="th in themeList"
              :key="th.key"
              class="cursor-pointer rounded-lg border p-2.5 text-xs transition-all"
              :class="
                themeKey === th.key
                  ? 'border-[var(--el-color-primary)] ring-1 ring-[var(--el-color-primary)]'
                  : 'border-[var(--el-border-color)]'
              "
              @click="themeKey = th.key"
            >
              <div class="flex items-center gap-1.5 font-semibold">
                <span
                  class="inline-block w-3 h-3 rounded-full border"
                  :style="{
                    background: th.bgStart,
                    borderColor: th.accent
                  }"
                />
                <span>{{ th.name }}</span>
              </div>
              <div
                class="text-[11px] text-[var(--el-text-color-secondary)] mt-1 leading-tight"
              >
                {{ th.subtitle }}
              </div>
            </div>
          </div>
          <div v-if="themeKey === 'OBSIDIAN'" class="mt-2">
            <el-checkbox v-model="inkSavingLightPdf" size="small">
              导出 A4 PDF 时自动切换省墨浅底打印（保护家用打印机硒鼓）
            </el-checkbox>
          </div>
        </div>

        <div>
          <div class="text-xs font-semibold mb-1.5">4. 隐私脱敏档位</div>
          <el-radio-group
            v-model="privacyTier"
            class="flex flex-col !items-start gap-1.5"
          >
            <el-radio value="STANDARD" label="STANDARD">
              <strong>家庭标准</strong>（显示金额/利率，银行卡仅显后 4 位尾号）
            </el-radio>
            <el-radio value="ARCHIVE" label="ARCHIVE">
              <strong>完整档案</strong
              >（含完整卡号、凭证编号与备注，适合家庭加密存档）
            </el-radio>
            <el-radio value="STRUCTURE" label="STRUCTURE">
              <strong>仅晒结构</strong
              >（隐藏全部具体金额与卡号，仅展示利率与期限分布）
            </el-radio>
          </el-radio-group>
        </div>

        <div
          v-if="mode === 'OVERVIEW' && (snapshot?.items?.length ?? 0) > 10"
          class="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs"
        >
          <div class="flex items-center justify-between">
            <span class="font-semibold text-amber-800"
              >微信防糊图长图折叠（共 {{ snapshot?.items?.length }} 笔）</span
            >
            <el-switch v-model="compactPoster" size="small" />
          </div>
          <div class="text-[11px] text-amber-700 mt-1">
            开启后海报仅展示前 8 笔并汇总剩余笔数，避免超长图发微信被压缩模糊。
          </div>
        </div>

        <div>
          <div class="text-xs font-semibold mb-1.5">
            5. 家庭温馨寄语（选填）
          </div>
          <el-input
            v-model="familyNote"
            maxlength="40"
            show-word-limit
            clearable
            placeholder="例如：爸妈养老备用金，2027年3月到期记得转存"
          />
        </div>

        <div
          class="pt-3.5 flex flex-col gap-3 border-t border-[var(--el-border-color-lighter)]"
        >
          <el-button
            type="primary"
            size="large"
            class="w-full !ml-0"
            :loading="exporting"
            :disabled="!snapshot || !snapshot.items?.length"
            @click="handleCopyToClipboard"
          >
            复制高清图片（直发微信 Ctrl+V / ⌘+V）
          </el-button>
          <div class="grid grid-cols-2 gap-3 w-full">
            <el-button
              type="success"
              plain
              class="w-full !ml-0"
              :loading="exporting"
              :disabled="!snapshot || !snapshot.items?.length"
              @click="handleDownloadPng"
            >
              下载 3x 高清 PNG 海报
            </el-button>
            <el-button
              type="warning"
              plain
              class="w-full !ml-0"
              :disabled="!snapshot || !snapshot.items?.length"
              @click="handlePrintVectorPdf"
            >
              导出矢量分页 A4 PDF
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import dayjs from "dayjs";
import {
  getDepositShareSnapshot,
  type FortuneDepositShareSnapshotVo
} from "@/api/fortune/deposit";
import {
  foldShareItemsForPoster,
  formatShareAccountDisplay,
  formatShareMoney,
  SHARE_THEMES,
  type SharePrivacyTier,
  type ShareThemeKey
} from "@/utils/depositContract";
import { formatMoneyByCurrency } from "@/utils/currency";
import {
  formatAnnualRate,
  isCnyCurrency,
  toChineseFinancialUppercase
} from "@/utils/chineseCurrency";
import {
  openDepositVectorPdfPrint,
  renderDepositPosterToBlob,
  resolveTargetCertificateItem,
  type ShareRenderMode
} from "./utils/posterRenderer";
import { message } from "@/utils/message";

const props = defineProps<{
  modelValue: boolean;
  bookId: number;
  initialMode?: ShareRenderMode;
  depositIds?: number[];
  initialSelectedDepositId?: number | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const loading = ref(false);
const exporting = ref(false);
const snapshot = ref<FortuneDepositShareSnapshotVo | null>(null);

const mode = ref<ShareRenderMode>("OVERVIEW");
const selectedDepositId = ref<number | null>(null);
const statusScope = ref<number>(1);
const themeKey = ref<ShareThemeKey>("VERMILION");
const privacyTier = ref<SharePrivacyTier>("STANDARD");
const compactPoster = ref(true);
const inkSavingLightPdf = ref(true);
const familyNote = ref("");

const themeList = Object.values(SHARE_THEMES);
const activeTheme = computed(
  () => SHARE_THEMES[themeKey.value] || SHARE_THEMES.VERMILION
);

const hasLockedIds = computed(
  () => Array.isArray(props.depositIds) && props.depositIds.length > 0
);

const sheetStyle = computed(() => ({
  background: `linear-gradient(180deg, ${activeTheme.value.bgStart} 0%, ${activeTheme.value.bgEnd} 100%)`,
  color: activeTheme.value.textPrimary
}));

const foldedItems = computed(() =>
  foldShareItemsForPoster(snapshot.value?.items, compactPoster.value)
);

const activeCertItem = computed(() =>
  snapshot.value
    ? resolveTargetCertificateItem(snapshot.value, selectedDepositId.value)
    : null
);

const overviewCnyUppercase = computed(() => {
  if (!snapshot.value || privacyTier.value === "STRUCTURE") return "";
  if (!isCnyCurrency(snapshot.value.bookCurrency)) return "";
  return toChineseFinancialUppercase(
    snapshot.value.totalPrincipalConverted,
    snapshot.value.bookCurrency
  );
});

const certCnyUppercase = computed(() => {
  const item = activeCertItem.value;
  if (!item || privacyTier.value === "STRUCTURE") return "";
  return toChineseFinancialUppercase(item.principal, item.currencyCode);
});

async function fetchSnapshot() {
  if (!props.bookId) return;
  loading.value = true;
  try {
    const res = await getDepositShareSnapshot({
      bookId: props.bookId,
      depositIds: hasLockedIds.value ? props.depositIds : undefined,
      status: hasLockedIds.value ? undefined : statusScope.value
    });
    snapshot.value = res.data;
    const items = res.data?.items ?? [];
    if (items.length > 0) {
      if (
        props.initialSelectedDepositId &&
        items.some(
          it => Number(it.depositId) === Number(props.initialSelectedDepositId)
        )
      ) {
        selectedDepositId.value = Number(props.initialSelectedDepositId);
      } else if (
        !selectedDepositId.value ||
        !items.some(
          it => Number(it.depositId) === Number(selectedDepositId.value)
        )
      ) {
        selectedDepositId.value = items[0].depositId;
      }
    }
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "加载分享快照失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  open => {
    if (open) {
      mode.value = props.initialMode || "OVERVIEW";
      selectedDepositId.value = props.initialSelectedDepositId ?? null;
      compactPoster.value = true;
      fetchSnapshot();
    }
  },
  { immediate: true }
);

function buildRenderOptions() {
  return {
    snapshot: snapshot.value!,
    mode: mode.value,
    selectedDepositId: selectedDepositId.value,
    themeKey: themeKey.value,
    privacyTier: privacyTier.value,
    compactPoster: compactPoster.value,
    familyNote: familyNote.value,
    scale: 3
  };
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function handleDownloadPng() {
  if (!snapshot.value) return;
  exporting.value = true;
  try {
    const blob = await renderDepositPosterToBlob(buildRenderOptions());
    const tag = mode.value === "CERTIFICATE" ? "电子存单凭证" : "家庭定存总览";
    triggerBlobDownload(
      blob,
      `好记_${tag}_${dayjs().format("YYYYMMDD_HHmmss")}.png`
    );
    message("3x 高清 PNG 海报已下载", { type: "success" });
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "生成 PNG 海报失败", { type: "error" });
    }
  } finally {
    exporting.value = false;
  }
}

async function handleCopyToClipboard() {
  if (!snapshot.value) return;
  exporting.value = true;
  try {
    const blob = await renderDepositPosterToBlob(buildRenderOptions());
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === "function" &&
      typeof ClipboardItem !== "undefined"
    ) {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);
      message("高清海报已复制到剪贴板，可直接切到微信粘贴发送！", {
        type: "success"
      });
    } else {
      triggerBlobDownload(
        blob,
        `好记_家庭定存海报_${dayjs().format("YYYYMMDD_HHmmss")}.png`
      );
      message("当前浏览器环境不支持图片剪贴板，已自动为您下载 3x 高清 PNG", {
        type: "warning"
      });
    }
  } catch {
    await handleDownloadPng();
  } finally {
    exporting.value = false;
  }
}

function handlePrintVectorPdf() {
  if (!snapshot.value) return;
  try {
    openDepositVectorPdfPrint({
      ...buildRenderOptions(),
      inkSavingLightPdf: inkSavingLightPdf.value
    });
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "唤起 A4 PDF 打印失败", { type: "error" });
    }
  }
}
</script>
