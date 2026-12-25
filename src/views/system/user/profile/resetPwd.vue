<script setup lang="ts">
import { reactive, ref } from "vue";
import {
  updateCurrentUserPasswordApi,
  ResetPasswordRequest
} from "@/api/system/user";
import { FormInstance } from "element-plus";
import { message } from "@/utils/message";
import { rsaEncrypt } from "@/utils/crypt";
import { useUserStoreHook } from "@/store/modules/user";

const user = reactive<ResetPasswordRequest>({
  oldPassword: "",
  newPassword: "",
  confirmPassword: ""
});

const submitting = ref(false);
const pwdRef = ref<FormInstance>();

const equalToPassword = (rule, value, callback) => {
  if (user.newPassword !== value) {
    callback(new Error("两次输入的密码不一致"));
  } else {
    callback();
  }
};
const rules = ref({
  oldPassword: [{ required: true, message: "旧密码不能为空", trigger: "blur" }],
  newPassword: [
    { required: true, message: "新密码不能为空", trigger: "blur" },
    {
      pattern:
        /^(?![0-9]+$)(?![a-z]+$)(?![A-Z]+$)(?!([^(0-9a-zA-Z)]|[()])+$)(?!^.*[\u4E00-\u9FA5].*$)([^(0-9a-zA-Z)]|[()]|[a-z]|[A-Z]|[0-9]){8,18}$/,
      message: "新密码格式应为8-18位数字、字母、符号的任意两种组合",
      trigger: "blur"
    }
  ],
  confirmPassword: [
    { required: true, message: "确认密码不能为空", trigger: "blur" },
    { required: true, validator: equalToPassword, trigger: "blur" }
  ]
});

/** 提交按钮 */
async function submit() {
  if (!pwdRef.value || submitting.value) return;
  const valid = await pwdRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    // 对齐后端 UserApplicationService.updateUserPassword：支持 RSA 加密传输，且改密成功后服务端吊销该用户全部活跃会话，前端需主动清理本地令牌并回跳登录页
    const [encryptedOldPassword, encryptedNewPassword] = await Promise.all([
      rsaEncrypt(user.oldPassword),
      rsaEncrypt(user.newPassword)
    ]);
    await updateCurrentUserPasswordApi({
      oldPassword: encryptedOldPassword,
      newPassword: encryptedNewPassword,
      rsaEncrypted: true
    });
    message("密码修改成功，请重新登录", {
      type: "success"
    });
    useUserStoreHook().logOut();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-form ref="pwdRef" :model="user" :rules="rules" label-width="80px">
    <el-form-item label="旧密码" prop="oldPassword">
      <el-input
        v-model="user.oldPassword"
        placeholder="请输入旧密码"
        type="password"
        show-password
      />
    </el-form-item>
    <el-form-item label="新密码" prop="newPassword">
      <el-input
        v-model="user.newPassword"
        placeholder="请输入新密码"
        type="password"
        show-password
      />
    </el-form-item>
    <el-form-item label="确认密码" prop="confirmPassword">
      <el-input
        v-model="user.confirmPassword"
        placeholder="请确认密码"
        type="password"
        show-password
      />
    </el-form-item>
    <el-form-item>
      <el-button type="primary" :loading="submitting" @click="submit">
        保存
      </el-button>
    </el-form-item>
  </el-form>
</template>
