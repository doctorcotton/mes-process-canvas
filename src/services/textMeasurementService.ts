import { layout, prepare, setLocale } from '@chenglou/pretext';
import { FlowNode, ProcessType, SubStep } from '@/types/recipe';
import { PROCESS_TYPE_FIELDS, type SubStepFieldConfig } from '@/types/processTypeConfig';

const DEFAULT_NODE_HEIGHT = 120;
const DEFAULT_NODE_WIDTH = 200;

const PROCESS_SUMMARY_MIN_HEIGHT = 78;
const SUBSTEP_MIN_HEIGHT = 132;

const BODY_HORIZONTAL_PADDING = 24;
const BODY_VERTICAL_PADDING = 16;
const HEADER_VERTICAL_PADDING = 16;

const TITLE_FONT = '700 14px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const BODY_FONT = '400 12px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const TITLE_LINE_HEIGHT = 20;
const BODY_LINE_HEIGHT = 16;

const PREPARE_CACHE = new Map<string, ReturnType<typeof prepare>>();
const MAX_PREPARE_CACHE_SIZE = 600;

let localeInitialized = false;

const getTieredWidth = (inputCount: number): number => {
  if (inputCount <= 2) return 200;
  if (inputCount <= 4) return 280;
  return 360;
};

const normalizeText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
};

const prepareCached = (text: string, font: string) => {
  const key = `${font}|${text}`;
  const cached = PREPARE_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const prepared = prepare(text, font, { whiteSpace: 'normal' });
  PREPARE_CACHE.set(key, prepared);

  if (PREPARE_CACHE.size > MAX_PREPARE_CACHE_SIZE) {
    const firstKey = PREPARE_CACHE.keys().next().value;
    if (firstKey) {
      PREPARE_CACHE.delete(firstKey);
    }
  }

  return prepared;
};

const estimateTextHeight = (text: string, font: string, maxWidth: number, lineHeight: number): number => {
  const normalized = text.trim();
  if (!normalized) return 0;

  const prepared = prepareCached(normalized, font);
  return layout(prepared, Math.max(maxWidth, 1), lineHeight).height;
};

/** 与 ProcessNodeData 联合一致：子步骤 params 上挂载嵌套 *Params 对象的属性名 */
const SUBSTEP_PARAM_GROUP_KEY: Partial<Record<ProcessType, string>> = {
  [ProcessType.DISSOLUTION]: 'dissolutionParams',
  [ProcessType.COMPOUNDING]: 'compoundingParams',
  [ProcessType.FILTRATION]: 'filtrationParams',
  [ProcessType.TRANSFER]: 'transferParams',
  [ProcessType.FLAVOR_ADDITION]: 'flavorAdditionParams',
  [ProcessType.EXTRACTION]: 'extractionParams',
  [ProcessType.CENTRIFUGE]: 'centrifugeParams',
  [ProcessType.COOLING]: 'coolingParams',
  [ProcessType.HOLDING]: 'holdingParams',
  [ProcessType.MEMBRANE_FILTRATION]: 'membraneFiltrationParams',
  [ProcessType.UHT]: 'uhtParams',
  [ProcessType.FILLING]: 'fillingParams',
  [ProcessType.MAGNETIC_ABSORPTION]: 'magneticAbsorptionParams',
  [ProcessType.ASEPTIC_TANK]: 'asepticTankParams',
};

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

const formatConditionValueForEstimate = (value: { value: number; unit: string; condition?: string }): string => {
  const conditionMap: Record<string, string> = {
    '>=': '≥',
    '<=': '≤',
    '>': '>',
    '<': '<',
    '=': '=',
  };
  const condition = value.condition ? (conditionMap[value.condition] || value.condition) : '';
  return `${condition}${value.value}${value.unit}`;
};

