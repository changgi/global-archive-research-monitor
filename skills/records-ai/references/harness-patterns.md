# Harness 6 Architecture Patterns

## 1. Pipeline
Sequential dependent tasks: A → B → C → D
Best for: record processing, document pipeline

## 2. Fan-out/Fan-in
Parallel independent tasks: A → [B, C, D] → E
Best for: multi-source research, parallel analysis

## 3. Expert Pool
Context-dependent selective invocation
Best for: legal consultation, specialized queries

## 4. Producer-Reviewer
Generation followed by quality review
Best for: report writing, content creation

## 5. Supervisor
Central agent with dynamic task distribution
Best for: education planning, project management

## 6. Hierarchical Delegation
Top-down recursive delegation
Best for: large-scale projects, organizational tasks

## Experiment Results
- Quality: +60% (49.5 → 79.3)
- Win Rate: 100% (15/15)
- Variance: -32%
- Scaling: Basic +23.8, Advanced +29.6, Expert +36.2
