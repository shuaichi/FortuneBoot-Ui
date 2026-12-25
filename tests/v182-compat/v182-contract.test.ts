import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, onMounted } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  canGroupActorRole,
  hasSuperAdminPermission,
  isGroupOwnerRole
} from "@/utils/fortunePerm";
import { getToken } from "@/utils/auth";
import RoleFormModal from "@/views/system/role/role-form-modal.vue";
import RegisterForm from "@/views/login/components/register.vue";
import GoodsKeeperForm from "@/views/fortune/goods-keeper/goods-keeper-form.vue";
import ResetPwd from "@/views/system/user/profile/resetPwd.vue";
import AddConfigForm from "@/views/system/config/add-config-form.vue";
import EditConfigForm from "@/views/system/config/edit-config-form.vue";
import { transferToStandardRouterData } from "@/views/system/menu/utils/menuLogic";
import { http } from "@/utils/http";
import { normalizeBackendRoutes } from "@/router/utils";
import { resolveAvatarUrl } from "@/layout/hooks/useNav";
import { addRoleApi } from "@/api/system/role";
import { getCaptchaCode, register } from "@/api/common/login";
import {
  getGoodsKeeperFilesApi,
  modifyGoodsKeeperApi
} from "@/api/fortune/goods-keeper";
import { updateCurrentUserPasswordApi } from "@/api/system/user";
import { saveSystemConfig } from "@/api/system/config";

const logOutMock = vi.fn();
const rolesState = { roles: [] as string[] };

vi.mock("@/utils/auth", () => ({
  getToken: vi.fn(() => null)
}));

vi.mock("@/store/modules/user", () => ({
  useUserStoreHook: () => ({
    roles: rolesState.roles,
    dictionaryMap: {
      "common.status": {
        1: { label: "正常", value: 1, cssTag: "success" },
        0: { label: "停用", value: 0, cssTag: "danger" }
      }
    },
    dictionaryList: {
      "common.yesOrNo": [
        { label: "是", value: 1, cssTag: "success" },
        { label: "否", value: 0, cssTag: "danger" }
      ]
    },
    logOut: logOutMock
  })
}));

vi.mock("@/utils/crypt", () => ({
  rsaEncrypt: vi.fn(async (plain: string) => `RSA(${plain})`)
}));

vi.mock("@/utils/message", () => ({
  message: vi.fn()
}));

vi.mock("@/api/system/role", () => ({
  addRoleApi: vi.fn(async () => ({})),
  updateRoleApi: vi.fn(async () => ({}))
}));

vi.mock("@/api/common/login", () => ({
  getAllowRegisterRoles: vi.fn(async () => ({
    data: [{ roleId: 2, roleName: "普通用户" }]
  })),
  getCaptchaCode: vi.fn(async () => ({
    data: {
      captchaCodeImg: "data:image/png;base64,AAA=",
      captchaCodeKey: "cap-key-1"
    }
  })),
  getConfig: vi.fn(async () => ({
    data: { isCaptchaOn: true }
  })),
  register: vi.fn(async () => ({}))
}));

vi.mock("@/api/fortune/book", () => ({
  getEnableBookList: vi.fn(async () => ({
    data: [{ bookId: 10, bookName: "日常账本" }]
  }))
}));

vi.mock("@/api/fortune/category", () => ({
  getEnableCategoryList: vi.fn(async () => ({ data: [] }))
}));

vi.mock("@/api/fortune/tag", () => ({
  getEnableTagList: vi.fn(async () => ({ data: [] }))
}));

vi.mock("@/api/fortune/goods-keeper", () => ({
  addGoodsKeeperApi: vi.fn(async () => ({})),
  modifyGoodsKeeperApi: vi.fn(async () => ({})),
  getGoodsKeeperFilesApi: vi.fn(async () => ({
    data: [
      {
        fileId: 501,
        originalName: "receipt.png",
        contentType: "image/png",
        size: 4,
        fileData: "AQIDBA=="
      }
    ]
  }))
}));

vi.mock("@/api/system/user", () => ({
  updateCurrentUserPasswordApi: vi.fn(async () => ({}))
}));

vi.mock("@/api/system/config", () => ({
  getParamEnums: vi.fn(async () => ({
    data: [
      {
        value: "sys.account.captchaOnOff",
        description: "账号自助-验证码开关",
        option: '["true","false"]',
        defaultValue: "false",
        isAllowChange: true,
        remark: "是否开启验证码功能"
      }
    ]
  })),
  saveSystemConfig: vi.fn(async () => ({}))
}));