/** 无字段配置时的通用压缩展示，避免整块 JSON 当一行 */
const formatParamValueHeuristic = (value: unknown, unitHint?: string): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return normalizeText(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '无';
    return value
      .map(item => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          const o = item as Record<string, unknown>;
          return String(o.name ?? o.label ?? JSON.stringify(item));
        }
        return normalizeText(item);
      })
      .join(', ');
  }
  if (!isPlainObject(value)) return normalizeText(value);

  const o = value as Record<string, unknown>;
  if (
    typeof o.value === 'number'
    && typeof o.unit === 'string'
    && o.condition != null
    && o.condition !== ''
  ) {
    return formatConditionValueForEstimate(o as { value: number; unit: string; condition?: string });
  }
  if (typeof o.value === 'number' && typeof o.unit === 'string') {
    const u = o.unit ?? unitHint ?? '';
    return `${o.value}${u}`;
  }
  if ('min' in value || 'max' in value) {
    const min = (value as { min?: number }).min;
    const max = (value as { max?: number }).max;
    const unit = (value as { unit?: string }).unit ?? unitHint ?? '';
    if (min !== undefined && max !== undefined) return `${min}-${max}${unit}`;
    if (min !== undefined) return `≥${min}${unit}`;
    if (max !== undefined) return `≤${max}${unit}`;
  }
  return JSON.stringify(value);
};

const formatParamValueForEstimate = (config: SubStepFieldConfig, value: unknown): string => {
  if (value === null || value === undefined) return '';

  if (config.inputType === 'select' && config.options) {
    const opt = config.options.find(o => o.value === value);
    const raw = opt ? opt.label : String(value);
    return normalizeText(raw);
  }
  if (config.inputType === 'conditionValue') {
    return formatConditionValueForEstimate(value as { value: number; unit: string; condition?: string });
  }
  if (config.inputType === 'range' || config.inputType === 'waterRatio') {
    const v = value as { min?: number; max?: number; unit?: string };
    let s = '';
    if (v.min !== undefined && v.max !== undefined) s = `${v.min}-${v.max}`;
    else if (v.min !== undefined) s = `≥${v.min}`;
    else if (v.max !== undefined) s = `≤${v.max}`;
    if (config.unit) s += config.unit;
    else if (v.unit) s += v.unit;
    return s;
  }
  if (config.inputType === 'number' || config.inputType === 'text') {
    if (isPlainObject(value) && 'value' in value) {
      const vo = value as { value: unknown; unit?: string };
      let s = String(vo.value);
      if (vo.unit) s += vo.unit;
      else if (config.unit) s += config.unit;
      return s;
    }
    const base = normalizeText(value);
    if (config.unit && typeof value === 'number') return `${base}${config.unit}`;
    return base;
  }
  return formatParamValueHeuristic(value, config.unit);
};

const resolveNestedParamBag = (subStep: SubStep): Record<string, unknown> | null => {
  const params = subStep.params as Record<string, unknown>;

  const groupKey = SUBSTEP_PARAM_GROUP_KEY[subStep.processType];
  if (groupKey) {
    const bag = params[groupKey];
    if (isPlainObject(bag)) return bag;
  }

  const paramEntries = Object.entries(params).filter(
    ([k, v]) =>
      k !== 'processType'
      && k.endsWith('Params')
      && isPlainObject(v),
  );
  if (paramEntries.length === 1) {
    return paramEntries[0][1] as Record<string, unknown>;
  }
  return null;
};

/** 无嵌套 bag 时：只输出顶层标量；对象则展开一层，避免整对象 stringify */
const linesFromTopLevelParams = (params: Record<string, unknown>): string[] => {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (key === 'processType' || value === null || value === undefined) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      lines.push(`${key}: ${normalizeText(value)}`);
      continue;
    }
    if (isPlainObject(value)) {
      for (const [innerKey, innerVal] of Object.entries(value)) {
        if (innerVal === null || innerVal === undefined) continue;
        lines.push(`${innerKey}: ${formatParamValueHeuristic(innerVal)}`);
      }
    }
  }
  return lines;
};

