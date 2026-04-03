# /evolve — 인스턴트를 스킬로 진화

관련된 인스턴트들을 도메인별로 클러스터링하여 재사용 가능한 스킬/커맨드로 진화시킵니다.

## 사용법
```
/evolve
/evolve --min-confidence 0.6
```

## 진화 과정
1. 신뢰도 0.5 이상 인스턴트만 대상
2. 도메인별 그룹화 (records, legal, code-style 등)
3. 그룹 내 2개 이상이면 스킬로 진화
4. `data/homunculus/evolved/skills/` 에 저장
