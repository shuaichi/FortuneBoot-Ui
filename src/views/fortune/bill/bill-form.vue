<template>
  <v-dialog
    v-model="visible"
    show-full-screen
    use-body-scrolling
    :fixed-body-height="false"
    :title="type === 'add' ? '新增账单' : '修改账单'"
    :loading="loading"
    @confirm="handleConfirm"
    @cancel="visible = false"
    @opened="handleOpened"
  >
    <el-alert
      v-if="isDepositDerivedBill"
      type="info"
      show-icon
      :closable="false"
      class="mb-4"
      :title="`当前为存单派生流水（${depositPerm.roleLabel}），账本、类型、入账账户及确认/统计状态受存单子账本保护已锁定；可调整正数金额、分类、交易对象、时间、备注与附件。`"
    />
    <el-alert
      v-else-if="isRefundBillEdit"
      type="success"
      show-icon
      :closable="false"
      class="mb-4"
      :title="`当前为关联原支出单【${props.row?.refundOfBillTitle || '#' + props.row?.refundOfBillId}】的红字退款单，修改金额、退回账户或状态时将实时重新校验原单可退上限并对称同步账户余额。`"
    />
    <el-form ref="formRef" :model="formData" label-width="120px" :rules="rules">
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="bookId" label="所属账本">
            <el-select
              v-model="formData.bookId"
              :disabled="
                props.type === 'edit' ||
                lockOrderContext ||
                isDepositDerivedBill
              "
              filterable
              placeholder="请选择账本"
              style="width: 100%"
              @change="handleBookOrBillTypeChange"
            >
              <el-option
                v-for="item in bookOptions"
                :key="item.bookId"
                :label="item.bookName"
                :value="item.bookId"
              />
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="billType" label="交易类型">
            <el-select
              v-model="formData.billType"
              :disabled="
                props.type === 'edit' ||
                lockOrderContext ||
                isDepositDerivedBill
              "
              filterable
              placeholder="请选择类型"
              style="width: 100%"
              @change="handleBillTypeChange"
            >
              <el-option
                v-for="item in billTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>

      <el-row :gutter="30">
        <re-col :value="showOrderField ? 12 : 24">
          <el-form-item prop="title" label="标题">
            <el-input v-model="formData.title" placeholder="请输入标题" />
          </el-form-item>
        </re-col>
        <re-col v-if="showOrderField" :value="12">
          <el-form-item prop="orderId" label="单据" :required="showOrderField">
            <el-select
              v-model="formData.orderId"
              filterable
              placeholder="请选择单据"
              style="width: 100%"
              :clearable="!lockOrderContext && !orderSelectDisabled"
              :disabled="orderSelectDisabled"
            >
              <el-option
                v-for="item in financeOrderOptions"
                :key="item.orderId"
                :label="item.title"
                :value="item.orderId"
              />
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>

      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="tradeTime" label="交易时间">
            <el-date-picker
              v-model="formData.tradeTime"
              type="datetime"
              placeholder="选择日期时间"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col v-if="showAccountField" :value="12">
          <el-form-item
            prop="accountId"
            :label="
              formData.billType === 3
                ? '转出账户'
                : formData.billType === BILL_TYPE_REFUND
                  ? '退回账户'
                  : '账户'
            "
            :required="accountRequired"
          >
            <el-select
              v-model="formData.accountId"
              :disabled="isDepositDerivedBill"
              filterable
              placeholder="请选择账户"
              style="width: 100%"
              :clearable="!isDepositDerivedBill"
            >
              <el-option
                v-for="item in accountOptions"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <div
        v-for="(item, index) in formData.categoryAmountPair"
        :key="index"
        class="category-row"
      >
        <el-row v-if="showCategoryFields" :gutter="30">
          <re-col :value="12">
            <el-form-item
              :prop="'categoryAmountPair.' + index + '.amount'"
              label="金额"
              :rules="rules[`categoryAmountPair.${index}.amount`]"
            >
              <el-input-number
                v-model="item.amount"
                :precision="2"
                :min="
                  isDepositDerivedBill || isRefundBillEdit ? 0.01 : undefined
                "
                :disabled="isDepositDerivedBill && !depositPerm.allowEditAmount"
                :controls="false"
                style="width: 100%"
              />
            </el-form-item>
          </re-col>
          <re-col :value="isDepositDerivedBill ? 12 : 9">
            <el-form-item
              label="分类"
              :prop="'categoryAmountPair.' + index + '.categoryId'"
              :rules="rules[`categoryAmountPair.${index}.categoryId`]"
            >
              <el-tree-select
                :key="
                  formData.billType +
                  '-' +
                  index +
                  '-' +
                  categoryOptions.length +
                  '-' +
                  formData.categoryAmountPair.length
                "
                v-model="item.categoryId"
                :data="categoryOptions"
                check-strictly
                filterable
                placeholder="请选择分类"
                style="width: 100%"
                :props="categoryTreeProps"
                clearable
                node-key="categoryId"
                :filter-node-method="filterNodeMethod('categoryName')"
              >
                <template #default="{ data }">
                  <span class="flex items-center">
                    <IconifyIconOnline
                      :icon="data.icon || 'ep:menu'"
                      class="mr-1 shrink-0"
                    />
                    <span>{{ data.categoryName }}</span>
                  </span>
                </template>
              </el-tree-select>
            </el-form-item>
          </re-col>
          <el-col
            v-if="!isDepositDerivedBill"
            :span="3"
            class="category-actions"
          >
            <el-button type="text" @click="insertCategory(index)">
              添加
            </el-button>
            <el-button
              v-if="formData.categoryAmountPair.length > 1"
              type="text"
              @click="removeCategory(index)"
            >
              删除
            </el-button>
          </el-col>
        </el-row>

        <!-- 附加费用/优惠（关联到当前分类金额组） -->
        <el-form-item v-if="showExtraFields" label=" " class="extra-form-item">
          <div class="extra-panel">
            <div class="extra-actions">
              <button
                type="button"
                class="extra-add-btn extra-add-btn--fee"
                @click="handleAddExtra(1, item.categoryId)"
              >
                <span class="extra-add-btn__plus">+</span>
                手续费
              </button>
              <button
                type="button"
                class="extra-add-btn extra-add-btn--discount"
                @click="handleAddExtra(2, item.categoryId)"
              >
                <span class="extra-add-btn__plus">+</span>
                优惠
              </button>
            </div>
            <div
              v-for="extraIdx in getExtraIndexesByCategory(item.categoryId)"
              :key="extraIdx"
              :class="[
                'extra-row',
                formData.extras[extraIdx].extraType === 1
                  ? 'extra-row--fee'
                  : 'extra-row--discount'
              ]"
            >
              <span
                :class="[
                  'extra-chip',
                  formData.extras[extraIdx].extraType === 1
                    ? 'extra-chip--fee'
                    : 'extra-chip--discount'
                ]"
              >
                {{
                  formData.extras[extraIdx].extraType === 1 ? "手续费" : "优惠"
                }}
              </span>
              <el-input-number
                v-model="formData.extras[extraIdx].amount"
                :precision="2"
                :controls="false"
                placeholder="金额"
                class="extra-amount"
              />
              <el-input
                v-model="formData.extras[extraIdx].remark"
                placeholder="备注（选填）"
                class="extra-remark"
              />
              <el-button
                type="danger"
                size="small"
                link
                class="extra-remove-btn"
                @click="removeExtra(extraIdx)"
              >
                删除
              </el-button>
            </div>
          </div>
        </el-form-item>
      </div>

      <el-row :gutter="30">
        <re-col v-if="showMinimalAmountField" :value="12">
          <el-form-item prop="amount" label="金额" required>
            <el-input
              v-model="formData.amount"
              placeholder="请输入金额"
              clearable
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col v-if="formData.billType === 3" :value="12">
          <el-form-item prop="amount" label="转出金额">
            <el-input
              v-model="formData.amount"
              :disabled="isDepositDerivedBill"
              placeholder="请输入转出金额"
              clearable
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col v-if="formData.billType === 3" :value="12">
          <el-form-item prop="toAccountId" label="转入账户">
            <el-select
              v-model="formData.toAccountId"
              :disabled="isDepositDerivedBill"
              filterable
              placeholder="请选择转入账户"
              style="width: 100%"
              :clearable="!isDepositDerivedBill"
            >
              <el-option
                v-for="item in toAccountOptions"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
        <re-col v-if="showConvertedAmount" :value="12">
          <el-form-item prop="convertedAmount">
            <template #label>
              到账金额
              <el-tooltip
                effect="dark"
                placement="top"
                content="若不填写，系统将按汇率自动计算"
              >
                <el-icon style="margin-left: 4px; cursor: pointer">
                  <question-filled />
                </el-icon>
              </el-tooltip>
            </template>
            <el-input-number
              v-model="formData.convertedAmount"
              :precision="2"
              :controls="false"
              style="width: 100%"
              placeholder="请输入到账金额"
              clearable
            />
          </el-form-item>
        </re-col>
        <re-col v-if="showTagsAndMembers" :value="12">
          <el-form-item prop="tagIdList" label="标签">
            <el-tree-select
              v-model="formData.tagIdList"
              :data="tagOptions"
              placeholder="请选择标签"
              style="width: 100%"
              check-strictly
              filterable
              multiple
              clearable
              :props="tagTreeProps"
              node-key="tagId"
              :filter-node-method="filterNodeMethod('tagName')"
            >
              <template #default="{ data }">
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="data.icon || 'ep:collection-tag'"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ data.tagName }}</span>
                </span>
              </template>
            </el-tree-select>
          </el-form-item>
        </re-col>
        <re-col v-if="showPayeeField" :value="12">
          <el-form-item prop="payeeId" label="交易对象">
            <el-select
              v-model="formData.payeeId"
              filterable
              placeholder="请选择交易对象"
              clearable
              style="width: 100%"
            >
              <el-option
                v-for="item in payeeOptions"
                :key="item.payeeId"
                :label="item.payeeName"
                :value="item.payeeId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="item.icon || 'ep:shop'"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.payeeName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
        <!-- 加入成员的选择 -->
        <re-col v-if="showTagsAndMembers" :value="12">
          <el-form-item prop="memberIdList" label="成员">
            <el-select
              v-model="formData.memberIdList"
              filterable
              multiple
              placeholder="请选择成员"
              clearable
              style="width: 100%"
            >
              <el-option
                v-for="item in memberOptions"
                :key="item.memberId"
                :label="item.memberName"
                :value="item.memberId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="item.icon || 'ep:user'"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.memberName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
        <re-col v-if="showGoodsKeeperField" :value="12">
          <el-form-item prop="goodsKeeperId" label="关联归物">
            <el-select
              v-model="formData.goodsKeeperId"
              filterable
              clearable
              placeholder="可选：关联该笔收支对应的归物"
              style="width: 100%"
            >
              <el-option
                v-for="item in goodsKeeperOptions"
                :key="item.goodsKeeperId"
                :label="item.goodsName || `#${item.goodsKeeperId}`"
                :value="item.goodsKeeperId"
              >
                <div class="flex items-center justify-between w-full gap-2">
                  <span class="truncate">{{
                    item.goodsName || `#${item.goodsKeeperId}`
                  }}</span>
                  <span
                    class="text-xs text-[var(--el-text-color-secondary)] shrink-0"
                  >
                    净成本
                    {{
                      formatMoneyByCurrency(
                        item.netTotalCost ?? item.price ?? 0,
                        currentBookCurrency
                      )
                    }}
                  </span>
                </div>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col v-if="showConfirmControls" :value="12">
          <el-form-item prop="confirm" label="确认状态">
            <el-switch
              v-model="formData.confirm"
              :disabled="isDepositDerivedBill"
              active-text="已确认"
              inactive-text="未确认"
              inline-prompt
            />
          </el-form-item>
        </re-col>
        <re-col v-if="showIncludeControls" :value="12">
          <el-form-item prop="include" label="统计状态">
            <el-switch
              v-model="formData.include"
              :disabled="isDepositDerivedBill"
              active-text="统计"
              inactive-text="不统计"
              inline-prompt
            />
          </el-form-item>
        </re-col>
      </el-row>

      <!-- 转账场景：附加费用/优惠（无分类，须选择账户方向） -->
      <el-form-item
        v-if="formData.billType === 3 && !isDepositDerivedBill"
        label=" "
        class="extra-form-item"
      >
        <div class="extra-panel">
          <div class="extra-actions">
            <button
              type="button"
              class="extra-add-btn extra-add-btn--fee"
              @click="addExtra(1, null)"
            >
              <span class="extra-add-btn__plus">+</span>
              手续费
            </button>
            <button
              type="button"
              class="extra-add-btn extra-add-btn--discount"
              @click="addExtra(2, null)"
            >
              <span class="extra-add-btn__plus">+</span>
              优惠
            </button>
          </div>
          <div
            v-for="idx in getExtraIndexesByCategory(null)"
            :key="idx"
            :class="[
              'extra-row',
              formData.extras[idx].extraType === 1
                ? 'extra-row--fee'
                : 'extra-row--discount'
            ]"
          >
            <span
              :class="[
                'extra-chip',
                formData.extras[idx].extraType === 1
                  ? 'extra-chip--fee'
                  : 'extra-chip--discount'
              ]"
            >
              {{ formData.extras[idx].extraType === 1 ? "手续费" : "优惠" }}
            </span>
            <el-input-number
              v-model="formData.extras[idx].amount"
              :precision="2"
              :controls="false"
              placeholder="金额"
              class="extra-amount"
            />
            <el-select
              v-model="formData.extras[idx].accountSide"
              placeholder="账户方向"
              class="extra-side"
            >
              <el-option
                v-for="opt in accountSideOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
            <el-input
              v-model="formData.extras[idx].remark"
              placeholder="备注（选填）"
              class="extra-remark"
            />
            <el-button
              type="danger"
              size="small"
              link
              class="extra-remove-btn"
              @click="removeExtra(idx)"
            >
              删除
            </el-button>
          </div>
        </div>
      </el-form-item>

      <el-form-item
        prop="remark"
        :label="currentOrderComponent === 'WRITE_OFF' ? '原因' : '备注'"
        :required="currentOrderComponent === 'WRITE_OFF'"
      >
        <el-input
          v-model="formData.remark"
          type="textarea"
          :rows="4"
          placeholder="请输入备注"
        />
      </el-form-item>
      <!-- 新增附件上传部分 -->
      <el-form-item prop="fileList" label="附件">
        <el-upload
          multiple
          :auto-upload="false"
          list-type="picture"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :file-list="fileListDisplay"
          :on-preview="handleFilePreview"
        >
          <el-icon>
            <plus-icon />
          </el-icon>
        </el-upload>
      </el-form-item>
    </el-form>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { FormRules } from "element-plus";
