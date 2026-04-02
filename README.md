# MES 工序画布

[![React](https://img.shields.io/badge/React-18-blue)](https://reactjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.2-blue)](https://www.typescriptlang.org/) [![Vite](https://img.shields.io/badge/Vite-5.0-646CFF)](https://vitejs.dev/) [![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC)](https://tailwindcss.com/) [![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

一个专为饮料生产行业设计的**可视化工艺流程编辑器**。它集成了结构化数据编辑、智能流程图生成、设备调度优化和**多人实时协作**功能，帮助企业高效管理配方工艺，提升研发和生产效率。

> **核心特性**：自研工艺段识别布局算法 | SQLite 驱动的动态字段配置 | 实时 WebSocket 协作 | 设备调度甘特图

## ✨ 核心亮点

- 🎯 **双视图实时联动**：表格数据与流程图实时双向同步，所见即所得。
- 🧠 **自研智能布局**：摒弃传统 Dagre 布局，采用专为工艺流程设计的**DFS 工艺段识别 + 分段布局算法**，自动识别串行/并行逻辑，生成美观、规范的流程图。
- 🔧 **动态字段配置**：基于 SQLite 数据库驱动的字段系统，支持 Text, Number, Select, Array, Object 等多种类型，**无需修改代码即可动态扩展表单**。
- 🏭 **全工艺覆盖**：支持溶解、调配、UHT杀菌、无菌灌装等 15+ 种专业工艺类型，并针对不同工艺提供定制化参数面板。
- 📊 **智能设备调度**：自动计算设备占用时间线，生成生产排程甘特图，支持研发/生产双视图切换。
- 🤝 **多人实时协作**：基于 WebSocket 的多人在线协同，具备细粒度的编辑锁机制和心跳检测，防止数据冲突。
- 🎨 **现代化 UI**：基于 Shadcn/UI + Tailwind CSS 构建，提供流畅的交互体验和专业的视觉呈现。

## 🚀 功能特性

### 1. 核心编辑器
- **可视化编排**：支持拖拽、连接、增加/删除节点，直观管理工艺路径。
- **结构化数据**：表格视图支持高效的数据录入，内联编辑与实时验证。
- **智能连线**：自动处理节点间的连接关系，支持设置投料顺序（序列号）。
- **循环检测**：自动检测并阻止可能导致死锁的循环依赖配置。
- **导入导出**：支持完整配方数据的 JSON 导入导出，便于与 MES/ERP 系统集成。

### 2. 智能布局系统
- **工艺段识别**：自动分析工艺拓扑结构，区分并行处理段和串行流转段。
- **美学规范**：固定连线长度（120px），统一车道宽度，视觉整洁统一。
- **智能对齐**：汇聚点基于子树规模加权居中，避免交叉错乱。
- **调试模式**：内置布局调试工具，可视化显示连线误差和布局参数，便于算法调优。

### 3. 配置与扩展
- **工艺类型管理**：可视化配置子步骤模板和工艺段默认序列。
- **动态字段定义**：通过 UI 配置字段属性（验证规则、默认值、条件显示），配置即生效。
- **设备资源池**：可配置工厂设备资源，支持针对不同产线的资源定义。

### 4. 生产调度
- **甘特图视图**：可视化展示设备占用情况，支持缩放和时间轴调整。
- **冲突预警**：自动检测设备冲突，标红显示超时任务（>50分钟）。
- **多视图切换**：支持“研发视图”（通用资源）和“生产视图”（实际产线）的一键切换。

### 5. 企业级协作
- **编辑锁机制**：申请/释放编辑权限，防止多人同时修改同一配方。
- **状态感知**：实时显示在线用户列表及其 IP 信息。
- **演示模式**：提供只读的演示模式，用于培训或展示，不影响生产数据。
- **自动保存**：编辑状态下自动定时保存，确保数据安全。

## 🛠 技术栈

### 前端 (Frontend)
- **框架**：[React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **构建工具**：[Vite](https://vitejs.dev/)
- **可视化**：[React Flow](https://reactflow.dev/) (流程图), [Dnd Kit](https://dndkit.com/) (拖拽)
- **状态管理**：[Zustand](https://github.com/pmndrs/zustand)
- **样式库**：[Tailwind CSS](https://tailwindcss.com/) + [Shadcn/UI](https://ui.shadcn.com/)
- **通信**：Socket.IO Client

### 后端 (Backend)
- **运行时**：[Node.js](https://nodejs.org/)
- **框架**：[Express](https://expressjs.com/)
- **数据库**：[SQLite](https://www.sqlite.org/) (轻量级、无需配置)
- **通信**：Socket.IO (WebSocket Server)

## 🏁 快速开始

### 环境要求
- Node.js 18+
- npm 或 yarn

### 1. 安装依赖

```bash
# 安装前端依赖
npm install

# 安装后端依赖
cd server
npm install
```

### 2. 启动开发环境

你需要同时启动后端服务器（用于数据存储和协作）和前端应用。仅运行 `npm run dev` 只会启动前端，访问 `/api` 会出现代理连接失败，属正常现象。

**推荐（一条命令同时起前后端）：**
```bash
# 在项目根目录（会先等后端写出端口文件再启动 Vite）
npm install
npm run dev:all
```

**或分两个终端：**
```bash
# 终端 1：后端（默认 3001；若被占用会自动顺延到 3002…，并写入 server/.dev-backend-port）
cd server
npm install
npm run dev
```

```bash
# 终端 2：前端（默认 http://127.0.0.1:5173，与 localhost 等价）
npm run dev
```

若后端因端口占用已顺延，且你是**先起前端、后起后端**，请**重启一次**根目录的 `npm run dev`，以便 Vite 重新读取 `server/.dev-backend-port`。也可设置环境变量 `VITE_API_PORT` 强制指定代理端口。

需要局域网访问前端时：`VITE_HOST=0.0.0.0 npm run dev`（或 `dev:all` 前同样设置）。

### 3. 构建生产版本

```bash
# 构建前端
npm run build

# 构建后端
cd server
npm run build
npm start
```

### 4. 远程访问 (可选)
如果需要远程访问本地开发环境，可以使用内置的 ngrok 脚本：

```bash
./ngrok-start.sh
```

## 📂 项目结构

```
mes-process-canvas/
├── src/
│   ├── components/     # React 组件 (Editor, Graph, Config, etc.)
│   ├── hooks/          # Custom Hooks (UseSocketSync, Layout, etc.)
│   ├── store/          # Zustand Stores (Recipe, Collab, FieldConfig)
│   ├── services/       # 业务逻辑服务 (Scheduler, API wrappers)
│   ├── types/          # TypeScript 类型定义
│   └── utils/          # 工具函数
├── server/
│   ├── src/            # 后端源码
│   └── recipe.db       # SQLite 数据库文件 (自动生成)
├── docs/               # 详细文档目录
│   ├── AUTO_LAYOUT_ALGORITHM.md # 自研布局算法详细文档
│   └── RECIPE-ALGORITHM-GUIDE.md # 配方生图算法技术导航
├── AI-GUIDE.md         # AI 助手技术导航文档
└── README.md           # 项目说明文档
```

## 📖 使用文档

更详细的技术细节和开发指南，请参阅以下文档：

- **[AI-GUIDE.md](./AI-GUIDE.md)**: 面向开发者的详细技术导航和架构说明。
- **[AUTO_LAYOUT_ALGORITHM.md](./docs/AUTO_LAYOUT_ALGORITHM.md)**: 深入了解自研的工艺流布局算法原理。
- **[RECIPE-ALGORITHM-GUIDE.md](./docs/RECIPE-ALGORITHM-GUIDE.md)**: 配方生图算法的核心设计与数据模型。

## 📄 许可证

MIT License
