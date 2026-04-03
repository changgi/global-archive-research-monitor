/**
 * Validators — 입력 유효성 검사 유틸리티
 */

import { z } from 'zod';

export const RecordInputSchema = z.object({
  title: z.string().min(1, '제목은 필수입니다').max(500),
  classification: z.enum([
    '일반문서', '대장·대장류', '도면류', '시청각기록물',
    '전자기록물', '행정박물', '간행물', '카드류',
  ]),
  retentionPeriod: z.enum(['영구', '준영구', '30년', '10년', '5년', '3년', '1년']),
  status: z.enum(['active', 'semi-active', 'inactive', 'transferred', 'disposed', 'preserved']).default('active'),
  creator: z.string().min(1),
  department: z.string().min(1),
  description: z.string().optional(),
  keywords: z.array(z.string()).default([]),
  fileCount: z.number().int().min(0).default(0),
});

export const SearchQuerySchema = z.object({
  query: z.string().default(''),
  filters: z.object({
    classification: z.string().optional(),
    retentionPeriod: z.string().optional(),
    status: z.string().optional(),
    department: z.string().optional(),
    dateRange: z.object({
      start: z.string(),
      end: z.string(),
    }).optional(),
  }).optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

export const ChatInputSchema = z.object({
  message: z.string().min(1, '메시지를 입력하세요').max(10000),
  context: z.string().optional(),
});

export const ClassifyInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  content: z.string().optional(),
  creator: z.string().optional(),
  department: z.string().optional(),
  autoSave: z.boolean().default(false),
});

export const ResearchInputSchema = z.object({
  query: z.string().min(1),
  sources: z.array(z.enum(['NARA', 'TNA', 'NAK', 'JACAR', 'DPLA', 'Europeana'])).optional(),
  dateRange: z.object({ start: z.string(), end: z.string() }).optional(),
  limit: z.number().int().min(1).max(50).default(10),
});

export type RecordInput = z.infer<typeof RecordInputSchema>;
export type SearchQueryInput = z.infer<typeof SearchQuerySchema>;
export type ClassifyInput = z.infer<typeof ClassifyInputSchema>;
export type ResearchInput = z.infer<typeof ResearchInputSchema>;
