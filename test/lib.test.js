'use strict';
const test = require('node:test');
const assert = require('node:assert');
const lib = require('../src/lib');
const { callTool, TOOLS } = require('../bin/social-post-preflight');

test('good draft scores high', () => {
  const r = lib.auditPost({ platform: 'instagram', has_media: true,
    alt_text: 'Screenshot of the audit score screen with findings list',
    text: 'Why do 3 of 5 MCP installs fail my check?\nShell launchers and unpinned packages, mostly.\nSave this and tell me what you check before installing.\n#mcp #claudecode #devtools' });
  assert.ok(r.score >= 85, JSON.stringify(r));
  assert.strictEqual(r.verdict, 'ready_to_post');
});

test('weak draft flagged', () => {
  const r = lib.auditPost({ platform: 'instagram', has_media: true,
    text: 'hello everyone this is my new post about stuff and things today hope you like it a lot everyone thanks so much for watching this content today ok bye #fyp #viral #fyp' });
  assert.ok(r.score < 70, JSON.stringify(r));
  assert.ok(r.issues.some(i => i.code === 'no_call_to_action'));
  assert.ok(r.issues.some(i => i.code === 'missing_alt_text'));
  assert.ok(r.issues.some(i => i.code === 'duplicate_hashtags'));
});

test('x char limit enforced', () => {
  const r = lib.auditPost({ platform: 'x', text: 'a'.repeat(300) + ' comment?' });
  assert.ok(r.issues.some(i => i.code === 'over_char_limit'));
});

test('performance analysis finds best hour and outlier', () => {
  const posts = [
    { platform:'instagram', format:'reel', hour:19, likes:900, comments:80, shares:60, saves:40, followers:10000, hashtags:['mcp','devtools'] },
    { platform:'instagram', format:'reel', hour:19, likes:500, comments:40, shares:30, saves:20, followers:10000, hashtags:['mcp'] },
    { platform:'instagram', format:'photo', hour:9, likes:100, comments:5, shares:2, saves:1, followers:10000, hashtags:['devtools'] },
    { platform:'instagram', format:'photo', hour:9, likes:120, comments:6, shares:3, saves:2, followers:10000, hashtags:['misc'] },
  ];
  const r = lib.analyzePerformance({ posts });
  assert.strictEqual(r.best_hours[0].hour, 19);
  assert.strictEqual(r.best_formats[0].format, 'reel');
  assert.ok(r.outliers.length >= 1);
});

test('comment triage buckets', () => {
  const r = lib.triageComments({ comments: ['How much is it?', 'This is broken, refund please', 'Love this, amazing!', 'buy followers cheap, dm me', 'When does it launch?'] });
  assert.strictEqual(r.counts.lead, 1);
  assert.strictEqual(r.counts.complaint, 1);
  assert.strictEqual(r.counts.praise, 1);
  assert.strictEqual(r.counts.spam, 1);
  assert.strictEqual(r.counts.question, 1);
});

test('engagement rate math', () => {
  const r = lib.engagementRate({ likes: 300, comments: 50, shares: 30, saves: 20, followers: 10000, views: 20000 });
  assert.strictEqual(r.rate_by_followers_pct, 4);
  assert.strictEqual(r.rate_by_views_pct, 2);
  assert.strictEqual(r.tier_by_followers, 'good');
});

test('stdio tool surface', async () => {
  assert.strictEqual(TOOLS.length, 6);
  const r = await callTool('hashtag_audit', { hashtags: ['#mcp', 'mcp', 'fyp'], platform: 'instagram' });
  assert.ok(r.issues.some(i => i.code === 'duplicate_hashtags'));
});
