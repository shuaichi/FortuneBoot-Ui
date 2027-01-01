<div align="center">

# 🌟 FortuneBoot-Ui（好记 Web 工作台）v1.9.3

**基于 Vue 3.5 + Vite 8 + Tailwind CSS 4 构建的现代化高精度个人与家庭财务管理前端工程**

<p align="center">
  <img src="https://img.shields.io/badge/Release-v1.9.3-16a34a.svg" alt="Release v1.9.3">
  <img src="https://img.shields.io/badge/Vue-3.5%2B-42b883.svg" alt="Vue 3.5+">
  <img src="https://img.shields.io/badge/Vite-8.0%2B-646CFF.svg" alt="Vite 8.0+">
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6.svg" alt="TypeScript 6.0">
  <img src="https://img.shields.io/badge/Element%20Plus-2.13-409EFF.svg" alt="Element Plus 2.13">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4.2-38B2AC.svg" alt="Tailwind CSS 4.2">
  <img src="https://img.shields.io/badge/License-MIT-3b82f6.svg" alt="MIT License">
  <img src="https://img.shields.io/badge/Author-%E5%BC%9B%E7%A5%9E%E9%99%8D%E4%B8%B4-ff69b4.svg" alt="Author">
  <img src="https://img.shields.io/badge/Copyright-@shuaichi-%23ff3f59.svg" alt="Copyright">
</p>