import VDialog from "@/components/VDialog/VDialog.vue";
import ReCol from "@/components/ReCol";
import {
  addBillApi,
  BillExtraVo,
  BillVo,
  modifyBillApi
} from "@/api/fortune/bill";
import { BookVo, getBookById, getEnableBookList } from "@/api/fortune/book";
import { AccountVo, getEnableAccountList } from "@/api/fortune/account";
import { getEnableGroupList } from "@/api/fortune/group";
import { message } from "@/utils/message";
import { CategoryVo, getEnableCategoryList } from "@/api/fortune/category";
import { getEnablePayeeList, PayeeVo } from "@/api/fortune/payee";
import { getEnableTagList, TagVo } from "@/api/fortune/tag";
import { getEnableMemberList, MemberVo } from "@/api/fortune/member";
import {
  getGoodsKeeperOptions,
  type GoodsKeeperOptionVo
} from "@/api/fortune/goods-keeper";
import { formatMoneyByCurrency } from "@/utils/currency";
import { getDepositBillPermissions } from "@/utils/depositContract";
import { Plus as PlusIcon } from "@element-plus/icons-vue";
import { getFileByBillId } from "@/api/fortune/file";
import dayjs from "dayjs";
import { QuestionFilled } from "@element-plus/icons-vue";
import { IconifyIconOnline } from "@/components/ReIcon";
import { getAccountIcon } from "@/utils/accountIcon";
import {
  addOrderEntryV2,
  getFinanceOrderOptionsV2,
  isOrderVersionConflict,
  modifyOrderEntryV2,
  type FinanceOrderDetailVo,
  type OrderIdLike
} from "@/api/fortune/finance-order-v2";
import {
  buildEntryCommand,
  buildEntryFormData,
  ensureEntryRequestId,
  resolveEntrySubmitRoute,
  validateOrderEntry,
  type EntryRequestIdState
} from "@/views/fortune/finance-order/utils/order-entry-adapter";
import {
  BILL_TYPE_OPTIONS,
  BILL_TYPE_REFUND,
  getCashDirection,
  isMinimalPrincipalBillType,
  isOrderLinkedBillType,
  ORDER_COMPONENT,
  type OrderComponent
} from "@/views/fortune/finance-order/utils/order-contract";
import {
  filterNodeMethod,
  categoryTreeProps,
  tagTreeProps
} from "./utils/helper";

