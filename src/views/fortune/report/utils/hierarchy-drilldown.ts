import Decimal from "decimal.js";

export type HierarchyViewMode = "drilldown" | "flat";

export interface RawDimensionStatItem {
  id?: number | null;
  name: string;
  value: number;
  percent?: number | string;
}

export interface HierarchyChartItem {
  id: number | null;
  name: string;
  icon?: string | null;
  /** 真实有符号净金额（红字冲销导致净支出 < 0 时保留真实负值） */
  value: number;
  /** 饼图几何扇区安全值 = max(0, value)，杜绝负角度与除零异常 */
  chartValue: number;
  /** 占比字符串（两位小数，基数按 sum(max(0, value)) 安全截断） */
  percent: string;
  /** 当前节点是否包含可下钻子级 */
  drillable: boolean;
  /** 是否为「<父分类名>（本级直记）」守恒虚拟项 */
  isDirectSelf?: boolean;
}

export interface HierarchyBreadcrumbItem {
  /** null 表示顶层「全部一级」 */
  id: number | null;
  name: string;
}

export interface HierarchyDrilldownResult {
  items: HierarchyChartItem[];
  breadcrumbs: HierarchyBreadcrumbItem[];
  /** 经过树校验后的有效下钻路径 ID 数组 */
  activePathIds: number[];
  /** 当前视图真实有符号净总额 */
  totalNetAmount: number;
  /** 当前视图正数饼图占比基数 */
  positiveDenominator: number;
}

interface NormalizedTreeNode {
  id: number;
  name: string;
  icon?: string | null;
  parentId: number | null;
  childrenIds: number[];
}

function toSafeDecimal(raw: unknown): Decimal {
  if (raw == null || raw === "") return new Decimal(0);
  try {
    const d = new Decimal(String(raw));
    return d.isFinite() ? d : new Decimal(0);
  } catch {
    return new Decimal(0);
  }
}

/**
 * 兼容嵌套森林（node.children）与平铺列表（node.parentId）的树结构归一化构建器。
 */
export function normalizeHierarchyTree<T extends Record<string, any>>(
  rawTree: T[] | undefined | null,
  idKey: keyof T & string,
  nameKey: keyof T & string
): Map<number, NormalizedTreeNode> {
  const nodeMap = new Map<number, NormalizedTreeNode>();
  if (!Array.isArray(rawTree) || rawTree.length === 0) {
    return nodeMap;
  }

  const walk = (nodes: T[], explicitParentId: number | null) => {
    for (const raw of nodes) {
      if (!raw || raw[idKey] == null) continue;
      const id = Number(raw[idKey]);
      if (!Number.isFinite(id) || id <= 0) continue;
      const name = String(raw[nameKey] ?? "").trim() || `#${id}`;
      const rawParent =
        raw.parentId != null && Number(raw.parentId) > 0
          ? Number(raw.parentId)
          : null;
      const parentId =
        explicitParentId != null
          ? explicitParentId
          : rawParent !== id
            ? rawParent
            : null;

      const existing = nodeMap.get(id);
      if (!existing) {
        nodeMap.set(id, {
          id,
          name,
          icon: raw.icon ?? null,
          parentId,
          childrenIds: []
        });
      } else {
        if (existing.parentId == null && parentId != null) {
          existing.parentId = parentId;
        }
        if (!existing.icon && raw.icon) {
          existing.icon = raw.icon;
        }
      }

      if (Array.isArray(raw.children) && raw.children.length > 0) {
        walk(raw.children as T[], id);
      }
    }
  };

  walk(rawTree, null);

  // 清理悬空或循环 parentId 并挂载 childrenIds
  for (const node of nodeMap.values()) {
    if (node.parentId != null && !nodeMap.has(node.parentId)) {
      node.parentId = null;
    }
    if (node.parentId != null) {
      const visited = new Set<number>([node.id]);
      let cursor: number | null = node.parentId;
      let hasCycle = false;
      while (cursor != null) {
        if (visited.has(cursor)) {
          hasCycle = true;
          break;
        }
        visited.add(cursor);
        cursor = nodeMap.get(cursor)?.parentId ?? null;
      }
      if (hasCycle) {
        node.parentId = null;
      }
    }
  }

  for (const node of nodeMap.values()) {
    if (node.parentId != null) {
      const parent = nodeMap.get(node.parentId);
      if (parent && !parent.childrenIds.includes(node.id)) {
        parent.childrenIds.push(node.id);
      }
    }
  }

  return nodeMap;
}

/**
 * 统一计算带红字负净额安全截断的饼图与排行项占比：
 * - 真实金额 `value` 保留正负号；
 * - 扇区几何值 `chartValue = max(0, value)`；
 * - 占比分母 `positiveDenominator = sum(max(0, value))`，杜绝除零与负百分比。
 */
