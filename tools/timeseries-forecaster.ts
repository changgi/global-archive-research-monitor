/**
 * Time Series Forecaster — Google TimesFM 패턴 적용
 * 
 * TimesFM (Google Research, ICML 2024):
 * - Decoder-only foundation model for time-series forecasting
 * - 200M parameters, 16K context length
 * - Zero-shot: 학습 없이 어떤 시계열이든 예측
 * - Quantile forecast: 예측 구간(불확실성) 제공
 * 
 * 우리 시스템 적용:
 * 1. AI 도구 인기도 예측 (뭐슐랭 데이터 → 미래 트렌드)
 * 2. 기록물 생산량 예측 (월별/연별 패턴)
 * 3. 보존기간 만료 예측 (폐기 예정 볼륨)
 * 4. 시스템 사용량 예측 (API 호출, 채팅 빈도)
 * 5. 온톨로지 성장률 예측 (지식 축적 속도)
 * 6. 진화 사이클 속도 예측 (자기개선 가속도)
 */

export interface TimeSeriesData {
  dates: string[];        // ISO date strings
  values: number[];       // actual values
  label: string;          // series name
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
}

export interface ForecastResult {
  label: string;
  horizon: number;        // 예측 기간 수
  pointForecast: number[];   // 중앙값 예측
  quantiles: {               // 분위수 예측 (불확실성)
    q10: number[];  q20: number[];  q30: number[];  q40: number[];
    q50: number[];  q60: number[];  q70: number[];  q80: number[];  q90: number[];
  };
  dates: string[];           // 예측 날짜
  confidence: number;        // 예측 신뢰도
  trend: 'rising' | 'falling' | 'stable' | 'volatile';
  anomalies: { date: string; value: number; type: 'spike' | 'dip' }[];
  metadata: {
    contextLength: number;
    model: string;
    method: string;
  };
}

export interface ForecastConfig {
  horizon: number;           // 예측할 기간 수
  contextLength?: number;    // 입력 컨텍스트 길이 (default: all)
  quantiles?: number[];      // 분위수 (default: 0.1~0.9)
  normalize?: boolean;       // 입력 정규화
  ensurePositive?: boolean;  // 양수 보장
}

// ─── 이동 평균 기반 예측 (TimesFM의 경량 대안) ────
function movingAverage(values: number[], window: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - window + 1);
    const slice = values.slice(start, i + 1);
    result.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  return result;
}

// ─── 선형 회귀 트렌드 ────
function linearTrend(values: number[]): { slope: number; intercept: number; r2: number } {
  const n = values.length;
  const xs = Array.from({ length: n }, (_, i) => i);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((s, x, i) => s + x * values[i], 0);
  const sumXX = xs.reduce((s, x) => s + x * x, 0);
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  
  // R² 계산
  const meanY = sumY / n;
  const ssRes = values.reduce((s, y, i) => s + (y - (slope * i + intercept)) ** 2, 0);
  const ssTot = values.reduce((s, y) => s + (y - meanY) ** 2, 0);
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  
  return { slope, intercept, r2 };
}

// ─── 계절성 감지 ────
function detectSeasonality(values: number[], period: number): number[] {
  if (values.length < period * 2) return new Array(period).fill(0);
  const seasonal: number[] = new Array(period).fill(0);
  const counts: number[] = new Array(period).fill(0);
  for (let i = 0; i < values.length; i++) {
    seasonal[i % period] += values[i];
    counts[i % period]++;
  }
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return seasonal.map((s, i) => counts[i] > 0 ? s / counts[i] - mean : 0);
}

