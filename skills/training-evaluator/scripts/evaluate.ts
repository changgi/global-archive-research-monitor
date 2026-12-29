/**
 * training-evaluator — 교육과정 평가 분석 스킬
 *
 * 수강생 만족도, 강사 평가, 교육 성과를 분석하여
 * 종합 보고서와 개선안을 생성합니다.
 */

import { skillLogger as log } from '../../../src/utils/logger.js';
import { getDatabase } from '../../../src/services/database.js';
import { nanoid } from 'nanoid';
import type { SkillResult } from '../../../src/types/index.js';

interface SurveyResponse {
  respondentId?: string;
  courseId: string;
  scores: {
    content: number;      // 교육내용 (1-5)
    instructor: number;   // 강사 (1-5)
    facility: number;     // 시설/환경 (1-5)
    operation: number;    // 교육운영 (1-5)
    overall: number;      // 전체 만족도 (1-5)
  };
  comments?: string;
  date?: string;
}

interface InstructorScore {
  instructorName: string;
  courseId: string;
  score: number;        // 평균 점수 (1-5)
  responseCount: number;
}

interface EvaluateInput {
  courseId?: string;
  courseName?: string;
  surveyData?: SurveyResponse[];
  instructorScores?: InstructorScore[];
  analysisType?: 'summary' | 'detailed' | 'comparison';
  /** AI 분석 사용 여부 */
  useAI?: boolean;
}