const props = defineProps<{
  type: "add" | "edit";
  modelValue: boolean;
  row?: BillVo & {
    allowedActions?: string[] | null;
    readOnlyReason?: string | null;
  };
  groupId: number;
  bookId: OrderIdLike;
  contextBookId?: OrderIdLike;
  contextOrderId?: OrderIdLike;
  contextBillType?: number;
  contextComponent?: OrderComponent;
  contextTitle?: string;
  contextAmount?: string | null;
  expectedVersion?: OrderIdLike;
  lockOrderContext?: boolean;
}>();

const emits = defineEmits(["update:modelValue", "success"]);
const visible = computed({
  get: () => props.modelValue,
  set: v => emits("update:modelValue", v)
});

const loading = ref<boolean>(false);
const formRef = ref();
interface BillFormCategoryPair {
  categoryId?: OrderIdLike | null;
  amount?: number | null;
}

interface BillFormData {
  bookId?: OrderIdLike;
  title?: string;
  tradeTime?: string;
  accountId?: OrderIdLike | null;
  orderId?: OrderIdLike | null;
  depositId?: number | null;
  depositBillRole?: string | null;
  goodsKeeperId?: number | null;
  amount?: string | null;
  convertedAmount?: number | null;
  tagIdList?: Array<OrderIdLike> | null;
  memberIdList?: Array<OrderIdLike> | null;
  payeeId?: OrderIdLike | null;
  billType?: number;
  toAccountId?: OrderIdLike | null;
  confirm: boolean;
  include: boolean;
  categoryAmountPair?: BillFormCategoryPair[];
  extras?: Array<BillExtraVo>;
  remark?: string;
  orderComponent?: OrderComponent | null;
}

type OrderOptionVo = Pick<
  FinanceOrderDetailVo,
  | "orderId"
  | "title"
  | "type"
  | "status"
  | "currencyCode"
  | "version"
  | "pendingAmount"
  | "reconciliationStatus"
>;

const isRefundBillEdit = computed(
  () =>
    props.type === "edit" &&
    (props.row?.billType === BILL_TYPE_REFUND ||
      formData.billType === BILL_TYPE_REFUND)
);

const billTypeOptions = computed(() =>
  BILL_TYPE_OPTIONS.filter(item => {
    if (item.value === 4) return false;
    if (item.value === BILL_TYPE_REFUND) {
      return isRefundBillEdit.value;
    }
    return true;
  })
);

const formData = reactive<BillFormData>({
  billType: 1,
  goodsKeeperId: null,
  confirm: true,
  include: true,
  categoryAmountPair: [{ categoryId: null, amount: null }],
  extras: []
});

const depositPerm = computed(() =>
  props.type === "edit"
    ? getDepositBillPermissions(
        props.row?.depositBillRole,
        props.row?.depositId
      )
    : getDepositBillPermissions(null, null)
);

const isDepositDerivedBill = computed(() => depositPerm.value.isDepositBill);

