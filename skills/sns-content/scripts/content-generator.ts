/**
 * SNS Content Generator — 인스타 카루셀, 트위터 스레드 자동 생성
 */
export interface CardSlide {
  slideNumber: number; title: string; body: string;
  visual: string; backgroundColor: string; textColor: string;
}
export interface SNSContent {
  platform: 'instagram'|'twitter'|'linkedin'|'blog';
  type: 'carousel'|'single'|'thread'|'article';
  slides: CardSlide[]; caption: string; hashtags: string[]; callToAction: string;
}
export const BRAND = { primary:'#6366f1',secondary:'#06b6d4',accent:'#ec4899',dark:'#0a0a0f',light:'#f8fafc',success:'#10b981',warning:'#f59e0b' };

export function generateCarousel(topic: string, points: string[], style:'dark'|'light'='dark'): SNSContent {
  const bg = style==='dark'?BRAND.dark:BRAND.light;
  const text = style==='dark'?BRAND.light:BRAND.dark;
  const icons = ['💡','🔧','📊','🎯','⚡','🧠','🔄','📋'];
  const slides: CardSlide[] = [
    { slideNumber:1, title:topic, body:'스와이프해서 확인하세요 →', visual:'🚀', backgroundColor:BRAND.primary, textColor:'#fff' },
    ...points.map((p,i) => ({ slideNumber:i+2, title:`${i+1}/${points.length}`, body:p, visual:icons[i%8], backgroundColor:bg, textColor:text })),
    { slideNumber:points.length+2, title:'더 알고 싶다면?', body:'프로필 링크에서 확인!', visual:'👉', backgroundColor:BRAND.accent, textColor:'#fff' },
  ];
  return {
    platform:'instagram', type:'carousel', slides,
    caption: `${topic}\n\n${points.map((p,i)=>`${i+1}. ${p.slice(0,50)}`).join('\n')}\n\n자세한 내용은 프로필 링크에서!`,
    hashtags: ['#AI기록관리','#기록관리','#AI에이전트','#공공기록물','#디지털전환','#카일의AI기록관리'],
    callToAction: '저장 & 공유 부탁드려요! 🙏',
  };
}

export function generateThread(topic: string, points: string[]): SNSContent {
  const slides: CardSlide[] = [
    { slideNumber:1, title:'🧵', body:`${topic}\n\n아래 스레드에서 👇`, visual:'🧵', backgroundColor:'#1DA1F2', textColor:'#fff' },
    ...points.map((p,i) => ({ slideNumber:i+2, title:`${i+1}/${points.length}`, body:p, visual:`${i+1}.`, backgroundColor:'#fff', textColor:'#000' })),
    { slideNumber:points.length+2, title:'끝', body:'RT & 좋아요! 🙏', visual:'🔄', backgroundColor:'#1DA1F2', textColor:'#fff' },
  ];
  return { platform:'twitter', type:'thread', slides, caption:topic, hashtags:['#AI','#기록관리'], callToAction:'RT!' };
}

/* ── 스킬 진입점 ─────────────────────────────────────────────── */
export interface SNSRequest {
  action: 'carousel' | 'thread';
  topic: string;
  points: string[];
  style?: 'dark' | 'light';
}

export async function execute(input: SNSRequest): Promise<SNSContent> {
  const points = Array.isArray(input.points) ? input.points : [];
  switch (input.action) {
    case 'carousel':
      return generateCarousel(input.topic, points, input.style || 'dark');
    case 'thread':
      return generateThread(input.topic, points);
    default:
      throw new Error(`알 수 없는 sns-content 액션: ${String(input.action)}`);
  }
}
