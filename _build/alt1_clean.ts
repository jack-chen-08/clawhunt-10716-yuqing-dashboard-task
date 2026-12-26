// 等价实现 alt_1：clean.ts 独立重写（索引取列 + 事件表邻接表 Map，不用 toObjects）
import { dateStr, parseCsv, parseLocalMs } from './csv';
import type { Analyst, AlertRule, Channel, CleanStats, Clue, Dataset, Priority, Site } from './types';

export const KNOWN_L2 = new Set<string>([
  '入园秩序', '游客投诉', '服务态度', '排队时长',
  '客房卫生', '隔音噪音', '前台服务', '房价波动',
  '票价调整', '优惠兑现', '退票规则', '套票争议',
  '垃圾清运', '公厕卫生', '空气质量', '绿化养护',
  '停车位', '摆渡车', '道路指引', '班次延误',
  '食品卫生', '价格虚高', '口味评价', '等位时长',
  '讲解质量', '强制消费', '行程变更', '导游态度',
  '商品质量', '溢价争议', '授权正版', '包装破损',
  '设施安全', '人流管控', '应急响应',
  '电梯故障', '卫生间设施', '标识缺失',
  '退改手续费', '不可退条款', '改期限制',
  '演出质量', '活动取消',
]);

export const CHANNELS: Channel[] = ['微博', '新闻客户端', '微信公众号', '地方论坛'];
export const PRIORITIES: Priority[] = ['L1', 'L2', 'L3', 'L4'];

export interface RawTexts {
  clues: string;
  analysts: string;
  events: string;
  rules: string;
  sites: string;
}

function table(text: string): { head: string[]; body: string[][] } {
  const all = parseCsv(text);
  return { head: all[0] ?? [], body: all.slice(1).filter((r) => r.length > 1) };
}

export function buildDataset(t: RawTexts): Dataset {
  // 事件表 → clue_id 到事件类型集合的邻接表
  const ev = table(t.events);
  const evIdI = ev.head.indexOf('clue_id');
  const evTyI = ev.head.indexOf('event_type');
  const adj = new Map<string, Set<string>>();
  for (const r of ev.body) {
    let s = adj.get(r[evIdI]);
    if (!s) {
      s = new Set<string>();
      adj.set(r[evIdI], s);
    }
    s.add(r[evTyI]);
  }
  const hasReigniteEvent = (id: string) => adj.get(id)?.has('二次发酵') === true;

  const c = table(t.clues);
  const at = (n: string) => c.head.indexOf(n);
  const I = { id: at('clue_id'), ch: at('channel'), tier: at('author_tier'), site: at('site_code'), line: at('monitor_line'), l1: at('topic_l1'), l2: at('topic_l2'), pr: at('priority'), cr: at('created_at'), fr: at('first_review_at'), dp: at('disposed_at'), cl: at('closed_at'), st: at('status'), an: at('analyst_id'), se: at('sentiment'), re: at('is_reignited'), rc: at('reignite_count'), src: at('source_topic_id') };

  const stats: CleanStats = {
    clueRows: c.body.length,
    duplicateRows: 0,
    badDisposedRows: 0,
    utcConvertedRows: 0,
    sentimentZeroRows: 0,
    unknownTopicL2Rows: 0,
    reigniteFromEvent: 0,
    eventRows: ev.body.length,
    crossMidnightRows: 0,
  };

  const byId = new Map<string, Clue>();
  for (const r of c.body) {
    const id = r[I.id];
    if (byId.has(id)) {
      stats.duplicateRows += 1;
      continue;
    }
    if (r[I.cr].endsWith('Z')) stats.utcConvertedRows += 1;
    const createdMs = parseLocalMs(r[I.cr]);
    if (Number.isNaN(createdMs)) continue;
    const firstReviewMs = r[I.fr] ? parseLocalMs(r[I.fr]) : null;
    const disposedMs = r[I.dp] ? parseLocalMs(r[I.dp]) : null;
    const closedMs = r[I.cl] ? parseLocalMs(r[I.cl]) : null;
    if (disposedMs !== null && disposedMs < createdMs) {
      stats.badDisposedRows += 1;
      continue;
    }
    let sentiment: number | null = null;
    if (r[I.se] !== '') {
      const v = Number(r[I.se]);
      if (v >= 1 && v <= 5) sentiment = v;
      else stats.sentimentZeroRows += 1;
    }
    let topicL2 = r[I.l2];
    if (!KNOWN_L2.has(topicL2)) {
      topicL2 = '其他';
      stats.unknownTopicL2Rows += 1;
    }
    const flagReignited = (r[I.re] === '1' ? 1 : 0) as 0 | 1;
    const byEvent = hasReigniteEvent(id);
    if (!flagReignited && byEvent) stats.reigniteFromEvent += 1;
    if (closedMs !== null && dateStr(closedMs) !== dateStr(createdMs)) stats.crossMidnightRows += 1;
    byId.set(id, {
      clueId: id,
      channel: r[I.ch] as Channel,
      authorTier: r[I.tier],
      siteCode: r[I.site],
      monitorLine: r[I.line],
      topicL1: r[I.l1],
      topicL2,
      priority: r[I.pr] as Priority,
      createdMs,
      firstReviewMs,
      disposedMs,
      closedMs,
      status: r[I.st],
      analystId: r[I.an],
      sentiment,
      flagReignited,
      reigniteCount: Number(r[I.rc] || 0),
      sourceTopicId: r[I.src],
      reignited: flagReignited === 1 || byEvent,
    });
  }
  const clues = Array.from(byId.values()).sort(
    (a, b) => a.createdMs - b.createdMs || (a.clueId < b.clueId ? -1 : 1),
  );

  const a = table(t.analysts);
  const p = (n: string) => a.head.indexOf(n);
  const analysts: Analyst[] = a.body.map((r) => ({
    analystId: r[p('analyst_id')],
    shift: r[p('shift')],
    beat: r[p('beat')],
    joinCohort: r[p('join_cohort')],
    isNightShift: r[p('is_night_shift')] === '1',
    active: r[p('active')] === '1',
    city: r[p('city')],
  }));

  const ru = table(t.rules);
  const q = (n: string) => ru.head.indexOf(n);
  const rules: AlertRule[] = ru.body.map((r) => ({
    monitorLine: r[q('monitor_line')],
    priority: r[q('priority')] as Priority,
    firstReviewLimitMin: Number(r[q('first_review_limit_min')]),
    disposeLimitHour: Number(r[q('dispose_limit_hour')]),
  }));

  const si = table(t.sites);
  const w = (n: string) => si.head.indexOf(n);
  const sites: Site[] = si.body.map((r) => ({
    siteCode: r[w('site_code')],
    siteName: r[w('site_name')],
    city: r[w('city')],
    timezone: r[w('timezone')],
  }));

  return { clues, analysts, rules, sites, stats };
}
