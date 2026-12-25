<script setup lang="ts">
import VDialog from "@/components/VDialog/VDialog.vue";
import { computed, nextTick, reactive, ref } from "vue";
import { useUserStoreHook } from "@/store/modules/user";
import { ElTree, FormInstance, FormRules } from "element-plus";
import {
  AddRoleCommand,
  RoleDTO,
  UpdateRoleCommand,
  addRoleApi,
  updateRoleApi
} from "@/api/system/role";
import { MenuDTO } from "@/api/system/menu";
import { message } from "@/utils/message";
import { hasSuperAdminPermission } from "@/utils/fortunePerm";

interface Props {
  type: "add" | "update";
  modelValue: boolean;
  row?: RoleDTO;
  menuOptions: MenuDTO[];
}

const props = defineProps<Props>();
const emits = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "success"): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set(v) {
    emits("update:modelValue", v);
  }
});

const isSuperAdmin = computed(() => hasSuperAdminPermission());

const formData = reactive<AddRoleCommand & { roleId?: number }>({
  roleId: 0,
  allowRegister: false,
  dataScope: "",
  menuIds: [],
  remark: "",
  roleKey: "",
  roleName: "",
  roleSort: 1,
  status: 1
});

const statusList = useUserStoreHook().dictionaryMap["common.status"] || {};

const rules: FormRules = {
  roleName: [
    {
      required: true,
      message: "角色名称不能为空"
    }
  ],
  roleKey: [
    {
      required: true,
      message: "权限标识不能为空"
    }
  ],
  roleSort: [
    {
      required: true,
      message: "角色序号不能为空"
    }
  ],
  status: [
    {
      required: true,
      message: "角色状态不能为空"
    }
  ]
};
const formRef = ref<FormInstance>();
function handleOpened() {
  if (props.row) {
    Object.assign(formData, props.row);
    formData.allowRegister = Boolean(props.row.allowRegister);
    formData.menuIds = props.row.selectedMenuList ?? [];
  } else {
    // 新增模式：默认 status=1(正常)、allowRegister=false，对齐后端 SysRoleRest.add @Valid 契约
    Object.assign(formData, {
      roleId: 0,
      allowRegister: false,
      dataScope: "",
      menuIds: [],
      remark: "",
      roleKey: "",
      roleName: "",
      roleSort: 1,
      status: 1
    });
    nextTick(() => formRef.value?.clearValidate());
  }
}

const treeRef = ref<InstanceType<typeof ElTree>>();
// 父子联动开关：true 为独立选择，false 为父子联动
const checkStrictly = ref(true);

function handleCheckChange() {
  if (!treeRef.value) return;
  // 收集选中的节点和半选中的节点（父节点）
  const checkedKeys = treeRef.value.getCheckedKeys(false) as number[];
  const halfCheckedKeys = treeRef.value.getHalfCheckedKeys() as number[];
  formData.menuIds = [...checkedKeys, ...halfCheckedKeys];
}

const loading = ref(false);
async function handleConfirm() {
  // 表单校验，校验不通过时终止提交
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  // 后端 RoleApplicationService.checkAllowRegisterPrivilege 限制非超管不得提交 allowRegister=true，
  // 且 AddRoleCommand 要求 allowRegister(@NotNull) 与 status(@PositiveOrZero String) 合法。
  const normalizedStatus =
    formData.status === "" ||
    formData.status === null ||
    formData.status === undefined
      ? "1"
      : String(formData.status);
  const normalizedDataScope =
    formData.dataScope === "" ||
    formData.dataScope === null ||
    formData.dataScope === undefined
      ? undefined
      : String(formData.dataScope);
  const payload: AddRoleCommand = {
    roleName: formData.roleName,
    roleKey: formData.roleKey,
    roleSort: formData.roleSort,
    dataScope: normalizedDataScope,
    status: normalizedStatus,
    menuIds: formData.menuIds ?? [],
    allowRegister: isSuperAdmin.value ? Boolean(formData.allowRegister) : false,
    remark: formData.remark
  };

  try {
    loading.value = true;
    if (props.type === "add") {
      await addRoleApi(payload);
    } else if (props.type === "update") {
      await updateRoleApi({
        ...payload,
        roleId: Number(formData.roleId)
      } as UpdateRoleCommand);
    }
    message("操作成功", { type: "success" });
    visible.value = false;
    emits("success");
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "操作失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <v-dialog
    v-model="visible"
    show-full-screen
    fixed-body-height
    use-body-scrolling
    :title="type === 'add' ? '新增角色' : '更新角色'"
    :loading="loading"
    @confirm="handleConfirm"
    @cancel="visible = false"
    @opened="handleOpened"
  >
    <el-form ref="formRef" :model="formData" label-width="120px" :rules="rules">
      <el-form-item prop="roleName" label="角色名称" required inline-message>
        <el-input v-model="formData.roleName" />
      </el-form-item>
      <el-form-item prop="roleKey" label="权限字符" required>
        <el-input v-model="formData.roleKey" />
      </el-form-item>
      <el-form-item prop="roleSort" label="角色顺序" required>
        <el-input-number v-model="formData.roleSort" :min="1" />
      </el-form-item>
      <el-form-item prop="status" label="角色状态" required>
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="item in Object.keys(statusList)"
            :key="item"
            :label="statusList[item].value"
            >{{ statusList[item].label }}</el-radio
          >
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="isSuperAdmin" prop="allowRegister" label="允许注册">
        <el-switch v-model="formData.allowRegister" />
      </el-form-item>
      <el-form-item label="菜单权限" prop="menuIds">
        <div style="margin-bottom: 10px">
          <el-switch
            v-model="checkStrictly"
            active-text="独立选择"
            inactive-text="父子联动"
          />
          <span style="margin-left: 10px; font-size: 12px; color: #909399">
            {{
              checkStrictly
                ? "父子节点选中状态不关联"
                : "选中父节点将自动选中所有子节点"
            }}
          </span>
        </div>
        <el-tree
          ref="treeRef"
          :props="{ label: 'menuName', children: 'children' }"
          :data="props.menuOptions"
          node-key="id"
          :check-strictly="checkStrictly"
          show-checkbox
          default-expand-all
          check-on-click-node
          :expand-on-click-node="false"
          :default-checked-keys="formData.menuIds"
          style="width: 100%"
          @check-change="handleCheckChange"
        />
      </el-form-item>
      <el-form-item prop="remark" label="备注" style="margin-bottom: 0">
        <el-input v-model="formData.remark" type="textarea" />
      </el-form-item>
    </el-form>
  </v-dialog>
</template>