const rules: FormRules = {
  bookId: [{ required: true, message: "请选择账本" }],
  billType: [{ required: true, message: "请选择交易类型" }],
  title: [{ required: true, message: "请输入标题" }],
  tradeTime: [{ required: true, message: "请选择交易时间" }],
  orderId: [
    {
      message: "请选择单据",
      trigger: "change",
      validator: (rule, value, callback) => {
        if (showOrderField.value && !value) {
          callback(new Error(rule.message as string));
        } else {
          callback();
        }
      }
    }
  ],
  accountId: [
    {
      message: "请选择账户",
      trigger: "change",
      validator: (rule, value, callback) => {
        if (accountRequired.value && !value) {
          callback(new Error(rule.message as string));
        } else {
          callback();
        }
      }
    }
  ],
  amount: [
    {
      required: true,
      message: "金额不能为空",
      trigger: "blur"
    }
  ],

  "categoryAmountPair.0.categoryId": [
    {
      required: true,
      message: "请选择分类",
      trigger: "change"
    }
  ],
  "categoryAmountPair.0.amount": [
    {
      required: true,
      message: "金额不能为空",
      trigger: "change"
    }
  ],
  toAccountId: [
    {
      required: true,
      message: "请选择转入账户",
      trigger: "blur",
      validator: (rule, value, callback) => {
        if (formData.billType === 3 && !value) {
          const errorMessage =
            typeof rule.message === "function" ? rule.message() : rule.message;
          callback(new Error(errorMessage));
        } else {
          callback();
        }
      }
    }
  ]
};

// 数据选项
const bookOptions = ref<Array<BookVo>>();
const accountOptions = ref<Array<AccountVo>>();
const toAccountOptions = ref<Array<AccountVo>>();
const categoryOptions = ref<Array<CategoryVo>>([]);
const payeeOptions = ref<Array<PayeeVo>>();
const tagOptions = ref<Array<TagVo>>();
const memberOptions = ref<Array<MemberVo>>();
const goodsKeeperOptions = ref<Array<GoodsKeeperOptionVo>>([]);
const fileList = ref([]);
const financeOrderOptions = ref<Array<OrderOptionVo>>([]);
const orderOptionsReady = ref(false);
const entryRequestIdState = ref<EntryRequestIdState | null>(null);

function sameId(
  a: OrderIdLike | null | undefined,
  b: OrderIdLike | null | undefined
) {
  if (a == null || b == null) return false;
  return String(a).trim() === String(b).trim();
}

const lockOrderContext = computed(() => props.lockOrderContext === true);
const rowReadOnly = computed(() => {
  if (props.row?.readOnlyReason) return true;
  return (
    Array.isArray(props.row?.allowedActions) &&
    !props.row.allowedActions.includes("EDIT")
  );
});
const orderSelectDisabled = computed(
  () => lockOrderContext.value || rowReadOnly.value
);
const currentOrderComponent = computed<OrderComponent | null>(() => {
  if (isOrderLinkedBillType(formData.billType)) {
    return ORDER_COMPONENT.PRINCIPAL;
  }
  return formData.orderComponent ?? props.contextComponent ?? null;
});
const isLinkedEntry = computed(
  () =>
    isOrderLinkedBillType(formData.billType) ||
    formData.orderId != null ||
    props.contextOrderId != null
);
const showOrderField = computed(() => isLinkedEntry.value);
const isWriteOff = computed(
  () => currentOrderComponent.value === ORDER_COMPONENT.WRITE_OFF
);
const showAccountField = computed(() => !isWriteOff.value);
const accountRequired = computed(
  () =>
    showAccountField.value &&
    (formData.billType === 3 || isLinkedEntry.value || !!formData.billType)
);
const showMinimalAmountField = computed(() =>
  isMinimalPrincipalBillType(formData.billType)
);
const showCategoryFields = computed(
  () => formData.billType !== 3 && !showMinimalAmountField.value
);
const showExtraFields = computed(
  () =>
    showCategoryFields.value &&
    formData.billType !== BILL_TYPE_REFUND &&
    !isLinkedEntry.value &&
    !isDepositDerivedBill.value
);
const showTagsAndMembers = computed(
  () => !showMinimalAmountField.value && formData.billType !== 3
);
const showPayeeField = computed(
  () => !showMinimalAmountField.value && formData.billType !== 3
);
const showGoodsKeeperField = computed(
  () =>
    (formData.billType === 1 || formData.billType === 2) &&
    !isLinkedEntry.value &&
    !isDepositDerivedBill.value
);
const currentBookCurrency = computed(() => {
  const targetId = formData.bookId ?? props.bookId;
  const matched = bookOptions.value?.find(item =>
    sameId(item.bookId, targetId)
  );
  return matched?.defaultCurrency || "CNY";
});
const showConfirmControls = computed(
  () => !showMinimalAmountField.value && !isWriteOff.value
);
const showIncludeControls = computed(() => !isLinkedEntry.value);
const selectedOrder = computed(() =>
  financeOrderOptions.value.find(item => sameId(item.orderId, formData.orderId))
);
const expectedVersion = computed(
  () => props.expectedVersion ?? selectedOrder.value?.version ?? 0
);
const accountCurrencyCode = computed(() => {
  const account = accountOptions.value?.find(item =>
    sameId(item.accountId, formData.accountId)
  );
  return account?.currencyCode ?? null;
});
const currentOrderInfo = computed(() => {
  if (!selectedOrder.value) return null;
  return {
    orderId: selectedOrder.value.orderId,
    type: selectedOrder.value.type,
    currencyCode: selectedOrder.value.currencyCode,
    pendingAmount: selectedOrder.value.pendingAmount ?? null,
    status: selectedOrder.value.status,
    reconciliationStatus: selectedOrder.value.reconciliationStatus ?? null
  };
});
onMounted(async () => {
  const [groupRes, booksRes] = await Promise.all([
    getEnableGroupList(),
    getEnableBookList(props.groupId)
  ]);
  if (groupRes.data.length === 0) {
    message("请先启用或创建分组");
    return;
  }
  if (booksRes.data.length === 0) {
    message("请先启用或创建账本");
    return;
  }
  bookOptions.value = booksRes.data;
  await initAccountOptions();
});

const showConvertedAmount = computed(() => {
  if (formData.billType !== 3) {
    return false;
  }
  const outAccount = accountOptions.value?.find(
    acc => acc.accountId === formData.accountId
  );
  const inAccount = toAccountOptions.value?.find(
    acc => acc.accountId === formData.toAccountId
  );
  if (!outAccount || !inAccount) {
    return false;
  }
  return outAccount.currencyCode !== inAccount.currencyCode;
});

