# 基于现有架构的排程优化方案 (Scheduling Upgrade on Existing Framework)

## 1. 现状分析 (Current State Analysis)

经过代码走查，发现项目中已存在完整的排程框架 `src/services/scheduler.ts`，其核心逻辑已经包含了：
*   **资源池 (Resource Pool)**：通过 `devicePool` 和 `findDeviceByCode` 实现。
*   **任务队列 (Task Queue)**：通过 `allSteps` 和 `mustAfter` 依赖关系构建。
*   **冲突检测**：通过 `getDeviceAvailableTime` 防止设备撞车。

**当前的核心短板**在于 **工时计算 (Duration Calculation)**。
目前代码 (Line 241) 仅是一个占位符：
```typescript
return (step as any).estimatedDuration?.value || 1;
```
这导致甘特图无法反映真实配方参数（如搅拌时间、流速等）。

## 2. 优化方案：工时计算策略 (Duration Extraction Strategy)

我们不需要推翻重来，只需要原地升级 `getStepDuration` 函数。

我们将为不同的 `ProcessType` 实现专门的 **工时解析策略 (Duration Strategies)**。

### 2.1 溶解 (Dissolution)
*   **逻辑**：`搅拌时间` + `加水/投料时间` (可选)
*   **数据源**：
    *   `params.dissolutionParams.stirringTime.value`
    *   *(进阶)* `waterVolume` / `flowRate` (若需计算加水时间)

### 2.2 调配 (Compounding)
*   **逻辑**：`搅拌时间` (主) + `等待时间` (系统已自动计算)
*   **数据源**：
    *   `params.compoundingParams.stirringTime.value`
    *   `params.compoundingParams.feedSteps` 中的 `durationMin`
*   *注意*：`scheduler.ts` 已经有处理等待段 (Wait Segment) 的逻辑，我们只需提供核心的混合时长。

### 2.3 赶料/输送 (Transfer)
*   **逻辑**：`体积` / `流速`
*   **数据源**：
    *   `waterVolume` (如果是水赶料)
    *   `transferParam`
    *   *流速设定*：可在 `devicePool` 中为每个设备定义默认流速 (L/min)，或者在系统配置中设定全局标准流速。

### 2.4 UHT / 杀菌
*   **逻辑**：`杀菌时间` + `预热/冷却缓冲`
*   **数据源**：`params.uhtParams.sterilizationTime`

### 2.5 膜过滤 / 离心
*   **逻辑**：`体积` / `处理能力(Flux/FlowRate)`
*   **数据源**：
    *   `filtrationParams`
    *   需要结合上一道工序的 `Volume` 来计算。

---

## 3. 实现计划 (Action Plan)

### 步骤 1: 增强 `getStepDuration`
在 `src/services/scheduler.ts` 中，废弃简单的 `|| 1` 逻辑，改为 switch-case 分发：

```typescript
function getStepDuration(step: SubStep): number {
    switch (step.processType) {
        case ProcessType.DISSOLUTION:
            return getDissolutionDuration(step.params.dissolutionParams);
        case ProcessType.COMPOUNDING:
            return getCompoundingDuration(step.params.compoundingParams);
        case ProcessType.UHT:
            return getUhtDuration(step.params.uhtParams);
        // ... 其他类型
        default:
            return (step as any).estimatedDuration?.value || 5; // 默认给5分钟让它在图上明显一点
    }
}
```

### 步骤 2: 完善 `SubStep` 数据
目前 `SubStep` 定义中已经包含 `params`，我们只需确保在 `src/types/recipe.ts` 的类型守卫能正确工作，让我们能安全访问参数。

### 步骤 3: 状态 (Status) 的思考
用户提到“完成状态”。目前的 `scheduler.ts` 是 **静态排程 (Static Scheduling)**，即“计划态”。
若要引入“实际执行态”，我们需要：
1.  在 `DeviceOccupancy` 中增加 `actualStartTime`, `actualEndTime`。
2.  引入一个 `executionState` (Pending, Running, Completed, Delayed)。
3.  **甘特图渲染**：
    *   灰色/蓝色：计划条 (Planned)
    *   绿色：实际执行条 (Actual)
    *   红色：延误/冲突 (Alert)

这可以复用现有的 `GanttView`，只需在 `scheduler.ts` 的输出 `timeline` 中注入实时状态即可。

## 4. 结论
我们不需要引入外部的 APS 引擎。你的直觉是对的：**基于当前代码框架，核心缺失点仅仅是“工时解析”这一环。**

只要填补了 `getStepDuration` 的逻辑，整个甘特图就会瞬间变得真实和动态。
