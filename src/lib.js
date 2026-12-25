'use strict';
// Social Post Preflight: audit drafts and your own performance data before posting.
// No scraping, no platform API keys. Works only on text/data you provide.

const PLATFORMS = {
  instagram: { charLimit: 2200, hashtagMax: 30, hashtagSweet: [3, 10], firstLineChars: 125 },
  tiktok:    { charLimit: 2200, hashtagMax: 30, hashtagSweet: [3, 6],  firstLineChars: 100 },
  x:         { charLimit: 280,  hashtagMax: 10, hashtagSweet: [1, 2],  firstLineChars: 280 },
  threads:   { charLimit: 500,  hashtagMax: 10, hashtagSweet: [1, 3],  firstLineChars: 200 },
  linkedin:  { charLimit: 3000, hashtagMax: 30, hashtagSweet: [3, 5],  firstLineChars: 210 },
  youtube:   { charLimit: 5000, hashtagMax: 15, hashtagSweet: [3, 5],  firstLineChars: 100 },
  facebook:  { charLimit: 63206, hashtagMax: 30, hashtagSweet: [1, 3], firstLineChars: 250 },
};
const GENERIC_TAGS = new Set(['fyp','foryou','foryoupage','viral','trending','love','instagood','follow','like4like','followforfollow','explore','explorepage','reels','instagram','tiktok','happy','beautiful','cute','photooftheday']);
const CTA_RE = /\b(comment|share|save|follow|click|link in bio|sign up|buy|download|subscribe|tell me|what do you think|댓글|공유|저장|팔로우|링크|구독)\b/i;
const HOOK_RE = /(\?|!|\d|how|why|stop|never|secret|mistake|방법|이유|실수|비밀|하지 마|왜)/i;

