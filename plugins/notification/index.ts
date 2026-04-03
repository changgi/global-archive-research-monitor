/**
 * Notification Plugin — Slack/이메일 알림
 *
 * PostToolUse, Notification Hook에서 호출되어
 * 주요 이벤트를 Slack 채널 또는 이메일로 알림 발송
 */

import { hookLogger as log } from '../../src/utils/logger.js';

interface NotificationPayload {
  event: string;
  skillName?: string;
  summary: string;
  details?: string;
  priority?: 'info' | 'warning' | 'critical';
  timestamp?: string;
}

/** Slack Webhook 발송 */
async function sendSlackNotification(payload: NotificationPayload): Promise<boolean> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    log.warn('SLACK_WEBHOOK_URL not configured — skipping Slack notification');
    return false;
  }

  const colorMap = {
    info: '#3b82f6',
    warning: '#f59e0b',
    critical: '#ef4444',
  };

  const slackMessage = {
    attachments: [
      {
        color: colorMap[payload.priority || 'info'],
        title: `📋 Records AI — ${payload.event}`,
        text: payload.summary,
        fields: [
          ...(payload.skillName ? [{ title: '스킬', value: payload.skillName, short: true }] : []),
          { title: '시간', value: payload.timestamp || new Date().toISOString(), short: true },
          ...(payload.details ? [{ title: '상세', value: payload.details, short: false }] : []),
        ],
        footer: 'Records AI Agent Workspace',
        ts: Math.floor(Date.now() / 1000),
      },
    ],
  };

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slackMessage),
    });

    if (!res.ok) throw new Error(`Slack API error: ${res.status}`);
    log.info('Slack notification sent', { event: payload.event });
    return true;
  } catch (err: any) {
    log.error('Slack notification failed', { error: err.message });
    return false;
  }
}

/** 이메일 발송 (SMTP) */
async function sendEmailNotification(payload: NotificationPayload): Promise<boolean> {
  const smtpHost = process.env.SMTP_HOST;
  if (!smtpHost) {
    log.warn('SMTP_HOST not configured — skipping email notification');
    return false;
  }

  // TODO: nodemailer 연동
  log.info('Email notification queued', { event: payload.event });
  return true;
}

/** 메인 알림 디스패처 */
export async function notify(payload: NotificationPayload): Promise<void> {
  const notifyOn = (process.env.NOTIFY_EVENTS || 'retention-scan,auto-classify,legal-advisory').split(',');

  // 이벤트 필터링
  if (!notifyOn.some((e) => payload.event.includes(e))) {
    return;
  }

  await Promise.allSettled([
    sendSlackNotification(payload),
    sendEmailNotification(payload),
  ]);
}

/** PostToolUse Hook에서 호출 */
export async function onPostToolUse(context: {
  toolName: string;
  skillName?: string;
  result: any;
}): Promise<void> {
  if (context.result?.success === false) {
    await notify({
      event: `${context.skillName || context.toolName} 실행 실패`,
      skillName: context.skillName,
      summary: `오류: ${context.result.error || '알 수 없는 오류'}`,
      priority: 'warning',
    });
    return;
  }

  // 성공 시 주요 이벤트만 알림
  if (context.skillName === 'retention-scheduler') {
    const data = context.result?.data;
    if (data?.summary?.transferNeeded > 0 || data?.summary?.disposeNeeded > 0) {
      await notify({
        event: 'retention-scan',
        skillName: context.skillName,
        summary: `보존기간 스캔 완료: 이관 ${data.summary.transferNeeded}건, 폐기 ${data.summary.disposeNeeded}건`,
        priority: data.summary.disposeNeeded > 0 ? 'warning' : 'info',
        details: data.pendingActions?.map((a: any) => `• ${a.recordTitle} (${a.type})`).join('\n'),
      });
    }
  }
}
