#!/usr/bin/env node
/**
 * fsender profile — GitHub 官方数据 → 静态统计徽章
 * 由 .github/workflows/deploy.yml 调用,输出 dist/badges/stats.svg
 *
 * 为什么存在:github-readme-stats 的公共 vercel 实例无 SLA(2026-12 曾整站
 * DEPLOYMENT_PAUSED),核心数据卡改由官方 GraphQL API + Actions 自渲染,
 * 除 GitHub 外零第三方依赖。
 *
 * 环境变量:
 *   GITHUB_TOKEN  Actions 自动注入(本地测试可用 gh auth token)
 *   STATS_LOGIN   统计的 GitHub 用户名,默认 "fsender"
 *   OUT_DIR       输出目录,默认 "dist/badges"
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderBadge } from './badge-lib.mjs';

const TOKEN = process.env.GITHUB_TOKEN;
const LOGIN = process.env.STATS_LOGIN || 'fsender';
const OUT_DIR = process.env.OUT_DIR || 'dist/badges';

if (!TOKEN) {
  console.warn('GITHUB_TOKEN 缺失,仅会生成空数据徽章');
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes { stargazerCount }
    }
    contributionsCollection {
      contributionCalendar { totalContributions }
    }
  }
}`;

let stars = 0, repos = 0, followers = 0, commits1y = 0;
if (TOKEN) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'User-Agent': 'fsender-profile-stats-badge',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json().catch(() => null);
  const u = body?.data?.user;
  if (!u) {
    console.error(`GitHub API 失败(${res.status}): ${JSON.stringify(body?.errors ?? body).slice(0, 200)}`);
    process.exit(1); // 让 workflow 停在这里(相对宁可空数据,也不显示错的)
  }
  followers = u.followers.totalCount;
  repos = u.repositories.totalCount;
  stars = u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
  commits1y = u.contributionsCollection.contributionCalendar.totalContributions;
}

const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const svg = renderBadge([
  { text: '📊 GitHub Stats', bg: '#6600FF', fg: '#ffffff' },
  { text: `★ ${fmt(stars)}`, bg: '#0d1117' },
  { text: `仓库 ${fmt(repos)}`, bg: '#0d1117' },
  { text: `关注者 ${fmt(followers)}`, bg: '#0d1117' },
  { text: `年提交 ${fmt(commits1y)}`, bg: '#0d1117' },
]);

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'stats.svg'), svg);
console.log(`wrote ${join(OUT_DIR, 'stats.svg')}: ★${stars} repos=${repos} followers=${followers} commits1y=${commits1y}`);