interface EvaluationResult {
  courseId: string;
  courseName: string;
  respondentCount: number;
  overallScore: number;
  categoryScores: {
    content: { avg: number; min: number; max: number; stdDev: number };
    instructor: { avg: number; min: number; max: number; stdDev: number };
    facility: { avg: number; min: number; max: number; stdDev: number };
    operation: { avg: number; min: number; max: number; stdDev: number };
    overall: { avg: number; min: number; max: number; stdDev: number };
  };
  instructorRanking?: { name: string; score: number; rank: number }[];
  distribution: { score: number; count: number }[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  chartData: {
    categories: { name: string; score: number }[];
    distribution: { label: string; count: number }[];
    trend?: { period: string; score: number }[];
  };
}

/** 통계 계산 헬퍼 */
function calcStats(values: number[]): { avg: number; min: number; max: number; stdDev: number } {
  if (values.length === 0) return { avg: 0, min: 0, max: 0, stdDev: 0 };
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  const stdDev = Math.round(Math.sqrt(variance) * 100) / 100;
  return { avg: Math.round(avg * 100) / 100, min, max, stdDev };
}

/** 메인 실행 함수 */
export async function execute(input: EvaluateInput): Promise<SkillResult<EvaluationResult>> {
  const start = performance.now();

  try {
    log.info('Training evaluation started', { courseId: input.courseId });

    // 설문 데이터가 없으면 샘플 데이터 사용
    const surveyData = input.surveyData || generateSampleData(input.courseId || 'COURSE-001');
    const courseId = input.courseId || 'COURSE-001';
    const courseName = input.courseName || 'AI 기록관리 역량강화 과정';

    // 카테고리별 통계 계산
    const contentScores = surveyData.map(s => s.scores.content);
    const instructorScores = surveyData.map(s => s.scores.instructor);
    const facilityScores = surveyData.map(s => s.scores.facility);
    const operationScores = surveyData.map(s => s.scores.operation);
    const overallScores = surveyData.map(s => s.scores.overall);

    const categoryScores = {
      content: calcStats(contentScores),
      instructor: calcStats(instructorScores),
      facility: calcStats(facilityScores),
      operation: calcStats(operationScores),
      overall: calcStats(overallScores),
    };

    const overallScore = categoryScores.overall.avg;

    // 만족도 분포
    const distribution = [1, 2, 3, 4, 5].map(score => ({
      score,
      count: overallScores.filter(s => Math.round(s) === score).length,
    }));

    // 강사 순위
    let instructorRanking: { name: string; score: number; rank: number }[] | undefined;
    if (input.instructorScores && input.instructorScores.length > 0) {
      instructorRanking = input.instructorScores
        .sort((a, b) => b.score - a.score)
        .map((inst, i) => ({ name: inst.instructorName, score: inst.score, rank: i + 1 }));
    }

    // 강점/약점/개선안 자동 도출
    const categories = [
      { name: '교육내용', score: categoryScores.content.avg },
      { name: '강사', score: categoryScores.instructor.avg },
      { name: '시설/환경', score: categoryScores.facility.avg },
      { name: '교육운영', score: categoryScores.operation.avg },
    ];

    const sorted = [...categories].sort((a, b) => b.score - a.score);
    const strengths = sorted
      .filter(c => c.score >= 4.0)
      .map(c => `${c.name} 만족도가 높습니다 (${c.score}점)`);
    if (strengths.length === 0) strengths.push('전반적으로 양호한 수준입니다.');

    const weaknesses = sorted
      .filter(c => c.score < 3.5)
      .map(c => `${c.name} 영역의 만족도가 낮습니다 (${c.score}점)`);

    const recommendations: string[] = [];
    if (categoryScores.content.avg < 4.0) {
      recommendations.push('교육내용의 실무 관련성을 강화하고, 사례 중심 교육을 확대하세요.');
    }
    if (categoryScores.instructor.avg < 4.0) {
      recommendations.push('강사 피드백을 반영한 교수법 개선 워크숍을 실시하세요.');
    }
    if (categoryScores.facility.avg < 4.0) {
      recommendations.push('교육 시설 및 장비 점검, 온라인 교육 환경 개선을 검토하세요.');
    }
    if (categoryScores.operation.avg < 4.0) {
      recommendations.push('교육 일정, 공지, 사전 안내 등 운영 프로세스를 개선하세요.');
    }
    if (overallScore >= 4.0) {
      recommendations.push('현재 교육 품질을 유지하면서 지속적인 모니터링을 권장합니다.');
    }

    // 차트 데이터
    const chartData = {
      categories: categories.map(c => ({ name: c.name, score: c.score })),
      distribution: distribution.map(d => ({ label: `${d.score}점`, count: d.count })),
    };

    // 활동 로그
    try {
      const db = getDatabase();
      db.logActivity({
        id: nanoid(),
        action: 'training-evaluation',
        userId: 'skill:training-evaluator',
        details: `교육 평가: "${courseName}" — 전체 만족도 ${overallScore}점 (${surveyData.length}명)`,
      });
    } catch { /* DB 접근 실패 시 무시 */ }

    const result: EvaluationResult = {
      courseId,
      courseName,
      respondentCount: surveyData.length,
      overallScore,
      categoryScores,
      instructorRanking,
      distribution,
      strengths,
      weaknesses,
      recommendations,
      chartData,
    };

    log.info('Training evaluation completed', {
      course: courseName,
      respondents: surveyData.length,
      overallScore,
    });

    return {
      success: true,
      data: result,
      executionTime: performance.now() - start,
      skillName: 'training-evaluator',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('Training evaluation failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName: 'training-evaluator',
      timestamp: new Date().toISOString(),
    };
  }
}

/** 샘플 설문 데이터 생성 (데모용) */
function generateSampleData(courseId: string): SurveyResponse[] {
  const count = 25;
  return Array.from({ length: count }, (_, i) => ({
    respondentId: `R-${i + 1}`,
    courseId,
    scores: {
      content: 3.5 + Math.random() * 1.5,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 목업 평가 점수 생성(Math.random) — 보안 난수 아님
      instructor: 3.8 + Math.random() * 1.2,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 목업 평가 점수 생성(Math.random) — 보안 난수 아님
      facility: 3.0 + Math.random() * 1.5,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 목업 평가 점수 생성(Math.random) — 보안 난수 아님
      operation: 3.5 + Math.random() * 1.3,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 목업 평가 점수 생성(Math.random) — 보안 난수 아님
      overall: 3.5 + Math.random() * 1.4,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 목업 평가 점수 생성(Math.random) — 보안 난수 아님
    },
    comments: i % 5 === 0 ? '실무에 도움이 되는 교육이었습니다.' : undefined,
    date: '2026-03-15',
  }));
}
