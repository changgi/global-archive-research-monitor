/**
 * 법률 참조 데이터 시드 — 공공기록물법 주요 조항
 */

import { getDatabase } from '../src/services/database.js';
import { nanoid } from 'nanoid';
import chalk from 'chalk';

const db = getDatabase();

// 마이그레이션 확인 후 직접 삽입
const stmt = db['db'].prepare(`
  INSERT OR IGNORE INTO legal_references (id, law, article, title, content, effective_date, keywords)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const articles = [
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제3조',
    title: '정의',
    content: '이 법에서 사용하는 용어의 뜻은 다음과 같다. 1. "공공기록물"이란 공공기관이 업무와 관련하여 생산하거나 접수한 문서·도서·대장·카드·도면·시청각물·전자문서 등 모든 형태의 기록정보 자료와 행정박물을 말한다.',
    effectiveDate: '2024-01-01',
    keywords: ['정의', '공공기록물', '기록정보자료'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제5조',
    title: '기록물관리의 원칙',
    content: '공공기관 및 기록물관리기관의 장은 기록물이 전자적으로 생산·관리되도록 필요한 조치를 강구하여야 하며, 전자적 형태로 생산되지 아니한 기록물도 전자적으로 관리되도록 노력하여야 한다.',
    effectiveDate: '2024-01-01',
    keywords: ['원칙', '전자적 관리', '생산', '관리'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제19조',
    title: '기록물의 보존기간',
    content: '기록물의 보존기간은 영구, 준영구, 30년, 10년, 5년, 3년, 1년으로 구분한다. 보존기간의 기산은 단위업무별로 해당 업무가 종료된 날이 속하는 다음 연도 1월 1일부터 기산한다.',
    effectiveDate: '2024-01-01',
    keywords: ['보존기간', '영구', '준영구', '기산'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제20조',
    title: '기록물의 보존기간 책정',
    content: '공공기관은 대통령령으로 정하는 보존기간 책정 기준에 따라 기록물의 보존기간을 책정하여야 한다. 기록관 또는 특수기록관은 해당 공공기관의 기록물 보존기간 책정의 적정 여부를 심의할 수 있다.',
    effectiveDate: '2024-01-01',
    keywords: ['보존기간 책정', '기준', '심의'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제21조',
    title: '기록물의 이관',
    content: '공공기관은 기록물의 보존기간 기산일부터 일정 기간이 경과한 기록물을 기록관 또는 특수기록관으로 이관하여야 한다. 기록관 또는 특수기록관은 보존기간이 30년 이상인 기록물을 영구기록물관리기관으로 이관하여야 한다.',
    effectiveDate: '2024-01-01',
    keywords: ['이관', '기록관', '영구기록물관리기관'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제27조',
    title: '기록물의 폐기',
    content: '기록물의 보존기간이 경과한 기록물은 기록물관리 전문요원의 심사 및 기록물평가심의회의 심의를 거쳐 폐기할 수 있다. 보존기간이 경과한 기록물 중 보존기간을 재책정할 필요가 있는 기록물은 보존기간을 재책정하여야 한다.',
    effectiveDate: '2024-01-01',
    keywords: ['폐기', '심의', '평가심의회', '재책정'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제32조',
    title: '비밀 기록물 관리',
    content: '비밀 기록물은 일반 기록물과 분리하여 관리하여야 한다. 비밀 기록물의 원본은 관할 기록물관리기관으로 이관하여야 하며, 비밀이 해제된 기록물은 일반 기록물에 준하여 관리한다.',
    effectiveDate: '2024-01-01',
    keywords: ['비밀기록물', '분리관리', '비밀해제', '이관'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제35조',
    title: '기록물의 공개',
    content: '공공기관이 보유·관리하는 기록물은 공개를 원칙으로 한다. 다만, 비공개로 분류된 기록물은 생산연도 종료 후 30년이 경과하면 모두 공개함을 원칙으로 한다.',
    effectiveDate: '2024-01-01',
    keywords: ['공개', '비공개', '30년', '공개원칙'],
  },
  {
    law: '공공기록물 관리에 관한 법률',
    article: '제41조',
    title: '기록관리 전문요원',
    content: '영구기록물관리기관, 기록관 및 특수기록관에는 기록물관리 전문요원을 배치하여야 한다. 기록관리 전문요원은 기록물의 수집·분류·정리·기술·보존·폐기·열람·활용 등 기록물관리 업무를 수행한다.',
    effectiveDate: '2024-01-01',
    keywords: ['전문요원', '배치', '기록물관리', '업무'],
  },
  {
    law: '공공기록물 관리에 관한 법률 시행령',
    article: '제25조',
    title: '보존기간의 기산',
    content: '보존기간은 처리과에서 기록물을 생산 또는 접수한 그 해의 다음 연도 1월 1일부터 기산한다. 다만, 여러 해에 걸쳐 진행되는 사안의 기록물의 보존기간은 그 사안이 종결된 해의 다음 연도 1월 1일부터 기산한다.',
    effectiveDate: '2024-01-01',
    keywords: ['기산', '보존기간', '처리과', '사안종결'],
  },
  {
    law: '공공기록물 관리에 관한 법률 시행령',
    article: '제26조',
    title: '보존기간별 책정 기준',
    content: '별표 1의 기준에 따라 보존기간을 책정한다. 영구: 국가 정책 수립·시행의 기본이 되는 기록물, 국민의 권리·의무와 관련된 기록물 등. 준영구: 기관 존속기간 동안 보존하여야 할 기록물.',
    effectiveDate: '2024-01-01',
    keywords: ['책정기준', '별표1', '영구', '준영구'],
  },
  {
    law: '공공기록물 관리에 관한 법률 시행령',
    article: '제40조',
    title: '전자기록물의 장기보존',
    content: '영구기록물관리기관의 장은 전자기록물의 장기보존을 위하여 보존포맷으로 변환하여야 한다. 보존포맷은 문서보존포맷(PDF/A), 장기보존포맷 등 국가기록원장이 정하는 포맷으로 한다.',
    effectiveDate: '2024-01-01',
    keywords: ['전자기록물', '장기보존', 'PDF/A', '보존포맷'],
  },
];

console.log(chalk.bold('\n⚖️  법률 참조 데이터 시드\n'));

let count = 0;
for (const art of articles) {
  try {
    stmt.run(
      `LAW-${nanoid(8)}`,
      art.law,
      art.article,
      art.title,
      art.content,
      art.effectiveDate,
      JSON.stringify(art.keywords)
    );
    console.log(chalk.green(`  ✅ ${art.law} ${art.article} — ${art.title}`));
    count++;
  } catch (err: any) {
    console.log(chalk.yellow(`  ⏭  ${art.article}: ${err.message}`));
  }
}

console.log(chalk.bold(`\n✅ ${count}건 법률 참조 데이터 시드 완료\n`));
db.close();