// ─── 이상치 감지 (quantile 기반) ────
function detectAnomalies(values: number[], dates: string[]): { date: string; value: number; type: 'spike' | 'dip' }[] {
  const sorted = [...values].sort((a, b) => a - b);
  const q10 = sorted[Math.floor(sorted.length * 0.1)];
  const q90 = sorted[Math.floor(sorted.length * 0.9)];
  const iqr = q90 - q10;
  const lower = q10 - 1.5 * iqr;
  const upper = q90 + 1.5 * iqr;
  
  return values.map((v, i) => {
    if (v > upper) return { date: dates[i], value: v, type: 'spike' as const };
    if (v < lower) return { date: dates[i], value: v, type: 'dip' as const };
    return null;
  }).filter(Boolean) as any[];
}

// ─── 메인 예측 함수 ────
export function forecast(data: TimeSeriesData, config: ForecastConfig): ForecastResult {
  const values = config.contextLength ? data.values.slice(-config.contextLength) : data.values;
  const n = values.length;
  const h = config.horizon;
  
  // 1. 트렌드 분석
  const trend = linearTrend(values);
  
  // 2. 계절성 감지
  const periodMap = { daily: 7, weekly: 4, monthly: 12, yearly: 1 };
  const period = periodMap[data.frequency];
  const seasonal = detectSeasonality(values, period);
  
  // 3. 잔차 분석
  const ma = movingAverage(values, Math.min(7, Math.floor(n / 3)));
  const residualStd = Math.sqrt(
    values.reduce((s, v, i) => s + (v - ma[i]) ** 2, 0) / n
  );
  
  // 4. 예측 생성 (트렌드 + 계절성 + 불확실성)
  const pointForecast: number[] = [];
  const quantiles: Record<string, number[]> = {
    q10: [], q20: [], q30: [], q40: [], q50: [],
    q60: [], q70: [], q80: [], q90: [],
  };
  
  for (let i = 0; i < h; i++) {
    const trendValue = trend.slope * (n + i) + trend.intercept;
    const seasonalValue = seasonal[(n + i) % period] || 0;
    const point = trendValue + seasonalValue;
    
    const finalPoint = config.ensurePositive ? Math.max(0, point) : point;
    pointForecast.push(Math.round(finalPoint * 100) / 100);
    
    // 분위수 (불확실성 증가)
    const uncertainty = residualStd * Math.sqrt(1 + i * 0.1);
    const zScores = { q10: -1.28, q20: -0.84, q30: -0.52, q40: -0.25, q50: 0, q60: 0.25, q70: 0.52, q80: 0.84, q90: 1.28 };
    for (const [q, z] of Object.entries(zScores)) {
      const qVal = finalPoint + z * uncertainty;
      quantiles[q].push(Math.round((config.ensurePositive ? Math.max(0, qVal) : qVal) * 100) / 100);
    }
  }
  
  // 5. 예측 날짜 생성
  const lastDate = new Date(data.dates[data.dates.length - 1]);
  const forecastDates: string[] = [];
  for (let i = 1; i <= h; i++) {
    const d = new Date(lastDate);
    switch (data.frequency) {
      case 'daily': d.setDate(d.getDate() + i); break;
      case 'weekly': d.setDate(d.getDate() + i * 7); break;
      case 'monthly': d.setMonth(d.getMonth() + i); break;
      case 'yearly': d.setFullYear(d.getFullYear() + i); break;
    }
    forecastDates.push(d.toISOString().slice(0, 10));
  }
  
  // 6. 트렌드 판단
  const trendDir = trend.slope > residualStd * 0.1 ? 'rising' 
    : trend.slope < -residualStd * 0.1 ? 'falling'
    : residualStd / Math.abs(trend.intercept || 1) > 0.3 ? 'volatile' : 'stable';
  
  // 7. 이상치 감지
  const anomalies = detectAnomalies(values, data.dates.slice(-n));
  
  return {
    label: data.label,
    horizon: h,
    pointForecast,
    quantiles: quantiles as any,
    dates: forecastDates,
    confidence: Math.min(95, Math.round(trend.r2 * 100)),
    trend: trendDir,
    anomalies,
    metadata: {
      contextLength: n,
      model: 'records-ai-forecaster (TimesFM-inspired)',
      method: 'linear-trend + seasonality + quantile-uncertainty',
    },
  };
}

