#!/usr/bin/env node
/**
 * fsender profile — 米游社"实时便笺" → shields 风格 SVG 徽章生成器
 * 由 .github/workflows/deploy.yml 定时调用,产出 dist/badges/*.svg
 *
 * 设计原则:
 *  - cookie 只放在你自己仓库的 Actions Secrets,不经过任何第三方服务
 *  - 未配置 cookie / UID 时生成"等待配置"占位徽章,不会报错中断 workflow
 *  - API 失败时生成带错误码的徽章,方便你在 Actions 日志和图片上直接看到原因
 *
 * 环境变量(全部可选):
 *   MIHOYO_COOKIE    米游社 cookie(bbs.mihoyo.com 域整串;国服)
 *   GENSHIN_UID      原神 UID(不填则该徽章显示"未启用")
 *   GENSHIN_SERVER   原神区服,默认 cn_gf01(天空岛);渠道服 cn_qd01(世界树)
 *   STARRAIL_UID     星穹铁道 UID
 *   STARRAIL_SERVER  星穹铁道区服,默认 prod_gf_cn(官服);渠道服 prod_qd_cn
 *   MIHOYO_SALT_GI / MIHOYO_APPVER_GI / MIHOYO_SALT_HSR / MIHOYO_APPVER_HSR
 *                    DS 签名盐与版本,米游社更新风控时可自行覆盖,无需改代码
 */

import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderBadge } from './badge-lib.mjs';

const OUT_DIR = process.env.OUT_DIR || 'dist/badges';

// ---------------------------------------------------------------- 米游社 API

const GAME_CFG = {
  genshin: {
    endpoint: (uid, server) => `https://bbs-api.mihoyo.com/game_record/app/genshin/api/dailyNote?role_id=${uid}&server=${server}`,
    appver: process.env.MIHOYO_APPVER_GI || '2.53.1',
    salt: process.env.MIHOYO_SALT_GI || 'xV8v4Qu54lUKrEYFZkJhOs8oZjKeGSNd',
    urlPath: '/game_record/app/genshin/api/dailyNote',
    query: (uid, server) => `role_id=${uid}&server=${server}`,
  },
  starrail: {
    endpoint: (uid, server) => `https://bbs-api.mihoyo.com/game_record/app/hkrpg/api/note?server=${server}&role_id=${uid}`,
    appver: process.env.MIHOYO_APPVER_HSR || '2.44.1',
    salt: process.env.MIHOYO_SALT_HSR || 't0nEAcFEe2XAgyvuJKRHrGs9LStzRFkr',
    urlPath: '/game_record/app/hkrpg/api/note',
    query: (uid, server) => `server=${server}&role_id=${uid}`,
  },
};

/** 米游社 bbs-api 的动态密钥(DS)头 */
function makeDS(cfg, queryStr) {
  const t = Math.floor(Date.now() / 1000);
  const r = Math.floor(100000 + Math.random() * 100000);
  const raw = `salt=${cfg.salt}&t=${t}&r=${r}&b=&q=${queryStr}`;
  return createHash('md5').update(raw).digest('hex');
}

async function fetchNote({ cfg, uid, server, cookie }) {
  const queryStr = cfg.query(uid, server);
  const headers = {
    'User-Agent': `Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/103.0.5060.129 Mobile Safari/537.36 miHoYoBBS/${cfg.appver}`,
    'x-rpc-app_version': cfg.appver,
    'x-rpc-client_type': '5',
    'x-rpc-device_id': randomBytes(16).toString('hex'),
    DS: makeDS(cfg, queryStr),
    Referer: 'https://app.mihoyo.com',
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const res = await fetch(`${cfg.endpoint(uid, server)}`, { headers, signal: AbortSignal.timeout(10_000) });
  const body = await res.json().catch(() => null);
  if (!body || typeof body.retcode !== 'number') throw new Error(`HTTP ${res.status} 非法响应`);
  if (body.retcode !== 0) {
    const err = new Error(`米游社 retcode ${body.retcode}`);
    err.retcode = body.retcode;
    throw err;
  }
  return body.data;
}

// ---------------------------------------------------------------- 主流程

const LABEL = {
  genshin: { text: '原神', bg: '#00EEFF', fg: '#000000' },
  starrail: { text: '崩坏:星穹铁道', bg: '#6600FF', fg: '#ffffff' },
};

function errText(err) {
  const map = {
    10001: 'cookie 失效',
    10101: '角色不存在',
    1034: '触发验证码',
    '-3243': 'DS 校验失败',
  };
  if (err.retcode && map[err.retcode]) return map[err.retcode];
  return `接口异常${err.retcode ? ` (${err.retcode})` : `: ${String(err.message).slice(0, 24)}`}`;
}

async function renderGame(game) {
  const uidEnv = game === 'genshin' ? process.env.GENSHIN_UID : process.env.STARRAIL_UID;
  const server = (game === 'genshin' ? process.env.GENSHIN_SERVER : process.env.STARRAIL_SERVER)
    || (game === 'genshin' ? 'cn_gf01' : 'prod_gf_cn');
  const uid = (uidEnv || '').trim();
  const cookie = (process.env.MIHOYO_COOKIE || '').trim();
  const label = LABEL[game];

  let segments;
  if (!uid) {
    segments = [label, { text: '未启用', bg: '#30363d' }];
  } else if (!cookie) {
    segments = [label, { text: '等待配置 cookie', bg: '#30363d' }];
  } else {
    try {
      const d = await fetchNote({ cfg: GAME_CFG[game], uid, server, cookie });
      if (game === 'genshin') {
        segments = [
          label,
          { text: `树脂 ${d.current_resin ?? '?'}/${d.max_resin ?? '?'}`, bg: '#0d1117' },
          { text: `委托 ${d.finished_task_num ?? '?'}/${d.total_task_num ?? '?'}`, bg: '#0d1117' },
        ];
      } else {
        segments = [
          label,
          { text: `开拓力 ${d.current_stamina ?? '?'}/${d.max_stamina ?? '?'}`, bg: '#0d1117' },
          { text: `实训 ${d.current_train_score ?? '?'}/${d.max_train_score ?? '?'}`, bg: '#0d1117' },
        ];
      }
      console.log(`[${game}] ok: ${segments.map((s) => s.text).join(' | ')}`);
    } catch (err) {
      console.warn(`[${game}] ${errText(err)}`);
      segments = [label, { text: errText(err), bg: '#8b1a1a' }];
    }
  }
  return renderBadge(segments);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const game of ['genshin', 'starrail']) {
  const svg = await renderGame(game);
  writeFileSync(join(OUT_DIR, `${game}.svg`), svg);
  console.log(`wrote ${join(OUT_DIR, `${game}.svg`)}`);
}
