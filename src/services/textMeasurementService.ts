import { layout, prepare, setLocale } from '@chenglou/pretext';
import { FlowNode, SubStep } from '@/types/recipe';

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

const getSubStepParamSummary = (subStep: SubStep): string[] => {
  const lines: string[] = [];
  const params = subStep.params as Record<string, unknown> | string;

  if (typeof params === 'string') {
    if (params.trim()) {
      lines.push(`参数: ${params.trim()}`);
    }
    return lines;
  }

  Object.entries(params).forEach(([key, value]) => {
    if (key === 'processType' || value === null || value === undefined) {
      return;
    }
    lines.push(`${key}: ${normalizeText(value)}`);
  });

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