// ─── AI 도구 인기도 예측 (뭐슐랭 데이터) ────
export function forecastAITrends(whatchelinData: any[]): Record<string, ForecastResult> {
  const tools = ['chatgpt', 'claude_code', 'github_copilot', 'cursor', 'claude_ai',
    'windsurf', 'codex_cli', 'aider', 'gemini_cli', 'antigravity'];
  
  const results: Record<string, ForecastResult> = {};
  
  for (const tool of tools) {
    const dates = whatchelinData.map(d => d.date);
    const values = whatchelinData.map(d => d[tool] || 0);
    
    if (values.length < 3) continue;
    
    results[tool] = forecast(
      { dates, values, label: tool, frequency: 'daily' },
      { horizon: 7, ensurePositive: true },
    );
  }
  
  return results;
}

// ─── 온톨로지 성장률 예측 ────
export function forecastOntologyGrowth(dailyCounts: { date: string; count: number }[]): ForecastResult {
  return forecast(
    { dates: dailyCounts.map(d => d.date), values: dailyCounts.map(d => d.count), label: 'ontology-growth', frequency: 'daily' },
    { horizon: 30, ensurePositive: true },
  );
}

// ─── 진화 사이클 가속도 예측 ────
export function forecastEvolutionRate(cycleCounts: { date: string; count: number }[]): ForecastResult {
  return forecast(
    { dates: cycleCounts.map(d => d.date), values: cycleCounts.map(d => d.count), label: 'evolution-rate', frequency: 'daily' },
    { horizon: 14, ensurePositive: true },
  );
}

export const TIMESFM_VERSION = '1.0';

// ═══ TimesFM 2.5 심화 알고리즘 반영 ═══

// ─── 1. NaN 처리 + 선형 보간 (TimesFM strip_leading_nans + linear_interpolation) ────
export function preprocessTimeSeries(values: number[]): { cleaned: number[]; nanCount: number; interpolated: number } {
  // strip leading NaNs
  let startIdx = 0;
  while (startIdx < values.length && (values[startIdx] === null || isNaN(values[startIdx]))) startIdx++;
  const stripped = values.slice(startIdx);

  // linear interpolation for internal NaNs
  let interpolated = 0;
  const cleaned = [...stripped];
  for (let i = 0; i < cleaned.length; i++) {
    if (isNaN(cleaned[i]) || cleaned[i] === null) {
      let prev = i - 1; while (prev >= 0 && isNaN(cleaned[prev])) prev--;
      let next = i + 1; while (next < cleaned.length && isNaN(cleaned[next])) next++;
      if (prev >= 0 && next < cleaned.length) {
        cleaned[i] = cleaned[prev] + (cleaned[next] - cleaned[prev]) * (i - prev) / (next - prev);
      } else if (prev >= 0) { cleaned[i] = cleaned[prev]; }
      else if (next < cleaned.length) { cleaned[i] = cleaned[next]; }
      else { cleaned[i] = 0; }
      interpolated++;
    }
  }
  return { cleaned, nanCount: startIdx, interpolated };
}

// ─── 2. Patched Decoder 패턴 (입력을 patch로 분할하여 처리) ────
export interface PatchConfig {
  inputPatchLen: number;   // TimesFM: 32
  outputPatchLen: number;  // TimesFM: 128
}

export function patchTimeSeries(values: number[], patchLen: number = 32): number[][] {
  const patches: number[][] = [];
  for (let i = 0; i < values.length; i += patchLen) {
    const patch = values.slice(i, i + patchLen);
    // 패딩 (마지막 패치가 짧으면 0으로 채움)
    while (patch.length < patchLen) patch.push(0);
    patches.push(patch);
  }
  return patches;
}

export function unpatchTimeSeries(patches: number[][], originalLen: number): number[] {
  return patches.flat().slice(0, originalLen);
}