async function initAccountOptions() {
  const accountsRes = await getEnableAccountList(props.groupId);
  const direction = getCashDirection(
    formData.billType,
    currentOrderComponent.value
  );
  if (isWriteOff.value) {
    accountOptions.value = [];
    toAccountOptions.value = [];
  } else if (formData.billType === 3) {
    accountOptions.value = accountsRes.data.filter(item => item.canTransferOut);
    toAccountOptions.value = accountsRes.data.filter(
      item => item.canTransferIn
    );
  } else if (formData.billType === BILL_TYPE_REFUND) {
    accountOptions.value = accountsRes.data.filter(
      item =>
        item.canIncome ||
        item.canTransferIn ||
        sameId(item.accountId, formData.accountId)
    );
  } else if (direction === -1) {
    accountOptions.value = accountsRes.data.filter(item => item.canExpense);
  } else if (direction === 1) {
    accountOptions.value = accountsRes.data.filter(item => item.canIncome);
  } else {
    accountOptions.value = accountsRes.data;
  }
}

function warnLockedContext() {
  message("单据上下文已锁定，不能切换账本、类型或单据", { type: "warning" });
}

async function handleBillTypeChange(type: number) {
  if (lockOrderContext.value || isDepositDerivedBill.value) {
    warnLockedContext();
    return;
  }
  formData.billType = type;
  await refreshEntryForBookOrType();
}

async function handleBookOrBillTypeChange() {
  if (lockOrderContext.value || isDepositDerivedBill.value) {
    warnLockedContext();
    return;
  }
  await refreshEntryForBookOrType();
}

async function refreshEntryForBookOrType() {
  formData.orderId = null;
  formData.goodsKeeperId = null;
  formData.orderComponent = null;
  entryRequestIdState.value = null;
  financeOrderOptions.value = [];
  orderOptionsReady.value = false;
  formData.payeeId = null;
  formData.tagIdList = [];
  formData.memberIdList = [];
  formData.amount = null;
  formData.toAccountId = null;
  formData.extras = [];
  categoryOptions.value = [];
  payeeOptions.value = [];
  tagOptions.value = [];
  memberOptions.value = [];

  if (showMinimalAmountField.value) {
    formData.categoryAmountPair = [];
  } else if (formData.billType !== 3) {
    formData.categoryAmountPair = [{ categoryId: null, amount: null }];
  } else {
    formData.categoryAmountPair = [];
  }

  const bookRes = await getBookById(Number(props.bookId));
  const direction = getCashDirection(
    formData.billType,
    currentOrderComponent.value
  );
  if (formData.billType === 3) {
    formData.accountId = bookRes.data.defaultTransferOutAccountId;
    formData.toAccountId = bookRes.data.defaultTransferInAccountId;
  } else if (direction === -1) {
    formData.accountId = bookRes.data.defaultExpenseAccountId;
  } else if (direction === 1) {
    formData.accountId = bookRes.data.defaultIncomeAccountId;
  }

  await Promise.all([
    initAccountOptions(),
    handleCategoryPayeeTagRefresh(),
    refreshOrderOptions(),
    refreshGoodsKeeperOptions()
  ]);
}

function orderTypeForBillType(billType?: number | null): 1 | 2 | 3 {
  if (billType === 7 || billType === 8) return 1;
  if (billType === 9 || billType === 10) return 2;
  return 3;
}

async function refreshOrderOptions() {
  if (!isOrderLinkedBillType(formData.billType)) {
    orderOptionsReady.value = true;
    return;
  }
  const page = await getFinanceOrderOptionsV2(formData.bookId as OrderIdLike, {
    billType: formData.billType as number,
    pageNum: 1,
    pageSize: 100
  });
  const rows: OrderOptionVo[] = [...(page.rows ?? [])];

  const contextOrderId = props.contextOrderId ?? null;
  if (
    contextOrderId != null &&
    !rows.some(item => sameId(item.orderId, contextOrderId))
  ) {
    rows.push({
      orderId: contextOrderId,
      title: "当前单据",
      type: orderTypeForBillType(props.contextBillType),
      status: 200,
      currencyCode: "",
      version: props.expectedVersion ?? 0,
      pendingAmount: null,
      reconciliationStatus: null
    });
  }
  const rowOrderId = props.row?.orderId ?? null;
  if (
    rowOrderId != null &&
    !rows.some(item => sameId(item.orderId, rowOrderId))
  ) {
    rows.push({
      orderId: rowOrderId,
      title: props.row?.title || "当前单据",
      type: orderTypeForBillType(props.row?.billType),
      status: 200,
      currencyCode: props.row?.currencyCode ?? "",
      version: props.expectedVersion ?? 0,
      pendingAmount: null,
      reconciliationStatus: null
    });
  }
  financeOrderOptions.value = rows;
  orderOptionsReady.value = true;
}

async function handleCategoryPayeeTagRefresh() {
  if (showMinimalAmountField.value) {
    categoryOptions.value = [];
    payeeOptions.value = [];
    tagOptions.value = [];
    memberOptions.value = [];
    return;
  }
  let billType = formData.billType;
  if (formData.billType === 7 || formData.billType === BILL_TYPE_REFUND) {
    billType = 1;
  } else if (formData.billType === 8) {
    billType = 2;
  }
  const [categoryRes, payeeRes, tagRes, memberRes] = await Promise.all([
    getEnableCategoryList(Number(props.bookId), billType),
    getEnablePayeeList(Number(props.bookId), billType),
    getEnableTagList(Number(props.bookId), billType),
    getEnableMemberList(Number(props.bookId))
  ]);
  categoryOptions.value = categoryRes.data;
  payeeOptions.value = payeeRes.data;
  tagOptions.value = tagRes.data;
  memberOptions.value = memberRes.data;
}

async function refreshGoodsKeeperOptions() {
  const targetBookId = Number(formData.bookId ?? props.bookId);
  if (
    !showGoodsKeeperField.value ||
    !Number.isFinite(targetBookId) ||
    targetBookId <= 0
  ) {
    goodsKeeperOptions.value = [];
    return;
  }
  try {
    const res = await getGoodsKeeperOptions(targetBookId);
    const list = Array.isArray(res?.data) ? [...res.data] : [];
    if (
      formData.goodsKeeperId != null &&
      !list.some(
        item => Number(item.goodsKeeperId) === Number(formData.goodsKeeperId)
      )
    ) {
      list.push({
        goodsKeeperId: Number(formData.goodsKeeperId),
        goodsName: props.row?.goodsKeeperName || `#${formData.goodsKeeperId}`,
        price: 0,
        accumulatedCost: 0,
        netTotalCost: 0
      });
    }
    goodsKeeperOptions.value = list;
  } catch {
    goodsKeeperOptions.value =
      formData.goodsKeeperId != null
        ? [
            {
              goodsKeeperId: Number(formData.goodsKeeperId),
              goodsName:
                props.row?.goodsKeeperName || `#${formData.goodsKeeperId}`
            }
          ]
        : [];
  }
}

