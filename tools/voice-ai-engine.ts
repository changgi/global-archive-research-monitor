/**
 * Voice AI Engine — Microsoft VibeVoice + Silence-Cutter 패턴 적용
 *
 * VibeVoice: 60분 음성을 한 번에 처리 → Who(화자) + When(시간) + What(내용)
 * Silence-Cutter: Qwen3-ASR + Silero VAD → 로컬 음성인식 (한/영/일/중)
 *
 * 기록관리 적용:
 * 1. 교육 녹음 → 자동 기록물 생성 (교육평가에 활용)
 * 2. 회의 녹음 → 회의록 자동 생성 (기안문 연동)
 * 3. 구술 기록 → 역사 기록물 생성 (독립운동 증언 등)
 * 4. 보이스 명령 → 채팅 대체 (음성으로 기록물 검색)
 */

export interface VoiceTranscript {
  segments: {
    speaker: string;      // Who
    startTime: number;    // When (초)
    endTime: number;
    text: string;         // What
    confidence: number;
    language: string;
  }[];
  duration: number;       // 전체 길이 (초)
  speakerCount: number;
  languages: string[];
  hotwords?: string[];    // 사용자 지정 핫워드
}

export interface VoiceToRecordConfig {
  audioSource: string;     // 파일 경로 또는 URL
  type: 'education' | 'meeting' | 'oral-history' | 'command';
  hotwords?: string[];     // 도메인 전문 용어 (시소러스에서 추출)
  language?: string;       // 기본: auto-detect
}

// 시소러스에서 핫워드 자동 추출
export function extractHotwordsFromThesaurus(thesaurusData: any[]): string[] {
  const hotwords: string[] = [];
  for (const entry of thesaurusData) {
    hotwords.push(entry.term);
    if (entry.synonyms) hotwords.push(...entry.synonyms.slice(0, 3));
  }
  return [...new Set(hotwords)].slice(0, 100);
}

// 음성 전사 → 기록물 메타데이터 변환
export function transcriptToRecord(transcript: VoiceTranscript, config: VoiceToRecordConfig): {
  title: string;
  description: string;
  category: string;
  retention_years: number;
  metadata: Record<string, any>;
} {
  const fullText = transcript.segments.map(s => s.text).join(' ');
  const speakers = [...new Set(transcript.segments.map(s => s.speaker))];
  const duration = Math.round(transcript.duration / 60);

  const typeMap = {
    'education': { category: 'education', retention: 5, prefix: '교육 녹취록' },
    'meeting': { category: 'general', retention: 10, prefix: '회의록' },
    'oral-history': { category: 'research', retention: 30, prefix: '구술 기록' },
    'command': { category: 'general', retention: 1, prefix: '음성 명령' },
  };
  const typeInfo = typeMap[config.type];

  return {
    title: `${typeInfo.prefix} — ${new Date().toISOString().slice(0, 10)} (${duration}분)`,
    description: fullText.slice(0, 500),
    category: typeInfo.category,
    retention_years: typeInfo.retention,
    metadata: {
      created_via: 'voice-ai',
      duration_minutes: duration,
      speaker_count: speakers.length,
      speakers,
      languages: transcript.languages,
      segment_count: transcript.segments.length,
      source: config.audioSource,
      hotwords_used: config.hotwords?.length || 0,
    },
  };
}

// 회의록 Markdown 생성
export function transcriptToMarkdown(transcript: VoiceTranscript): string {
  let md = `# 회의록\n\n- 날짜: ${new Date().toISOString().slice(0, 10)}\n- 시간: ${Math.round(transcript.duration / 60)}분\n- 참석자: ${[...new Set(transcript.segments.map(s => s.speaker))].join(', ')}\n\n---\n\n`;

  for (const seg of transcript.segments) {
    const time = `${Math.floor(seg.startTime / 60)}:${String(Math.floor(seg.startTime % 60)).padStart(2, '0')}`;
    md += `**[${time}] ${seg.speaker}**: ${seg.text}\n\n`;
  }
  return md;
}

export const VOICE_AI_VERSION = '1.0';