export function finalizeSafePieItems(
  draftItems: Array<{
    id: number | null;
    name: string;
    icon?: string | null;
    value: Decimal;
    drillable: boolean;
    isDirectSelf?: boolean;
  }>
): {
  items: HierarchyChartItem[];
  totalNetAmount: number;
  positiveDenominator: number;
} {
  let totalNetDec = new Decimal(0);
  let positiveDenomDec = new Decimal(0);

  for (const item of draftItems) {
    totalNetDec = totalNetDec.plus(item.value);
    if (item.value.gt(0)) {
      positiveDenomDec = positiveDenomDec.plus(item.value);
    }
  }

  const finalized: HierarchyChartItem[] = draftItems
    .map(item => {
      const signedVal = item.value.toDecimalPlaces(2).toNumber();
      const clampedDec = item.value.gt(0) ? item.value : new Decimal(0);
      const percent =
        positiveDenomDec.gt(0) && clampedDec.gt(0)
          ? clampedDec
              .dividedBy(positiveDenomDec)
              .times(100)
              .toDecimalPlaces(2)
              .toFixed(2)
          : "0.00";
      return {
        id: item.id,
        name: item.name,
        icon: item.icon ?? null,
        value: signedVal,
        chartValue: clampedDec.toDecimalPlaces(2).toNumber(),
        percent,
        drillable: item.drillable,
        isDirectSelf: Boolean(item.isDirectSelf)
      };
    })
    .sort((a, b) => {
      const diff = new Decimal(b.value).comparedTo(a.value);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name, "zh-CN");
    });

  return {
    items: finalized,
    totalNetAmount: totalNetDec.toDecimalPlaces(2).toNumber(),
    positiveDenominator: positiveDenomDec.toDecimalPlaces(2).toNumber()
  };
}

/**
 * 分类 / 标签报表「默认按一级根节点向上卷算汇总 + 逐级平滑下钻（带本级直记 100% 守恒与面包屑回退）」纯函数引擎。
 */