function resetEntryForm() {
  Object.assign(formData, {
    bookId: undefined,
    title: undefined,
    tradeTime: undefined,
    accountId: null,
    orderId: null,
    depositId: null,
    depositBillRole: null,
    goodsKeeperId: null,
    amount: null,
    convertedAmount: null,
    tagIdList: [],
    memberIdList: [],
    payeeId: null,
    billType: 1,
    toAccountId: null,
    confirm: true,
    include: true,
    categoryAmountPair: [{ categoryId: null, amount: null }],
    extras: [],
    remark: "",
    orderComponent: null
  });
  entryRequestIdState.value = null;
  financeOrderOptions.value = [];
  goodsKeeperOptions.value = [];
  orderOptionsReady.value = false;
}

async function initializeContextForm() {
  resetEntryForm();
  formData.bookId = props.contextBookId ?? props.bookId;
  formData.orderId = props.contextOrderId ?? null;
  formData.billType = props.contextBillType ?? 1;
  formData.orderComponent = props.contextComponent ?? null;
  formData.tradeTime = dayjs(new Date()).format("YYYY-MM-DD HH:mm:ss");
  formData.title = props.contextTitle ?? "";

  if (props.contextAmount != null) {
    if (showMinimalAmountField.value) {
      formData.amount = props.contextAmount;
    } else {
      formData.categoryAmountPair = [
        { categoryId: null, amount: Number(props.contextAmount) }
      ];
    }
  }

  if (isWriteOff.value) {
    formData.accountId = null;
    formData.toAccountId = null;
    formData.extras = [];
    formData.categoryAmountPair = [{ categoryId: null, amount: null }];
    formData.confirm = true;
    formData.include = true;
  } else if (showMinimalAmountField.value) {
    formData.categoryAmountPair = [];
    formData.extras = [];
    formData.toAccountId = null;
    formData.payeeId = null;
    formData.tagIdList = [];
    formData.memberIdList = [];
    formData.include = false;
  } else {
    formData.categoryAmountPair = [{ categoryId: null, amount: null }];
    formData.extras = [];
    formData.include = true;
  }

  const bookRes = await getBookById(Number(props.bookId));
  const direction = getCashDirection(
    formData.billType,
    currentOrderComponent.value
  );
  if (direction === -1) {
    formData.accountId = bookRes.data.defaultExpenseAccountId;
  } else if (direction === 1) {
    formData.accountId = bookRes.data.defaultIncomeAccountId;
  }

  await Promise.all([
    initAccountOptions(),
    handleCategoryPayeeTagRefresh(),
    refreshOrderOptions(),
    refreshGoodsKeeperOptions()
  ]);
}

async function handleOpened() {
  if (props.contextOrderId != null) {
    await initializeContextForm();
    return;
  }

  if (props.row) {
    Object.assign(formData, props.row);
    if (props.type === "add") {
      formData.depositId = null;
      formData.depositBillRole = null;
    }
    formData.amount =
      props.row.amount == null ? null : String(props.row.amount);
    formData.tagIdList = props.row.tagList
      ? props.row.tagList.map(item => item.tagId)
      : [];
    formData.memberIdList = props.row.memberList
      ? props.row.memberList.map(item => item.memberId)
      : [];
    formData.extras = props.row.extras
      ? props.row.extras.map(e => ({ ...e }))
      : [];
    formData.orderComponent =
      props.row.orderComponent ??
      (isOrderLinkedBillType(props.row.billType)
        ? ORDER_COMPONENT.PRINCIPAL
        : null);
    entryRequestIdState.value = null;
    orderOptionsReady.value = false;
    await Promise.all([
      initAccountOptions(),
      handleCategoryPayeeTagRefresh(),
      refreshOrderOptions(),
      refreshGoodsKeeperOptions()
    ]);
    const fileRes = await getFileByBillId(props.row.billId);
    fileList.value = fileRes.data.map(file => ({
      uid: file.fileId,
      name: file.originalName,
      size: file.size,
      url: URL.createObjectURL(handleFile2Blob(file)),
      raw: new File([handleFile2Blob(file)], file.originalName, {
        type: file.contentType
      }),
      status: "success",
      type: file.contentType,
      isExisting: true
    }));
  } else {
    resetEntryForm();
    formRef.value?.resetFields();
    formData.bookId = props.bookId;
    formData.tradeTime = dayjs(new Date()).format("YYYY-MM-DD HH:mm:ss");
    formData.memberIdList = [];
    formData.extras = [];
    const bookRes = await getBookById(Number(props.bookId));
    formData.accountId = bookRes.data.defaultExpenseAccountId;
    orderOptionsReady.value = true;
    await Promise.all([
      initAccountOptions(),
      handleCategoryPayeeTagRefresh(),
      refreshGoodsKeeperOptions()
    ]);
  }
}

function handleFile2Blob(file: any) {
  const byteCharacters = atob(file.fileData);
  const byteArrays = [];
  for (let offset = 0; offset < byteCharacters.length; offset += 512) {
    const slice = byteCharacters.slice(offset, offset + 512);
    const byteNumbers = Array.from(slice, char => char.charCodeAt(0));
    const byteArray = new Uint8Array(byteNumbers);
    byteArrays.push(byteArray);
  }
  return new Blob(byteArrays, { type: file.contentType });
}

