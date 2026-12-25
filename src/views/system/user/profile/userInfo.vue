<script setup lang="ts">
import { ref, reactive, watch } from "vue";
import { updateUserProfileApi, UserProfileRequest } from "@/api/system/user";
import { message } from "@/utils/message";
import { FormInstance, FormRules } from "element-plus";
import { useUserStoreHook } from "@/store/modules/user";

defineOptions({
  name: "SystemUserProfile"
});

const emit = defineEmits<{ "profile-updated": [UserProfileRequest] }>();
const userRef = ref<FormInstance>();

const props = defineProps({
  user: {
    type: Object
  }
});

const userModel = reactive<UserProfileRequest>({
  nickname: "",
  phoneNumber: "",
  email: "",
  sex: 0
});

watch(
  () => props.user,
  n => {
    if (!n) {
      return;
    }
    userModel.nickname = n.nickname ?? "";
    userModel.phoneNumber = n.phoneNumber ?? "";
    userModel.email = n.email ?? "";
    userModel.sex = typeof n.sex === "number" ? n.sex : userModel.sex;
  },
  { immediate: true, deep: true }
);

// 对齐后端 UpdateProfileCommand：nickname <= 32，phoneNumber <= 18（可选），email @Email <= 128（可选）
const rules = ref<FormRules>({
  nickname: [
    { required: true, message: "用户昵称不能为空", trigger: "blur" },
    { max: 32, message: "用户昵称长度不能超过32个字符", trigger: "blur" }
  ],
  email: [
    {
      type: "email",
      message: "请输入正确的邮箱地址",
      trigger: ["blur", "change"]
    },
    { max: 128, message: "邮箱长度不能超过128个字符", trigger: "blur" }
  ],
  phoneNumber: [
    { max: 18, message: "手机号码长度不能超过18个字符", trigger: "blur" }
  ]
});

/** 提交按钮 */
function submit() {
  const form = userRef.value;
  if (!form) return;
  form.validate(valid => {
    if (valid) {
      updateUserProfileApi(userModel).then(() => {
        message("修改成功", {
          type: "success"
        });
        const store = useUserStoreHook();
        store.SET_NICKNAME(userModel.nickname);
        emit("profile-updated", { ...userModel });
      });
    }
  });
}
</script>

<template>
  <el-form ref="userRef" :model="userModel" :rules="rules" label-width="80px">
    <el-form-item label="昵称" prop="nickname">
      <el-input v-model="userModel.nickname" maxlength="32" />
    </el-form-item>
    <el-form-item label="手机" prop="phoneNumber">
      <el-input v-model="userModel.phoneNumber" maxlength="18" />
    </el-form-item>
    <el-form-item label="邮箱" prop="email">
      <el-input v-model="userModel.email" maxlength="128" />
    </el-form-item>
    <el-form-item label="性别" prop="sex">
      <el-radio-group v-model="userModel.sex">
        <el-radio :label="1">男</el-radio>
        <el-radio :label="2">女</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item>
      <el-button type="primary" @click="submit">保存</el-button>
    </el-form-item>
  </el-form>
</template>