[在线体验](https://demo.fortuneboot.com/) · [官方网站](https://www.fortuneboot.com/) · [后端源码](https://github.com/shuaichi/FortuneBoot-Server) · [移动端 App 下载](https://www.fortuneboot.com/archives/hao-ji-appxia-zai) · [保姆级部署教程](https://github.com/shuaichi/FortuneBoot-Deploy) · [提交 Issue](https://github.com/shuaichi/FortuneBoot-Ui/issues)

> 演示环境账号密码：`admin` / `admin123`

</div>

---

## 📖 项目简介

**FortuneBoot-Ui** 是开源自托管财务记账平台 **FortuneBoot（好记）** 的官方 Web 前端工作台。工程基于 [vue-pure-admin](https://github.com/pure-admin/vue-pure-admin) 深度精简与财务领域定制，全面升级至 **Vue 3.5 + Vite 8（Rolldown 构建内核）+ TypeScript 6 + Tailwind CSS v4** 技术底座。

针对个人与家庭真实理财场景，本项目在交互流畅度之外，重点强化了**金融十进制零误差运算、关联退款会计红字冲销、多级分类/标签向上卷算与逐级下钻报表、跨币种动态符号格式化、幂等乐观锁表单防护、以及纯客户端高清家庭财富分享海报 / A4 矢量分页 PDF 渲染引擎**。

---

## ✨ v1.9.3 前端核心亮点

- 🧧 **关联原支出账单的退款红字冲销引擎（v1.9.3 新增）**：
  - 账单管理页全面支持筛选与展示「退款（code=13）」类型标签，可退支出单在操作列与详情抽屉一键发起关联退款（支持 1 笔支出分 N 次部分退款、跨账户退入微信/支付宝零钱、真实到账时间记录与「全额退回」快捷填充）；
  - 原支出单实时展示「部分退款 / 已全额退款」状态徽标，详情抽屉支持原支出单与多笔关联子退款单双向一键互跳，并严格按会计红字冲销抵扣净支出（绝不虚增总收入）。
- 📊 **报表中心分类/标签一级根节点汇总与逐级平滑下钻（v1.9.3 新增）**：
  - 收支报表分类与标签图表默认将二级、三级子项净金额向上卷算汇总至「一级根分类 / 一级根标签」；
  - 点击任意含子项的饼图扇区或排行明细行即可原地平滑下钻（`一级 -> 二级 -> 三级`），顶部可点击面包屑（`全部一级 / <父分类名>`）一键回退，父节点自身直记流水自动归为「`<父分类名>（本级直记）`」确保子项加总 100% 守恒，并提供「分级下钻 / 末级平铺」切换开关与跨期退货负净额 `max(0, netAmount)` 安全占比保护。
- ⚡ **次世代极速工具链**：全面驱动于 **Vite 8.0** 与 **Vue 3.5**，兼顾毫秒级 HMR 热更新与生产包分包按需加载（Gzip 核心包体轻巧高效）。
- 🧮 **金融级十进制精度与多币种感知**：全链路通过 `Decimal.js` 封装高精度加减乘除与分摊校验，彻底杜绝 JS 浮点数精度漂移；动态适配 ISO-4217 全球币种符号格式化，并严格遵循仅 `CNY` 展示人民币大写金额（`壹贰叁...`）的金融规范。
- 🖼️ **纯客户端双引擎家庭财富分享工作台（v1.9.0 新增）**：
  - **零服务端渲染负担**：完全基于浏览器原生高分 Canvas 2D 与 `@page A4` 矢量打印引擎实现，100% 保护后端 GraalVM Native 极简镜像。
  - **双分享视图 × 三套美学皮肤 × 三档隐私脱敏**：支持「家庭定存全景总览」与「单张存单精致凭证」自由切换；内置「流金岁月（香槟暖金）」「私享黑金（翡翠暗金）」「瑞雪丰年（喜庆朱砂红）」三套高定皮肤（导出 PDF 时黑金主题自动智能映射为高对比省墨白底黑金框版本）；支持完整展示、隐藏本金仅晒收益、比例遮罩三档脱敏与微信防压缩折叠控制。
  - **一键直发微信与多页不截断 PDF**：支持 3x Retina 高清 PNG 下载、一键写入系统剪贴板直接 `Ctrl/Cmd + V` 粘贴至微信聊天框，以及表头自动跨页重复、单行绝不劈裂的标准 A4 矢量 PDF 导出。
- 🏦 **固定存款（存单）全生命周期工作台（v1.9.0 新增）**：集成 4 维资产概览卡、7 天临期醒目提醒条、「新购划转 vs 历史存量初始化补录（含既往已结利息防重入账）」双模式建单弹窗、三大计息基准实时试算、到期一键本金/本息转存、分级安全编辑、提前支取利息差额冲销预览，以及账户页 `AccountType=5` 只读托管总账专属视图与派生账单字段级角色锁定。
- 🧾 **单据工作台 V2 与无状态归物成本联动**：完整承载报销单 / 债权单 / 债务单状态流转、分录核销、乐观锁并发冲突保护与历史单据对账；支持普通收支账单直接关联在役归物，实时透视物品「购买原价 + 关联净投入 = 全周期累计持有成本」及关联流水抽屉，并对已售出归物提供防双计智能引导。
- 🔐 **企业级安全传输与动态 RBAC**：登录、注册与改密全链路支持与服务端动态协商的 **RSA 公钥加密传输**；对接后端菜单树与按钮级权限指令（`v-auth`），严格区分家庭分组管理员、编辑者与只读访客视图。
- 🧪 **自动化契约与组件单测守护**：内置 **Vitest 4 + Vue Test Utils** 自动化测试矩阵，覆盖关联退款红字冲销、报表多级汇总下钻、单据 V2 契约、定存计息与脱敏规则、归物关联防双计及前后端冻结接口兼容性。

---

## 🛠️ 前端技术栈清单

| 技术组件                                                | 职责说明                                                   | 版本      |
| :------------------------------------------------------ | :--------------------------------------------------------- | :-------- |
| **[Vue 3](https://vuejs.org/)**                         | 渐进式响应式前端框架（Composition API + `<script setup>`） | `^3.5.34` |
| **[Vite 8](https://vite.dev/)**                         | 新一代极速前端构建与开发服务器                             | `^8.0.10` |
| **[TypeScript](https://www.typescriptlang.org/)**       | 全量静态类型约束与接口契约校验                             | `^6.0.3`  |
| **[Element Plus](https://element-plus.org/)**           | Vue 3 中后台企业级组件库                                   | `^2.13.7` |
| **[Tailwind CSS v4](https://tailwindcss.com/)**         | 原子化样式引擎与暗黑模式适配                               | `^4.2.4`  |
| **[Pinia](https://pinia.vuejs.org/)**                   | 模块化响应式状态管理（用户、账本上下文、权限、多标签）     | `^3.0.4`  |
| **[Vue Router](https://router.vuejs.org/)**             | 路由管理与后端动态菜单路由守卫                             | `^5.0.6`  |
| **[ECharts 6](https://echarts.apache.org/)**            | 净资产趋势、收支日历热力图、分类/资产玫瑰图可视化          | `^6.0.0`  |
| **[Decimal.js](https://mikemcl.github.io/decimal.js/)** | 金融级十进制精确算术运算                                   | `^10.6.0` |
| **[JSEncrypt](https://github.com/travist/jsencrypt)**   | 口令传输 RSA 公钥加密                                      | `^3.5.4`  |
| **[ExcelJS](https://github.com/exceljs/exceljs)**       | 纯前端表格解析与导出辅助                                   | `^4.4.0`  |
| **[Vitest](https://vitest.dev/)**                       | 单元测试与组件契约回归测试框架                             | `^4.1.11` |

---

## 🧱 工程目录结构

```text
FortuneBoot-Ui
├── build/                        # Vite 插件链、打包分包策略与压缩配置
├── mock/                         # 本地独立联调 Mock 数据源
├── public/                       # 静态公共资源与平台配置 serverConfig.json
├── src/
│   ├── api/                      # 强类型 REST API 契约层
│   │   ├── common/               # 登录、注册、系统公开配置 (/getConfig)、接口版本
│   │   ├── fortune/              # 账单（含关联退款）、账户、账本、分类、固定存款 (deposit)、单据 V2、归物、周期记账、报表
│   │   └── system/               # 用户、角色、菜单、系统参数、通知、审计日志、监控
│   ├── assets/                   # 矢量图标与品牌插画资源
│   ├── components/               # 全局复用高阶组件（表格工具栏、图标选择器、弹窗、图表容器等）
│   ├── directives/               # 自定义指令（v-auth 权限码校验、防抖节流、自适应尺寸）
│   ├── layout/                   # 响应式导航框架（侧栏、顶栏、多页签、暗黑模式切换）
│   ├── router/                   # 静态基础路由与后端动态菜单树解析器
│   ├── store/                    # Pinia Store 模块
│   ├── style/                    # Tailwind CSS v4 入口、主题变量与全局排版样式
│   ├── utils/                    # 通用工具库（Axios 拦截器、decimal.ts 金融运算、currency.ts 多币种与大写金额、RSA 加密）
│   └── views/
│       ├── fortune/              # 财务核心业务工作台
│       │   ├── account/          # 多类型账户管理 + 固定存款托管总账只读视图
│       │   ├── bill/             # 账单流水检索、关联退款红字冲销、双向互跳抽屉、批量导入导出、多分类记账弹窗
│       │   ├── book/             # 多账本与默认账户配置
│       │   ├── category/         # 收支树形分类管理
│       │   ├── currency/         # 全球币种与实时汇率管理
│       │   ├── deposit/          # 固定存款（存单）全生命周期工作台 & 家庭财富分享海报/A4 PDF 双引擎弹窗
│       │   ├── finance-order/    # 单据管理工作台 V2（报销单 / 债权单 / 债务单 / 历史单据核对）
│       │   ├── goods-keeper/     # 归物资产全周期持有成本与关联账单明细弹窗
│       │   ├── group/            # 家庭/团队分组与成员邀请授权
│       │   ├── member/           # 家庭成员维度管理
│       │   ├── payee/            # 交易对象（商户 / 发卡银行）管理
│       │   ├── recurring-bill/   # Cron 周期自动记账规则与执行日志
│       │   ├── recycle-bin/      # 多实体统一安全回收站
│       │   ├── report/           # 多级分类/标签汇总下钻引擎与基础图表组件
│       │   ├── statistics/       # 收支趋势、收支日历、分类/标签逐级下钻、成员/资产负债全景报表
│       │   └── tag/              # 树形标签管理
│       ├── system/               # 系统治理与运维监控页面
│       ├── login/                # 登录与公开注册页
│       └── welcome/              # 首页财务总览看板与快捷记账入口
├── tests/                        # Vitest 自动化契约与组件测试套件（v193 / deposit / finance-order / goods-keeper / compat）
├── .env.development              # 开发环境配置
├── .env.production               # 生产环境配置
├── package.json                  # 依赖声明与工程脚本（v1.9.3）
└── vite.config.ts                # Vite 8 构建、路径别名与开发反向代理配置
```

---

## 🚀 本地开发与构建指南

### 1. 环境准备

- **Node.js**：`^20.19.0` 或 `>=22.13.0`（推荐 **Node.js 22 LTS**）
- **包管理器**：**pnpm `>=9`**（工程启用 `preinstall: npx only-allow pnpm` 锁定依赖树一致性）

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

### 2. 安装依赖与本地联调

```bash
git clone https://github.com/shuaichi/FortuneBoot-Ui.git
cd FortuneBoot-Ui
pnpm install
```

默认开发代理位于 `vite.config.ts` 与 `.env.development`，会将 `/dev-api` 请求转发至本地后端 `http://127.0.0.1:8080`（若本地启动的是开启了 `8443` 自签 TLS 的后端容器，可将代理目标指向 `https://127.0.0.1:8443` 并设置 `secure: false`）：

```bash
pnpm dev
```

### 3. 质量门禁与单元测试

```bash
# 运行全量 Vitest 单元与组件契约测试
npx vitest run

# 运行 TypeScript 类型检查
pnpm typecheck

# 代码格式与规范检查（ESLint + Prettier + Stylelint）
pnpm lint
```

### 4. 生产环境打包与独立 Nginx 部署

```bash
pnpm build
```

构建产物输出至 `dist/` 目录：

- **一体化托管（官方 Docker 默认方式）**：在 `FortuneBoot-Server` 多阶段构建中，`dist/` 会直接打入 Spring Boot 静态资源目录，由单个原生二进制同时提供 Web 页面与 API 服务，零跨域、无需额外 Nginx。
- **前后端分离 Nginx 托管**：将 `dist/` 部署至 Nginx 静态目录，并将 `/prod-api/` 反向代理至后端服务即可：

```nginx
server {
    listen 80;
    server_name fortune.example.com;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /prod-api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 💡 财务前端研发核心规范

1. **严禁裸浮点数算术**：涉及金额汇总、分类分摊、退款剩余上限、多级分类/标签向上卷算、存单利息试算、归物成本与差额核对时，**严禁直接使用 JavaScript 原生 `+ - * /`**，必须统一调用 `Decimal.js` / `@/utils/decimal`。
2. **多币种格式化与中文大写边界**：展示金额时请优先传入实体/账本对应的 `currencyCode` 调用 `formatCurrency(value, currencyCode)`；中文大写金额转换 `toChineseCurrency()` **仅允许在 `currencyCode === 'CNY'` 时渲染**，外币场景自动隐藏大写提示，避免出现“美元显示人民币圆角分”的业务语义错误。
3. **写操作幂等保护**：对接单据 V2（`/fortune/finance/order/v2/**`）、固定存款核销/续存/提前支取及关联退款写接口（`POST /fortune/bill/refund`）时，务必在单次打开弹窗生命周期内维护稳定的 UUID `requestId`，防止弱网双击产生重复流水。
4. **Git 提交规范**：工程启用 Husky + lint-staged + commitlint，提交信息需遵循 Conventional Commits（例如 `feat(bill): ...`、`fix(report): ...`，标题长度不超过 108 字符）。

---

## 🤝 社区交流与开源许可

欢迎提交 Issue 反馈体验建议，或发起 PR 一起打磨最好用的开源家庭财务工作台！

- **官方 QQ 交流群**：[![加入QQ群](https://img.shields.io/badge/QQ%E7%BE%A4-1009576058-2563eb.svg)](https://qm.qq.com/q/M2zyt7vxyG)
- **Bug 与需求反馈**：[FortuneBoot-Ui Issues](https://github.com/shuaichi/FortuneBoot-Ui/issues)
- **开源协议**：基于 [MIT License](LICENSE) 开源，个人与商业使用均免费开放；如基于本项目二次开发并重新开源分发，烦请保留版权声明并与作者联系登记开源生态记录。喜欢本项目欢迎点亮右上角 **Star ⭐️**！