function hashtagsOf(text){ return (String(text||'').match(/#[\p{L}\p{N}_]+/gu)||[]).map(h=>h.slice(1).toLowerCase()); }
function mentionsOf(text){ return (String(text||'').match(/@[\p{L}\p{N}_.]+/gu)||[]); }
function clamp(n){ return Math.max(0, Math.min(100, Math.round(n))); }

function hashtagAudit({ hashtags, platform = 'instagram' } = {}) {
  const spec = PLATFORMS[platform] || PLATFORMS.instagram;
  const tags = (hashtags || []).map(t => String(t).replace(/^#/, '').toLowerCase());
  const issues = [];
  const seen = new Set(), dupes = [];
  for (const t of tags) { if (seen.has(t)) dupes.push(t); seen.add(t); }
  if (dupes.length) issues.push({ severity: 'medium', code: 'duplicate_hashtags', detail: [...new Set(dupes)] });
  const generic = tags.filter(t => GENERIC_TAGS.has(t));
  if (generic.length) issues.push({ severity: 'medium', code: 'generic_hashtags', detail: generic, hint: 'Generic tags compete with millions of posts; prefer niche tags your buyers actually search.' });
  const long = tags.filter(t => t.length > 30);
  if (long.length) issues.push({ severity: 'low', code: 'very_long_hashtags', detail: long });
  if (tags.length > spec.hashtagMax) issues.push({ severity: 'high', code: 'over_platform_hashtag_limit', detail: `${tags.length} > ${spec.hashtagMax}` });
  else if (tags.length > spec.hashtagSweet[1]) issues.push({ severity: 'low', code: 'above_typical_sweet_spot', detail: `${tags.length} tags; typical sweet spot ${spec.hashtagSweet[0]}-${spec.hashtagSweet[1]} on ${platform}` });
  if (tags.length === 0) issues.push({ severity: 'low', code: 'no_hashtags', detail: 'No hashtags; discovery relies on shares/search keywords only.' });
  const score = clamp(100 - issues.reduce((s,i)=>s+({high:30,medium:15,low:5}[i.severity]||5),0));
  return { platform, count: tags.length, unique: seen.size, score, issues };
}

function auditPost({ platform = 'instagram', text = '', has_media = false, alt_text = '', link = '' } = {}) {
  const spec = PLATFORMS[platform] || PLATFORMS.instagram;
  const t = String(text || '');
  const issues = [], strengths = [];
  const firstLine = (t.split('\n').find(l => l.trim()) || '').trim();
  if (!t.trim()) issues.push({ severity: 'high', code: 'empty_text' });
  if (t.length > spec.charLimit) issues.push({ severity: 'high', code: 'over_char_limit', detail: `${t.length} > ${spec.charLimit}` });
  if (firstLine.length > spec.firstLineChars) issues.push({ severity: 'medium', code: 'hook_buried', detail: `First line ${firstLine.length} chars; feed truncates around ${spec.firstLineChars}. Put the hook first.` });
  else if (HOOK_RE.test(firstLine)) strengths.push('hook_in_first_line');
  else if (firstLine) issues.push({ severity: 'medium', code: 'weak_hook', detail: 'First line has no question, number, or tension word. Most viewers decide in the first line.' });
  if (CTA_RE.test(t)) strengths.push('has_call_to_action');
  else issues.push({ severity: 'medium', code: 'no_call_to_action', detail: 'No ask (comment/save/share/follow/link). Posts without an ask rarely convert.' });
  if (/https?:\/\//.test(t) && platform === 'instagram') issues.push({ severity: 'low', code: 'link_in_caption_not_clickable', detail: 'Instagram caption links are not clickable; use link in bio / story link.' });
  if (link && !CTA_RE.test(t)) issues.push({ severity: 'low', code: 'link_without_cta' });
  const caps = (t.match(/[A-Z]{4,}/g) || []).length;
  if (caps >= 3) issues.push({ severity: 'low', code: 'shouting_caps', detail: `${caps} all-caps words` });
  const emoji = (t.match(/\p{Extended_Pictographic}/gu) || []).length;
  if (emoji > 10) issues.push({ severity: 'low', code: 'emoji_overload', detail: emoji });
  if (has_media && !String(alt_text||'').trim()) issues.push({ severity: 'medium', code: 'missing_alt_text', detail: 'Add alt text: accessibility plus search indexing.' });
  if (has_media && String(alt_text||'').trim().length >= 20) strengths.push('alt_text_present');
  const tags = hashtagAudit({ hashtags: hashtagsOf(t), platform });
  for (const i of tags.issues) issues.push(i);
  const mentions = mentionsOf(t);
  if (mentions.length > 5) issues.push({ severity: 'low', code: 'many_mentions', detail: mentions.length });
  const score = clamp(100 - issues.reduce((s,i)=>s+({high:25,medium:12,low:4}[i.severity]||4),0));
  return { platform, score, grade: score>=85?'A':score>=70?'B':score>=55?'C':score>=40?'D':'F',
    verdict: score>=70?'ready_to_post':score>=50?'fix_before_posting':'rework',
    chars: t.length, char_limit: spec.charLimit, hashtags: tags.count, mentions: mentions.length,
    strengths, issues,
    note: 'Heuristic preflight on your draft only. It does not predict reach or virality.' };
}

function engagementRate({ likes=0, comments=0, shares=0, saves=0, followers=0, views=0 } = {}) {
  const eng = likes + comments + shares + saves;
  const byFollowers = followers > 0 ? +(eng / followers * 100).toFixed(2) : null;
  const byViews = views > 0 ? +(eng / views * 100).toFixed(2) : null;
  const ref = byFollowers;
  const tier = ref == null ? null : ref >= 6 ? 'excellent' : ref >= 3.5 ? 'good' : ref >= 1.5 ? 'average' : ref >= 0.5 ? 'below_average' : 'low';
  return { total_engagement: eng, rate_by_followers_pct: byFollowers, rate_by_views_pct: byViews, tier_by_followers: tier,
    note: 'Tiers are rough cross-platform heuristics, not platform benchmarks. Compare against your own median.' };
}

function analyzePerformance({ posts = [] } = {}) {
  const rows = (posts || []).map(p => {
    const er = engagementRate(p);
    return { ...p, _er: er.rate_by_followers_pct ?? er.rate_by_views_pct ?? 0, _eng: er.total_engagement };
  });
  if (!rows.length) return { error: 'no_posts', hint: 'Pass posts: [{platform, format, hour, likes, comments, shares, saves, followers|views, hashtags:[]}]' };
  const sorted = [...rows].map(r=>r._er).sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  const median = sorted.length % 2 ? sorted[mid] : +((sorted[mid-1]+sorted[mid])/2).toFixed(2);
  const group = key => {
    const m = new Map();
    for (const r of rows) { const k = r[key] ?? 'unknown'; if(!m.has(k)) m.set(k,[]); m.get(k).push(r._er); }
    return [...m.entries()].map(([k,v])=>({ [key]: k, posts: v.length, avg_er_pct: +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2) }))
      .sort((a,b)=>b.avg_er_pct-a.avg_er_pct);
  };
  const tagMap = new Map();
  for (const r of rows) for (const t of (r.hashtags||[])) { const k=String(t).replace(/^#/,'').toLowerCase(); if(!tagMap.has(k))tagMap.set(k,[]); tagMap.get(k).push(r._er); }
  const hashtags = [...tagMap.entries()].filter(([,v])=>v.length>=2)
    .map(([tag,v])=>({ tag, posts: v.length, avg_er_pct: +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2) }))
    .sort((a,b)=>b.avg_er_pct-a.avg_er_pct).slice(0,10);
  const outliers = rows.filter(r => median > 0 && r._er >= median * 2)
    .map(r => ({ platform: r.platform, format: r.format, hour: r.hour, er_pct: r._er, vs_median_x: +(r._er/median).toFixed(1) }));
  return { posts_analyzed: rows.length, median_er_pct: median,
    best_hours: group('hour').slice(0,5), best_formats: group('format'), best_platforms: group('platform'),
    best_hashtags_min2posts: hashtags, outliers,
    note: 'Computed only from data you supplied. Small samples mislead; 20+ posts recommended.' };
}

const RULES = [
  ['spam', /(free followers|buy followers|dm me|check my profile|make money|crypto giveaway|팔로워 구매|무료 팔로워)/i],
  ['complaint', /(refund|broken|doesn'?t work|scam|angry|worst|환불|고장|안 돼|사기|최악|실망)/i],
  ['lead', /(price|how much|where.*buy|link|order|discount|가격|얼마|구매|링크|주문|할인)/i],
  ['question', /(\?|how|when|where|why|어떻게|언제|어디|왜|뭐예요|인가요)/i],
  ['praise', /(love|great|amazing|awesome|thank|좋아요|최고|감사|멋져|대박)/i],
];
function triageComments({ comments = [] } = {}) {
  const buckets = { spam: [], complaint: [], lead: [], question: [], praise: [], other: [] };
  for (const c of comments || []) {
    const text = String(c);
    const hit = RULES.find(([,re]) => re.test(text));
    buckets[hit ? hit[0] : 'other'].push(text);
  }
  const counts = Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,v.length]));
  return { total: (comments||[]).length, counts, buckets,
    priority_order: ['complaint','lead','question','praise','other','spam'],
    note: 'Rule-based triage of comments you paste in. Review before replying; no auto-replies are sent.' };
}

function repurposePlan({ text = '', source_platform = 'instagram' } = {}) {
  const t = String(text||'').trim();
  const sentences = t.split(/(?<=[.!?。])\s+/).filter(Boolean);
  const hook = sentences[0] || t.slice(0, 100);
  const plans = Object.entries(PLATFORMS).filter(([p])=>p!==source_platform).map(([platform, spec]) => ({
    platform, char_limit: spec.charLimit, hashtag_sweet_spot: spec.hashtagSweet,
    suggested_opening: hook.slice(0, spec.firstLineChars),
    fits_as_is: t.length <= spec.charLimit,
    checklist: ['hook in first line','one clear CTA','alt text for media',
      platform==='instagram' ? 'link in bio, not caption' : platform==='x' ? 'thread if over limit' : 'native upload, not watermarked repost'],
  }));
  return { source_platform, chars: t.length, hook, plans };
}

const TOOLS = [
  { name:'audit_post', description:'Preflight-audit a social post draft (hook, CTA, hashtags, alt text, platform limits) and score it 0-100 before posting. Works on your draft only; no scraping, no API key.',
    inputSchema:{ type:'object', properties:{ platform:{type:'string',enum:Object.keys(PLATFORMS)}, text:{type:'string'}, has_media:{type:'boolean'}, alt_text:{type:'string'}, link:{type:'string'} }, required:['text'] },
    handler: auditPost },
  { name:'analyze_performance', description:'Analyze your own past posts (metrics you supply) to find best posting hours, formats, platforms, hashtags and outliers by engagement rate.',
    inputSchema:{ type:'object', properties:{ posts:{type:'array', items:{type:'object'}} }, required:['posts'] },
    handler: analyzePerformance },
  { name:'triage_comments', description:'Sort pasted comments into complaint / lead / question / praise / spam buckets with a reply priority order. Rule-based, sends nothing.',
    inputSchema:{ type:'object', properties:{ comments:{type:'array', items:{type:'string'}} }, required:['comments'] },
    handler: triageComments },
  { name:'engagement_rate', description:'Compute engagement rate by followers and by views from metrics you supply.',
    inputSchema:{ type:'object', properties:{ likes:{type:'number'}, comments:{type:'number'}, shares:{type:'number'}, saves:{type:'number'}, followers:{type:'number'}, views:{type:'number'} } },
    handler: engagementRate },
  { name:'hashtag_audit', description:'Audit a hashtag set for a platform: duplicates, generic tags, count vs sweet spot.',
    inputSchema:{ type:'object', properties:{ hashtags:{type:'array', items:{type:'string'}}, platform:{type:'string',enum:Object.keys(PLATFORMS)} }, required:['hashtags'] },
    handler: hashtagAudit },
  { name:'repurpose_plan', description:'Plan repurposing one post to other platforms: limits, hashtag sweet spots, opening line and checklist per platform.',
    inputSchema:{ type:'object', properties:{ text:{type:'string'}, source_platform:{type:'string',enum:Object.keys(PLATFORMS)} }, required:['text'] },
    handler: repurposePlan },
];

module.exports = { PLATFORMS, auditPost, analyzePerformance, triageComments, engagementRate, hashtagAudit, repurposePlan, TOOLS };