const handleFilePreview = async (file: any) => {
  const originalFile = fileList.value.find(f => f.uid === file.uid);
  if (!originalFile) return;

  if (isImageFile(file.name)) {
    window.open(originalFile.url, "_blank");
  } else {
    const a = document.createElement("a");
    a.href = originalFile.url;
    a.download = file.name || originalFile.url.split("/").pop();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};

function insertCategory(index: number) {
  formData.categoryAmountPair.splice(index + 1, 0, {
    categoryId: null,
    amount: null
  });

  const newIndex = index + 1;
  rules[`categoryAmountPair.${newIndex}.categoryId`] = [
    {
      required: true,
      message: "请选择分类",
      trigger: "change"
    }
  ];
  rules[`categoryAmountPair.${newIndex}.amount`] = [
    {
      required: true,
      message: "金额不能为空",
      trigger: "change"
    }
  ];
}

function removeCategory(index: number) {
  const removedCategoryId =
    formData.categoryAmountPair[index]?.categoryId ?? null;
  formData.categoryAmountPair.splice(index, 1);
  if (removedCategoryId != null) {
    formData.extras = (formData.extras ?? []).filter(
      e => e.categoryId !== removedCategoryId
    );
  }
  delete rules[`categoryAmountPair.${index}.categoryId`];
  delete rules[`categoryAmountPair.${index}.amount`];

  formData.categoryAmountPair.forEach((_, i) => {
    if (i >= index) {
      rules[`categoryAmountPair.${i}.categoryId`] =
        rules[`categoryAmountPair.${i + 1}.categoryId`];
      rules[`categoryAmountPair.${i}.amount`] =
        rules[`categoryAmountPair.${i + 1}.amount`];
    }
  });

  const lastIndex = formData.categoryAmountPair.length;
  delete rules[`categoryAmountPair.${lastIndex}.categoryId`];
  delete rules[`categoryAmountPair.${lastIndex}.amount`];
}

// 附加项常量
const ACCOUNT_SIDE = { FROM: 1, TO: 2 } as const;
const accountSideOptions = [
  { label: "转出账户", value: ACCOUNT_SIDE.FROM },
  { label: "转入账户", value: ACCOUNT_SIDE.TO }
];

function addExtra(extraType: 1 | 2, categoryId: OrderIdLike | null) {
  const next = [
    ...(formData.extras ?? []),
    {
      extraType,
      amount: null,
      accountSide: ACCOUNT_SIDE.FROM,
      categoryId,
      remark: ""
    }
  ];
  formData.extras = next;
}

function handleAddExtra(extraType: 1 | 2, categoryId: OrderIdLike | null) {
  if (categoryId == null) {
    message("请先选择分类后，再添加手续费/优惠", { type: "warning" });
    return;
  }
  addExtra(extraType, categoryId);
}

function removeExtra(index: number) {
  formData.extras = (formData.extras ?? []).filter((_, i) => i !== index);
}

function getExtraIndexesByCategory(categoryId: OrderIdLike | null): number[] {
  const list = formData.extras ?? [];
  return list.reduce<number[]>((acc, extra, i) => {
    if (sameId(extra.categoryId, categoryId)) {
      acc.push(i);
    }
    return acc;
  }, []);
}

function sanitizeExtrasForSubmit(
  extras: Array<{
    extraType?: number;
    amount?: number;
    accountSide?: number;
    categoryId?: OrderIdLike | null;
    remark?: string;
  }>,
  pairs: Array<{ categoryId?: OrderIdLike | null; amount?: number | null }>,
  billType: number
) {
  const validCategoryIds = new Set(
    (pairs ?? [])
      .map(p => p?.categoryId)
      .filter(id => id != null)
      .map(id => String(id))
  );
  return extras
    .filter(e => e && e.amount != null && Number(e.amount) > 0)
    .map(e => {
      if (billType === 3) {
        return {
          ...e,
          categoryId: null,
          accountSide: e.accountSide ?? ACCOUNT_SIDE.FROM
        };
      }
      return {
        ...e,
        accountSide: ACCOUNT_SIDE.FROM
      };
    })
    .filter(e => {
      if (billType === 3) return true;
      return e.categoryId != null && validCategoryIds.has(String(e.categoryId));
    });
}

const isImageFile = (file: any) => {
  if (typeof file === "object") {
    if (file.type && file.type.startsWith("image/")) {
      return true;
    }
    if (file.contentType && file.contentType.startsWith("image/")) {
      return true;
    }
    if (file.raw && file.raw.type && file.raw.type.startsWith("image/")) {
      return true;
    }

    if (file.name) {
      return isImageByFileName(file.name);
    }
    return false;
  }

  if (typeof file === "string") {
    return isImageByFileName(file);
  }

  return false;
};

const isImageByFileName = (fileName: string) => {
  const imageExtensions = [
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".bmp",
    ".webp",
    ".svg",
    ".tiff",
    ".ico",
    ".heif",
    ".heic"
  ];
  const name = fileName.toLowerCase();
  return imageExtensions.some(ext => name.endsWith(ext));
};

const getFileIcon = file => {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const icons = {
    pdf: "/static/file-icons/pdf.png",
    doc: "/static/file-icons/word.png",
    docx: "/static/file-icons/word.png",
    xls: "/static/file-icons/excel.png",
    xlsx: "/static/file-icons/excel.png",
    txt: "/static/file-icons/txt.png",
    ppt: "/static/file-icons/ppt.png",
    pptx: "/static/file-icons/ppt.png"
  };
  return icons[ext] || "/static/file-icons/default.svg";
};

const fileListDisplay = computed(() => {
  return fileList.value.map(file => {
    const isImage = isImageFile(file.name);
    return {
      uid: file.uid,
      name: file.name,
      url: isImage ? file.url : getFileIcon(file),
      status: file.status || "success"
    };
  });
});

const handleFileChange = uploadFile => {
  fileList.value.push(uploadFile);
};

const handleFileRemove = file => {
  const index = fileList.value.findIndex(f => f.uid === file.uid);
  if (index !== -1) {
    fileList.value.splice(index, 1);
  }
};

async function handleConfirm() {
  if (loading.value) {
    return;
  }
  loading.value = true;
  try {
    await formRef.value.validate();

    if (rowReadOnly.value) {
      message(props.row?.readOnlyReason || "当前单据已归档，流水只读", {
        type: "warning"
      });
      return;
    }

    if (isDepositDerivedBill.value) {
      if (!depositPerm.value.allowEdit) {
        message(depositPerm.value.disableEditReason, { type: "warning" });
        return;
      }
      const hasInvalidDepositAmount = (formData.categoryAmountPair ?? []).some(
        pair => pair?.amount == null || Number(pair.amount) <= 0
      );
      if (hasInvalidDepositAmount) {
        message("存单利息流水的金额必须大于 0", { type: "warning" });
        return;
      }
    }

    if (
      !billTypeOptions.value.some(item => item.value === formData.billType)
    ) {
      message("不支持的交易类型，请核对后再提交", { type: "error" });
      return;
    }

    const route = resolveEntrySubmitRoute({
      mode: props.type,
      billType: formData.billType,
      orderId: formData.orderId,
      hasOrderContext: props.contextOrderId != null
    });
    const isV2 = route === "V2_ADD" || route === "V2_MODIFY";

    if (isV2 && !orderOptionsReady.value) {
      message("单据选项未加载完成，请稍后重试", { type: "warning" });
      return;
    }

    if (isV2 && !currentOrderInfo.value) {
      message("单据信息未加载完成，请稍后重试", { type: "warning" });
      return;
    }

    const validationError = validateOrderEntry({
      mode: props.type,
      billType: formData.billType,
      orderComponent: currentOrderComponent.value,
      orderId: formData.orderId,
      amount: formData.amount,
      categoryAmountPair: showCategoryFields.value
        ? formData.categoryAmountPair
        : [],
      accountId: formData.accountId,
      accountCurrencyCode: accountCurrencyCode.value,
      remark: formData.remark,
      extrasCount: (formData.extras ?? []).length,
      order: currentOrderInfo.value
    });
    if (validationError) {
      message(validationError, { type: "error" });
      return;
    }

    if (
      formData.billType === 3 &&
      formData.accountId === formData.toAccountId
    ) {
      message("转出账户与转入账户不能相同", { type: "warning" });
      return;
    }

    if (formData.billType !== 3) {
      formData.toAccountId = null;
    } else {
      formData.categoryAmountPair = [];
    }

    const cleanedExtras =
      isDepositDerivedBill.value || isRefundBillEdit.value
        ? []
        : sanitizeExtrasForSubmit(
            formData.extras ?? [],
            formData.categoryAmountPair ?? [],
            formData.billType
          );
    let mutationResult:
      | Awaited<ReturnType<typeof addOrderEntryV2>>
      | Awaited<ReturnType<typeof modifyOrderEntryV2>>
      | null = null;

    if (isV2) {
      const draftCommand = buildEntryCommand({
        requestId: entryRequestIdState.value?.requestId ?? "",
        expectedVersion: expectedVersion.value,
        orderComponent:
          currentOrderComponent.value ?? ORDER_COMPONENT.PRINCIPAL,
        billType: formData.billType as number,
        title: formData.title as string,
        tradeTime: formData.tradeTime as string,
        bookId: formData.bookId,
        orderId: formData.orderId,
        billId: props.row?.billId,
        accountId: formData.accountId,
        amount: formData.amount,
        convertedAmount: null,
        payeeId: formData.payeeId,
        toAccountId: formData.toAccountId,
        confirm: formData.confirm,
        include: formData.include,
        categoryAmountPair: showCategoryFields.value
          ? formData.categoryAmountPair
          : [],
        remark: formData.remark,
        tagIdList: formData.tagIdList,
        memberIdList: formData.memberIdList,
        extras: []
      });
      const requestIdResult = ensureEntryRequestId(
        entryRequestIdState.value,
        draftCommand as unknown as Record<string, unknown>
      );
      entryRequestIdState.value = requestIdResult.state;
      const command = {
        ...draftCommand,
        requestId: requestIdResult.state.requestId
      };
      const entryFiles = fileList.value
        .map(file => file?.raw)
        .filter(Boolean) as Array<File>;
      const formDataObj = buildEntryFormData(command, entryFiles);

      if (route === "V2_ADD") {
        mutationResult = await addOrderEntryV2(
          formData.bookId as OrderIdLike,
          formData.orderId as OrderIdLike,
          formDataObj
        );
      } else {
        mutationResult = await modifyOrderEntryV2(
          formData.bookId as OrderIdLike,
          formData.orderId as OrderIdLike,
          props.row?.billId as OrderIdLike,
          formDataObj
        );
      }
    } else {
      const submitPayload = {
        ...formData,
        confirm: isDepositDerivedBill.value ? true : formData.confirm,
        include: isDepositDerivedBill.value ? true : formData.include,
        goodsKeeperId: isRefundBillEdit.value
          ? (formData.goodsKeeperId ?? null)
          : showGoodsKeeperField.value
            ? (formData.goodsKeeperId ?? null)
            : null,
        extras: cleanedExtras,
        amount:
          formData.billType === 3 && typeof formData.amount === "string"
            ? Number(formData.amount)
            : formData.amount,
        depositId: undefined,
        depositBillRole: undefined,
        refundOfBillId: undefined,
        refundOfBillTitle: undefined,
        refundedAmount: undefined,
        refundableRemainingAmount: undefined,
        refundStatus: undefined,
        orderComponent: undefined,
        expectedVersion: undefined
      };
      const formDataObj = new FormData();
      formDataObj.append(
        "data",
        new Blob([JSON.stringify(submitPayload)], {
          type: "application/json"
        })
      );
      if (fileList.value.length !== 0) {
        fileList.value.forEach(file => {
          formDataObj.append(`files`, file.raw);
        });
      }
      if (props.type === "add") {
        await addBillApi(formDataObj);
      } else {
        await modifyBillApi(formDataObj);
      }
    }

    message("操作成功", { type: "success" });
    visible.value = false;
    emits("success", mutationResult ?? undefined);
  } catch (e) {
    if (isOrderVersionConflict(e)) {
      message((e as Error).message, { type: "warning" });
    } else if (
      e &&
      typeof e === "object" &&
      "message" in e &&
      typeof (e as { message?: unknown }).message === "string" &&
      typeof (e as { message?: unknown })?.message === "string" &&
      !(e as { message: string }).message.includes("validate")
    ) {
      message((e as Error).message || "操作失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

defineExpose({
  formData,
  loading,
  expectedVersion,
  lockOrderContext,
  isDepositDerivedBill,
  isRefundBillEdit,
  depositPerm,
  showAccountField,
  showCategoryFields,
  showConfirmControls,
  showExtraFields,
  showIncludeControls,
  showMinimalAmountField,
  showOrderField,
  showPayeeField,
  showGoodsKeeperField,
  goodsKeeperOptions,
  showTagsAndMembers,
  handleConfirm,
  handleOpened,
  handleBillTypeChange,
  handleBookOrBillTypeChange
});
</script>

<style scoped>
.el-upload-list__item-thumbnail {
  object-fit: contain;
  background: #f5f7fa;
}

.el-upload-list__item[data-filetype^="image/"] .el-upload-list__item-thumbnail {
  background: transparent;
}

/* ===== 附加费用/优惠 ===== */
.extra-form-item {
  margin-bottom: 12px;
}

.extra-form-item :deep(.el-form-item__label) {
  visibility: hidden;
}

.extra-panel {
  width: 100%;
  padding: 10px 12px;
  background: var(--el-fill-color-lighter, #fafafa);
  border: 1px solid var(--el-border-color-lighter, #ebeef5);
  border-radius: 8px;
}

.extra-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.extra-add-btn {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  font-size: 12px;
  line-height: 1;
  color: var(--el-text-color-regular, #606266);
  cursor: pointer;
  background: var(--el-bg-color);
  border: 1px dashed var(--el-border-color, #dcdfe6);
  border-radius: 14px;
  transition: all 0.2s;
}

.extra-add-btn__plus {
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
}

.extra-add-btn--fee:hover {
  color: var(--fortune-amber-color);
  background: var(--fortune-amber-bg);
  border-color: var(--fortune-amber-color);
}

.extra-add-btn--discount:hover {
  color: var(--fortune-expense-color);
  background: var(--fortune-expense-bg);
  border-color: var(--fortune-expense-color);
}

.extra-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 8px;
  margin-top: 8px;
  background: var(--el-bg-color);
  border-radius: 6px;
}

.extra-row--fee {
  border-left: 3px solid var(--fortune-amber-color);
}

.extra-row--discount {
  border-left: 3px solid var(--fortune-expense-color);
}

.extra-chip {
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 4px;
}

.extra-chip--fee {
  color: var(--fortune-amber-color);
  background: var(--fortune-amber-bg);
}

.extra-chip--discount {
  color: var(--fortune-expense-color);
  background: var(--fortune-expense-bg);
}

.extra-amount {
  flex-shrink: 0;
  width: 140px;
}

.extra-side {
  flex-shrink: 0;
  width: 120px;
}

.extra-remark {
  flex: 1;
  min-width: 120px;
}

.extra-remove-btn {
  flex-shrink: 0;
}
</style>
