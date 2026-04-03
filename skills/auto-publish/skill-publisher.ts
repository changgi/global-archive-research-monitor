export interface PublishableSkill { id: string; name: string; category: string; description: string; dataCount: number; lastUpdated: string; skillMd: string; feedUrl: string; }

export function publishAllSkills(_data: { facts: any[]; trends: any[] }): PublishableSkill[] {
  return [
    { id: 'brm-classifier', name: 'BRM Classifier', category: 'records-management', description: 'BRM 16대분류 + 보존기간', dataCount: 16, lastUpdated: new Date().toISOString(), skillMd: '# BRM', feedUrl: '/feed/brm' },
    { id: 'ai-trends', name: 'AI Trends', category: 'ai-tools', description: 'AI 도구 인기도', dataCount: 140, lastUpdated: new Date().toISOString(), skillMd: '# Trends', feedUrl: '/feed/ai-trends' },
    { id: 'isadg-schema', name: 'ISAD(G) Schema', category: 'records-management', description: 'ISAD(G) 7영역 26요소', dataCount: 26, lastUpdated: new Date().toISOString(), skillMd: '# ISADG', feedUrl: '/feed/isadg' },
  ];
}