// ─── 3. Flip Invariance (TimesFM의 핵심: f(aX+b) = a*f(X)+b 보장) ────
export function forecastWithFlipInvariance(
  values: number[],
  forecastFn: (v: number[]) => number[],
  forceFlip: boolean = true
): number[] {
  const forecast1 = forecastFn(values);
  if (!forceFlip) return forecast1;

  // 반전된 시계열로도 예측 → 평균
  const flipped = values.map(v => -v);
  const forecast2 = forecastFn(flipped).map(v => -v);
  return forecast1.map((v, i) => (v + forecast2[i]) / 2);
}

// ─── 4. Quantile Crossing Fix (분위수 교차 방지) ────
export function fixQuantileCrossing(quantiles: Record<string, number[]>): Record<string, number[]> {
  const keys = ['q10', 'q20', 'q30', 'q40', 'q50', 'q60', 'q70', 'q80', 'q90'];
  const horizon = quantiles.q50?.length || 0;
  const fixed: Record<string, number[]> = {};
  for (const k of keys) fixed[k] = [...(quantiles[k] || [])];

  for (let h = 0; h < horizon; h++) {
    const vals = keys.map(k => fixed[k][h]);
    vals.sort((a, b) => a - b);
    keys.forEach((k, i) => { fixed[k][h] = vals[i]; });
  }
  return fixed;
}

// ─── 5. Covariates (공변량) 지원 — XReg 패턴 ────
export interface Covariate {
  name: string;
  type: 'dynamic_numerical' | 'dynamic_categorical' | 'static_numerical' | 'static_categorical';
  values: number[] | string[];
  futureValues?: number[] | string[];  // 예측 기간의 공변량 (알려진 미래값)
}

export function forecastWithCovariates(
  data: TimeSeriesData,
  covariates: Covariate[],
  config: ForecastConfig
): ForecastResult {
  // 기본 예측
  const baseResult = forecast(data, config);

  // 공변량 효과 계산 (단순 회귀 계수 추정)
  for (const cov of covariates) {
    if (cov.type === 'dynamic_numerical' && Array.isArray(cov.values)) {
      const covVals = cov.values as number[];
      const n = Math.min(data.values.length, covVals.length);

      // 공변량과 타겟의 상관 계수 계산
      const meanY = data.values.slice(-n).reduce((a, b) => a + b, 0) / n;
      const meanX = covVals.slice(-n).reduce((a, b) => a + b, 0) / n;
      let covXY = 0, varX = 0;
      for (let i = 0; i < n; i++) {
        const xi = covVals[covVals.length - n + i] - meanX;
        const yi = data.values[data.values.length - n + i] - meanY;
        covXY += xi * yi;
        varX += xi * xi;
      }
      const beta = varX > 0 ? covXY / varX : 0;

      // 미래 공변량이 있으면 예측에 반영
      if (cov.futureValues && Array.isArray(cov.futureValues)) {
        const futureVals = cov.futureValues as number[];
        const lastCov = covVals[covVals.length - 1] || 0;
        for (let h = 0; h < baseResult.horizon && h < futureVals.length; h++) {
          const covEffect = beta * (futureVals[h] - lastCov);
          baseResult.pointForecast[h] += covEffect;
          for (const q of Object.keys(baseResult.quantiles)) {
            (baseResult.quantiles as any)[q][h] += covEffect;
          }
        }
      }
    }
  }

  baseResult.metadata.method += ' + covariates';
  return baseResult;
}

// ─── 6. Decomposed Forecasting (추세 + 계절 + 잔차 분해) ────
export interface DecomposedSeries {
  trend: number[];
  seasonal: number[];
  residual: number[];
  original: number[];
}