const VDialogStub = defineComponent({
  name: "VDialog",
  props: ["modelValue", "title", "loading"],
  emits: ["confirm", "cancel", "opened", "update:modelValue"],
  setup(props, { slots, emit }) {
    onMounted(() => {
      if (props.modelValue) {
        emit("opened");
      }
    });
    return () =>
      h("div", { class: "v-dialog-stub" }, [
        slots.default?.(),
        h(
          "button",
          {
            class: "dialog-confirm-btn",
            onClick: () => emit("confirm")
          },
          "confirm"
        )
      ]);
  }
});

const ElFormStub = defineComponent({
  name: "ElForm",
  setup(_, { slots, expose }) {
    expose({
      validate: (cb?: (valid: boolean) => unknown) => {
        if (cb) {
          return cb(true);
        }
        return Promise.resolve(true);
      },
      clearValidate: vi.fn(),
      resetFields: vi.fn()
    });
    return () => h("form", slots.default?.());
  }
});

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h("div", slots.default?.());
  }
});

describe("FortuneBoot-Ui v1.8.2-freeze contract compatibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rolesState.roles = [];
    vi.mocked(getToken).mockReturnValue(null);
    if (!globalThis.URL.createObjectURL) {
      globalThis.URL.createObjectURL = vi.fn(() => "blob:mock-url");
    } else {
      vi.spyOn(globalThis.URL, "createObjectURL").mockReturnValue(
        "blob:mock-url"
      );
    }
    if (!globalThis.URL.revokeObjectURL) {
      globalThis.URL.revokeObjectURL = vi.fn();
    }
  });

  it("evaluates super-admin and group Owner/Actor permissions accurately", () => {
    expect(hasSuperAdminPermission()).toBe(false);

    vi.mocked(getToken).mockReturnValue({
      token: "t",
      currentUser: {
        userInfo: {},
        roleKey: "common",
        permissions: ["*:*:*"]
      }
    } as any);
    expect(hasSuperAdminPermission()).toBe(true);

    expect(isGroupOwnerRole(1)).toBe(true);
    expect(isGroupOwnerRole("1")).toBe(true);
    expect(isGroupOwnerRole(2)).toBe(false);
    expect(isGroupOwnerRole(3)).toBe(false);

    expect(canGroupActorRole(1)).toBe(true);
    expect(canGroupActorRole("2")).toBe(true);
    expect(canGroupActorRole(3)).toBe(false);
    expect(canGroupActorRole("3")).toBe(false);
  });

  it("submits non-null allowRegister and normalized numeric status string on POST /system/role", async () => {
    const wrapper = mount(RoleFormModal, {
      props: {
        type: "add",
        modelValue: true,
        menuOptions: []
      },
      global: {
        stubs: {
          VDialog: VDialogStub,
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElInput: PassthroughStub,
          ElInputNumber: PassthroughStub,
          ElRadioGroup: PassthroughStub,
          ElRadio: PassthroughStub,
          ElSwitch: PassthroughStub,
          ElTree: PassthroughStub
        }
      }
    });
    await flushPromises();
    (wrapper.vm as any).formData.roleName = "家庭协作者";
    (wrapper.vm as any).formData.roleKey = "family_actor";
    await wrapper.find(".dialog-confirm-btn").trigger("click");
    await flushPromises();

    expect(addRoleApi).toHaveBeenCalledTimes(1);
    expect(addRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({
        roleName: "家庭协作者",
        roleKey: "family_actor",
        allowRegister: false,
        status: "1"
      })
    );
  });

  it("sends captcha fields and RSA-encrypted password on POST /register and resets loading on failure", async () => {
    const wrapper = mount(RegisterForm, {
      props: {
        currentPage: 3,
        isCaptchaOn: true,
        passwordRsaSupported: true
      },
      global: {
        stubs: {
          Motion: PassthroughStub,
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElInput: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElImage: PassthroughStub,
          ElCheckbox: PassthroughStub,
          ElButton: defineComponent({
            setup(_, { slots, attrs }) {
              return () => h("button", attrs, slots.default?.());
            }
          })
        }
      }
    });
    await flushPromises();
    expect(getCaptchaCode).toHaveBeenCalledTimes(1);

    const vm = wrapper.vm as any;
    vm.checked = true;
    vm.ruleForm.username = "alice";
    vm.ruleForm.nickname = "Alice";
    vm.ruleForm.roleId = 2;
    vm.ruleForm.password = "Abcd1234!";
    vm.ruleForm.captchaCode = "8392";

    vi.mocked(register).mockRejectedValueOnce(new Error("验证码错误"));
    await vm.onUpdate(vm.ruleFormRef);
    await flushPromises();
    expect(vm.loading).toBe(false);
    expect(getCaptchaCode).toHaveBeenCalledTimes(2);

    await vm.onUpdate(vm.ruleFormRef);
    await flushPromises();
    expect(register).toHaveBeenLastCalledWith({
      username: "alice",
      nickname: "Alice",
      roleId: 2,
      password: "RSA(Abcd1234!)",
      rsaEncrypted: true,
      captchaCode: "8392",
      captchaCodeKey: "cap-key-1"
    });
    expect(vm.ruleForm.password).toBe("Abcd1234!");
  });

  it("rehydrates existing GoodsKeeper files before PUT /fortune/goods/keeper/modify", async () => {
    const wrapper = mount(GoodsKeeperForm, {
      props: {
        type: "modify",
        modelValue: true,
        groupId: 1,
        bookId: 10,
        row: {
          goodsKeeperId: 77,
          bookId: 10,
          goodsName: "MacBook Pro",
          categoryId: 3,
          price: 14999,
          purchaseDate: "2026-01-10",
          status: 1,
          useByTimes: false
        }
      },
      global: {
        stubs: {
          VDialog: VDialogStub,
          ReCol: PassthroughStub,
          IconifyIconOnline: PassthroughStub,
          ElForm: ElFormStub,
          ElRow: PassthroughStub,
          ElFormItem: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElInput: PassthroughStub,
          ElInputNumber: PassthroughStub,
          ElDatePicker: PassthroughStub,
          ElTreeSelect: true,
          ElSwitch: PassthroughStub,
          ElUpload: PassthroughStub,
          ElIcon: PassthroughStub
        }
      }
    });
    await flushPromises();
    expect(getGoodsKeeperFilesApi).toHaveBeenCalledWith(10, 77);

    await wrapper.find(".dialog-confirm-btn").trigger("click");
    await flushPromises();

    expect(modifyGoodsKeeperApi).toHaveBeenCalledTimes(1);
    const submittedFormData = vi.mocked(modifyGoodsKeeperApi).mock
      .calls[0][0] as FormData;
    const files = submittedFormData.getAll("files");
    expect(files).toHaveLength(1);
    expect((files[0] as File).name).toBe("receipt.png");
  });

  it("encrypts passwords with RSA and triggers logOut after PUT /system/user/profile/password", async () => {
    const wrapper = mount(ResetPwd, {
      global: {
        stubs: {
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElInput: PassthroughStub,
          ElButton: defineComponent({
            setup(_, { slots, attrs }) {
              return () => h("button", attrs, slots.default?.());
            }
          })
        }
      }
    });
    const vm = wrapper.vm as any;
    vm.user.oldPassword = "OldPassword1!";
    vm.user.newPassword = "NewPassword2@";
    vm.user.confirmPassword = "NewPassword2@";

    await vm.submit();
    await flushPromises();

    expect(updateCurrentUserPasswordApi).toHaveBeenCalledWith({
      oldPassword: "RSA(OldPassword1!)",
      newPassword: "RSA(NewPassword2@)",
      rsaEncrypted: true
    });
    expect(logOutMock).toHaveBeenCalledTimes(1);
  });

  it("preserves builtin ConfigKeyEnum JSON array options and boolean isAllowChange on POST /system/config/addSystemConfig", async () => {
    const wrapper = mount(AddConfigForm, {
      props: {
        modelValue: true
      },
      global: {
        stubs: {
          ElDialog: defineComponent({
            setup(_, { slots }) {
              return () => h("div", [slots.default?.(), slots.footer?.()]);
            }
          }),
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElInput: PassthroughStub,
          ElButton: defineComponent({
            setup(_, { slots, attrs }) {
              return () => h("button", attrs, slots.default?.());
            }
          })
        }
      }
    });
    const vm = wrapper.vm as any;
    vm.form.type = "builtin";
    await vm.onTypeChange();
    await flushPromises();

    vm.form.configName = "账号自助-验证码开关";
    await flushPromises();

    expect(vm.form.isAllowChange).toBe("true");
    await vm.handleSubmit();
    await flushPromises();

    expect(saveSystemConfig).toHaveBeenCalledWith({
      configName: "账号自助-验证码开关",
      configKey: "sys.account.captchaOnOff",
      configValue: "false",
      isAllowChange: true,
      configOptions: '["true","false"]',
      remark: "是否开启验证码功能"
    });
  });

  it("aligns external link menu path with MenuModel.checkExternalLink and normalizes backend external routes for Vue Router 4", () => {
    const menuPayload: any = {
      id: 0,
      parentId: 0,
      menuName: "官方文档",
      routerName: "docs.fortuneboot.com",
      path: "",
      isButton: false,
      menuType: 4,
      status: 1,
      meta: { rank: 1 }
    };
    transferToStandardRouterData(menuPayload, []);
    expect(menuPayload.routerName).toBe("http://docs.fortuneboot.com");
    expect(menuPayload.path).toBe("http://docs.fortuneboot.com");

    const normalized = normalizeBackendRoutes([
      {
        name: "https://www.fortuneboot.com",
        path: "https://www.fortuneboot.com",
        meta: { id: "1", title: "官网" }
      },
      {
        name: "http://docs.fortuneboot.com",
        path: "/external",
        meta: { id: "2", title: "文档" }
      }
    ] as any)!;

    expect(normalized[0].path.startsWith("/external/")).toBe(true);
    expect(normalized[0].name).toBe("https://www.fortuneboot.com");
    expect(normalized[1].path.startsWith("/external/")).toBe(true);
    expect(normalized[1].name).toBe("http://docs.fortuneboot.com");
    expect(normalized[0].path).not.toBe(normalized[1].path);

    const iframePayload: any = {
      id: 0,
      parentId: 0,
      menuName: "监控面板",
      routerName: "",
      path: "",
      isButton: false,
      menuType: 3,
      status: 1,
      meta: { frameSrc: "grafana.fortuneboot.com", rank: 2 }
    };
    transferToStandardRouterData(iframePayload, []);
    expect(iframePayload.meta.frameSrc).toBe("http://grafana.fortuneboot.com");

    const dottedNormalRoute = normalizeBackendRoutes([
      {
        name: "sys.user",
        path: "/system/user/index",
        meta: { id: "3", title: "用户管理" }
      }
    ] as any)!;
    expect(dottedNormalRoute[0].path).toBe("/system/user/index");
    expect(dottedNormalRoute[0].name).toBe("sys.user");
  });

  it("sends PUT /system/role/{roleId}/status payload on role status toggle", async () => {
    const actualRoleApi =
      await vi.importActual<typeof import("@/api/system/role")>(
        "@/api/system/role"
      );
    const requestSpy = vi
      .spyOn(http, "request")
      .mockResolvedValueOnce({ code: 0 } as any);
    await actualRoleApi.updateRoleStatusApi(2, 0);
    expect(requestSpy).toHaveBeenCalledWith("put", "/system/role/2/status", {
      data: { status: 0 }
    });
    requestSpy.mockRestore();
  });

  it("treats numeric ConfigDTO.isAllowChange=0 as readonly and 1 as editable in edit-config-form", () => {
    const readonlyWrapper = mount(EditConfigForm, {
      props: {
        formInline: {
          configId: "1",
          configName: "内置锁死配置",
          configKey: "sys.locked",
          configValue: "true",
          configOptions: ["true", "false"],
          isAllowChange: 0
        }
      },
      global: {
        stubs: {
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElInput: PassthroughStub
        }
      }
    });
    expect((readonlyWrapper.vm as any).isValueReadonly).toBe(true);

    const editableWrapper = mount(EditConfigForm, {
      props: {
        formInline: {
          configId: "2",
          configName: "可改配置",
          configKey: "sys.editable",
          configValue: "false",
          configOptions: ["true", "false"],
          isAllowChange: 1
        }
      },
      global: {
        stubs: {
          ElForm: ElFormStub,
          ElFormItem: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElInput: PassthroughStub
        }
      }
    });
    expect((editableWrapper.vm as any).isValueReadonly).toBe(false);
  });

  it("resolves empty, relative, and absolute avatar URLs without producing /prod-apiundefined", () => {
    const fallback = resolveAvatarUrl(undefined);
    expect(fallback).toBeTruthy();
    expect(fallback.includes("undefined")).toBe(false);
    expect(resolveAvatarUrl("")).toBe(fallback);
    expect(resolveAvatarUrl("https://cdn.example.com/a.png")).toBe(
      "https://cdn.example.com/a.png"
    );
    expect(resolveAvatarUrl("data:image/png;base64,AAA=")).toBe(
      "data:image/png;base64,AAA="
    );
    expect(resolveAvatarUrl("/profile/avatar/u1.png")).toContain(
      "/profile/avatar/u1.png"
    );
  });
});
