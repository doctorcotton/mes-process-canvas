---
name: scheduling-simulation-doc
overview: 重写/完善 `docs/SCHEDULING_DESIGN.md`：围绕“配方编辑阶段的单批模拟排程”给出清晰框架（任务/依赖/资源/工时模型/输出甘特图），对齐现有实现 `src/services/scheduler.ts` + `src/components/scheduling/GanttView.tsx`，把复杂的真实生产调度内容剔除，重点补齐工时解析策略与可调优指标。
todos:
  - id: realign-md-scope
    content: 重写 `docs/SCHEDULING_DESIGN.md` 的开头：明确“编辑阶段单批模拟”，删除真实MES派工/执行态相关内容。
    status: pending
  - id: map-domain-to-code
    content: 补一节“任务/依赖/资源/输出”映射，引用现有 `SubStep.mustAfter / deviceRequirement / estimatedDuration` 与 `DeviceOccupancy`。
    status: pending
  - id: duration-strategy
    content: 把工时解析策略写成可实施的优先级与每种工艺类型的duration草案（以 `src/types/recipe.ts` 现有字段为准）。
    status: pending
  - id: tuning-metrics
    content: 新增“调优旋钮 & 指标”章节：总工期、瓶颈设备、等待占比、超时任务等，解释它们如何从 `timeline` 计算。
    status: pending
  - id: limitations-next
    content: 写清当前算法的简化点（例如不找空档）与后续增强方向（可选）。
    status: pending
---

# 配方编辑阶段：单批模拟排程/甘特图设计文档

## 目标与定位（必须先写清，避免跑偏到真实MES）

- **定位**：这是“工艺/配方编辑阶段”的**模拟生产编排与调优辅助**。
- **输出**：生成一条**相对时间轴（分钟）**的设备占用时间线 `timeline[]`，供甘特图展示、冲突预警、瓶颈分析。
- **不做（第一期）**：真实派工/工单执行态回写、跨订单资源竞争、班次日历、维护停机等生产系统复杂约束。

## 现有实现盘点（文档要对齐代码现实）

- 排程入口：[`src/services/scheduler.ts`](src/services/scheduler.ts) 的 `calculateSchedule(processes, devicePool, edges)` 与 `calculateScheduleWithContext(processes, context, edges)`
- 甘特图入口：[`src/components/scheduling/GanttView.tsx`](src/components/scheduling/GanttView.tsx)
- 关键数据结构：
  - `SubStep`（包含 `mustAfter / estimatedDuration / deviceRequirement` 等）在 [`src/types/recipe.ts`](src/types/recipe.ts)
  - `DeviceOccupancy / ScheduleResult` 在 [`src/types/scheduling.ts`](src/types/scheduling.ts)

## 如何把“工艺”映射成“模拟排程问题”（你的思考框架）

- **任务(Task)**：`SubStep`
- **依赖(Precedence)**：`SubStep.mustAfter` + 工艺段内 `order` 顺序 +（调配）由 `edges` 推导的上游依赖
- **资源(Resource)**：
  - 指定设备：`step.deviceRequirement.deviceCode`（或兼容旧字段 `step.deviceCode`）
  - 指定设备类型：`step.deviceRequirement.deviceType`，由调度器从设备池里选择“最早可用”设备
- **时间模型(TimeModel)**：`getStepDuration(step)` 返回分钟数；这是让甘特图“像真的”的核心。
- **输出(Output)**：`DeviceOccupancy{deviceCode, stepId, startTime, endTime, duration, segments?}`

## 模拟排程算法（保持简单、可解释、可调优）

- 当前实现属于**拓扑就绪 + 逐步放置**的静态排程：
  - 先补齐隐式依赖（同工艺段内按 `order` 串行；调配段引入上游依赖；同设备跨工艺段串行化）
  - 再循环扫描“依赖满足”的步骤并调度
  - 每个步骤：
    - 分配设备（指定设备/按类型选最早可用）
    - `actualStart = max(earliestStart, deviceAvailableTime)`
    - `end = actualStart + duration`（调配会生成 `wait/mix segments` 并把等待计入占用）

## 甘特图需要哪些字段（从输出到可视化）

- 甘特图按 `deviceCode` 分泳道展示 `DeviceOccupancy` 条形。
- 调配步骤的 `segments`：
  - `wait`（等待上游完成）用灰色
  - `mix/work` 用蓝/红（红=超时或 delayed）
- 文档要明确：这里的 `startTime/endTime` 是**相对分钟**，用于方案对比与瓶颈定位，不表示真实日历时间。

## 最重要的缺口：工时解析策略（Duration Strategies）

- 当前 `getStepDuration` 只取 `estimatedDuration?.value || 1`，导致模拟失真。
- 文档在这一节要给出：
  - **原则**：先“能算出合理分钟数”，再逐步引入更精细的模型。
  - **数据来源优先级**：

1) 显式填写的 `SubStep.estimatedDuration`

2) 从 `step.params`（按 `processType`）推导（例如溶解搅拌时间、调配 feedSteps 中 stir 的 duration）

3) 兜底默认值（让图上可见，但要在 tooltip 标识为估算/兜底）

  - **每种工艺类型的策略草案**：DISSOLUTION / COMPOUNDING / TRANSFER / UHT / 等（以你们现有字段为准）

## “调优旋钮”与评估指标（编辑阶段最有用的部分）

- **可调优旋钮（文档列清楚即可，不必一次全实现）**：
  - 工序持续时间（参数变化 → duration变化）
  - 设备选择（固定设备 vs 设备类型+设备池数量）
  - 依赖结构（串行/并行：通过 `mustAfter` 与 `canParallelWith` 等）
  - 调配等待段（通过上游工序结束时间影响）
- **评估指标**：
  - 总工期 `totalDuration`
  - 瓶颈设备：占用总时长最长的 `deviceCode`
  - 等待占比：segments 中 `wait` 占用比例（衡量串行化/上游拖尾）
  - 超时任务数量（当前 UI 用 `duration > 50` 标红）

## 已知简化与后续可选增强（保持“不过度复杂”）

- 当前 `getDeviceAvailableTime` 只追加到末尾，不找时间缝隙；这对编辑阶段通常够用，但文档需写明限制。
- 若后续需要更真实：再引入“找空档”、更完整关键路径回溯、或多批流水仿真。

## 文档落地方式（对 `docs/SCHEDULING_DESIGN.md` 的改写策略）

- 保留你现有文档里“复用现有架构、核心补齐工时”的主线。
- 删除/弱化：真实执行状态、派工、实际回写、产线日历等生产系统内容。
- 增补：
  - 以“编辑阶段模拟”为标题和边界
  - 用一张小的 mermaid 数据流图表达：`processes+edges+deviceContext -> scheduler -> timeline -> gantt`
  - 明确“调优旋钮/指标”章节（让文档更像工具设计说明，而不是调度系统设计）。
```mermaid
flowchart LR
  recipe[RecipeProcessesAndEdges] --> ctx[DeviceContextRecipeOrProduction]
  ctx --> engine[calculateScheduleWithContext]
  recipe --> engine
  engine --> timeline[ScheduleResult.timeline]
  timeline --> gantt[GanttView]
  timeline --> metrics[MetricsBottleneckWaitMakespan]
```