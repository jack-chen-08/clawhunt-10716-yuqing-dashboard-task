export type Channel = '微博' | '新闻客户端' | '微信公众号' | '地方论坛';
export type Priority = 'L1' | 'L2' | 'L3' | 'L4';

export interface Clue {
  clueId: string;
  channel: Channel;
  authorTier: string;
  siteCode: string;
  monitorLine: string;
  topicL1: string;
  topicL2: string;
  priority: Priority;
  createdMs: number;
  firstReviewMs: number | null;
  disposedMs: number | null;
  closedMs: number | null;
  status: string;
  analystId: string;
  sentiment: number | null;
  flagReignited: 0 | 1;
  reigniteCount: number;
  sourceTopicId: string;
  /** 清洗后判定：字段为 1 或事件表出现过「二次发酵」事件（事件优先于字段） */
  reignited: boolean;
}

export interface Analyst {
  analystId: string;
  shift: string;
  beat: string;
  joinCohort: string;
  isNightShift: boolean;
  active: boolean;
  city: string;
}

export interface AlertRule {
  monitorLine: string;
  priority: Priority;
  firstReviewLimitMin: number;
  disposeLimitHour: number;
}

export interface Site {
  siteCode: string;
  siteName: string;
  city: string;
  timezone: string;
}

export interface CleanStats {
  clueRows: number;
  duplicateRows: number;
  badDisposedRows: number;
  utcConvertedRows: number;
  sentimentZeroRows: number;
  unknownTopicL2Rows: number;
  reigniteFromEvent: number;
  eventRows: number;
  crossMidnightRows: number;
}

export interface Dataset {
  clues: Clue[];
  analysts: Analyst[];
  rules: AlertRule[];
  sites: Site[];
  stats: CleanStats;
}