const getSubStepParamSummary = (subStep: SubStep): string[] => {
  const lines: string[] = [];

  if (subStep.processType === ProcessType.OTHER) {
    const raw = subStep.params as { params?: string };
    if (typeof raw.params === 'string' && raw.params.trim()) {
      lines.push(`参数: ${raw.params.trim()}`);
    }
    return lines.slice(0, 8);
  }

  const params = subStep.params as Record<string, unknown>;
  const bag = resolveNestedParamBag(subStep);
  const fieldConfigs = PROCESS_TYPE_FIELDS[subStep.processType];

  if (bag && fieldConfigs?.length) {
    for (const config of fieldConfigs) {
      const value = bag[config.key];
      if (value === null || value === undefined) continue;
      const display = formatParamValueForEstimate(config, value);
      if (!display) continue;
      lines.push(`${config.label}: ${display}`);
    }
  } else if (bag) {
    for (const [key, value] of Object.entries(bag)) {
      if (key === 'processType' || value === null || value === undefined) continue;
      lines.push(`${key}: ${formatParamValueHeuristic(value)}`);
    }
  } else {
    lines.push(...linesFromTopLevelParams(params));
  }

  return lines.slice(0, 8);
};

export interface EstimatedNodeSize {
  width: number;
  height: number;
  usedEstimator: boolean;
}

export function estimateFlowNodeSize(node: FlowNode, inputCount: number): EstimatedNodeSize {
  if (!localeInitialized && typeof navigator !== 'undefined') {
    setLocale(navigator.language || 'zh-CN');
    localeInitialized = true;
  }

  const width = getTieredWidth(inputCount);
  const contentWidth = width - BODY_HORIZONTAL_PADDING;

  if (node.type === 'processSummaryNode') {
    const processName = normalizeText(node.data.processName || node.data.processId || '');
    const subStepCount = normalizeText(node.data.subStepCount ?? '');

    const titleHeight = estimateTextHeight(`P${node.data.displayOrder ?? '?'} ${processName}`, TITLE_FONT, contentWidth, TITLE_LINE_HEIGHT);
    const bodyHeight = estimateTextHeight(`包含步骤: ${subStepCount}个`, BODY_FONT, contentWidth, BODY_LINE_HEIGHT);
    const estimatedHeight = HEADER_VERTICAL_PADDING + BODY_VERTICAL_PADDING + titleHeight + bodyHeight;

    return {
      width,
      height: Math.max(Math.ceil(estimatedHeight), PROCESS_SUMMARY_MIN_HEIGHT),
      usedEstimator: true,
    };
  }

  const subStep = node.data.subStep;
  if (!subStep) {
    return {
      width,
      height: DEFAULT_NODE_HEIGHT,
      usedEstimator: false,
    };
  }

  const title = `P${node.data.displayOrder ?? '?'}-${subStep.order}. ${normalizeText(subStep.label)}`;
  const detailLines = [
    `位置: ${normalizeText(subStep.deviceCode)}`,
    `原料: ${normalizeText(subStep.ingredients)}`,
    ...getSubStepParamSummary(subStep),
  ].filter(Boolean);

  const titleHeight = estimateTextHeight(title, TITLE_FONT, contentWidth, TITLE_LINE_HEIGHT);
  const detailHeight = detailLines.reduce((sum, line) => (
    sum + estimateTextHeight(line, BODY_FONT, contentWidth, BODY_LINE_HEIGHT)
  ), 0);
  const spacingHeight = detailLines.length > 0 ? Math.max(detailLines.length - 1, 0) * 4 : 0;
  const estimatedHeight = HEADER_VERTICAL_PADDING + BODY_VERTICAL_PADDING + titleHeight + detailHeight + spacingHeight;

  return {
    width,
    height: Math.max(Math.ceil(estimatedHeight), SUBSTEP_MIN_HEIGHT),
    usedEstimator: true,
  };
}

export function getDefaultNodeSize(): { width: number; height: number } {
  return { width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT };
}
