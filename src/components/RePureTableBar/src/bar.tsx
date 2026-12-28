import { useEpThemeStoreHook } from "@/store/modules/epTheme";
import {
  defineComponent,
  ref,
  computed,
  type PropType,
  nextTick,
  onMounted,
  onBeforeUnmount
} from "vue";
import {
  delay,
  cloneDeep,
  isBoolean,
  isFunction,
  getKeyList
} from "@pureadmin/utils";

import Sortable from "sortablejs";
import DragIcon from "./svg/drag.svg?component";
import ExpandIcon from "./svg/expand.svg?component";
import RefreshIcon from "./svg/refresh.svg?component";
import SettingIcon from "./svg/settings.svg?component";
import CollapseIcon from "./svg/collapse.svg?component";

const props = {
  /** 头部最左边的标题 */
  title: {
    type: String,
    default: "列表"
  },
  /** 对于树形表格，如果想启用展开和折叠功能，传入当前表格的ref即可 */
  tableRef: {
    type: Object as PropType<any>
  },
  /** 需要展示的列 */
  columns: {
    type: Array as PropType<TableColumnList>,
    default: () => []
  }
};

export default defineComponent({
  name: "PureTableBar",
  props,
  emits: ["refresh"],
  setup(props, { emit, slots, attrs, expose }) {
    const barRootRef = ref<HTMLElement | null>(null);
    const buttonRef = ref();
    const size = ref("default");
    const isExpandAll = ref(true);
    const loading = ref(false);
    const checkAll = ref(true);
    const isIndeterminate = ref(false);
    const filterColumns = cloneDeep(props?.columns).filter(column =>
      isBoolean(column?.hide)
        ? !column.hide
        : !(isFunction(column?.hide) && column?.hide())
    );
    let checkColumnList = getKeyList(cloneDeep(props?.columns), "label");
    const checkedColumns = ref(getKeyList(cloneDeep(filterColumns), "label"));
    const dynamicColumns = ref(cloneDeep(props?.columns));

    /**
     * 【工程约束 / 防误报】：
     * `@pureadmin/table` 的 `adaptive` 仅监听 `window` 的 `resize` 事件，不感知上方搜索表单「展开/收起」或提醒横幅显隐导致的高度变化。
     * 此处通过 `ResizeObserver` + `MutationObserver` 观测同级上方元素尺寸变化，实时重算自适应表格内部滚动高度，
     * 保证展开多行搜索条件后表格自动收缩、底部分页控件始终固定在单屏原位，无需滚动外层页面。
     */
    let siblingResizeObserver: ResizeObserver | null = null;
    let parentMutationObserver: MutationObserver | null = null;
    let syncingHeight = false;

    function syncAdaptiveTableHeight() {
      if (syncingHeight || typeof window === "undefined") return;
      const rootEl = barRootRef.value;
      if (!rootEl) return;
      const tableWrapper = rootEl.querySelector<HTMLElement>(
        ".pure-table .el-table__inner-wrapper"
      );
      if (!tableWrapper || !tableWrapper.style.height) return;

      syncingHeight = true;
      try {
        const appScrollWrap = document.querySelector<HTMLElement>(
          ".app-main > .el-scrollbar > .el-scrollbar__wrap"
        );
        if (appScrollWrap && appScrollWrap.scrollTop > 0) {
          appScrollWrap.scrollTop = 0;
        }
        const hasPagination = Boolean(
          rootEl.querySelector(".pure-table .pure-pagination")
        );
        const offsetBottom = hasPagination ? 96 : 42;
        const nextHeight = Math.max(
          160,
          Math.floor(
            window.innerHeight -
              tableWrapper.getBoundingClientRect().top -
              offsetBottom
          )
        );
        tableWrapper.style.height = `${nextHeight}px`;
        window.dispatchEvent(new Event("resize"));
      } finally {
        syncingHeight = false;
      }
    }

    function bindSiblingObservers() {
      const rootEl = barRootRef.value;
      const parentEl = rootEl?.parentElement;
      if (!rootEl || !parentEl || typeof ResizeObserver === "undefined") return;

      siblingResizeObserver?.disconnect();
      siblingResizeObserver = new ResizeObserver(() => {
        syncAdaptiveTableHeight();
      });
      Array.from(parentEl.children).forEach(child => {
        if (child !== rootEl) {
          siblingResizeObserver?.observe(child);
        }
      });
    }

    onMounted(() => {
      nextTick(() => {
        bindSiblingObservers();
        const parentEl = barRootRef.value?.parentElement;
        if (parentEl && typeof MutationObserver !== "undefined") {
          parentMutationObserver = new MutationObserver(() => {
            bindSiblingObservers();
            syncAdaptiveTableHeight();
          });
          parentMutationObserver.observe(parentEl, { childList: true });
        }
      });
    });

    onBeforeUnmount(() => {
      siblingResizeObserver?.disconnect();
      siblingResizeObserver = null;
      parentMutationObserver?.disconnect();
      parentMutationObserver = null;
    });

    const getDropdownItemStyle = computed(() => {
      return s => {
        return {
          background:
            s === size.value ? useEpThemeStoreHook().epThemeColor : "",
          color: s === size.value ? "#fff" : "var(--el-text-color-primary)"
        };
      };
    });

    const iconClass = computed(() => {
      return [
        "text-black",
        "dark:text-white",
        "duration-100",
        "hover:!text-primary",
        "cursor-pointer",
        "outline-none"
      ];
    });

    const topClass = computed(() => {
      return [
        "flex",
        "justify-between",
        "pt-[3px]",
        "px-[11px]",
        "border-b-[1px]",
        "border-solid",
        "border-[#dcdfe6]",
        "dark:border-[#303030]"
      ];
    });

    function onReFresh() {
      loading.value = true;
      emit("refresh");
      delay(500).then(() => (loading.value = false));
    }

    function onExpand() {
      isExpandAll.value = !isExpandAll.value;
      toggleRowExpansionAll(props.tableRef.data, isExpandAll.value);
    }

    function toggleRowExpansionAll(data, isExpansion) {
      data.forEach(item => {
        props.tableRef.toggleRowExpansion(item, isExpansion);
        if (item.children !== undefined && item.children !== null) {
          toggleRowExpansionAll(item.children, isExpansion);
        }
      });
    }

    function handleCheckAllChange(val: boolean) {
      checkedColumns.value = val ? checkColumnList : [];
      isIndeterminate.value = false;
      dynamicColumns.value.map(column =>
        val ? (column.hide = false) : (column.hide = true)
      );
    }

    function handleCheckedColumnsChange(value: string[]) {
      const checkedCount = value.length;
      checkAll.value = checkedCount === checkColumnList.length;
      isIndeterminate.value =
        checkedCount > 0 && checkedCount < checkColumnList.length;
    }

    function handleCheckColumnListChange(val: boolean, label: string) {
      const target = dynamicColumns.value.find(item => item.label === label);
      if (target) {
        target.hide = !val;
      }

      if (!val) {
        checkedColumns.value = checkedColumns.value.filter(
          item => item !== label
        );
      } else {
        if (!checkedColumns.value.includes(label)) {
          checkedColumns.value.push(label);
        }
      }
    }

    async function onReset() {
      checkAll.value = true;
      isIndeterminate.value = false;
      dynamicColumns.value = cloneDeep(props?.columns);
      checkColumnList = [];
      checkColumnList = await getKeyList(cloneDeep(props?.columns), "label");
      checkedColumns.value = getKeyList(cloneDeep(filterColumns), "label");
    }

    const dropdown = {
      dropdown: () => (
        <el-dropdown-menu class="translation">
          <el-dropdown-item
            style={getDropdownItemStyle.value("large")}
            onClick={() => (size.value = "large")}
          >
            宽松
          </el-dropdown-item>
          <el-dropdown-item
            style={getDropdownItemStyle.value("default")}
            onClick={() => (size.value = "default")}
          >
            默认
          </el-dropdown-item>
          <el-dropdown-item
            style={getDropdownItemStyle.value("small")}
            onClick={() => (size.value = "small")}
          >
            紧凑
          </el-dropdown-item>
        </el-dropdown-menu>
      )
    };

    /** 列展示拖拽排序 */
    const rowDrop = (event: { preventDefault: () => void }) => {
      event.preventDefault();
      nextTick(() => {
        const wrapper: HTMLElement = document.querySelector(
          ".el-checkbox-group>div"
        );
        Sortable.create(wrapper, {
          animation: 300,
          handle: ".drag-btn",
          onEnd: ({ newIndex, oldIndex, item }) => {
            const targetThElem = item;
            const wrapperElem = targetThElem.parentNode as HTMLElement;
            const oldColumn = dynamicColumns.value[oldIndex];
            const newColumn = dynamicColumns.value[newIndex];
            if (oldColumn?.fixed || newColumn?.fixed) {
              const oldThElem = wrapperElem.children[oldIndex] as HTMLElement;
              if (newIndex > oldIndex) {
                wrapperElem.insertBefore(targetThElem, oldThElem);
              } else {
                wrapperElem.insertBefore(
                  targetThElem,
                  oldThElem ? oldThElem.nextElementSibling : oldThElem
                );
              }
              return;
            }
            const currentRow = dynamicColumns.value.splice(oldIndex, 1)[0];
            dynamicColumns.value.splice(newIndex, 0, currentRow);
          }
        });
      });
    };

    const isFixedColumn = (label: string) => {
      return dynamicColumns.value.filter(item => item.label === label)[0].fixed
        ? true
        : false;
    };

    const reference = {
      reference: () => (
        <SettingIcon
          class={["w-[16px]", iconClass.value]}
          onMouseover={e => (buttonRef.value = e.currentTarget)}
        />
      )
    };

    expose({
      handleCheckColumnListChange,
      syncAdaptiveTableHeight
    });

    return () => (
      <>
        <div
          ref={barRootRef}
          {...attrs}
          class="w-[99/100] mt-2 px-2 pb-2 bg-bg_color"
        >
          <div class="flex items-center justify-between w-full min-h-[60px] p-4 gap-3">
            {slots?.title ? (
              slots.title()
            ) : (
              <p class="font-bold truncate">{props.title}</p>
            )}
            <div class="flex items-center justify-around shrink-0">
              {slots?.buttons ? (
                <div class="fortune-toolbar-buttons mr-4">
                  {slots.buttons()}
                </div>
              ) : null}
              {props.tableRef?.size ? (
                <>
                  <el-tooltip
                    effect="dark"
                    content={isExpandAll.value ? "折叠" : "展开"}
                    placement="top"
                  >
                    <ExpandIcon
                      class={["w-[16px]", iconClass.value]}
                      style={{
                        transform: isExpandAll.value ? "none" : "rotate(-90deg)"
                      }}
                      onClick={() => onExpand()}
                    />
                  </el-tooltip>
                  <el-divider direction="vertical" />
                </>
              ) : null}
              <el-tooltip effect="dark" content="刷新" placement="top">
                <RefreshIcon
                  class={[
                    "w-[16px]",
                    iconClass.value,
                    loading.value ? "animate-spin" : ""
                  ]}
                  onClick={() => onReFresh()}
                />
              </el-tooltip>
              <el-divider direction="vertical" />
              <el-tooltip effect="dark" content="密度" placement="top">
                <el-dropdown v-slots={dropdown} trigger="click">
                  <CollapseIcon class={["w-[16px]", iconClass.value]} />
                </el-dropdown>
              </el-tooltip>
              <el-divider direction="vertical" />

              <el-popover
                v-slots={reference}
                placement="bottom-start"
                popper-style={{ padding: 0 }}
                width="160"
                trigger="click"
              >
                <div class={[topClass.value]}>
                  <el-checkbox
                    class="!-mr-1"
                    label="列展示"
                    v-model={checkAll.value}
                    indeterminate={isIndeterminate.value}
                    onChange={value => handleCheckAllChange(value)}
                  />
                  <el-button type="primary" link onClick={() => onReset()}>
                    重置
                  </el-button>
                </div>

                <div class="pt-[6px] pl-[11px]">
                  <el-checkbox-group
                    v-model={checkedColumns.value}
                    onChange={value => handleCheckedColumnsChange(value)}
                  >
                    <el-space
                      direction="vertical"
                      alignment="flex-start"
                      size={0}
                    >
                      {checkColumnList.map(item => {
                        return (
                          <div class="flex items-center">
                            <DragIcon
                              class={[
                                "drag-btn w-[16px] mr-2",
                                isFixedColumn(item)
                                  ? "!cursor-no-drop"
                                  : "!cursor-grab"
                              ]}
                              onMouseenter={(event: {
                                preventDefault: () => void;
                              }) => rowDrop(event)}
                            />
                            <el-checkbox
                              key={item}
                              label={item}
                              onChange={value =>
                                handleCheckColumnListChange(value, item)
                              }
                            >
                              <span
                                title={item}
                                class="inline-block w-[120px] truncate hover:text-text_color_primary"
                              >
                                {item}
                              </span>
                            </el-checkbox>
                          </div>
                        );
                      })}
                    </el-space>
                  </el-checkbox-group>
                </div>
              </el-popover>
            </div>

            <el-tooltip
              popper-options={{
                modifiers: [
                  {
                    name: "computeStyles",
                    options: {
                      adaptive: false,
                      enabled: false
                    }
                  }
                ]
              }}
              placement="top"
              virtual-ref={buttonRef.value}
              virtual-triggering
              trigger="hover"
              content="列设置"
            />
          </div>
          {slots.default({
            size: size.value,
            dynamicColumns: dynamicColumns.value
          })}
        </div>
      </>
    );
  }
});