export function buildHierarchyDrilldownView<T extends Record<string, any>>(params: {
  rawItems: RawDimensionStatItem[] | undefined | null;
  treeNodes: T[] | undefined | null;
  idKey: keyof T & string;
  nameKey: keyof T & string;
  mode?: HierarchyViewMode;
  drillPathIds?: number[];
  rootLabel?: string;
}): HierarchyDrilldownResult {
  const {
    rawItems,
    treeNodes,
    idKey,
    nameKey,
    mode = "drilldown",
    drillPathIds = [],
    rootLabel = "全部一级"
  } = params;

  const safeRaw = Array.isArray(rawItems) ? rawItems : [];
  const rootCrumb: HierarchyBreadcrumbItem = { id: null, name: rootLabel };

  if (mode === "flat") {
    const flatDraft = safeRaw.map(item => ({
      id: item.id != null ? Number(item.id) : null,
      name: item.name || "-",
      value: toSafeDecimal(item.value),
      drillable: false,
      isDirectSelf: false
    }));
    const finalized = finalizeSafePieItems(flatDraft);
    return {
      items: finalized.items,
      breadcrumbs: [rootCrumb],
      activePathIds: [],
      totalNetAmount: finalized.totalNetAmount,
      positiveDenominator: finalized.positiveDenominator
    };
  }

  const nodeMap = normalizeHierarchyTree(treeNodes, idKey, nameKey);
  if (nodeMap.size === 0) {
    const fallbackDraft = safeRaw.map(item => ({
      id: item.id != null ? Number(item.id) : null,
      name: item.name || "-",
      value: toSafeDecimal(item.value),
      drillable: false,
      isDirectSelf: false
    }));
    const finalized = finalizeSafePieItems(fallbackDraft);
    return {
      items: finalized.items,
      breadcrumbs: [rootCrumb],
      activePathIds: [],
      totalNetAmount: finalized.totalNetAmount,
      positiveDenominator: finalized.positiveDenominator
    };
  }

  // 构建全局唯一名称索引（仅无同名歧义且未传 id 时作为兜底映射）
  const uniqueNameToId = new Map<string, number | null>();
  for (const node of nodeMap.values()) {
    if (!uniqueNameToId.has(node.name)) {
      uniqueNameToId.set(node.name, node.id);
    } else {
      uniqueNameToId.set(node.name, null);
    }
  }

  const directValueByNode = new Map<number, Decimal>();
  const recordedNodeIds = new Set<number>();
  const unmatchedByName = new Map<string, Decimal>();

  for (const raw of safeRaw) {
    const valDec = toSafeDecimal(raw.value);
    let matchedId: number | null = null;
    if (raw.id != null && nodeMap.has(Number(raw.id))) {
      matchedId = Number(raw.id);
    } else if (raw.name && uniqueNameToId.get(raw.name) != null) {
      matchedId = uniqueNameToId.get(raw.name)!;
    }

    if (matchedId != null) {
      recordedNodeIds.add(matchedId);
      const prev = directValueByNode.get(matchedId) ?? new Decimal(0);
      directValueByNode.set(matchedId, prev.plus(valDec));
    } else {
      const key = String(raw.name ?? "-").trim() || "-";
      const prev = unmatchedByName.get(key) ?? new Decimal(0);
      unmatchedByName.set(key, prev.plus(valDec));
    }
  }

  // 记忆化向上卷算子树净额与活跃标记
  const subtreeValueMemo = new Map<number, Decimal>();
  const subtreeActiveMemo = new Map<number, boolean>();

  const computeSubtreeValue = (nodeId: number): Decimal => {
    if (subtreeValueMemo.has(nodeId)) {
      return subtreeValueMemo.get(nodeId)!;
    }
    const node = nodeMap.get(nodeId);
    let sumDec = directValueByNode.get(nodeId) ?? new Decimal(0);
    if (node) {
      for (const childId of node.childrenIds) {
        sumDec = sumDec.plus(computeSubtreeValue(childId));
      }
    }
    subtreeValueMemo.set(nodeId, sumDec);
    return sumDec;
  };

  const computeSubtreeActive = (nodeId: number): boolean => {
    if (subtreeActiveMemo.has(nodeId)) {
      return subtreeActiveMemo.get(nodeId)!;
    }
    const node = nodeMap.get(nodeId);
    let active = recordedNodeIds.has(nodeId);
    if (node) {
      for (const childId of node.childrenIds) {
        if (computeSubtreeActive(childId)) {
          active = true;
        }
      }
    }
    subtreeActiveMemo.set(nodeId, active);
    return active;
  };

  for (const nodeId of nodeMap.keys()) {
    computeSubtreeValue(nodeId);
    computeSubtreeActive(nodeId);
  }

  // 校验并规范化当前下钻路径
  const validPathNodes: NormalizedTreeNode[] = [];
  for (const rawStepId of drillPathIds) {
    const stepId = Number(rawStepId);
    const candidate = nodeMap.get(stepId);
    if (!candidate) break;
    if (validPathNodes.length === 0) {
      if (candidate.parentId !== null) break;
    } else {
      const prev = validPathNodes[validPathNodes.length - 1];
      if (candidate.parentId !== prev.id) break;
    }
    if (candidate.childrenIds.length === 0) break;
    validPathNodes.push(candidate);
  }

  const breadcrumbs: HierarchyBreadcrumbItem[] = [
    rootCrumb,
    ...validPathNodes.map(n => ({ id: n.id, name: n.name }))
  ];
  const activePathIds = validPathNodes.map(n => n.id);
  const focusNode =
    validPathNodes.length > 0
      ? validPathNodes[validPathNodes.length - 1]
      : null;

  const draftItems: Array<{
    id: number | null;
    name: string;
    icon?: string | null;
    value: Decimal;
    drillable: boolean;
    isDirectSelf?: boolean;
  }> = [];

  if (!focusNode) {
    // 一级根节点向上卷算视图
    for (const node of nodeMap.values()) {
      if (node.parentId !== null) continue;
      const isActive = computeSubtreeActive(node.id);
      const val = computeSubtreeValue(node.id);
      if (!isActive && val.isZero()) continue;
      draftItems.push({
        id: node.id,
        name: node.name,
        icon: node.icon,
        value: val,
        drillable: node.childrenIds.length > 0,
        isDirectSelf: false
      });
    }
    for (const [unmatchedName, unmatchedVal] of unmatchedByName.entries()) {
      draftItems.push({
        id: null,
        name: unmatchedName,
        value: unmatchedVal,
        drillable: false,
        isDirectSelf: false
      });
    }
  } else {
    // 子级下钻视图：直接子项子树汇总 + 父节点自身本级直记（确保加总 100% 守恒）
    for (const childId of focusNode.childrenIds) {
      const child = nodeMap.get(childId);
      if (!child) continue;
      const isActive = computeSubtreeActive(child.id);
      const val = computeSubtreeValue(child.id);
      if (!isActive && val.isZero()) continue;
      draftItems.push({
        id: child.id,
        name: child.name,
        icon: child.icon,
        value: val,
        drillable: child.childrenIds.length > 0,
        isDirectSelf: false
      });
    }

    const directSelfVal = directValueByNode.get(focusNode.id) ?? new Decimal(0);
    if (recordedNodeIds.has(focusNode.id) || !directSelfVal.isZero()) {
      draftItems.push({
        id: null,
        name: `${focusNode.name}（本级直记）`,
        icon: focusNode.icon,
        value: directSelfVal,
        drillable: false,
        isDirectSelf: true
      });
    }
  }

  const finalized = finalizeSafePieItems(draftItems);
  return {
    items: finalized.items,
    breadcrumbs,
    activePathIds,
    totalNetAmount: finalized.totalNetAmount,
    positiveDenominator: finalized.positiveDenominator
  };
}