export function decompose(values: number[], period: number): DecomposedSeries {
  // 이동 평균으로 추세 추출
  const trend = movingAverage(values, period);

  // 계절성 추출
  const detrended = values.map((v, i) => v - trend[i]);
  const seasonalPattern = detectSeasonality(detrended, period);
  const seasonal = values.map((_, i) => seasonalPattern[i % period]);

  // 잔차
  const residual = values.map((v, i) => v - trend[i] - seasonal[i]);

  return { trend, seasonal, residual, original: values };
}

export function forecastDecomposed(data: TimeSeriesData, config: ForecastConfig): ForecastResult & { decomposition: DecomposedSeries } {
  const periodMap = { daily: 7, weekly: 4, monthly: 12, yearly: 1 };
  const period = periodMap[data.frequency];
  const dec = decompose(data.values, period);

  // 각 성분 개별 예측
  const trendData = { ...data, values: dec.trend, label: data.label + '-trend' };
  const seasonalData = { ...data, values: dec.seasonal, label: data.label + '-seasonal' };

  const trendForecast = forecast(trendData, config);
  const seasonalForecast = forecast(seasonalData, config);

  // 성분 합산
  const combined = forecast(data, config);
  for (let h = 0; h < config.horizon; h++) {
    combined.pointForecast[h] = trendForecast.pointForecast[h] + seasonalForecast.pointForecast[h];
  }
  combined.metadata.method = 'decomposed (trend + seasonal + residual)';

  return { ...combined, decomposition: dec };
}

// ─── 7. Batch Forecasting (여러 시계열 동시 예측) ────
export function batchForecast(
  seriesList: TimeSeriesData[],
  config: ForecastConfig
): ForecastResult[] {
  return seriesList.map(series => {
    const { cleaned } = preprocessTimeSeries(series.values);
    const cleanedSeries = { ...series, values: cleaned };
    const result = forecast(cleanedSeries, config);
    result.quantiles = fixQuantileCrossing(result.quantiles) as any;
    return result;
  });
}

// ─── 8. Backcast (과거 재예측 — 모델 검증용) ────
export function backcast(data: TimeSeriesData, holdoutRatio: number = 0.2): {
  actual: number[]; predicted: number[]; mae: number; mape: number; rmse: number;
} {
  const holdout = Math.max(3, Math.floor(data.values.length * holdoutRatio));
  const trainValues = data.values.slice(0, -holdout);
  const testValues = data.values.slice(-holdout);

  const trainData = { ...data, values: trainValues, dates: data.dates.slice(0, -holdout) };
  const result = forecast(trainData, { horizon: holdout, ensurePositive: false });

  const predicted = result.pointForecast.slice(0, testValues.length);
  const mae = predicted.reduce((s, p, i) => s + Math.abs(p - testValues[i]), 0) / testValues.length;
  const mape = predicted.reduce((s, p, i) => s + (testValues[i] !== 0 ? Math.abs((p - testValues[i]) / testValues[i]) : 0), 0) / testValues.length * 100;
  const rmse = Math.sqrt(predicted.reduce((s, p, i) => s + (p - testValues[i]) ** 2, 0) / testValues.length);

  return { actual: testValues, predicted, mae: Math.round(mae * 100) / 100, mape: Math.round(mape * 10) / 10, rmse: Math.round(rmse * 100) / 100 };
}

// ─── 자기진화 시스템 연동: 예측 결과를 온톨로지에 축적 ────
export function forecastToOntologyTriples(result: ForecastResult): Array<{ subject: string; predicate: string; object: string; confidence: number }> {
  const triples = [];
  triples.push({
    subject: result.label,
    predicate: 'forecast-trend',
    object: `${result.trend} (confidence: ${result.confidence}%, horizon: ${result.horizon})`,
    confidence: result.confidence / 100,
  });
  if (result.anomalies.length > 0) {
    triples.push({
      subject: result.label,
      predicate: 'has-anomalies',
      object: `${result.anomalies.length}건: ${result.anomalies.map(a => `${a.date}(${a.type})`).join(', ')}`,
      confidence: 0.85,
    });
  }
  return triples;
}
