import { describe, it, expect } from 'vitest';
import { routeMessage, formatChannelResponse, getQuickStatus } from '../../channels/message-router.js';

describe('Channel Message Router', () => {
  it('should route 분류 → records-classifier', () => {
    const result = routeMessage({
      platform: 'telegram',
      userId: 'test',
      text: '기록물 분류해줘',
      timestamp: new Date().toISOString(),
    });
    expect(result.skill).toBe('records-classifier');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('should route 법률 → legal-advisor', () => {
    const result = routeMessage({
      platform: 'discord',
      userId: 'test',
      text: '공공기록물법 질문',
      timestamp: new Date().toISOString(),
    });
    expect(result.skill).toBe('legal-advisor');
  });

  it('should route 보존 → retention-scheduler', () => {
    const result = routeMessage({
      platform: 'webhook',
      userId: 'test',
      text: '보존기간 만료 확인',
      timestamp: new Date().toISOString(),
    });
    expect(result.skill).toBe('retention-scheduler');
  });

  it('should route 평가 → training-evaluator', () => {
    const result = routeMessage({
      platform: 'telegram',
      userId: 'test',
      text: '교육 평가 분석',
      timestamp: new Date().toISOString(),
    });
    expect(result.skill).toBe('training-evaluator');
  });

  it('should return null skill for unrecognized input', () => {
    const result = routeMessage({
      platform: 'telegram',
      userId: 'test',
      text: '안녕하세요',
      timestamp: new Date().toISOString(),
    });
    expect(result.skill).toBeNull();
  });
});

describe('Format Response', () => {
  it('should format classifier result', () => {
    const text = formatChannelResponse('records-classifier', {
      success: true,
      data: {
        classification: '일반문서',
        retentionPeriod: '10년',
        confidence: 0.94,
        keywords: ['교육', '보고서'],
      },
    });
    expect(text).toContain('분류 완료');
    expect(text).toContain('일반문서');
  });

  it('should format error gracefully', () => {
    const text = formatChannelResponse('unknown-skill', {
      success: false,
      error: 'test error',
    });
    expect(text).toContain('처리 실패');
  });
});

describe('Quick Status', () => {
  it('should return status string with 19 skills', () => {
    const status = getQuickStatus();
    expect(status).toContain('19종 활성');
    expect(status).toContain('4 팀');
    expect(status).toContain('분류');
    expect(status).toContain('법률');
  });
});
