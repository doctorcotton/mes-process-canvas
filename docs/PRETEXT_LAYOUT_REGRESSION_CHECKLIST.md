# Pretext 双阶段布局回归清单

## 目标

验证 `pretext 预估 + React Flow 实测收敛` 在常见文本场景下的稳定性，确保无明显布局回归。

## 基线指标

- 首轮后重排次数（iterationCount）
- 间距校验不合格边数量（invalidEdges）
- 最大间距误差（maxError）
- 触发固定兜底节点数（fallbackCount）

建议在浏览器控制台开启：

- `localStorage.setItem('debug_layout', 'true')`
- `localStorage.setItem('debug_layout_estimate', 'true')`

## 回归场景

1. **中文长文本**
- 子步骤 `label`、`ingredients` 使用长中文句子（超过 2 行）。
- 预期：首帧不明显跳跃，重排次数不升高。

2. **英文长词/无空格串**
- 例如设备编码或参数值使用超长英文串。
- 预期：节点高度可收敛，边距误差在容差内。

3. **CJK + emoji 混排**
- 文本包含中文、英文、数字和 emoji（如 `🚀`、`🧪`）。
- 预期：节点不会异常裁剪，重排可稳定结束。

4. **展开/折叠切换**
- 同一工艺段在 `processSummaryNode` 与 `subStepNode` 之间切换。
- 预期：无节点丢失，布局可在有限迭代内收敛。

5. **多入边节点**
- 构造 3+ 入边节点（影响节点宽度分档）。
- 预期：预估宽度与最终布局一致性提升，减少首轮位移。

## 通过标准

- `invalidEdges` 和 `maxError` 不高于改造前基线。
- 大多数场景下 `estimatedNodes > 0` 且 `fallbackCount = 0`。
- 无无限重排；迭代次数不超过现有上限。
