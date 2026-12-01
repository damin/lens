import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Activity,
  RefreshCw,
  Sliders,
  Check,
  Copy,
  Download,
  ShieldAlert,
  AlertCircle,
  Sparkles,
  Layers,
  Lock,
  Unlock,
  Server,
  Key,
  Globe,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  ChevronRight,
  X,
  CheckCircle2,
  Cpu,
  Gauge,
  FileJson,
  Pause,
  Play,
  FlaskConical,
  Wifi,
  WifiOff,
  Archive,
  ChevronLeft,
  Calendar,
  Rocket
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE CLOUD PERSISTENCE (Strict Carbon Cloud Rules)
// ============================================================================
let firebaseApp = null;
let auth = null;
let db = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'carbon-spx-apple-v2';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    firebaseApp = initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  console.warn('Firebase running in session mode:', err);
}

// ============================================================================
// 2. VERIFIED BASELINE SNAPSHOT (Fallback ONLY when network/CORS is unreachable)
//    Zero Math.random() anywhere in this system.
// ============================================================================
const VERIFIED_BASELINE_DATA = {
  timestamp: '2026-12-01 实盘校验基准',
  exchangeTime: '12/01 EST 校验切片',
  // SPX
  spxSpot: 7395.20,
  spxOpen: 7368.47,
  spxHigh: 7411.48,
  spxLow: 7350.23,
  spxPrevClose: 7344.73,
  spxChange: 50.47,
  spxChangePct: 0.69,
  // Structural Anchors
  sma200: 7356.87,
  swingHigh: 7415.64,
  fib618: 7477.08,
  weeklyS1: 7232.40,
  // VIX
  vixSpot: 19.91,
  vixOpen: 21.65,
  vixHigh: 22.10,
  vixLow: 19.45,
  vixPrevClose: 21.96,
  vixChange: -2.05,
  vixChangePct: -9.34,
  // Treasury Yields
  us10y: 5.046,
  us10yChangeBps: 11.9,
  us02y: 4.833,
  us02yChangeBps: 7.4,
  // Crude Oil
  wtiCrude: 86.35,
  wtiChangePct: 4.62,
  brentCrude: 94.45,
  brentChangePct: 4.41,
  // FX & Dollar
  dxy: 104.50,
  dxyChangePct: 0.18,
  dxyHigh20m: 104.59,
  dxyPivot: 104.09,
  usdjpy: 160.55,
  usdjpyPrevClose: 159.62,
  usdjpyChangePct: 0.58,
  usdjpyIntervention: 160.50,
  usdjpyUnwindLine: 159.39,
  // Options Gamma Exposure (GEX)
  netGex: -37.91,
  local0dteGex: 4.20,
  callWall: 7415.64,
  putWall: 7295.60,
  zeroGammaFlip: 7356.00,
  gexExpirationsScanned: [],
  xspSpot: 739.52,
  spySpot: 738.10
};

const INITIAL_PROVENANCE = {
  spx: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  vix: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  rates: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  crude: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  dxy: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  usdjpy: { label: '12/01 实盘校验快照', isLive: false, latencyMs: null },
  gex: { label: '跨期实盘校准模型 (待接入 Tradier)', isLive: false, latencyMs: null }
};

// Optional Stress Simulation Presets (ONLY active when user explicitly turns ON Stress Drawer)
const STRESS_SCENARIOS = {
  THU_NEG_GAMMA: {
    title: '破位 200D 均线负 Gamma 助跌',
    desc: '模拟周四服务业韧性推升美债利率，SPX 跌穿 7356.87 触发做市商顺势抛售期货',
    overrides: {
      spxSpot: 7332.40,
      spxHigh: 7371.20,
      spxLow: 7326.80,
      spxChange: -42.60,
      spxChangePct: -0.58,
      vixSpot: 23.65,
      vixChangePct: 14.20,
      us10y: 5.12,
      dxy: 104.68,
      usdjpy: 160.85,
      netGex: -43.20,
      local0dteGex: -6.90
    }
  },
  FRI_VANNA_SQUEEZE: {
    title: '非农温和放量站稳 7416 逼空证伪',
    desc: '模拟周五非农落入 5–8 万温和区间，SPX 突破 Call Wall 触发做市商补买期货逼空',
    overrides: {
      spxSpot: 7436.80,
      spxHigh: 7442.50,
      spxLow: 7378.00,
      spxChange: 92.07,
      spxChangePct: 1.25,
      vixSpot: 17.60,
      vixChangePct: -15.80,
      us10y: 4.88,
      dxy: 103.85,
      usdjpy: 159.80,
      netGex: -11.50,
      local0dteGex: 8.80
    }
  },
  BOJ_CARRY_SHOCK: {
    title: 'USD/JPY 跌破 159.39 日元套息踩踏',
    desc: '模拟日本财务省突袭干预或日本央行鹰派抢跑引发美股高 Beta 权重连环去杠杆',
    overrides: {
      spxSpot: 7314.50,
      spxHigh: 7389.00,
      spxLow: 7305.20,
      spxChange: -80.70,
      spxChangePct: -1.09,
      vixSpot: 26.40,
      vixChangePct: 24.50,
      us10y: 4.95,
      dxy: 103.92,
      usdjpy: 158.60,
      usdjpyChangePct: -1.38,
      netGex: -45.10,
      local0dteGex: -5.80
    }
  }
};

// Immutable 4-Day Locked Baseline Ledger (Dec 1 – Dec 4, 2026)
const LOCKED_LEDGER_DAYS = [
  {
    id: '2026-12-01',
    shortDay: '周二 12/01',
    dayLabel: '周二 · 12月1日',
    catalysts: 'ISM 制造业 PMI (55.4) · JOLTS (770万) · 国会芯片听证',
    lockedIntent: '借月初配置推过 200D 均线，在 7,415.64 前高下控盘换手并压降 VIX 囤积廉价保护',
    lockedDirectionLabel: '收涨 (+0.3% 至 +0.8%)',
    directionType: 'BULL',
    expectedRegimes: ['BULL_TRAP_DIST', 'PIN_AND_CRUSH'],
    pctRange: [0.30, 0.80],
    lockedLow: 7350.00,
    lockedHigh: 7415.00,
    triggerNote: '上阻 7,415.64 / 下撑 7,356.87 (200D)',
    defaultPrevClose: 7344.73
  },
  {
    id: '2026-12-02',
    shortDay: '周三 12/02',
    dayLabel: '周三 · 12月2日',
    catalysts: '08:15 11月 ADP 就业人数 (预期 7.5万–8.0万)',
    lockedIntent: '借 ADP 早盘惯性诱多试探前高，受 5%+ 美债利率与强美元压制暗中派发科技股',
    lockedDirectionLabel: '冲高回落 / 十字星 (-0.4% 至 +0.1%)',
    directionType: 'DOJI_FADE',
    expectedRegimes: ['BULL_TRAP_DIST', 'PIN_AND_CRUSH', 'STOP_HUNT_REVERSAL'],
    pctRange: [-0.40, 0.10],
    lockedLow: 7345.00,
    lockedHigh: 7420.00,
    triggerNote: '证伪位：放量站稳 7,416 上方',
    defaultPrevClose: 7395.20
  },
  {
    id: '2026-12-03',
    shortDay: '周四 12/03',
    dayLabel: '周四 · 12月3日',
    catalysts: '08:30 初请失业金 · 10:00 ISM 服务业 PMI',
    lockedIntent: '服务业韧性强化鹰派预期，非农前机构减仓跌破 200D 触发负 Gamma 助跌',
    lockedDirectionLabel: '震荡收跌 (-0.5% 至 -1.1%)',
    directionType: 'BEAR',
    expectedRegimes: ['NEG_GAMMA_CASCADE', 'CARRY_UNWIND_SHOCK'],
    pctRange: [-1.10, -0.50],
    lockedLow: 7285.00,
    lockedHigh: 7370.00,
    triggerNote: '加速扳机：实质跌穿 7,350–7,356',
    defaultPrevClose: 7375.00
  },
  {
    id: '2026-12-04',
    shortDay: '周五 12/04',
    dayLabel: '周五 · 12月4日',
    catalysts: '08:30 11月非农就业报告 (NFP) · 10:00 密歇根通胀预期',
    lockedIntent: '借非农双向扫损 0DTE 后，在下周 FOMC 加息与点阵图落地前避险出逃',
    lockedDirectionLabel: '巨震偏空 (-0.3% 至 -0.9%)',
    directionType: 'BEAR',
    expectedRegimes: ['NEG_GAMMA_CASCADE', 'CARRY_UNWIND_SHOCK', 'BULL_TRAP_DIST'],
    pctRange: [-0.90, -0.30],
    lockedLow: 7220.00,
    lockedHigh: 7365.00,
    triggerNote: '按 08:30 非农实值匹配三分支矩阵',
    defaultPrevClose: 7315.00,
    nfpBranches: {
      BASE: {
        name: '基准偏空 (9万–13万)',
        pctRange: [-0.90, -0.30],
        low: 7220.00,
        high: 7365.00,
        directionType: 'BEAR'
      },
      HOT: {
        name: '过热暴击 (>14万 / 时薪>=0.4%)',
        pctRange: [-2.10, -1.00],
        low: 7180.00,
        high: 7295.00,
        directionType: 'BEAR'
      },
      GOLDILOCKS: {
        name: '温和逼空证伪 (5万–8万)',
        pctRange: [0.60, 1.85],
        low: 7355.00,
        high: 7477.08,
        directionType: 'BULL'
      }
    }
  }
];

const INITIAL_ARCHIVED_LEDGER = {
  '2026-12-01': {
    archived: false,
    prevClose: '',
    open: '',
    high: '',
    low: '',
    close: '',
    intentScore: 25,
    macroChecks: { us10y: true, crude: true, dxy: true, usdjpy: true },
    note: '',
    nfpBranch: 'BASE'
  },
  '2026-12-02': {
    archived: false,
    prevClose: '',
    open: '',
    high: '',
    low: '',
    close: '',
    intentScore: 25,
    macroChecks: { us10y: false, crude: false, dxy: false, usdjpy: false },
    note: '',
    nfpBranch: 'BASE'
  },
  '2026-12-03': {
    archived: false,
    prevClose: '',
    open: '',
    high: '',
    low: '',
    close: '',
    intentScore: 25,
    macroChecks: { us10y: false, crude: false, dxy: false, usdjpy: false },
    note: '',
    nfpBranch: 'BASE'
  },
  '2026-12-04': {
    archived: false,
    prevClose: '',
    open: '',
    high: '',
    low: '',
    close: '',
    intentScore: 25,
    macroChecks: { us10y: false, crude: false, dxy: false, usdjpy: false },
    note: '',
    nfpBranch: 'BASE'
  }
};

// ============================================================================
// 3. LOCAL PYTHON FASTAPI BRIDGE TEMPLATE (Tradier + Moomoo OpenD + CNBC/YF)
// ============================================================================
const LOCAL_GATEWAY_PYTHON_CODE = `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Institutional Lens SPX v2.0 — 本地实时量化行情与期权链 GEX 桥接网关 (realtime_server.py)
聚合: Tradier 实盘期权链 ORATS Greeks + CNBC/yfinance 宏观跨资产 + Moomoo OpenD (可选)
启动方式:
  pip install fastapi uvicorn requests yfinance
  uvicorn realtime_server:app --host 127.0.0.1 --port 8765
"""

from datetime import datetime
import requests
import yfinance as yf
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

TRADIER_TOKEN = "YOUR_TRADIER_ACCESS_TOKEN"
TRADIER_BASE = "https://api.tradier.com/v1"

app = FastAPI(title="Institutional Lens Realtime Gateway v2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def compute_tradier_gex(spot: float) -> dict:
    if not TRADIER_TOKEN or TRADIER_TOKEN.startswith("YOUR_"):
        return {}
    headers = {"Authorization": f"Bearer {TRADIER_TOKEN}", "Accept": "application/json"}
    exp_r = requests.get(
        f"{TRADIER_BASE}/markets/options/expirations",
        params={"symbol": "SPX", "includeAllRoots": "true"},
        headers=headers,
        timeout=6,
    )
    exps = exp_r.json().get("expirations", {}).get("date", [])[:4]
    if not exps:
        return {}

    net_gex = 0.0
    local_0dte = 0.0
    strike_pos = {}
    strike_neg = {}
    strike_net = {}

    for idx, exp in enumerate(exps):
        ch_r = requests.get(
            f"{TRADIER_BASE}/markets/options/chains",
            params={"symbol": "SPX", "expiration": exp, "greeks": "true"},
            headers=headers,
            timeout=10,
        )
        opts = ch_r.json().get("options", {}).get("option", [])
        for o in opts:
            strike = float(o.get("strike") or 0)
            if abs(strike - spot) > 280:
                continue
            gamma = float((o.get("greeks") or {}).get("gamma") or 0)
            oi = float(o.get("open_interest") or 0)
            sign = 1.0 if o.get("option_type") == "call" else -1.0
            gex_b = sign * gamma * oi * 100.0 * (spot ** 2) * 0.01 / 1e9
            net_gex += gex_b
            if idx == 0:
                local_0dte += gex_b
            strike_net[strike] = strike_net.get(strike, 0.0) + gex_b
            if gex_b > 0:
                strike_pos[strike] = strike_pos.get(strike, 0.0) + gex_b
            else:
                strike_neg[strike] = strike_neg.get(strike, 0.0) + gex_b

    call_wall = max(strike_pos, key=strike_pos.get) if strike_pos else round(spot + 20, 2)
    put_wall = min(strike_neg, key=strike_neg.get) if strike_neg else round(spot - 95, 2)

    sorted_s = sorted(k for k in strike_net.keys() if abs(k - spot) <= 150)
    zero_flip = round(spot - 38.0, 2)
    for i in range(1, len(sorted_s)):
        s1, s2 = sorted_s[i - 1], sorted_s[i]
        g1, g2 = strike_net[s1], strike_net[s2]
        if g1 <= 0 <= g2 and (g2 - g1) != 0:
            zero_flip = round(s1 + (0.0 - g1) / (g2 - g1) * (s2 - s1), 2)
            break

    return {
        "netGex": round(net_gex, 2),
        "local0dteGex": round(local_0dte, 2),
        "callWall": round(call_wall, 2),
        "putWall": round(put_wall, 2),
        "zeroGammaFlip": zero_flip,
        "gexExpirationsScanned": exps,
    }


@app.get("/api/snapshot")
def get_live_snapshot():
    cnbc_url = (
        "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol"
        "?symbols=.SPX|.VIX|US10Y|US2Y|@CL.1|@LCO.1|.DXY|JPY%3D"
        "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1"
    )
    quotes = requests.get(cnbc_url, timeout=5).json()["FormattedQuoteResult"]["FormattedQuote"]
    qmap = {item["symbol"]: item for item in quotes}

    def fnum(val, default=0.0):
        if val is None:
            return default
        cleaned = str(val).replace(",", "").replace("%", "").replace("+", "").strip()
        try:
            return float(cleaned)
        except ValueError:
            return default

    spx = qmap.get(".SPX", {})
    vix = qmap.get(".VIX", {})
    u10 = qmap.get("US10Y", {})
    u02 = qmap.get("US2Y", {})
    wti = qmap.get("@CL.1", {})
    brn = qmap.get("@LCO.1", {})
    dxy = qmap.get(".DXY", {})
    jpy = qmap.get("JPY=", {})

    spot = fnum(spx.get("last"), 7395.20)
    gex_info = compute_tradier_gex(spot)

    return {
        "source": "LOCAL_QUANT_GATEWAY",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S ET"),
        "spxSpot": spot,
        "spxOpen": fnum(spx.get("open"), spot),
        "spxHigh": fnum(spx.get("high"), spot),
        "spxLow": fnum(spx.get("low"), spot),
        "spxPrevClose": fnum(spx.get("previous_day_closing"), spot),
        "spxChange": fnum(spx.get("change"), 0.0),
        "spxChangePct": fnum(spx.get("change_pct"), 0.0),
        "vixSpot": fnum(vix.get("last"), 19.91),
        "vixHigh": fnum(vix.get("high"), 22.10),
        "vixLow": fnum(vix.get("low"), 19.45),
        "vixPrevClose": fnum(vix.get("previous_day_closing"), 21.96),
        "vixChangePct": fnum(vix.get("change_pct"), 0.0),
        "us10y": fnum(u10.get("last"), 5.05),
        "us10yChangeBps": round(fnum(u10.get("change"), 0.0) * 100, 1),
        "us02y": fnum(u02.get("last"), 4.83),
        "wtiCrude": fnum(wti.get("last"), 86.35),
        "wtiChangePct": fnum(wti.get("change_pct"), 0.0),
        "brentCrude": fnum(brn.get("last"), 94.45),
        "brentChangePct": fnum(brn.get("change_pct"), 0.0),
        "dxy": fnum(dxy.get("last"), 104.50),
        "dxyChangePct": fnum(dxy.get("change_pct"), 0.0),
        "usdjpy": fnum(jpy.get("last"), 160.55),
        "usdjpyChangePct": fnum(jpy.get("change_pct"), 0.0),
        **gex_info,
    }
`;

// ============================================================================
// 4. NUMERIC PARSERS, GEX CALCULATOR & DETERMINISTIC CARBON ENGINE
// ============================================================================
function parseMarketNum(raw, fallback = null) {
  if (raw === undefined || raw === null || raw === '' || raw === 'UNCH' || raw === 'unch') {
    return raw === 'UNCH' || raw === 'unch' ? 0 : fallback;
  }
  const cleaned = String(raw).replace(/[,%\s+]/g, '');
  const val = parseFloat(cleaned);
  return Number.isFinite(val) ? val : fallback;
}

function getEasternDateString() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return '2026-12-01';
  }
}

function getEasternTimeLabel() {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(new Date()) + ' ET';
  } catch {
    return 'Live ET';
  }
}

function getEasternSessionContext(nowDate = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).formatToParts(nowDate);

    const p = {};
    parts.forEach((item) => {
      p[item.type] = item.value;
    });

    const hour = Number(p.hour || 0) % 24;
    const minute = Number(p.minute || 0);
    const mins = hour * 60 + minute;
    const dateStr = `${p.year}-${p.month}-${p.day}`;
    const weekdayMap = {
      Sun: '周日',
      Mon: '周一',
      Tue: '周二',
      Wed: '周三',
      Thu: '周四',
      Fri: '周五',
      Sat: '周六'
    };
    const cnWeekday = weekdayMap[p.weekday] || '';
    const shortDate = `${p.month}/${p.day} ${cnWeekday}`.trim();
    const clockHm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ET`;
    const isWeekend = p.weekday === 'Sat' || p.weekday === 'Sun';

    let phase = 'MIDDAY_PIN';
    let phaseBadge = '午盘 VWAP 换手期';
    if (isWeekend) {
      phase = 'WEEKEND_REVIEW';
      phaseBadge = '周末休市 · 下周墙位预锚定';
    } else if (mins < 570) {
      phase = 'PRE_MARKET';
      phaseBadge = '盘前宏观与夜盘校准';
    } else if (mins < 660) {
      phase = 'OPEN_DRIVE';
      phaseBadge = '早盘开盘脉冲期';
    } else if (mins < 840) {
      phase = 'MIDDAY_PIN';
      phaseBadge = '午盘锁价与杀波期';
    } else if (mins <= 960) {
      phase = 'LATE_CHARM_MOC';
      phaseBadge = '尾盘 Charm 衰减与 MOC 调仓期';
    } else {
      phase = 'AFTER_HOURS';
      phaseBadge = '盘后清算复盘与次日定调';
    }

    let upcomingCatalyst = '下一宏观窗口与周度 OPEX 交割';
    if (dateStr <= '2026-12-03') {
      upcomingCatalyst = '周五非农 (NFP) 与下周 FOMC 议息';
    } else if (dateStr === '2026-12-04') {
      upcomingCatalyst = '今日非农就业定价与下周 FOMC 点阵图';
    } else if (dateStr <= '2026-12-08') {
      upcomingCatalyst = '本周三 FOMC 利率决议与最新点阵图';
    } else if (dateStr === '2026-12-09') {
      upcomingCatalyst = '今日 14:00 FOMC 决议与鲍威尔发布会';
    } else if (p.weekday === 'Fri') {
      upcomingCatalyst = '今日周度期权交割 (Weekly OPEX) 与尾盘清算';
    }

    return {
      dateStr,
      shortDate,
      clockHm,
      phase,
      phaseBadge,
      upcomingCatalyst
    };
  } catch {
    return {
      dateStr: getEasternDateString(),
      shortDate: '实时交易日',
      clockHm: 'Live ET',
      phase: 'MIDDAY_PIN',
      phaseBadge: '盘中实时跟踪',
      upcomingCatalyst: '近期宏观催化与期权交割窗口'
    };
  }
}

function shiftIsoDate(dateStr, deltaDays) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function computeOfficialIceDxy(rates) {
  if (!rates) return null;
  const usdEur = Number(rates.EUR);
  const usdJpy = Number(rates.JPY);
  const usdGbp = Number(rates.GBP);
  const usdCad = Number(rates.CAD);
  const usdSek = Number(rates.SEK);
  const usdChf = Number(rates.CHF);
  if ([usdEur, usdJpy, usdGbp, usdCad, usdSek, usdChf].some((v) => !Number.isFinite(v) || v <= 0)) {
    return null;
  }
  const eurUsd = 1 / usdEur;
  const gbpUsd = 1 / usdGbp;
  return (
    50.14348112 *
    Math.pow(eurUsd, -0.576) *
    Math.pow(usdJpy, 0.136) *
    Math.pow(gbpUsd, -0.119) *
    Math.pow(usdCad, 0.091) *
    Math.pow(usdSek, 0.042) *
    Math.pow(usdChf, 0.036)
  );
}

function computeLiveGexFromChains(chainsByExp, spot) {
  const expDates = Object.keys(chainsByExp || {}).sort();
  if (!expDates.length || !Number.isFinite(spot) || spot <= 0) {
    return {};
  }
  let netGex = 0;
  let local0dteGex = 0;
  const strikePos = {};
  const strikeNeg = {};
  const strikeNet = {};

  expDates.forEach((exp, idx) => {
    const opts = chainsByExp[exp] || [];
    opts.forEach((o) => {
      const strike = Number(o.strike || 0);
      if (!strike || Math.abs(strike - spot) > 280) return;
      const gamma = Number(o.greeks?.gamma || 0);
      const oi = Number(o.open_interest || 0);
      if (!gamma || !oi) return;
      const sign = o.option_type === 'call' ? 1 : -1;
      const gexB = (sign * gamma * oi * 100 * spot * spot * 0.01) / 1e9;
      netGex += gexB;
      if (idx === 0) local0dteGex += gexB;
      strikeNet[strike] = (strikeNet[strike] || 0) + gexB;
      if (gexB > 0) {
        strikePos[strike] = (strikePos[strike] || 0) + gexB;
      } else {
        strikeNeg[strike] = (strikeNeg[strike] || 0) + gexB;
      }
    });
  });

  let callWall = Number((spot + 20).toFixed(2));
  let maxPos = -Infinity;
  Object.entries(strikePos).forEach(([s, val]) => {
    if (val > maxPos) {
      maxPos = val;
      callWall = Number(s);
    }
  });

  let putWall = Number((spot - 95).toFixed(2));
  let minNeg = Infinity;
  Object.entries(strikeNeg).forEach(([s, val]) => {
    if (val < minNeg) {
      minNeg = val;
      putWall = Number(s);
    }
  });

  const sortedStrikes = Object.keys(strikeNet)
    .map(Number)
    .filter((k) => Math.abs(k - spot) <= 150)
    .sort((a, b) => a - b);

  let zeroGammaFlip = Number((spot - 38).toFixed(2));
  for (let i = 1; i < sortedStrikes.length; i += 1) {
    const s1 = sortedStrikes[i - 1];
    const s2 = sortedStrikes[i];
    const g1 = strikeNet[s1];
    const g2 = strikeNet[s2];
    if (g1 <= 0 && g2 >= 0 && g2 !== g1) {
      zeroGammaFlip = Number((s1 + ((0 - g1) / (g2 - g1)) * (s2 - s1)).toFixed(2));
      break;
    }
  }

  return {
    netGex: Number(netGex.toFixed(2)),
    local0dteGex: Number(local0dteGex.toFixed(2)),
    callWall: Number(callWall.toFixed(2)),
    putWall: Number(putWall.toFixed(2)),
    zeroGammaFlip,
    gexExpirationsScanned: expDates
  };
}

function getMondayOfEtWeek(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const dow = dt.getUTCDay(); // 0=Sun, 1=Mon ... 6=Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  return shiftIsoDate(dateStr, offsetToMon);
}

function formatShortMd(dateStr) {
  const parts = String(dateStr).split('-');
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : dateStr;
}

function formatWeekRangeLabel(mondayStr) {
  if (mondayStr === '2026-11-30') {
    return '12/01–12/04 · 首周盲测';
  }
  const friStr = shiftIsoDate(mondayStr, 4);
  return `${formatShortMd(mondayStr)}–${formatShortMd(friStr)} 交易周`;
}

function buildRollingWeekDays(mondayStr, mkt, savedPlan) {
  // Week 1 (2026-12-01 to 2026-12-04): Strictly preserve the immutable 4-day blind-test baseline
  if (mondayStr === '2026-11-30') {
    return LOCKED_LEDGER_DAYS;
  }
  // If user already froze this week's baseline into cloud storage, return exact locked plan
  if (savedPlan && Array.isArray(savedPlan.days) && savedPlan.days.length > 0) {
    return savedPlan.days;
  }

  // Otherwise, dynamically project Mon–Fri structure from current SPX, VIX implied move & Gamma walls
  const spot = mkt?.spxSpot || 7395.20;
  const vix = mkt?.vixSpot || 19.91;
  const sma200 = mkt?.sma200 || 7356.87;
  const callWall = mkt?.callWall || Number((spot + 24).toFixed(2));
  const putWall = mkt?.putWall || Number((spot - 85).toFixed(2));
  const dailyBand = Math.max(26, Math.round(((spot * (vix / 100)) / Math.sqrt(252)) * 0.68));
  const aboveSma = spot >= sma200;
  const macroTight = (mkt?.us10y || 5.0) >= 5.0 || (mkt?.dxy || 104.5) >= 104.35;

  const weekdayNames = ['周一', '周二', '周三', '周四', '周五'];
  return weekdayNames.map((wdName, idx) => {
    const dateId = shiftIsoDate(mondayStr, idx);
    const [, mm, dd] = dateId.split('-').map(Number);
    const isFomcTue = dateId === '2026-12-08';
    const isFomcWed = dateId === '2026-12-09';

    if (idx === 0) {
      return {
        id: dateId,
        shortDay: `${wdName} ${formatShortMd(dateId)}`,
        dayLabel: `${wdName} · ${mm}月${dd}日`,
        catalysts: '周初机构仓位定调 · 0DTE 期权墙位重锚定',
        lockedIntent: aboveSma
          ? `依托 ${sma200.toFixed(0)} 均线支撑控盘换手，压制日内隐波测试上方 ${callWall.toFixed(0)} 阻力墙`
          : `均线下方负 Gamma 惯性承压，观察 ${putWall.toFixed(0)} 支撑带被动对冲买盘`,
        lockedDirectionLabel: aboveSma ? '偏强震荡 (+0.1% 至 +0.6%)' : '弱势震荡 (-0.6% 至 +0.1%)',
        directionType: aboveSma ? 'BULL' : 'BEAR',
        expectedRegimes: aboveSma
          ? ['PIN_AND_CRUSH', 'BULL_TRAP_DIST']
          : ['NEG_GAMMA_CASCADE', 'PIN_AND_CRUSH'],
        pctRange: aboveSma ? [0.10, 0.60] : [-0.60, 0.10],
        lockedLow: Math.round(spot - dailyBand * 0.65),
        lockedHigh: Math.round(spot + dailyBand * 0.85),
        triggerNote: `上阻 ${callWall.toFixed(0)} / 枢轴 ${sma200.toFixed(0)}`,
        defaultPrevClose: Number(spot.toFixed(2))
      };
    }
    if (idx === 1) {
      return {
        id: dateId,
        shortDay: `${wdName} ${formatShortMd(dateId)}`,
        dayLabel: `${wdName} · ${mm}月${dd}日`,
        catalysts: isFomcTue
          ? 'FOMC 议息会议首日 · 机构跨期 Put/Call 保护锁仓'
          : '周二宏观数据验证 · 美债长端利率与科技权重联动',
        lockedIntent: '主力利用事件前低波窗口调整跨期 Delta，窄幅锁价双向清理超短线追单',
        lockedDirectionLabel: '冲高回落 / 十字星 (-0.3% 至 +0.2%)',
        directionType: 'DOJI_FADE',
        expectedRegimes: ['PIN_AND_CRUSH', 'BULL_TRAP_DIST'],
        pctRange: [-0.30, 0.20],
        lockedLow: Math.round(spot - dailyBand * 0.75),
        lockedHigh: Math.round(spot + dailyBand * 0.80),
        triggerNote: `多空锁价中枢 ${Math.round(spot)}`,
        defaultPrevClose: Number(spot.toFixed(2))
      };
    }
    if (idx === 2) {
      return {
        id: dateId,
        shortDay: `${wdName} ${formatShortMd(dateId)}`,
        dayLabel: `${wdName} · ${mm}月${dd}日`,
        catalysts: isFomcWed
          ? '14:00 美联储 FOMC 利率决议与最新点阵图 · 14:30 发布会'
          : '周中宏观通胀/就业催化 · VIX 期限结构重定价',
        lockedIntent: isFomcWed
          ? '决议公布瞬间双向扫损 0DTE，随后按点阵图终端利率斜率释放单边 Gamma 趋势'
          : macroTight
          ? '高利率与强美元环境下逢高派发科技权重，测试下方 Gamma 翻转位'
          : '借隐波回落触发 Vanna 空头回补，上攻波段阻力墙',
        lockedDirectionLabel: macroTight ? '宽幅震荡偏空 (-0.8% 至 -0.2%)' : '震荡收涨 (+0.2% 至 +0.8%)',
        directionType: macroTight ? 'BEAR' : 'BULL',
        expectedRegimes: macroTight
          ? ['BULL_TRAP_DIST', 'NEG_GAMMA_CASCADE']
          : ['VANNA_SQUEEZE', 'PIN_AND_CRUSH'],
        pctRange: macroTight ? [-0.80, -0.20] : [0.20, 0.80],
        lockedLow: Math.round(spot - dailyBand * 1.15),
        lockedHigh: Math.round(spot + dailyBand * 0.95),
        triggerNote: `关键翻转位 ${(mkt?.zeroGammaFlip || sma200).toFixed(0)}`,
        defaultPrevClose: Number(spot.toFixed(2))
      };
    }
    if (idx === 3) {
      return {
        id: dateId,
        shortDay: `${wdName} ${formatShortMd(dateId)}`,
        dayLabel: `${wdName} · ${mm}月${dd}日`,
        catalysts: '08:30 初请失业金人数 · 机构周度调仓窗口',
        lockedIntent: macroTight
          ? '消化利率与汇率紧缩信号，失守日内支撑后做市商顺势对冲放大回撤'
          : '回踩均线支撑确认承接力度，买方机构择机滚动多头价差',
        lockedDirectionLabel: macroTight ? '震荡收跌 (-0.9% 至 -0.3%)' : '回踩收涨 (+0.1% 至 +0.7%)',
        directionType: macroTight ? 'BEAR' : 'BULL',
        expectedRegimes: macroTight
          ? ['NEG_GAMMA_CASCADE', 'CARRY_UNWIND_SHOCK']
          : ['PIN_AND_CRUSH', 'VANNA_SQUEEZE'],
        pctRange: macroTight ? [-0.90, -0.30] : [0.10, 0.70],
        lockedLow: Math.round(spot - dailyBand * 1.10),
        lockedHigh: Math.round(spot + dailyBand * 0.70),
        triggerNote: `支撑防线 ${putWall.toFixed(0)}`,
        defaultPrevClose: Number(spot.toFixed(2))
      };
    }
    return {
      id: dateId,
      shortDay: `${wdName} ${formatShortMd(dateId)}`,
      dayLabel: `${wdName} · ${mm}月${dd}日`,
      catalysts: '周五周度期权交割 (Weekly OPEX) · 10:00 密歇根预期/流动性清算',
      lockedIntent: '周度期权集中到期引发 Charm/Vanna 尾盘收敛或顺势去杠杆，严防尾盘 MOC 异动',
      lockedDirectionLabel: macroTight ? '交割偏空 (-0.7% 至 -0.1%)' : '收敛收涨 (+0.1% 至 +0.6%)',
      directionType: macroTight ? 'BEAR' : 'BULL',
      expectedRegimes: macroTight
        ? ['NEG_GAMMA_CASCADE', 'PIN_AND_CRUSH']
        : ['PIN_AND_CRUSH', 'VANNA_SQUEEZE'],
      pctRange: macroTight ? [-0.70, -0.10] : [0.10, 0.60],
      lockedLow: Math.round(spot - dailyBand * 1.25),
      lockedHigh: Math.round(spot + dailyBand * 0.85),
      triggerNote: `周度极值带 [${Math.round(spot - dailyBand * 1.25)} – ${Math.round(spot + dailyBand * 0.85)}]`,
      defaultPrevClose: Number(spot.toFixed(2))
    };
  });
}

const DEPLOY_COMMANDS_SNIPPET = `# 1. 本地创建 Vite + React 独立工程
npm create vite@latest institutional-lens-spx -- --template react
cd institutional-lens-spx
npm install lucide-react firebase
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# 2. 将当前 App.jsx 覆盖至 src/App.jsx 后本地启动
npm run dev

# 3. 一键免费发布至 Vercel 公网 HTTPS 域名
npx vercel --prod`;

// Deterministic Carbon Institutional Regime State Machine (5 States + Live Auto-Updating Report)
function buildLiveStateNarratives(stateId, mkt, sessionCtx, deltaInfo) {
  const span = Math.max(0.5, (mkt.spxHigh ?? mkt.spxSpot) - (mkt.spxLow ?? mkt.spxSpot));
  const rangePct = Math.max(
    0,
    Math.min(100, Math.round(((mkt.spxSpot - mkt.spxLow) / span) * 100))
  );
  const pullbackFromHigh = Math.max(0, Number((mkt.spxHigh - mkt.spxSpot).toFixed(2)));
  const bounceFromLow = Math.max(0, Number((mkt.spxSpot - mkt.spxLow).toFixed(2)));
  const distCall = Number((mkt.callWall - mkt.spxSpot).toFixed(2));
  const distSma = Number((mkt.spxSpot - mkt.sma200).toFixed(2));
  const upperTarget = Math.max(mkt.fib618 || 7477.08, Number((mkt.callWall + 55).toFixed(2)));

  const tickNote =
    deltaInfo && Math.abs(deltaInfo.spxDelta) >= 0.05
      ? `（较前次采样 ${deltaInfo.spxDelta > 0 ? '+' : ''}${deltaInfo.spxDelta.toFixed(2)} 点）`
      : '';

  const phase = sessionCtx?.phase || 'MIDDAY_PIN';
  const shortDate = sessionCtx?.shortDate || '';
  const clockHm = sessionCtx?.clockHm || 'Live ET';
  const catalyst = sessionCtx?.upcomingCatalyst || '宏观事件窗口';

  if (stateId === 'BULL_TRAP_DIST') {
    let buyLead = '';
    if (phase === 'OPEN_DRIVE') {
      buyLead = `${shortDate} 早盘 (${clockHm}) 借高开脉冲推过 200D 均线 (${mkt.sma200.toFixed(2)}) 制造多头共识，SPX 现报 ${mkt.spxSpot.toFixed(2)}${tickNote}，`;
    } else if (phase === 'MIDDAY_PIN') {
      buyLead = `${shortDate} 午盘 (${clockHm}) SPX 处于日内波幅 ${rangePct}% 分位 (${mkt.spxSpot.toFixed(2)}${tickNote})，距上方阻力墙 ${mkt.callWall.toFixed(2)} 仅 ${distCall >= 0 ? '+' : ''}${distCall} 点，主力正通过 VWAP 算法分批派发正股筹码，`;
    } else if (phase === 'LATE_CHARM_MOC') {
      buyLead = `${shortDate} 尾盘调仓窗口 (${clockHm}) SPX 报 ${mkt.spxSpot.toFixed(2)}${tickNote}（较日高 ${mkt.spxHigh.toFixed(2)} 回落 ${pullbackFromHigh} 点），买方机构趁收盘前 MOC 流动性池在 ${mkt.callWall.toFixed(2)} 阻力下逢高减仓兑现，`;
    } else {
      buyLead = `${shortDate} (${sessionCtx?.phaseBadge}) SPX 定格于 ${mkt.spxSpot.toFixed(2)}（高于 200D 均线 +${distSma} 点），买方主力维持在 ${mkt.callWall.toFixed(2)} 阻力带下方逢高换手定调，`;
    }

    const buyMacro =
      mkt.us10y >= 5.0
        ? `规避 10Y 美债 ${mkt.us10y.toFixed(3)}% 与 WTI $${mkt.wtiCrude.toFixed(2)} 的杀估值反噬，并借 VIX ${mkt.vixSpot.toFixed(2)} 低波窗口增配${catalyst}看跌保护。`
        : `在 DXY ${mkt.dxy.toFixed(2)} 与上方 ${mkt.callWall.toFixed(2)} 未有效突破前严控追高仓位，围绕${catalyst}逢高锁定多头浮盈。`;

    let dealerText = '';
    if (phase === 'OPEN_DRIVE') {
      dealerText = `早盘被动对冲散户追买的 0DTE Call (${mkt.local0dteGex >= 0 ? '+' : ''}${mkt.local0dteGex.toFixed(2)}B) 助推指数试探 ${mkt.spxHigh.toFixed(2)}，但逼近 ${mkt.callWall.toFixed(2)} Call Wall 后期货补买斜率迅速钝化。`;
    } else if (phase === 'LATE_CHARM_MOC') {
      dealerText = `进入尾盘最后两小时，虚值 0DTE Call 的 Charm 时间衰减显著加速，做市商逐步平掉日内期货多头对冲单，令指数在 ${mkt.callWall.toFixed(2)} 下方承压收敛。`;
    } else if (phase === 'AFTER_HOURS' || phase === 'PRE_MARKET' || phase === 'WEEKEND_REVIEW') {
      dealerText = `日内 0DTE 锁价效应出清后，跨期净 GEX (${mkt.netGex.toFixed(2)}B) 重回主导；下个交易时段重点盯防 ${mkt.zeroGammaFlip.toFixed(2)} 翻转位得失。`;
    } else {
      dealerText = `午盘围绕 [${mkt.spxLow.toFixed(0)}–${mkt.spxHigh.toFixed(0)}] 机械高抛低吸对冲局部 Gamma，逼近 ${mkt.callWall.toFixed(2)} Call Wall 时被动挂出期货卖单压制上行空间。`;
    }

    return {
      buySideAction: buyLead + buyMacro,
      dealerAction: dealerText,
      tacticalNote: `风控锚点：未放量站稳 ${(mkt.callWall + 0.5).toFixed(1)} 前拦截高位裸 Call；跌穿 ${mkt.zeroGammaFlip.toFixed(1)} 则转入顺势看空。`
    };
  }

  if (stateId === 'PIN_AND_CRUSH') {
    const buySideAction =
      `${shortDate} (${clockHm}) 趁 VIX 运行于 ${mkt.vixSpot.toFixed(2)}（日内 ${mkt.vixChangePct >= 0 ? '+' : ''}${mkt.vixChangePct.toFixed(2)}%，低点 ${mkt.vixLow.toFixed(2)}）的低权利金窗口，` +
      `买方机构在 SPX ${mkt.spxSpot.toFixed(2)}${tickNote} 横盘期低成本扫货针对${catalyst}的跨日 Put 价差保护。`;

    const dealerAction =
      phase === 'LATE_CHARM_MOC'
        ? `尾盘 0DTE Charm 与隐波回落（Vanna）共振，做市商围绕日内中枢 ${((mkt.spxHigh + mkt.spxLow) / 2).toFixed(1)} 双向收敛对冲，将指数窄幅钉在 ${mkt.callWall.toFixed(0)} 下方直至收盘清算。`
        : `局部正 Gamma (${mkt.local0dteGex >= 0 ? '+' : ''}${mkt.local0dteGex.toFixed(2)}B) 驱动做市商在 ${mkt.spxLow.toFixed(1)}–${mkt.spxHigh.toFixed(1)} 区间逆势高抛低吸锁死实际波动率，伴随 IV 压缩同步削减多头对冲敞口。`;

    return {
      buySideAction,
      dealerAction,
      tacticalNote: `风控锚点：IV 处于日内低位区（VIX ${mkt.vixSpot.toFixed(2)}），买方价差保护（Put Debit Spread）赔率显著优于追涨日内期权。`
    };
  }

  if (stateId === 'NEG_GAMMA_CASCADE') {
    const buySideAction =
      `${shortDate} (${clockHm}) SPX 报 ${mkt.spxSpot.toFixed(2)}${tickNote}（距 200D 均线 ${distSma >= 0 ? '+' : ''}${distSma} 点），` +
      `买方主力主动撤离下方现货承接买单，趁 VIX 抬升至 ${mkt.vixSpot.toFixed(2)} 分批兑现前期囤积的 Put 保护并顺势施压。`;

    const dealerAction =
      phase === 'LATE_CHARM_MOC'
        ? `失守 ${mkt.zeroGammaFlip.toFixed(2)} 翻转位进入跨期深度负 Gamma (${mkt.netGex.toFixed(2)}B) 区域，尾盘实值 Put Delta 膨胀迫使做市商在收盘前顺势抛售标普期货，下探 ${mkt.putWall.toFixed(2)} Put 墙。`
        : `跌入 ${mkt.zeroGammaFlip.toFixed(2)} 下方负 Gamma (${mkt.netGex.toFixed(2)}B) 顺势通道后，做市商为维持 Delta 中性被迫“越跌越卖”期货，放大回撤斜率指向 ${mkt.putWall.toFixed(2)} 支撑。`;

    return {
      buySideAction,
      dealerAction,
      tacticalNote: `风控锚点：负 Gamma 助跌激活中，反抽未收复 ${mkt.sma200.toFixed(1)} 前严禁左侧接飞刀，下方第一目标支撑 ${mkt.putWall.toFixed(1)}。`
    };
  }

  if (stateId === 'VANNA_SQUEEZE') {
    const buySideAction =
      `${shortDate} (${clockHm}) SPX 现报 ${mkt.spxSpot.toFixed(2)}${tickNote}（日低反弹 +${bounceFromLow} 点），有效站上 ${mkt.callWall.toFixed(2)} 证伪线！` +
      `诱多假设正式证伪，CTA 趋势量化与空头回补资金合力上攻 ${upperTarget.toFixed(2)} 目标位。`;

    const dealerAction =
      `突破 ${mkt.callWall.toFixed(2)} Call Wall 叠加 VIX 回落至 ${mkt.vixSpot.toFixed(2)} (${mkt.vixChangePct >= 0 ? '+' : ''}${mkt.vixChangePct.toFixed(2)}%) 触发强烈正向 Vanna 效应，做市商被迫在期货端顺势追买补多放大逼空动能。`;

    return {
      buySideAction,
      dealerAction,
      tacticalNote: `风控锚点：右侧逼空证伪已成立，以 ${mkt.callWall.toFixed(1)} 作为回踩防守线顺势跟进多头信号。`
    };
  }

  // CARRY_UNWIND_SHOCK
  const isUnwind = mkt.usdjpy <= mkt.usdjpyUnwindLine || mkt.usdjpyChangePct <= -0.85;
  const buySideAction = isUnwind
    ? `${shortDate} (${clockHm}) USD/JPY 急挫至 ${mkt.usdjpy.toFixed(2)} (${mkt.usdjpyChangePct.toFixed(2)}%) 击穿 ${mkt.usdjpyUnwindLine} 断头线，跨市场日元融资套息盘紧急抛售美股高 Beta 科技权重换回日元去杠杆。`
    : `${shortDate} (${clockHm}) USD/JPY 升至 ${mkt.usdjpy.toFixed(2)} 深入 160.50+ 日本财务省干预雷区，宏观对冲基金高度戒备汇市突袭引发 SPX (${mkt.spxSpot.toFixed(2)}) 跨市场抽水。`;

  const dealerAction =
    `汇率波动率外溢推高美股期权短期偏度（Skew），VIX 报 ${mkt.vixSpot.toFixed(2)}，做市商迅速拉宽盘口价差并按跨期负 Gamma (${mkt.netGex.toFixed(2)}B) 加速对冲尾部下行 Delta。`;

  return {
    buySideAction,
    dealerAction,
    tacticalNote: `风控锚点：紧盯 USD/JPY ${mkt.usdjpyUnwindLine} 平仓线与 ${mkt.usdjpyIntervention} 干预红线，仓位乘数已自动收紧控险。`
  };
}

function evaluateInstitutionalIntent(
  mkt,
  sessionCtx = getEasternSessionContext(),
  deltaInfo = null
) {
  const distToCallWall = mkt.callWall - mkt.spxSpot;
  const distTo200d = mkt.spxSpot - mkt.sma200;
  const distToPutWall = mkt.spxSpot - mkt.putWall;

  // Macro Tightness / Divergence Signals
  const macroPressures = [];
  if (mkt.us10y >= 5.0) {
    macroPressures.push(`10Y 美债突破 5% 红线 (${mkt.us10y.toFixed(3)}%)`);
  }
  if (mkt.dxy >= 104.35) {
    macroPressures.push(`DXY 强美元逼近前高 (${mkt.dxy.toFixed(2)})`);
  }
  if (mkt.wtiCrude >= 85.0 || mkt.brentCrude >= 92.0) {
    macroPressures.push(`原油通胀溢价走阔 (WTI $${mkt.wtiCrude.toFixed(2)} / Brent $${mkt.brentCrude.toFixed(2)})`);
  }
  const macroPressureCount = macroPressures.length;

  // 1. BULL_TRAP_DIST (拉高派发诱多)
  let bullTrapScore = 0;
  if (mkt.spxSpot >= mkt.sma200 && mkt.spxSpot <= mkt.callWall + 2.5) {
    bullTrapScore += 32;
  }
  if (
    (distToCallWall >= -2.5 && distToCallWall <= 28) ||
    (mkt.spxHigh >= mkt.callWall - 8 && mkt.spxHigh - mkt.spxSpot >= 10)
  ) {
    bullTrapScore += 28;
  }
  if (macroPressureCount >= 2 && mkt.spxChangePct > 0) {
    bullTrapScore += 28;
  } else if (macroPressureCount >= 1) {
    bullTrapScore += 14;
  }
  if (mkt.vixChangePct <= -4.0) {
    bullTrapScore += 12;
  }
  if (mkt.spxSpot > mkt.callWall + 4.5 && mkt.us10y < 5.0) {
    bullTrapScore = Math.max(0, bullTrapScore - 60);
  }
  bullTrapScore = Math.min(98, Math.max(5, Math.round(bullTrapScore)));

  // 2. PIN_AND_CRUSH (锁价砸波囤保护)
  let pinCrushScore = 0;
  if (mkt.vixChangePct <= -5.0) {
    pinCrushScore += Math.min(42, Math.round(Math.abs(mkt.vixChangePct) * 3.8));
  } else if (mkt.vixSpot <= 20.2) {
    pinCrushScore += 22;
  }
  if (mkt.spxSpot >= mkt.zeroGammaFlip && mkt.spxSpot <= mkt.callWall + 2) {
    pinCrushScore += 28;
  }
  if (mkt.local0dteGex > 0) {
    pinCrushScore += Math.min(24, Math.round(mkt.local0dteGex * 4.5));
  }
  pinCrushScore = Math.min(98, Math.max(5, Math.round(pinCrushScore)));

  // 3. NEG_GAMMA_CASCADE (跌穿均线负Gamma助跌)
  let negGammaScore = 0;
  if (mkt.spxSpot < mkt.sma200 || mkt.spxSpot < mkt.zeroGammaFlip) {
    negGammaScore += 48;
    const depth = Math.max(mkt.sma200 - mkt.spxSpot, mkt.zeroGammaFlip - mkt.spxSpot);
    negGammaScore += Math.min(22, Math.max(0, Math.round(depth * 0.75)));
  } else if (distTo200d <= 12) {
    negGammaScore += 20;
  }
  if (mkt.netGex < -15) {
    negGammaScore += 18;
  }
  if (mkt.vixChangePct >= 4.0) {
    negGammaScore += 12;
  }
  negGammaScore = Math.min(98, Math.max(5, Math.round(negGammaScore)));

  // 4. VANNA_SQUEEZE (站稳7416逼空证伪)
  let vannaSqueezeScore = 0;
  const breakoutLine = Math.max(7416.0, mkt.callWall + 0.5);
  if (mkt.spxSpot >= breakoutLine) {
    vannaSqueezeScore += 58;
    vannaSqueezeScore += Math.min(20, Math.round((mkt.spxSpot - breakoutLine) * 0.8));
  } else if (distToCallWall <= 5 && mkt.us10y < 4.95) {
    vannaSqueezeScore += 22;
  }
  if (mkt.vixChangePct < -3.0 && mkt.spxSpot >= breakoutLine - 2) {
    vannaSqueezeScore += 15;
  }
  if (mkt.us10y < 5.0 && mkt.dxy < 104.2) {
    vannaSqueezeScore += 12;
  }
  vannaSqueezeScore = Math.min(98, Math.max(4, Math.round(vannaSqueezeScore)));

  // 5. CARRY_UNWIND_SHOCK (日元套息踩踏 / 干预雷区)
  let carryShockScore = 14;
  let carryState = 'STABLE'; // STABLE | INTERVENTION_WATCH | UNWIND_ACTIVE
  if (mkt.usdjpy <= mkt.usdjpyUnwindLine || mkt.usdjpyChangePct <= -0.85) {
    carryState = 'UNWIND_ACTIVE';
    carryShockScore = Math.min(97, 82 + Math.round(Math.max(0, mkt.usdjpyUnwindLine - mkt.usdjpy) * 10));
  } else if (mkt.usdjpy >= mkt.usdjpyIntervention) {
    carryState = 'INTERVENTION_WATCH';
    carryShockScore = Math.min(76, 56 + Math.round((mkt.usdjpy - mkt.usdjpyIntervention) * 14));
  }

  const bullTrapNarrative = buildLiveStateNarratives('BULL_TRAP_DIST', mkt, sessionCtx, deltaInfo);
  const pinCrushNarrative = buildLiveStateNarratives('PIN_AND_CRUSH', mkt, sessionCtx, deltaInfo);
  const negGammaNarrative = buildLiveStateNarratives('NEG_GAMMA_CASCADE', mkt, sessionCtx, deltaInfo);
  const vannaNarrative = buildLiveStateNarratives('VANNA_SQUEEZE', mkt, sessionCtx, deltaInfo);
  const carryNarrative = buildLiveStateNarratives('CARRY_UNWIND_SHOCK', mkt, sessionCtx, deltaInfo);

  const states = [
    {
      id: 'BULL_TRAP_DIST',
      label: '拉高派发诱多',
      enLabel: 'Bull Trap & Distribution',
      weight: bullTrapScore,
      accent: '#ff9500',
      badgeBg: '#fff6e8',
      badgeText: '#b25000',
      buySideAction: bullTrapNarrative.buySideAction,
      dealerAction: bullTrapNarrative.dealerAction,
      tacticalNote: bullTrapNarrative.tacticalNote,
      allowChaseCall: false,
      putSpreadFavorable: true,
      baseSizeMult: 0.65
    },
    {
      id: 'PIN_AND_CRUSH',
      label: '锁价砸波囤保护',
      enLabel: 'Gamma Pin & IV Crush',
      weight: pinCrushScore,
      accent: '#af52de',
      badgeBg: '#f6edfc',
      badgeText: '#7d2ae8',
      buySideAction: pinCrushNarrative.buySideAction,
      dealerAction: pinCrushNarrative.dealerAction,
      tacticalNote: pinCrushNarrative.tacticalNote,
      allowChaseCall: false,
      putSpreadFavorable: true,
      baseSizeMult: 0.70
    },
    {
      id: 'NEG_GAMMA_CASCADE',
      label: '跌穿均线负Gamma助跌',
      enLabel: 'Negative Gamma Cascade',
      weight: negGammaScore,
      accent: '#ff3b30',
      badgeBg: '#fff0ef',
      badgeText: '#d70015',
      buySideAction: negGammaNarrative.buySideAction,
      dealerAction: negGammaNarrative.dealerAction,
      tacticalNote: negGammaNarrative.tacticalNote,
      allowChaseCall: false,
      putSpreadFavorable: false,
      baseSizeMult: 0.50
    },
    {
      id: 'VANNA_SQUEEZE',
      label: '站稳7416逼空证伪',
      enLabel: 'Breakout Vanna Squeeze',
      weight: vannaSqueezeScore,
      accent: '#34c759',
      badgeBg: '#eafaf0',
      badgeText: '#1d8338',
      buySideAction: vannaNarrative.buySideAction,
      dealerAction: vannaNarrative.dealerAction,
      tacticalNote: vannaNarrative.tacticalNote,
      allowChaseCall: true,
      putSpreadFavorable: false,
      baseSizeMult: 1.00
    },
    {
      id: 'CARRY_UNWIND_SHOCK',
      label: '日元套息踩踏冲击',
      enLabel: 'Yen Carry Unwind Shock',
      weight: carryShockScore,
      accent: carryState === 'UNWIND_ACTIVE' ? '#ff3b30' : '#ff9500',
      badgeBg: carryState === 'UNWIND_ACTIVE' ? '#fff0ef' : '#fff6e8',
      badgeText: carryState === 'UNWIND_ACTIVE' ? '#d70015' : '#b25000',
      buySideAction: carryNarrative.buySideAction,
      dealerAction: carryNarrative.dealerAction,
      tacticalNote: carryNarrative.tacticalNote,
      allowChaseCall: false,
      putSpreadFavorable: mkt.vixSpot < 22,
      baseSizeMult: carryState === 'UNWIND_ACTIVE' ? 0.35 : 0.60
    }
  ];

  const sortedStates = [...states].sort((a, b) => b.weight - a.weight);
  const activeState = sortedStates[0];
  const secondaryState = sortedStates[1];

  // Position Multiplier Modulation
  let finalMultiplier = activeState.baseSizeMult;
  if (carryState === 'UNWIND_ACTIVE') {
    finalMultiplier = Math.min(finalMultiplier, 0.35);
  } else if (carryState === 'INTERVENTION_WATCH') {
    finalMultiplier = Math.min(finalMultiplier, 0.65);
  }

  // Conditional Top Apple Banners
  const alerts = [];
  if (mkt.usdjpy <= mkt.usdjpyUnwindLine) {
    alerts.push({
      id: 'fx_unwind',
      tone: 'red',
      title: `日元套息平仓冲击已触发 · USD/JPY ${mkt.usdjpy.toFixed(2)}`,
      detail: `已跌穿 ${mkt.usdjpyUnwindLine} 套息断头线，警惕高杠杆日元融资盘连环减仓美股科技股与负 Gamma 共振。`
    });
  } else if (mkt.usdjpy >= mkt.usdjpyIntervention) {
    alerts.push({
      id: 'fx_intervention',
      tone: 'orange',
      title: `日本财务省干预警戒区 · USD/JPY ${mkt.usdjpy.toFixed(2)}`,
      detail: `汇率突破 160.50 红线：短期套息缓冲仍在，但需严防官方突袭买日元或日本央行鹰派表态引发闪崩。`
    });
  }

  if (mkt.us10y >= 5.0 && mkt.spxSpot > mkt.sma200) {
    alerts.push({
      id: 'bond_equity_div',
      tone: 'orange',
      title: `股债重度背离预警 · US10Y ${mkt.us10y.toFixed(3)}% vs SPX ${mkt.spxSpot.toFixed(2)}`,
      detail: `10年期美债站上 5.00% 杀估值水位且原油走高，标普仍维持在 200D 均线上方，呈现典型高位诱多换手背离。`
    });
  }

  const macroAlignmentPct = Math.min(99, Math.round(40 + macroPressureCount * 19));
  const microStructurePct = Math.min(
    99,
    Math.round((activeState.weight * 0.65) + (secondaryState.weight * 0.35))
  );

  return {
    distToCallWall,
    distTo200d,
    distToPutWall,
    macroPressureCount,
    macroPressures,
    carryState,
    states,
    sortedStates,
    activeState,
    secondaryState,
    finalMultiplier: Number(finalMultiplier.toFixed(2)),
    alerts,
    rings: {
      primary: activeState.weight,
      micro: microStructurePct,
      macro: macroAlignmentPct
    }
  };
}

// 100-Point Quantitative Grading Engine for View 2
function computeDayAuditScore(dayCfg, entry) {
  const prevClose = parseFloat(entry.prevClose) || dayCfg.defaultPrevClose;
  const open = parseFloat(entry.open);
  const high = parseFloat(entry.high);
  const low = parseFloat(entry.low);
  const close = parseFloat(entry.close);

  if ([prevClose, open, high, low, close].some((v) => !Number.isFinite(v) || v <= 0)) {
    return null;
  }

  let pctRange = dayCfg.pctRange;
  let predLow = dayCfg.lockedLow;
  let predHigh = dayCfg.lockedHigh;
  let dirType = dayCfg.directionType;

  if (dayCfg.id === '2026-12-04' && dayCfg.nfpBranches && entry.nfpBranch) {
    const branch = dayCfg.nfpBranches[entry.nfpBranch] || dayCfg.nfpBranches.BASE;
    pctRange = branch.pctRange;
    predLow = branch.low;
    predHigh = branch.high;
    dirType = branch.directionType;
  }

  const actualPct = ((close - prevClose) / prevClose) * 100;
  const upperWick = high - Math.max(open, close);
  const fullSpan = Math.max(0.01, high - low);
  const hasUpperRejection = upperWick / fullSpan >= 0.28;
  const inBand = actualPct >= pctRange[0] && actualPct <= pctRange[1];

  // 1. Direction & Pattern (30 pts)
  let dirScore = 0;
  let dirSummary = '';
  if (dirType === 'BULL') {
    if (inBand) {
      dirScore = 30;
      dirSummary = `实盘 +${actualPct.toFixed(2)}% 精准落入 [${pctRange[0]}%, ${pctRange[1]}%]`;
    } else if (actualPct > 0) {
      dirScore = 22;
      dirSummary = `收涨方向命中 (+${actualPct.toFixed(2)}%)，幅度微偏区间`;
    } else if (Math.abs(actualPct) <= 0.15) {
      dirScore = 15;
      dirSummary = `微幅平盘波动 (${actualPct.toFixed(2)}%)`;
    } else {
      dirScore = 0;
      dirSummary = `方向相反 (${actualPct.toFixed(2)}%)`;
    }
  } else if (dirType === 'BEAR') {
    if (inBand) {
      dirScore = 30;
      dirSummary = `实盘 ${actualPct.toFixed(2)}% 精准落入 [${pctRange[0]}%, ${pctRange[1]}%]`;
    } else if (actualPct < 0) {
      dirScore = 22;
      dirSummary = `收跌方向命中 (${actualPct.toFixed(2)}%)，幅度超出区间`;
    } else if (Math.abs(actualPct) <= 0.15) {
      dirScore = 15;
      dirSummary = `微幅平盘波动 (${actualPct.toFixed(2)}%)`;
    } else {
      dirScore = 0;
      dirSummary = `逆势收涨 (+${actualPct.toFixed(2)}%)`;
    }
  } else if (dirType === 'DOJI_FADE') {
    if (inBand && (hasUpperRejection || close <= open)) {
      dirScore = 30;
      dirSummary = `冲高回落/十字星 (${actualPct.toFixed(2)}%) 精准吻合`;
    } else if (inBand || (actualPct <= 0.25 && hasUpperRejection)) {
      dirScore = 22;
      dirSummary = `高位滞涨特征吻合 (${actualPct.toFixed(2)}%)`;
    } else if (Math.abs(actualPct) <= 0.2) {
      dirScore = 15;
      dirSummary = `窄幅横盘收敛 (${actualPct.toFixed(2)}%)`;
    } else {
      dirScore = 0;
      dirSummary = `单边偏离十字星区间 (${actualPct.toFixed(2)}%)`;
    }
  }

  // 2. Extreme Boundaries (30 pts: High 15 + Low 15)
  const highErr = Math.abs(high - predHigh);
  const lowErr = Math.abs(low - predLow);
  const highPts = highErr <= 8 ? 15 : highErr <= 15 ? 7.5 : 0;
  const lowPts = lowErr <= 8 ? 15 : lowErr <= 15 ? 7.5 : 0;
  const boundaryScore = highPts + lowPts;

  // 3. Institutional Intent Verification (25 pts)
  const intentScore = Number(entry.intentScore ?? 25);

  // 4. Cross-Asset Linkage (15 pts)
  const mc = entry.macroChecks || {};
  const hitCount = [mc.us10y, mc.crude, mc.dxy, mc.usdjpy].filter(Boolean).length;
  const macroScore = Number(((hitCount / 4) * 15).toFixed(2));

  const totalScore = Number((dirScore + boundaryScore + intentScore + macroScore).toFixed(2));

  return {
    actualPct,
    predLow,
    predHigh,
    highErr,
    lowErr,
    highPts,
    lowPts,
    dirScore,
    dirSummary,
    boundaryScore,
    intentScore,
    macroScore,
    hitCount,
    totalScore
  };
}

// ============================================================================
// 5. SUB-COMPONENTS (Apple Bento Design Primitives)
// ============================================================================
function SourcePill({ info }) {
  if (!info) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-tight tabular-nums ${
        info.isLive
          ? 'bg-[#eafaf0] text-[#1d8338]'
          : 'bg-[#f5f5f7] text-[#86868b]'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          info.isLive ? 'bg-[#34c759]' : 'bg-[#86868b]'
        }`}
      />
      <span>{info.label}</span>
      {info.latencyMs !== null && info.latencyMs !== undefined && (
        <span className="opacity-75">· {info.latencyMs}ms</span>
      )}
    </span>
  );
}

function AppleActivityRings({ primaryPct, microPct, macroPct, primaryColor }) {
  const rings = [
    { r: 50, pct: primaryPct, color: primaryColor || '#0071e3', bg: 'rgba(0, 113, 227, 0.12)' },
    { r: 37, pct: microPct, color: '#af52de', bg: 'rgba(175, 82, 222, 0.12)' },
    { r: 24, pct: macroPct, color: '#ff9500', bg: 'rgba(255, 149, 0, 0.14)' }
  ];

  return (
    <div className="relative w-[124px] h-[124px] shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        {rings.map((ring, idx) => {
          const circ = 2 * Math.PI * ring.r;
          const clamped = Math.max(2, Math.min(100, ring.pct));
          const dashOffset = circ * (1 - clamped / 100);
          return (
            <g key={idx}>
              <circle
                cx="60"
                cy="60"
                r={ring.r}
                fill="none"
                stroke={ring.bg}
                strokeWidth="9.5"
              />
              <circle
                cx="60"
                cy="60"
                r={ring.r}
                fill="none"
                stroke={ring.color}
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
              />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[19px] font-semibold tracking-tight text-[#1d1d1f] tabular-nums leading-none">
          {primaryPct}%
        </span>
        <span className="text-[9px] font-medium text-[#86868b] mt-0.5">主状态置信</span>
      </div>
    </div>
  );
}

// ============================================================================
// 6. MAIN APPLICATION
// ============================================================================
export default function App() {
  // Navigation: INSIGHTS | LEDGER | SIGNALS
  const [activeView, setActiveView] = useState('INSIGHTS');

  // Live Market Stream State & Data Provenance
  const [liveMarket, setLiveMarket] = useState(VERIFIED_BASELINE_DATA);
  const [provenance, setProvenance] = useState(INITIAL_PROVENANCE);
  const [pollIntervalSec, setPollIntervalSec] = useState(15); // 5 | 15 | 30 | 0 (paused)
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('初始化连接中...');
  const [overallLatencyMs, setOverallLatencyMs] = useState(null);
  const [networkSummary, setNetworkSummary] = useState('正在连接实时行情源...');

  // Data Source Configuration (Persisted to Firestore)
  const [tradierToken, setTradierToken] = useState('');
  const [tradierEnv, setTradierEnv] = useState('prod'); // prod | sandbox
  const [localGatewayUrl, setLocalGatewayUrl] = useState('http://127.0.0.1:8765/api/snapshot');
  const [enableLocalGateway, setEnableLocalGateway] = useState(true);
  const [localGatewayOnline, setLocalGatewayOnline] = useState(false);
  const [showDataSourceModal, setShowDataSourceModal] = useState(false);

  // Restrained Stress Simulation Mode (OFF by default — 100% locked to live stream)
  const [stressModeOpen, setStressModeOpen] = useState(false);
  const [activeStressPreset, setActiveStressPreset] = useState(null);
  const [stressOverrides, setStressOverrides] = useState(null);

  // Rolling Week Calendar, Ledger & Firebase Cloud Sync
  const [selectedWeekMonday, setSelectedWeekMonday] = useState(() =>
    getMondayOfEtWeek(getEasternDateString())
  );
  const [lockedWeekPlans, setLockedWeekPlans] = useState({});
  const [archivedLedger, setArchivedLedger] = useState(INITIAL_ARCHIVED_LEDGER);
  const [selectedDayId, setSelectedDayId] = useState(() => getEasternDateString());
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [user, setUser] = useState(null);
  const [cloudSyncState, setCloudSyncState] = useState('CONNECTING');
  const [toast, setToast] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [sessionClock, setSessionClock] = useState(() => getEasternSessionContext());
  const [liveDelta, setLiveDelta] = useState({ spxDelta: 0, vixDelta: 0, revision: 1 });

  const localGatewayCheckedOnceRef = useRef(false);
  const lastAutoCloudSaveTsRef = useRef(0);
  const prevSpotSnapshotRef = useRef({
    spxSpot: VERIFIED_BASELINE_DATA.spxSpot,
    vixSpot: VERIFIED_BASELINE_DATA.vixSpot
  });

  // Keep US Eastern intraday session phase & clock continuously updated every 15s
  useEffect(() => {
    const timer = setInterval(() => {
      setSessionClock(getEasternSessionContext());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const triggerToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  }, []);

  // --------------------------------------------------------------------------
  // Firebase Authentication & Cloud State Sync
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!auth) {
      setCloudSyncState('LOCAL_SESSION');
      return undefined;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Auth fallback:', err);
        setCloudSyncState('LOCAL_SESSION');
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) setCloudSyncState('SYNCED');
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !db) return undefined;
    const collRef = collection(db, 'artifacts', appId, 'users', user.uid, 'carbon_spx_v2');
    const unsub = onSnapshot(
      collRef,
      (snap) => {
        snap.forEach((docSnap) => {
          if (docSnap.id === 'datasource_config') {
            const d = docSnap.data();
            if (d.tradierToken !== undefined) setTradierToken(d.tradierToken);
            if (d.tradierEnv) setTradierEnv(d.tradierEnv);
            if (d.localGatewayUrl) setLocalGatewayUrl(d.localGatewayUrl);
            if (d.enableLocalGateway !== undefined) setEnableLocalGateway(d.enableLocalGateway);
          } else if (docSnap.id === 'blindtest_ledger_v2') {
            const d = docSnap.data();
            if (d.ledgerJson) {
              try {
                const parsed = JSON.parse(d.ledgerJson);
                setArchivedLedger((prev) => ({ ...prev, ...parsed }));
              } catch (e) {
                console.warn('Parse ledgerJson error:', e);
              }
            }
          } else if (docSnap.id === 'weekly_plans_v2') {
            const d = docSnap.data();
            if (d.plansJson) {
              try {
                const parsedPlans = JSON.parse(d.plansJson);
                setLockedWeekPlans((prev) => ({ ...prev, ...parsedPlans }));
              } catch (e) {
                console.warn('Parse plansJson error:', e);
              }
            }
          }
        });
        setCloudSyncState('SYNCED');
      },
      (err) => {
        console.warn('Firestore snapshot warning:', err);
        setCloudSyncState('LOCAL_SESSION');
      }
    );
    return () => unsub();
  }, [user]);

  const saveDataSourceConfig = async (nextConfig) => {
    const merged = {
      tradierToken: nextConfig.tradierToken ?? tradierToken,
      tradierEnv: nextConfig.tradierEnv ?? tradierEnv,
      localGatewayUrl: nextConfig.localGatewayUrl ?? localGatewayUrl,
      enableLocalGateway: nextConfig.enableLocalGateway ?? enableLocalGateway,
      updatedAt: new Date().toISOString()
    };
    if (user && db) {
      try {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'carbon_spx_v2', 'datasource_config');
        await setDoc(ref, merged);
      } catch (err) {
        console.warn('Save datasource_config error:', err);
      }
    }
    triggerToast('数据源配置已保存，立即触发实时流刷新');
  };

  const persistLedgerArchive = async (nextLedger, msg = '已归档锁定至云端盲测账本') => {
    setArchivedLedger(nextLedger);
    if (user && db) {
      try {
        setCloudSyncState('SAVING');
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'carbon_spx_v2', 'blindtest_ledger_v2');
        await setDoc(ref, {
          ledgerJson: JSON.stringify(nextLedger),
          updatedAt: new Date().toISOString()
        });
        setCloudSyncState('SYNCED');
      } catch (err) {
        console.warn('Save ledger error:', err);
        setCloudSyncState('LOCAL_SESSION');
      }
    }
    triggerToast(msg);
  };

  // --------------------------------------------------------------------------
  // MULTI-SOURCE REAL-TIME DATA INGESTION ENGINE (Zero Fake / Random Numbers)
  // --------------------------------------------------------------------------
  const fetchAllLiveStreams = useCallback(
    async ({ forceProbeLocal = false } = {}) => {
      setIsRefreshing(true);
      const cycleStart = performance.now();

      const nextData = {};
      const nextProv = {};
      const activeChannelNames = [];

      // Helper for timed fetch with AbortController
      const fetchWithTimeout = async (url, options = {}, timeoutMs = 5500) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const t0 = performance.now();
        try {
          const response = await fetch(url, { ...options, signal: controller.signal });
          clearTimeout(timer);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const json = await response.json();
          return { ok: true, json, ms: Math.round(performance.now() - t0) };
        } catch (error) {
          clearTimeout(timer);
          return { ok: false, error: error.message, ms: Math.round(performance.now() - t0) };
        }
      };

      // ----------------------------------------------------------------------
      // Priority 0: Local Quant Gateway (`http://127.0.0.1:8765/api/snapshot`)
      // Probed once silently on boot, or continuously if online, or when forced
      // ----------------------------------------------------------------------
      const shouldCheckLocal =
        enableLocalGateway &&
        localGatewayUrl.trim() &&
        (localGatewayOnline || !localGatewayCheckedOnceRef.current || forceProbeLocal);

      if (shouldCheckLocal) {
        localGatewayCheckedOnceRef.current = true;
        const localRes = await fetchWithTimeout(localGatewayUrl.trim(), {}, 1200);
        if (localRes.ok && localRes.json && localRes.json.spxSpot) {
          setLocalGatewayOnline(true);
          const d = localRes.json;
          Object.assign(nextData, d);
          const badge = { label: '本地量化网关', isLive: true, latencyMs: localRes.ms };
          nextProv.spx = badge;
          nextProv.vix = badge;
          nextProv.rates = badge;
          nextProv.crude = badge;
          nextProv.dxy = badge;
          nextProv.usdjpy = badge;
          if (d.netGex !== undefined) {
            nextProv.gex = { label: '本地网关 GEX 实盘', isLive: true, latencyMs: localRes.ms };
          }
          activeChannelNames.push(`本地网关 (${localRes.ms}ms)`);
        } else {
          setLocalGatewayOnline(false);
        }
      }

      // ----------------------------------------------------------------------
      // Channel A (CNBC Real-Time Multi-Asset Stream) + Channel B (Global FX CORS)
      // Executed concurrently if Local Gateway didn't already supply everything
      // ----------------------------------------------------------------------
      const cnbcUrl =
        'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=.SPX|.VIX|US10Y|US2Y|@CL.1|@LCO.1|.DXY|JPY%3D&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1';
      const frankfurterUrl =
        'https://api.frankfurter.app/latest?from=USD&to=JPY,EUR,GBP,CAD,SEK,CHF';
      const erApiUrl = 'https://open.er-api.com/v6/latest/USD';

      const [cnbcRes, frankRes, erRes] = await Promise.all([
        fetchWithTimeout(cnbcUrl, {}, 5500),
        fetchWithTimeout(frankfurterUrl, {}, 4800),
        fetchWithTimeout(erApiUrl, {}, 4800)
      ]);

      // Parse Channel B: Global FX Live Cross-Verification
      const fxSourceRes = frankRes.ok ? frankRes : erRes.ok ? erRes : null;
      if (fxSourceRes && fxSourceRes.json && fxSourceRes.json.rates) {
        const rates = fxSourceRes.json.rates;
        const fxMs = fxSourceRes.ms;
        if (rates.JPY && !nextProv.usdjpy?.isLive) {
          const jpyLive = Number(Number(rates.JPY).toFixed(2));
          const prevJpy = VERIFIED_BASELINE_DATA.usdjpyPrevClose;
          nextData.usdjpy = jpyLive;
          nextData.usdjpyChangePct = Number((((jpyLive - prevJpy) / prevJpy) * 100).toFixed(2));
          nextProv.usdjpy = { label: 'FX 实时汇率', isLive: true, latencyMs: fxMs };
        }
        const computedDxy = computeOfficialIceDxy(rates);
        if (computedDxy && !nextProv.dxy?.isLive) {
          nextData.dxy = Number(computedDxy.toFixed(2));
          nextData.dxyChangePct = Number(
            (((computedDxy - 104.31) / 104.31) * 100).toFixed(2)
          );
          nextProv.dxy = { label: 'FX 几何精算 DXY', isLive: true, latencyMs: fxMs };
        }
        activeChannelNames.push(`FX 实时源 (${fxMs}ms)`);
      }

      // Parse Channel A: CNBC Real-Time Quotes (.SPX, .VIX, US10Y, US2Y, @CL.1, @LCO.1, .DXY, JPY=)
      if (cnbcRes.ok && cnbcRes.json?.FormattedQuoteResult?.FormattedQuote) {
        const rawQuotes = cnbcRes.json.FormattedQuoteResult.FormattedQuote;
        const quoteArr = Array.isArray(rawQuotes) ? rawQuotes : [rawQuotes];
        const qMap = {};
        quoteArr.forEach((q) => {
          if (q && q.symbol) qMap[q.symbol] = q;
        });
        const cMs = cnbcRes.ms;

        // 1. SPX
        const spxQ = qMap['.SPX'];
        if (spxQ && parseMarketNum(spxQ.last) !== null) {
          const spot = parseMarketNum(spxQ.last);
          const prev = parseMarketNum(spxQ.previous_day_closing, VERIFIED_BASELINE_DATA.spxPrevClose);
          const open = parseMarketNum(spxQ.open, spot);
          const high = parseMarketNum(spxQ.high, Math.max(spot, open));
          const low = parseMarketNum(spxQ.low, Math.min(spot, open));
          const chg = parseMarketNum(spxQ.change, spot - prev);
          const chgPct = parseMarketNum(
            spxQ.change_pct,
            prev > 0 ? ((spot - prev) / prev) * 100 : 0
          );

          nextData.spxSpot = spot;
          nextData.spxPrevClose = prev;
          nextData.spxOpen = open;
          nextData.spxHigh = high;
          nextData.spxLow = low;
          nextData.spxChange = Number(chg.toFixed(2));
          nextData.spxChangePct = Number(chgPct.toFixed(2));
          if (spxQ.last_time) {
            nextData.exchangeTime = String(spxQ.last_time).slice(0, 19).replace('T', ' ');
          }
          nextProv.spx = { label: 'CNBC 实时流', isLive: true, latencyMs: cMs };
        }

        // 2. VIX
        const vixQ = qMap['.VIX'];
        if (vixQ && parseMarketNum(vixQ.last) !== null) {
          const vSpot = parseMarketNum(vixQ.last);
          const vPrev = parseMarketNum(vixQ.previous_day_closing, VERIFIED_BASELINE_DATA.vixPrevClose);
          const vHigh = parseMarketNum(vixQ.high, vSpot);
          const vLow = parseMarketNum(vixQ.low, vSpot);
          const vChg = parseMarketNum(vixQ.change, vSpot - vPrev);
          const vChgPct = parseMarketNum(
            vixQ.change_pct,
            vPrev > 0 ? ((vSpot - vPrev) / vPrev) * 100 : 0
          );

          nextData.vixSpot = vSpot;
          nextData.vixPrevClose = vPrev;
          nextData.vixHigh = vHigh;
          nextData.vixLow = vLow;
          nextData.vixChange = Number(vChg.toFixed(2));
          nextData.vixChangePct = Number(vChgPct.toFixed(2));
          nextProv.vix = { label: 'CNBC 实时流', isLive: true, latencyMs: cMs };
        }

        // 3. US10Y & US2Y Treasury Yields
        const u10Q = qMap['US10Y'];
        const u02Q = qMap['US2Y'];
        if (u10Q && parseMarketNum(u10Q.last) !== null) {
          const y10 = parseMarketNum(u10Q.last);
          const rawChg10 = parseMarketNum(u10Q.change, 0);
          nextData.us10y = y10;
          nextData.us10yChangeBps = Number(
            (Math.abs(rawChg10) < 3 ? rawChg10 * 100 : rawChg10).toFixed(1)
          );
          if (u02Q && parseMarketNum(u02Q.last) !== null) {
            const y02 = parseMarketNum(u02Q.last);
            const rawChg02 = parseMarketNum(u02Q.change, 0);
            nextData.us02y = y02;
            nextData.us02yChangeBps = Number(
              (Math.abs(rawChg02) < 3 ? rawChg02 * 100 : rawChg02).toFixed(1)
            );
          }
          nextProv.rates = { label: 'CNBC 美债实时流', isLive: true, latencyMs: cMs };
        }

        // 4. WTI (@CL.1) & Brent (@LCO.1) Crude
        const wtiQ = qMap['@CL.1'];
        const brnQ = qMap['@LCO.1'];
        if (wtiQ && parseMarketNum(wtiQ.last) !== null) {
          nextData.wtiCrude = parseMarketNum(wtiQ.last);
          nextData.wtiChangePct = Number(parseMarketNum(wtiQ.change_pct, 0).toFixed(2));
          if (brnQ && parseMarketNum(brnQ.last) !== null) {
            nextData.brentCrude = parseMarketNum(brnQ.last);
            nextData.brentChangePct = Number(parseMarketNum(brnQ.change_pct, 0).toFixed(2));
          }
          nextProv.crude = { label: 'CNBC 期货实时流', isLive: true, latencyMs: cMs };
        }

        // 5. DXY (.DXY) & USD/JPY (JPY=)
        const dxyQ = qMap['.DXY'];
        if (dxyQ && parseMarketNum(dxyQ.last) !== null) {
          nextData.dxy = parseMarketNum(dxyQ.last);
          nextData.dxyChangePct = Number(parseMarketNum(dxyQ.change_pct, 0).toFixed(2));
          nextProv.dxy = { label: 'CNBC 实时流', isLive: true, latencyMs: cMs };
        }

        const jpyQ = qMap['JPY='];
        if (jpyQ && parseMarketNum(jpyQ.last) !== null) {
          nextData.usdjpy = parseMarketNum(jpyQ.last);
          const jPrev = parseMarketNum(jpyQ.previous_day_closing, VERIFIED_BASELINE_DATA.usdjpyPrevClose);
          nextData.usdjpyPrevClose = jPrev;
          nextData.usdjpyChangePct = Number(
            parseMarketNum(
              jpyQ.change_pct,
              jPrev > 0 ? ((nextData.usdjpy - jPrev) / jPrev) * 100 : 0
            ).toFixed(2)
          );
          nextProv.usdjpy = { label: 'CNBC 外汇实时流', isLive: true, latencyMs: cMs };
        }

        activeChannelNames.push(`CNBC 实时流 (${cMs}ms)`);
      }

      // ----------------------------------------------------------------------
      // Channel C: Tradier Live Quotes & Options Chain ORATS Greeks GEX Engine
      // ----------------------------------------------------------------------
      if (tradierToken && tradierToken.trim().length > 8) {
        const baseUrl =
          tradierEnv === 'sandbox'
            ? 'https://sandbox.tradier.com/v1'
            : 'https://api.tradier.com/v1';
        const headers = {
          Authorization: `Bearer ${tradierToken.trim()}`,
          Accept: 'application/json'
        };

        const qRes = await fetchWithTimeout(
          `${baseUrl}/markets/quotes?symbols=SPX,VIX,XSP,SPY`,
          { headers },
          5500
        );

        if (qRes.ok && qRes.json?.quotes?.quote) {
          const rawList = qRes.json.quotes.quote;
          const list = Array.isArray(rawList) ? rawList : [rawList];
          const tMap = {};
          list.forEach((item) => {
            if (item?.symbol) tMap[item.symbol] = item;
          });

          if (tMap.SPX && parseMarketNum(tMap.SPX.last) !== null) {
            const spxT = tMap.SPX;
            const spot = parseMarketNum(spxT.last);
            const prev = parseMarketNum(spxT.prevclose, nextData.spxPrevClose || VERIFIED_BASELINE_DATA.spxPrevClose);
            nextData.spxSpot = spot;
            nextData.spxPrevClose = prev;
            nextData.spxOpen = parseMarketNum(spxT.open, nextData.spxOpen || spot);
            nextData.spxHigh = parseMarketNum(spxT.high, nextData.spxHigh || spot);
            nextData.spxLow = parseMarketNum(spxT.low, nextData.spxLow || spot);
            nextData.spxChange = Number(parseMarketNum(spxT.change, spot - prev).toFixed(2));
            nextData.spxChangePct = Number(
              parseMarketNum(spxT.change_percentage, ((spot - prev) / prev) * 100).toFixed(2)
            );
            nextProv.spx = { label: 'Tradier 毫秒实盘', isLive: true, latencyMs: qRes.ms };
          }

          if (tMap.VIX && parseMarketNum(tMap.VIX.last) !== null) {
            const vixT = tMap.VIX;
            const vSpot = parseMarketNum(vixT.last);
            const vPrev = parseMarketNum(vixT.prevclose, nextData.vixPrevClose || VERIFIED_BASELINE_DATA.vixPrevClose);
            nextData.vixSpot = vSpot;
            nextData.vixPrevClose = vPrev;
            nextData.vixHigh = parseMarketNum(vixT.high, nextData.vixHigh || vSpot);
            nextData.vixLow = parseMarketNum(vixT.low, nextData.vixLow || vSpot);
            nextData.vixChange = Number(parseMarketNum(vixT.change, vSpot - vPrev).toFixed(2));
            nextData.vixChangePct = Number(
              parseMarketNum(vixT.change_percentage, ((vSpot - vPrev) / vPrev) * 100).toFixed(2)
            );
            nextProv.vix = { label: 'Tradier 毫秒实盘', isLive: true, latencyMs: qRes.ms };
          }

          if (tMap.XSP?.last) nextData.xspSpot = parseMarketNum(tMap.XSP.last);
          if (tMap.SPY?.last) nextData.spySpot = parseMarketNum(tMap.SPY.last);

          // Fetch SPX Option Expirations & ORATS Greeks Chains for Live GEX
          const spotForGex = nextData.spxSpot || VERIFIED_BASELINE_DATA.spxSpot;
          const expRes = await fetchWithTimeout(
            `${baseUrl}/markets/options/expirations?symbol=SPX&includeAllRoots=true`,
            { headers },
            5000
          );

          if (expRes.ok && expRes.json?.expirations?.date) {
            const rawDates = expRes.json.expirations.date;
            const dates = (Array.isArray(rawDates) ? rawDates : [rawDates]).slice(0, 3);
            if (dates.length > 0) {
              const gexStart = performance.now();
              const chainResponses = await Promise.all(
                dates.map((expDate) =>
                  fetchWithTimeout(
                    `${baseUrl}/markets/options/chains?symbol=SPX&expiration=${expDate}&greeks=true`,
                    { headers },
                    7000
                  )
                )
              );

              const chainsByExp = {};
              chainResponses.forEach((cr, idx) => {
                if (cr.ok && cr.json?.options?.option) {
                  const optArr = cr.json.options.option;
                  chainsByExp[dates[idx]] = Array.isArray(optArr) ? optArr : [optArr];
                }
              });

              if (Object.keys(chainsByExp).length > 0) {
                const liveGex = computeLiveGexFromChains(chainsByExp, spotForGex);
                Object.assign(nextData, liveGex);
                const gexMs = Math.round(performance.now() - gexStart);
                nextProv.gex = {
                  label: 'Tradier 期权链实盘',
                  isLive: true,
                  latencyMs: gexMs
                };
                activeChannelNames.push(`Tradier GEX (${gexMs}ms)`);
              }
            }
          }
        }
      }

      const totalMs = Math.round(performance.now() - cycleStart);
      setOverallLatencyMs(totalMs);
      const timeNowLabel = getEasternTimeLabel();
      setLastSyncTime(timeNowLabel);
      setSessionClock(getEasternSessionContext());

      if (nextData.spxSpot !== undefined || nextData.vixSpot !== undefined) {
        const prevSnap = prevSpotSnapshotRef.current;
        const newSpx = nextData.spxSpot ?? prevSnap.spxSpot;
        const newVix = nextData.vixSpot ?? prevSnap.vixSpot;
        setLiveDelta((prev) => ({
          spxDelta: Number((newSpx - prevSnap.spxSpot).toFixed(2)),
          vixDelta: Number((newVix - prevSnap.vixSpot).toFixed(2)),
          revision: prev.revision + 1
        }));
        prevSpotSnapshotRef.current = { spxSpot: newSpx, vixSpot: newVix };
      }

      setLiveMarket((prev) => ({
        ...prev,
        ...nextData,
        timestamp: activeChannelNames.length > 0 ? `${timeNowLabel} 实时同步` : prev.timestamp
      }));

      // Automatically snapshot active trading day's real SPX OHLC so previous days NEVER reset to blank tomorrow
      if (nextProv.spx?.isLive && nextData.spxSpot) {
        const exTimeStr = String(nextData.exchangeTime || '');
        const dateMatch = exTimeStr.match(/^(\d{4}-\d{2}-\d{2})/);
        const quoteDateId = dateMatch ? dateMatch[1] : getEasternDateString();

        setArchivedLedger((prev) => {
          const existing = prev[quoteDateId] || {
            archived: false,
            intentScore: 25,
            note: '',
            nfpBranch: 'BASE'
          };
          if (existing.archived) return prev;

          const updatedDay = {
            ...existing,
            autoCaptured: true,
            prevClose: String(nextData.spxPrevClose ?? existing.prevClose ?? ''),
            open: String(nextData.spxOpen ?? existing.open ?? ''),
            high: String(nextData.spxHigh ?? existing.high ?? ''),
            low: String(nextData.spxLow ?? existing.low ?? ''),
            close: String(nextData.spxSpot ?? existing.close ?? ''),
            macroChecks: {
              us10y: (nextData.us10y ?? VERIFIED_BASELINE_DATA.us10y) >= 4.98,
              crude:
                (nextData.wtiCrude ?? VERIFIED_BASELINE_DATA.wtiCrude) >= 84.5 ||
                (nextData.brentCrude ?? VERIFIED_BASELINE_DATA.brentCrude) >= 91.5,
              dxy: (nextData.dxy ?? VERIFIED_BASELINE_DATA.dxy) >= 104.09,
              usdjpy:
                (nextData.usdjpy ?? VERIFIED_BASELINE_DATA.usdjpy) >= 160.0 ||
                (nextData.usdjpy ?? VERIFIED_BASELINE_DATA.usdjpy) <= 159.39
            }
          };

          const nextLedgerState = { ...prev, [quoteDateId]: updatedDay };

          // Throttled background cloud persistence (every 60s) so EOD values survive page reloads & next-day rollover
          const nowMs = Date.now();
          if (user && db && nowMs - lastAutoCloudSaveTsRef.current > 60000) {
            lastAutoCloudSaveTsRef.current = nowMs;
            const ref = doc(
              db,
              'artifacts',
              appId,
              'users',
              user.uid,
              'carbon_spx_v2',
              'blindtest_ledger_v2'
            );
            setDoc(ref, {
              ledgerJson: JSON.stringify(nextLedgerState),
              updatedAt: new Date().toISOString()
            }).catch(() => {});
          }

          return nextLedgerState;
        });
      }

      setProvenance((prev) => ({
        spx: nextProv.spx || prev.spx,
        vix: nextProv.vix || prev.vix,
        rates: nextProv.rates || prev.rates,
        crude: nextProv.crude || prev.crude,
        dxy: nextProv.dxy || prev.dxy,
        usdjpy: nextProv.usdjpy || prev.usdjpy,
        gex: nextProv.gex || prev.gex
      }));

      if (activeChannelNames.length > 0) {
        setNetworkSummary(`在线通道: ${activeChannelNames.join(' · ')}`);
      } else {
        setNetworkSummary('当前浏览器环境受网络/CORS限制，已安全降级展示 12/01 实盘校验快照');
      }

      setIsRefreshing(false);
    },
    [enableLocalGateway, localGatewayUrl, localGatewayOnline, tradierToken, tradierEnv, user]
  );

  // Initial Fetch & Automatic Polling Loop
  useEffect(() => {
    fetchAllLiveStreams();
  }, [fetchAllLiveStreams]);

  useEffect(() => {
    if (!pollIntervalSec || pollIntervalSec <= 0 || stressModeOpen) {
      return undefined;
    }
    const id = setInterval(() => {
      fetchAllLiveStreams();
    }, pollIntervalSec * 1000);
    return () => clearInterval(id);
  }, [pollIntervalSec, stressModeOpen, fetchAllLiveStreams]);

  // --------------------------------------------------------------------------
  // DERIVED ACTIVE MARKET SNAPSHOT & DETERMINISTIC INTENT ENGINE
  // --------------------------------------------------------------------------
  const activeMarket = useMemo(() => {
    if (stressModeOpen && stressOverrides) {
      return {
        ...liveMarket,
        ...stressOverrides,
        timestamp: '压力推演沙盒模式'
      };
    }
    return liveMarket;
  }, [liveMarket, stressModeOpen, stressOverrides]);

  const intentAnalysis = useMemo(
    () => evaluateInstitutionalIntent(activeMarket, sessionClock, liveDelta),
    [activeMarket, sessionClock, liveDelta]
  );

  const anyLiveConnected = useMemo(
    () => Object.values(provenance).some((p) => Boolean(p && p.isLive)),
    [provenance]
  );

  // --------------------------------------------------------------------------
  // VIEW 2: REAL-TIME AUTO-ROLLING & AUTO-RECONCILING WEEKLY LEDGER
  // --------------------------------------------------------------------------
  const currentEtDate = useMemo(() => getEasternDateString(), []);
  const currentActualWeekMonday = useMemo(
    () => getMondayOfEtWeek(currentEtDate),
    [currentEtDate]
  );

  // Determine exact trading date of the latest SPX quote (prevents pre-market cross-day overwrite)
  const liveQuoteDate = useMemo(() => {
    const m = String(liveMarket.exchangeTime || '').match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : currentEtDate;
  }, [liveMarket.exchangeTime, currentEtDate]);

  const activeWeekDays = useMemo(
    () =>
      buildRollingWeekDays(
        selectedWeekMonday,
        liveMarket,
        lockedWeekPlans[selectedWeekMonday]
      ),
    [selectedWeekMonday, liveMarket, lockedWeekPlans]
  );

  const isWeekPlanLocked =
    selectedWeekMonday === '2026-11-30' || Boolean(lockedWeekPlans[selectedWeekMonday]);

  // Keep selectedDayId synchronized when switching trading weeks
  useEffect(() => {
    if (!activeWeekDays.some((d) => d.id === selectedDayId)) {
      const todayInWeek = activeWeekDays.find((d) => d.id === currentEtDate);
      setSelectedDayId(todayInWeek ? todayInWeek.id : activeWeekDays[0].id);
    }
  }, [activeWeekDays, selectedDayId, currentEtDate]);

  const handleLockDynamicWeekPlan = async () => {
    const nextPlans = {
      ...lockedWeekPlans,
      [selectedWeekMonday]: {
        lockedAt: new Date().toISOString(),
        days: activeWeekDays
      }
    };
    setLockedWeekPlans(nextPlans);
    if (user && db) {
      try {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'carbon_spx_v2', 'weekly_plans_v2');
        await setDoc(ref, {
          plansJson: JSON.stringify(nextPlans),
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Save weekly_plans_v2 error:', err);
      }
    }
    triggerToast(`已冻结锁定 ${formatWeekRangeLabel(selectedWeekMonday)} 预测基准`);
  };

  const handleUnlockDynamicWeekPlan = async () => {
    if (selectedWeekMonday === '2026-11-30') return;
    const nextPlans = { ...lockedWeekPlans };
    delete nextPlans[selectedWeekMonday];
    setLockedWeekPlans(nextPlans);
    if (user && db) {
      try {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'carbon_spx_v2', 'weekly_plans_v2');
        await setDoc(ref, {
          plansJson: JSON.stringify(nextPlans),
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Unlock weekly_plans_v2 error:', err);
      }
    }
    triggerToast('已解除锁定，恢复按最新实时盘面动态推演');
  };

  const effectiveLedgerEntries = useMemo(() => {
    const map = {};
    activeWeekDays.forEach((day) => {
      const saved = archivedLedger[day.id] ||
        INITIAL_ARCHIVED_LEDGER[day.id] || {
          archived: false,
          prevClose: '',
          open: '',
          high: '',
          low: '',
          close: '',
          intentScore: 25,
          macroChecks: { us10y: false, crude: false, dxy: false, usdjpy: false },
          note: '',
          nfpBranch: 'BASE'
        };

      // Live auto-reconcile when exchange quote date matches this row and row isn't manually archived
      if (day.id === liveQuoteDate && !saved.archived) {
        const intentAligned = (day.expectedRegimes || []).includes(intentAnalysis.activeState.id);
        const secondaryAligned = (day.expectedRegimes || []).includes(intentAnalysis.secondaryState.id);
        const autoIntentPts = intentAligned ? 25 : secondaryAligned ? 15 : 0;

        map[day.id] = {
          ...saved,
          isAutoLive: true,
          prevClose: String(liveMarket.spxPrevClose),
          open: String(liveMarket.spxOpen),
          high: String(liveMarket.spxHigh),
          low: String(liveMarket.spxLow),
          close: String(liveMarket.spxSpot),
          intentScore: autoIntentPts,
          macroChecks: {
            us10y: liveMarket.us10y >= 4.98,
            crude: liveMarket.wtiCrude >= 84.5 || liveMarket.brentCrude >= 91.5,
            dxy: liveMarket.dxy >= 104.09,
            usdjpy: liveMarket.usdjpy >= 160.0 || liveMarket.usdjpy <= 159.39
          }
        };
      } else {
        map[day.id] = { ...saved, isAutoLive: false };
      }
    });
    return map;
  }, [activeWeekDays, archivedLedger, liveQuoteDate, liveMarket, intentAnalysis]);

  const ledgerScoresSummary = useMemo(() => {
    const scoresByDay = {};
    let total = 0;
    let count = 0;

    activeWeekDays.forEach((day) => {
      const res = computeDayAuditScore(day, effectiveLedgerEntries[day.id]);
      if (res) {
        scoresByDay[day.id] = res;
        total += res.totalScore;
        count += 1;
      }
    });

    const avg = count > 0 ? Number((total / count).toFixed(1)) : null;
    return {
      scoresByDay,
      totalDays: activeWeekDays.length,
      count,
      avg,
      validated: avg !== null && avg >= 75.0
    };
  }, [activeWeekDays, effectiveLedgerEntries]);

  // Dynamic Y-Axis Bounds for View 2 SVG Chart (adapts cleanly to any future SPX level & 4 or 5 days)
  const ledgerChartBounds = useMemo(() => {
    const vals = [liveMarket.sma200];
    activeWeekDays.forEach((d) => {
      vals.push(d.lockedLow, d.lockedHigh);
      const ent = effectiveLedgerEntries[d.id];
      const h = parseFloat(ent?.high);
      const l = parseFloat(ent?.low);
      if (Number.isFinite(h) && h > 0) vals.push(h);
      if (Number.isFinite(l) && l > 0) vals.push(l);
    });
    const minVal = Math.floor((Math.min(...vals) - 25) / 10) * 10;
    const maxVal = Math.ceil((Math.max(...vals) + 25) / 10) * 10;
    const step = (maxVal - minVal) / 4;
    const ticks = [
      minVal + step * 0.35,
      minVal + step * 1.35,
      liveMarket.sma200,
      minVal + step * 2.85,
      maxVal - step * 0.25
    ].sort((a, b) => a - b);
    return { minVal, maxVal, ticks };
  }, [activeWeekDays, effectiveLedgerEntries, liveMarket.sma200]);

  // --------------------------------------------------------------------------
  // VIEW 3: `arete_bot.py` STRUCTURED JSON SIGNAL PAYLOAD
  // --------------------------------------------------------------------------
  const areteBotPayload = useMemo(() => {
    const activeSourceList = Object.entries(provenance)
      .filter(([, v]) => v.isLive)
      .map(([k, v]) => `${k}:${v.label}`);

    return {
      schema_version: 'carbon_spx_v2.0',
      timestamp: activeMarket.timestamp,
      exchange_last_time: activeMarket.exchangeTime,
      data_source: stressModeOpen
        ? 'STRESS_SIMULATION_SANDBOX'
        : activeSourceList.length > 0
        ? activeSourceList.join(' | ')
        : 'VERIFIED_1201_SNAPSHOT',
      active_regime: intentAnalysis.activeState.id,
      active_regime_cn: intentAnalysis.activeState.label,
      secondary_regime: intentAnalysis.secondaryState.id,
      regime_confidence: Number((intentAnalysis.activeState.weight / 100).toFixed(2)),
      position_size_multiplier: intentAnalysis.finalMultiplier,
      allow_chase_call: intentAnalysis.activeState.allowChaseCall,
      put_spread_favorable: intentAnalysis.activeState.putSpreadFavorable,
      quotes: {
        spx_spot: activeMarket.spxSpot,
        spx_open: activeMarket.spxOpen,
        spx_high: activeMarket.spxHigh,
        spx_low: activeMarket.spxLow,
        spx_change_pct: activeMarket.spxChangePct,
        xsp_spot: activeMarket.xspSpot,
        spy_spot: activeMarket.spySpot,
        vix_spot: activeMarket.vixSpot,
        vix_change_pct: activeMarket.vixChangePct
      },
      levels: {
        call_wall: activeMarket.callWall,
        put_wall: activeMarket.putWall,
        gamma_flip: activeMarket.zeroGammaFlip,
        sma_200: activeMarket.sma200,
        fib_618_squeeze: activeMarket.fib618,
        weekly_s1: activeMarket.weeklyS1,
        net_gex_billions: activeMarket.netGex,
        local_0dte_gex_billions: activeMarket.local0dteGex
      },
      fx_carry_alert: {
        state: intentAnalysis.carryState,
        usdjpy: activeMarket.usdjpy,
        usdjpy_change_pct: activeMarket.usdjpyChangePct,
        intervention_threshold: activeMarket.usdjpyIntervention,
        unwind_threshold: activeMarket.usdjpyUnwindLine,
        dxy: activeMarket.dxy,
        us10y_yield: activeMarket.us10y,
        wti_crude: activeMarket.wtiCrude,
        brent_crude: activeMarket.brentCrude
      }
    };
  }, [activeMarket, intentAnalysis, provenance, stressModeOpen]);

  // --------------------------------------------------------------------------
  // UI Action Helpers
  // --------------------------------------------------------------------------
  const copyToClipboard = (text, key, msg = '已复制到剪贴板') => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    triggerToast(msg);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleArchiveTodayClose = (dayId) => {
    const currentEntry = effectiveLedgerEntries[dayId];
    const next = {
      ...archivedLedger,
      [dayId]: {
        ...currentEntry,
        archived: true,
        isAutoLive: false
      }
    };
    persistLedgerArchive(next, `已锁定归档 ${dayId} 实盘成绩至云端`);
  };

  const handleUnlockDayAutoLive = (dayId) => {
    const currentEntry = archivedLedger[dayId];
    const next = {
      ...archivedLedger,
      [dayId]: {
        ...currentEntry,
        archived: false
      }
    };
    persistLedgerArchive(next, `已恢复 ${dayId} 实时行情自动对账`);
  };

  const updateManualLedgerField = (dayId, field, val) => {
    const base = effectiveLedgerEntries[dayId];
    setArchivedLedger((prev) => ({
      ...prev,
      [dayId]: {
        ...base,
        archived: true,
        [field]: val
      }
    }));
  };

  const toggleManualMacroCheck = (dayId, key) => {
    const base = effectiveLedgerEntries[dayId];
    setArchivedLedger((prev) => ({
      ...prev,
      [dayId]: {
        ...base,
        archived: true,
        macroChecks: {
          ...(base.macroChecks || {}),
          [key]: !base.macroChecks?.[key]
        }
      }
    }));
  };

  // SPX Panoramic Track Scale Calculations
  const trackScale = useMemo(() => {
    const minP = Math.min(7275, activeMarket.spxLow - 15, activeMarket.putWall - 15);
    const maxP = Math.max(7485, activeMarket.spxHigh + 15, activeMarket.fib618 + 8);
    const toPct = (val) => Math.max(1, Math.min(99, ((val - minP) / (maxP - minP)) * 100));
    return {
      minP,
      maxP,
      putWallPct: toPct(activeMarket.putWall),
      sma200Pct: toPct(activeMarket.sma200),
      zeroFlipPct: toPct(activeMarket.zeroGammaFlip),
      lowPct: toPct(activeMarket.spxLow),
      highPct: toPct(activeMarket.spxHigh),
      spotPct: toPct(activeMarket.spxSpot),
      callWallPct: toPct(activeMarket.callWall),
      fib618Pct: toPct(activeMarket.fib618)
    };
  }, [activeMarket]);

  const selectedDayCfg =
    activeWeekDays.find((d) => d.id === selectedDayId) || activeWeekDays[0];
  const selectedDayEntry = effectiveLedgerEntries[selectedDayCfg.id] || {
    archived: false,
    prevClose: '',
    open: '',
    high: '',
    low: '',
    close: '',
    intentScore: 25,
    macroChecks: {},
    nfpBranch: 'BASE'
  };
  const selectedDayScore = ledgerScoresSummary.scoresByDay[selectedDayCfg.id];

  return (
    <div
      className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] antialiased selection:bg-[#0071e3]/15 selection:text-[#0071e3]"
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif'
      }}
    >
      {/* Floating Apple Toast Pill */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#1d1d1f]/90 backdrop-blur-xl text-white text-[13px] font-medium shadow-[0_12px_36px_rgba(0,0,0,0.18)]">
          <CheckCircle2 className="w-4 h-4 text-[#34c759] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ================================================================== */}
      {/* APPLE GLOBAL FROSTED STICKY NAVIGATION BAR (height: 52px)          */}
      {/* ================================================================== */}
      <nav
        className="sticky top-0 z-40 h-[52px] border-b border-black/[0.06]"
        style={{
          background: 'rgba(251, 251, 253, 0.82)',
          backdropFilter: 'saturate(180%) blur(20px)',
          WebkitBackdropFilter: 'saturate(180%) blur(20px)'
        }}
      >
        <div className="max-w-[1320px] h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-2">
          {/* Left: Institutional Lens Brand Mark */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[8px] bg-gradient-to-b from-[#2c2c2e] to-[#1d1d1f] text-white flex items-center justify-center shadow-[0_1px_3px_rgba(0,0,0,0.2)]">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[14.5px] font-semibold tracking-tight text-[#1d1d1f]">
                Institutional Lens
              </span>
              <span className="hidden md:inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0066cc] tracking-tight">
                SPX
              </span>
            </div>
          </div>

          {/* Center: Apple Pill Segmented Control */}
          <div className="flex items-center p-1 rounded-full bg-black/[0.05]">
            {[
              { id: 'INSIGHTS', label: '实时洞察' },
              { id: 'LEDGER', label: '盲测账本' },
              { id: 'SIGNALS', label: '系统信号' }
            ].map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveView(tab.id)}
                  className={`px-3.5 sm:px-4 py-1 rounded-full text-[12px] sm:text-[12.5px] transition-all duration-200 ${
                    active
                      ? 'bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f] font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Right: Live Pulse + Polling + Restrained Stress Toggle + Data Source Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live Pulse & Latency Indicator */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 border border-black/[0.05] text-[11px] font-medium text-[#1d1d1f] tabular-nums">
              <span className="relative flex h-2 w-2">
                {anyLiveConnected && pollIntervalSec > 0 && !stressModeOpen && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34c759] opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    stressModeOpen
                      ? 'bg-[#ff9500]'
                      : anyLiveConnected
                      ? 'bg-[#34c759]'
                      : 'bg-[#86868b]'
                  }`}
                />
              </span>
              <span>
                {stressModeOpen
                  ? '推演中'
                  : anyLiveConnected
                  ? '实时流'
                  : '校验切片'}
              </span>
              {overallLatencyMs !== null && !stressModeOpen && (
                <span className="text-[#86868b]">{overallLatencyMs}ms</span>
              )}
            </div>

            {/* Polling Selector */}
            <select
              aria-label="自动轮询频率"
              value={pollIntervalSec}
              onChange={(e) => setPollIntervalSec(Number(e.target.value))}
              disabled={stressModeOpen}
              className="hidden sm:block text-[11.5px] font-medium bg-black/[0.04] hover:bg-black/[0.07] text-[#1d1d1f] rounded-full px-2.5 py-1 focus:outline-none cursor-pointer tabular-nums disabled:opacity-40"
            >
              <option value={5}>5秒轮询</option>
              <option value={15}>15秒轮询</option>
              <option value={30}>30秒轮询</option>
              <option value={0}>暂停轮询</option>
            </select>

            {/* Immediate Manual Refresh */}
            <button
              onClick={() => fetchAllLiveStreams({ forceProbeLocal: true })}
              disabled={isRefreshing || stressModeOpen}
              title="立即刷新全量实时行情"
              className="p-1.5 rounded-full bg-black/[0.04] hover:bg-black/[0.08] text-[#1d1d1f] transition disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0071e3]' : ''}`} />
            </button>

            {/* Restrained Stress Simulation Pill Toggle (OFF by default) */}
            <button
              onClick={() => {
                if (stressModeOpen) {
                  setStressModeOpen(false);
                  setActiveStressPreset(null);
                  setStressOverrides(null);
                  triggerToast('已关闭压力推演，100% 恢复真实实时行情流');
                } else {
                  const first = STRESS_SCENARIOS.THU_NEG_GAMMA;
                  setStressModeOpen(true);
                  setActiveStressPreset('THU_NEG_GAMMA');
                  setStressOverrides({ ...first.overrides });
                }
              }}
              className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium transition ${
                stressModeOpen
                  ? 'bg-[#fff6e8] text-[#b25000] border border-[#ff9500]/40'
                  : 'bg-black/[0.04] text-[#6e6e73] hover:text-[#1d1d1f]'
              }`}
            >
              <FlaskConical className="w-3 h-3" />
              <span>压力推演</span>
            </button>

            {/* Data Source Center Pill Button */}
            <button
              onClick={() => setShowDataSourceModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[11.5px] font-medium transition shadow-sm"
            >
              <Key className="w-3 h-3" />
              <span>数据源</span>
            </button>

            {/* Cloud Deploy Online Guide Pill Button */}
            <button
              onClick={() => setShowDeployModal(true)}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1d1d1f] hover:bg-black text-white text-[11.5px] font-medium transition shadow-sm"
            >
              <Rocket className="w-3 h-3" />
              <span>部署上线</span>
            </button>
          </div>
        </div>
      </nav>

      {/* ================================================================== */}
      {/* OPTIONAL STRESS SIMULATION DRAWER (Only visible when toggled ON)   */}
      {/* ================================================================== */}
      {stressModeOpen && (
        <div className="bg-[#fff6e8] border-b border-[#ff9500]/25">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full bg-[#ff9500] text-white text-[11px] font-semibold">
                压力推演模式已开启
              </span>
              <span className="text-[12.5px] text-[#6e4200]">
                当前展示极端宏观假设下的确定性状态响应，关闭开关即刻恢复实时流：
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {Object.entries(STRESS_SCENARIOS).map(([key, sc]) => (
                <button
                  key={key}
                  onClick={() => {
                    setActiveStressPreset(key);
                    setStressOverrides({ ...sc.overrides });
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition ${
                    activeStressPreset === key
                      ? 'bg-[#1d1d1f] text-white shadow-sm'
                      : 'bg-white/90 text-[#1d1d1f] hover:bg-white border border-black/[0.06]'
                  }`}
                >
                  {sc.title}
                </button>
              ))}
              <button
                onClick={() => {
                  setStressModeOpen(false);
                  setActiveStressPreset(null);
                  setStressOverrides(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-[#d70015] text-[12px] font-semibold border border-[#ff3b30]/25 hover:bg-[#fff0ef] transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>退出回实时流</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* REFINED APPLE SUB-HEADER BAR (Compact & Balanced Proportions)      */}
      {/* ================================================================== */}
      <section className="bg-gradient-to-b from-[#fbfbfd] to-[#f5f5f7] pt-5 pb-4 sm:pt-6 sm:pb-5">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-[#0066cc]">
              <span>Institutional Lens · Market Microstructure</span>
              <span className="text-[#d2d2d7]">·</span>
              <span className="text-[#86868b] font-medium normal-case tracking-normal">
                {networkSummary}
              </span>
            </div>
            <h1 className="text-[19px] sm:text-[23px] leading-[1.3] tracking-tight font-semibold">
              <span className="text-[#1d1d1f]">华尔街主力意图。</span>
              <span className="text-[#86868b] font-medium ml-1">
                全量实时行情驱动的盘面微观透视。
              </span>
            </h1>
          </div>

          {/* Right Quick Status & Blind-Test Capsule Group */}
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            {/* Active Regime Quick Pill */}
            <div className="bg-white/90 backdrop-blur-md rounded-2xl px-3.5 py-2 border border-black/[0.04] shadow-[0_2px_10px_rgba(0,0,0,0.025)] flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: intentAnalysis.activeState.accent }}
              />
              <div>
                <div className="text-[10.5px] font-medium text-[#86868b]">当前主导状态</div>
                <div className="text-[13px] font-semibold text-[#1d1d1f] leading-tight">
                  {intentAnalysis.activeState.label} ({intentAnalysis.activeState.weight}%)
                </div>
              </div>
            </div>

            {/* Compact Blind-Test Score Pill */}
            <button
              type="button"
              onClick={() => setActiveView('LEDGER')}
              className="text-left bg-white/90 backdrop-blur-md rounded-2xl px-3.5 py-2 border border-black/[0.04] shadow-[0_2px_10px_rgba(0,0,0,0.025)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)] hover:bg-white transition flex items-center gap-2.5"
            >
              <div>
                <div className="text-[10.5px] font-medium text-[#86868b]">
                  盲测实时对账 ({ledgerScoresSummary.count}/{ledgerScoresSummary.totalDays}日)
                </div>
                <div className="text-[13px] font-semibold text-[#1d1d1f] tabular-nums leading-tight flex items-center gap-1.5">
                  <span>
                    {ledgerScoresSummary.avg !== null ? `${ledgerScoresSummary.avg} 分` : '待验算'}
                  </span>
                  {ledgerScoresSummary.avg !== null && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                        ledgerScoresSummary.validated
                          ? 'bg-[#eafaf0] text-[#1d8338]'
                          : 'bg-[#fff6e8] text-[#b25000]'
                      }`}
                    >
                      {ledgerScoresSummary.validated ? '达标' : '观察'}
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#86868b]" />
            </button>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* MAIN BENTO WORKSPACE                                               */}
      {/* ================================================================== */}
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 pb-20">
        {/* ---------------------------------------------------------------- */}
        {/* VIEW 1: 实时洞察 (APPLE BENTO LIVE INSTITUTIONAL INSIGHTS)        */}
        {/* ---------------------------------------------------------------- */}
        {activeView === 'INSIGHTS' && (
          <div className="space-y-6">
            {/* Conditional Cross-Asset Alert Banners */}
            {intentAnalysis.alerts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {intentAnalysis.alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`rounded-[22px] px-5 py-3.5 border flex items-start gap-3 ${
                      al.tone === 'red'
                        ? 'bg-[#fff0ef] border-[#ff3b30]/20 text-[#9e0010]'
                        : 'bg-[#fff6e8] border-[#ff9500]/25 text-[#7a3e00]'
                    }`}
                  >
                    <ShieldAlert
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        al.tone === 'red' ? 'text-[#ff3b30]' : 'text-[#ff9500]'
                      }`}
                    />
                    <div className="space-y-0.5">
                      <div className="text-[13px] font-semibold leading-snug">{al.title}</div>
                      <div className="text-[12px] opacity-85 leading-relaxed">{al.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Primary Bento Row: Left 7 Cols SPX Panoramic Track | Right 5 Cols Regime Engine */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 Cols: SPX Real-Time Quote & Gamma Wall Panoramic Ruler */}
              <div className="lg:col-span-7 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-[#86868b]">
                      S&amp;P 500 Index · .SPX
                    </span>
                    <SourcePill info={provenance.spx} />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[#86868b] tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{lastSyncTime}</span>
                  </div>
                </div>

                {/* Hero SPX Quote + Intraday OHLC Strip */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <div className="flex items-baseline gap-3">
                      <span className="text-[46px] sm:text-[54px] font-semibold tracking-tighter text-[#1d1d1f] tabular-nums leading-none">
                        {(activeMarket.spxSpot ?? 0).toFixed(2)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-[13px] font-semibold tabular-nums ${
                          (activeMarket.spxChangePct ?? 0) >= 0
                            ? 'bg-[#eafaf0] text-[#1d8338]'
                            : 'bg-[#fff0ef] text-[#d70015]'
                        }`}
                      >
                        {(activeMarket.spxChangePct ?? 0) >= 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5" />
                        )}
                        {(activeMarket.spxChange ?? 0) >= 0 ? '+' : ''}
                        {(activeMarket.spxChange ?? 0).toFixed(2)} (
                        {(activeMarket.spxChangePct ?? 0) >= 0 ? '+' : ''}
                        {(activeMarket.spxChangePct ?? 0).toFixed(2)}%)
                      </span>
                    </div>
                    <div className="text-[12px] text-[#86868b] mt-2 tabular-nums">
                      行情时间戳：{activeMarket.exchangeTime}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:gap-3 bg-[#f5f5f7] rounded-2xl px-3.5 py-2.5 text-[11.5px] tabular-nums">
                    <div>
                      <div className="text-[#86868b]">今开</div>
                      <div className="font-semibold text-[#1d1d1f]">
                        {(activeMarket.spxOpen ?? 0).toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#86868b]">最高</div>
                      <div className="font-semibold text-[#1d1d1f]">
                        {(activeMarket.spxHigh ?? 0).toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#86868b]">最低</div>
                      <div className="font-semibold text-[#1d1d1f]">
                        {(activeMarket.spxLow ?? 0).toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#86868b]">昨收</div>
                      <div className="font-semibold text-[#1d1d1f]">
                        {(activeMarket.spxPrevClose ?? 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Apple Linear Panoramic Gamma Wall Ruler */}
                <div className="bg-[#fbfbfd] rounded-[22px] border border-black/[0.04] px-5 pt-9 pb-5 space-y-4">
                  <div className="relative h-9 select-none">
                    {/* Floating SPX Spot Pill Cursor */}
                    <div
                      className="absolute -top-7 -translate-x-1/2 z-20 transition-all duration-500"
                      style={{ left: `${trackScale.spotPct}%` }}
                    >
                      <div className="px-2.5 py-0.5 rounded-full bg-[#0071e3] text-white text-[11px] font-semibold shadow-sm whitespace-nowrap tabular-nums">
                        SPX {(activeMarket.spxSpot ?? 0).toFixed(1)}
                      </div>
                    </div>

                    {/* Base Track */}
                    <div className="absolute top-3 left-0 right-0 h-2.5 rounded-full bg-[#e8e8ed] overflow-hidden">
                      {/* Negative Gamma Zone Shading (< 200D SMA) */}
                      <div
                        className="absolute top-0 bottom-0 left-0 bg-[#ff3b30]/12"
                        style={{ width: `${trackScale.sma200Pct}%` }}
                      />
                      {/* Intraday Low-to-High Range Capsule */}
                      <div
                        className="absolute top-0 bottom-0 bg-[#0071e3]/35 rounded-full transition-all duration-500"
                        style={{
                          left: `${trackScale.lowPct}%`,
                          width: `${Math.max(1.5, trackScale.highPct - trackScale.lowPct)}%`
                        }}
                      />
                    </div>

                    {/* Structural Ticks */}
                    {[
                      { pct: trackScale.putWallPct, color: '#ff3b30', label: `Put墙 ${(activeMarket.putWall ?? 0).toFixed(0)}` },
                      { pct: trackScale.sma200Pct, color: '#ff9500', label: `200D ${(activeMarket.sma200 ?? 0).toFixed(0)}` },
                      { pct: trackScale.callWallPct, color: '#af52de', label: `Call墙 ${(activeMarket.callWall ?? 0).toFixed(0)}` },
                      { pct: trackScale.fib618Pct, color: '#34c759', label: `61.8% ${(activeMarket.fib618 ?? 0).toFixed(0)}` }
                    ].map((mk, idx) => (
                      <div
                        key={idx}
                        className="absolute top-2 -translate-x-1/2 flex flex-col items-center"
                        style={{ left: `${mk.pct}%` }}
                      >
                        <span
                          className="w-1 h-4 rounded-full"
                          style={{ backgroundColor: mk.color }}
                        />
                        <span className="mt-1.5 text-[10px] font-medium text-[#6e6e73] whitespace-nowrap tabular-nums">
                          {mk.label}
                        </span>
                      </div>
                    ))}

                    {/* Live Spot Dot */}
                    <div
                      className="absolute top-[7px] -translate-x-1/2 w-4 h-4 rounded-full bg-[#0071e3] border-[2.5px] border-white shadow-[0_2px_8px_rgba(0,113,227,0.45)] z-10 transition-all duration-500"
                      style={{ left: `${trackScale.spotPct}%` }}
                    />
                  </div>
                </div>

                {/* 4 Key Structural Distance Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px] tabular-nums">
                  <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                    <div className="text-[#86868b] text-[11px]">距上方 Call Wall</div>
                    <div className="text-[15px] font-semibold text-[#1d1d1f] mt-0.5">
                      {intentAnalysis.distToCallWall >= 0 ? '+' : ''}
                      {intentAnalysis.distToCallWall.toFixed(2)} 点
                    </div>
                    <div className="text-[10.5px] text-[#86868b]">
                      阻力 {(activeMarket.callWall ?? 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                    <div className="text-[#86868b] text-[11px]">高于 200D 均线</div>
                    <div
                      className={`text-[15px] font-semibold mt-0.5 ${
                        intentAnalysis.distTo200d >= 0 ? 'text-[#1d8338]' : 'text-[#d70015]'
                      }`}
                    >
                      {intentAnalysis.distTo200d >= 0 ? '+' : ''}
                      {intentAnalysis.distTo200d.toFixed(2)} 点
                    </div>
                    <div className="text-[10.5px] text-[#86868b]">
                      均线 {(activeMarket.sma200 ?? 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                    <div className="text-[#86868b] text-[11px]">Zero Gamma 翻转</div>
                    <div className="text-[15px] font-semibold text-[#1d1d1f] mt-0.5">
                      {(activeMarket.zeroGammaFlip ?? 0).toFixed(2)}
                    </div>
                    <div className="text-[10.5px] text-[#86868b]">破位启动助跌加速</div>
                  </div>
                  <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                    <div className="text-[#86868b] text-[11px]">距下方 Put Wall</div>
                    <div className="text-[15px] font-semibold text-[#1d1d1f] mt-0.5">
                      -{intentAnalysis.distToPutWall.toFixed(2)} 点
                    </div>
                    <div className="text-[10.5px] text-[#86868b]">
                      支撑 {(activeMarket.putWall ?? 0).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Institutional Lens Deterministic State Machine */}
              <div className="lg:col-span-5 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0066cc]">
                      Institutional Lens · Regime Engine
                    </div>
                    <h2 className="text-[20px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                      确定性机构意图状态机
                    </h2>
                  </div>
                  <span
                    className="px-3 py-1 rounded-full text-[11.5px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: intentAnalysis.activeState.badgeBg,
                      color: intentAnalysis.activeState.badgeText
                    }}
                  >
                    建议仓位 {intentAnalysis.finalMultiplier.toFixed(2)}x
                  </span>
                </div>

                {/* Apple Watch Confidence Rings + 5-Regime Live Weight Bars */}
                <div className="flex items-center gap-4 bg-[#fbfbfd] rounded-[22px] border border-black/[0.04] p-3.5">
                  <AppleActivityRings
                    primaryPct={intentAnalysis.rings.primary}
                    microPct={intentAnalysis.rings.micro}
                    macroPct={intentAnalysis.rings.macro}
                    primaryColor={intentAnalysis.activeState.accent}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    {intentAnalysis.sortedStates.map((st) => (
                      <div key={st.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                          <span className="font-medium text-[#1d1d1f] truncate">{st.label}</span>
                          <span className="font-semibold text-[#6e6e73]">{st.weight}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#e8e8ed] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${st.weight}%`,
                              backgroundColor: st.accent
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Buy-Side vs Options Dealer Auto-Updating Microstructure Report */}
                <div className="space-y-2.5 text-[12.5px] leading-relaxed">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1d8338]">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34c759] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#34c759]" />
                      </span>
                      <span>自动生成简报 · {sessionClock.phaseBadge}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#86868b] tabular-nums">
                      <span>随行情重算 #{liveDelta.revision} · {lastSyncTime}</span>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            `【Institutional Lens 实时机构简报 · ${sessionClock.shortDate} ${sessionClock.clockHm}】\n` +
                              `主导状态：${intentAnalysis.activeState.label} (${intentAnalysis.activeState.weight}%)\n` +
                              `买方主力：${intentAnalysis.activeState.buySideAction}\n` +
                              `期权做市商：${intentAnalysis.activeState.dealerAction}\n` +
                              `${intentAnalysis.activeState.tacticalNote}`,
                            'live_brief',
                            '已复制最新实时机构简报'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] font-medium transition"
                      >
                        {copiedId === 'live_brief' ? (
                          <Check className="w-3 h-3 text-[#34c759]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>复制</span>
                      </button>
                    </div>
                  </div>

                  <div
                    className="rounded-2xl bg-[#f5f5f7] p-3.5 border-l-[3.5px] transition-all duration-300"
                    style={{ borderLeftColor: intentAnalysis.activeState.accent }}
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#86868b] mb-0.5">
                      买方主力动作 (对冲基金 / 主动资管)
                    </div>
                    <div className="text-[#1d1d1f] font-medium">
                      {intentAnalysis.activeState.buySideAction}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#f5f5f7] p-3.5 border-l-[3.5px] border-l-[#0071e3] transition-all duration-300">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#86868b] mb-0.5">
                      期权做市商机械对冲 (Options Dealers)
                    </div>
                    <div className="text-[#1d1d1f] font-medium">
                      {intentAnalysis.activeState.dealerAction}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#fbfbfd] border border-black/[0.05] px-3.5 py-2 text-[11.5px] text-[#515154] font-medium">
                    {intentAnalysis.activeState.tacticalNote}
                  </div>
                </div>
              </div>
            </div>

            {/* Secondary Bento Grid: 6 Cross-Asset Live Probes */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Card 1: VIX Volatility */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">VIX 恐慌指数</span>
                  <SourcePill info={provenance.vix} />
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-[32px] font-semibold tracking-tight text-[#1d1d1f]">
                    {(activeMarket.vixSpot ?? 0).toFixed(2)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                      (activeMarket.vixChangePct ?? 0) <= 0
                        ? 'bg-[#f6edfc] text-[#7d2ae8]'
                        : 'bg-[#fff0ef] text-[#d70015]'
                    }`}
                  >
                    {(activeMarket.vixChangePct ?? 0) >= 0 ? '+' : ''}
                    {(activeMarket.vixChangePct ?? 0).toFixed(2)}%
                  </span>
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>
                    日内区间 {(activeMarket.vixLow ?? 0).toFixed(2)} –{' '}
                    {(activeMarket.vixHigh ?? 0).toFixed(2)}
                  </span>
                  <span className="font-semibold text-[#1d1d1f]">
                    {(activeMarket.vixSpot ?? 0) < 20.5 ? 'IV 偏低 · 宜买保护' : 'IV 抬升 · 价差控费'}
                  </span>
                </div>
              </div>

              {/* Card 2: US10Y & US02Y Yields */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">
                    10Y / 2Y 美债收益率
                  </span>
                  <SourcePill info={provenance.rates} />
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <div>
                    <span className="text-[32px] font-semibold tracking-tight text-[#1d1d1f]">
                      {(activeMarket.us10y ?? 0).toFixed(3)}%
                    </span>
                    <span className="ml-2 text-[12px] text-[#86868b]">
                      2Y {(activeMarket.us02y ?? 0).toFixed(2)}%
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                      (activeMarket.us10y ?? 0) >= 5.0
                        ? 'bg-[#fff0ef] text-[#d70015]'
                        : 'bg-[#eafaf0] text-[#1d8338]'
                    }`}
                  >
                    {(activeMarket.us10yChangeBps ?? 0) >= 0 ? '+' : ''}
                    {(activeMarket.us10yChangeBps ?? 0).toFixed(1)} bps
                  </span>
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>
                    期限利差{' '}
                    {(((activeMarket.us10y ?? 0) - (activeMarket.us02y ?? 0)) * 100).toFixed(1)} bps
                  </span>
                  <span
                    className={`font-semibold ${
                      (activeMarket.us10y ?? 0) >= 5.0 ? 'text-[#d70015]' : 'text-[#1d8338]'
                    }`}
                  >
                    {(activeMarket.us10y ?? 0) >= 5.0 ? '破 5% 杀估值红线' : '利率压力温和'}
                  </span>
                </div>
              </div>

              {/* Card 3: WTI & Brent Crude Oil */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">
                    WTI &amp; 布伦特原油
                  </span>
                  <SourcePill info={provenance.crude} />
                </div>
                <div className="flex items-baseline justify-between gap-3 tabular-nums">
                  <div>
                    <div className="text-[11px] text-[#86868b]">WTI (CL1!)</div>
                    <div className="text-[26px] font-semibold tracking-tight text-[#1d1d1f]">
                      ${(activeMarket.wtiCrude ?? 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#86868b]">Brent (BRN1!)</div>
                    <div className="text-[26px] font-semibold tracking-tight text-[#1d1d1f]">
                      ${(activeMarket.brentCrude ?? 0).toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>
                    日内 {(activeMarket.wtiChangePct ?? 0) >= 0 ? '+' : ''}
                    {(activeMarket.wtiChangePct ?? 0).toFixed(2)}% / BrentSpread $
                    {((activeMarket.brentCrude ?? 0) - (activeMarket.wtiCrude ?? 0)).toFixed(2)}
                  </span>
                  <span className="font-semibold text-[#1d1d1f]">
                    {(activeMarket.brentCrude ?? 0) >= 92 ? '滞胀预期升温' : '油价中性'}
                  </span>
                </div>
              </div>

              {/* Card 4: US Dollar Index DXY */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">美元指数 DXY</span>
                  <SourcePill info={provenance.dxy} />
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-[32px] font-semibold tracking-tight text-[#1d1d1f]">
                    {(activeMarket.dxy ?? 0).toFixed(2)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#f5f5f7] text-[#1d1d1f] text-[12px] font-semibold">
                    {(activeMarket.dxyChangePct ?? 0) >= 0 ? '+' : ''}
                    {(activeMarket.dxyChangePct ?? 0).toFixed(2)}%
                  </span>
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>枢轴 104.09 · 20M前高 104.59</span>
                  <span
                    className={`font-semibold ${
                      (activeMarket.dxy ?? 0) >= 104.4 ? 'text-[#b25000]' : 'text-[#1d8338]'
                    }`}
                  >
                    {(activeMarket.dxy ?? 0) >= 104.4 ? '强美元紧缩压制' : '汇率环境缓和'}
                  </span>
                </div>
              </div>

              {/* Card 5: USD/JPY Carry Thermometer */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">
                    美元兑日元 USD/JPY
                  </span>
                  <SourcePill info={provenance.usdjpy} />
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-[32px] font-semibold tracking-tight text-[#1d1d1f]">
                    {(activeMarket.usdjpy ?? 0).toFixed(2)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                      intentAnalysis.carryState === 'UNWIND_ACTIVE'
                        ? 'bg-[#fff0ef] text-[#d70015]'
                        : intentAnalysis.carryState === 'INTERVENTION_WATCH'
                        ? 'bg-[#fff6e8] text-[#b25000]'
                        : 'bg-[#eafaf0] text-[#1d8338]'
                    }`}
                  >
                    {intentAnalysis.carryState === 'UNWIND_ACTIVE'
                      ? '套息踩踏触发'
                      : intentAnalysis.carryState === 'INTERVENTION_WATCH'
                      ? '160.5+ 干预警戒'
                      : '套息缓冲稳定'}
                  </span>
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>平仓红线 159.39</span>
                  <span>财务省警戒 160.50+</span>
                </div>
              </div>

              {/* Card 6: Options Gamma Exposure (GEX) */}
              <div className="bg-white rounded-[26px] border border-black/[0.04] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#6e6e73]">
                    期权 Gamma 敞口 (GEX)
                  </span>
                  <SourcePill info={provenance.gex} />
                </div>
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <div>
                    <span
                      className={`text-[32px] font-semibold tracking-tight ${
                        (activeMarket.netGex ?? 0) < 0 ? 'text-[#d70015]' : 'text-[#1d8338]'
                      }`}
                    >
                      {(activeMarket.netGex ?? 0) >= 0 ? '+' : ''}
                      {(activeMarket.netGex ?? 0).toFixed(2)}B
                    </span>
                    <span className="ml-2 text-[11.5px] text-[#86868b]">
                      0DTE {(activeMarket.local0dteGex ?? 0) >= 0 ? '+' : ''}
                      {(activeMarket.local0dteGex ?? 0).toFixed(2)}B
                    </span>
                  </div>
                  {!provenance.gex?.isLive && (
                    <button
                      type="button"
                      onClick={() => setShowDataSourceModal(true)}
                      className="px-2.5 py-1 rounded-full bg-[#0071e3]/10 hover:bg-[#0071e3]/15 text-[#0066cc] text-[11px] font-semibold transition"
                    >
                      接入 Tradier
                    </button>
                  )}
                </div>
                <div className="text-[12px] text-[#6e6e73] flex items-center justify-between pt-2 border-t border-black/[0.05] tabular-nums">
                  <span>翻转点 {(activeMarket.zeroGammaFlip ?? 0).toFixed(0)}</span>
                  <span className="font-semibold text-[#1d1d1f]">
                    {(activeMarket.netGex ?? 0) < 0 ? '跨期深度负 Gamma' : '正 Gamma 收敛'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* VIEW 2: 盲测账本 (AUTO-ROLLING WEEKLY BLIND-TEST LEDGER)          */}
        {/* ---------------------------------------------------------------- */}
        {activeView === 'LEDGER' && (
          <div className="space-y-6">
            {/* Top Summary & Visual Range Comparison Bento */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 Cols: Rolling Weekly Baseline Table */}
              <div className="lg:col-span-7 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#0066cc]">
                      {isWeekPlanLocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Calendar className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isWeekPlanLocked ? 'Immutable Baseline Ledger' : 'Dynamic Rolling Projection'} ·{' '}
                        {formatWeekRangeLabel(selectedWeekMonday)}
                      </span>
                    </div>
                    <h2 className="text-[22px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                      {selectedWeekMonday === '2026-11-30'
                        ? '本周四日冻结预测基准账本'
                        : `${formatWeekRangeLabel(selectedWeekMonday)}预测对账单`}
                    </h2>
                  </div>

                  {/* Apple Week Rolling Switcher + Cloud Export */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex items-center bg-[#f5f5f7] rounded-full p-0.5 border border-black/[0.04]">
                      <button
                        type="button"
                        onClick={() => setSelectedWeekMonday((w) => shiftIsoDate(w, -7))}
                        title="查看上一交易周"
                        className="p-1.5 rounded-full hover:bg-white text-[#1d1d1f] transition"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedWeekMonday(currentActualWeekMonday)}
                        className="px-2.5 py-1 text-[11.5px] font-semibold text-[#1d1d1f] hover:text-[#0071e3] transition tabular-nums"
                      >
                        {selectedWeekMonday === currentActualWeekMonday ? '当前美东周' : '回到本周'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedWeekMonday((w) => shiftIsoDate(w, 7))}
                        title="递进预览下一交易周"
                        className="p-1.5 rounded-full hover:bg-white text-[#1d1d1f] transition"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {selectedWeekMonday !== '2026-11-30' && (
                      isWeekPlanLocked ? (
                        <button
                          type="button"
                          onClick={handleUnlockDynamicWeekPlan}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#eafaf0] text-[#1d8338] text-[11.5px] font-semibold transition"
                        >
                          <Lock className="w-3 h-3" />
                          <span>基准已冻结</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLockDynamicWeekPlan}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[11.5px] font-semibold transition shadow-sm"
                        >
                          <Lock className="w-3 h-3" />
                          <span>冻结本周基准</span>
                        </button>
                      )
                    )}

                    <button
                      onClick={() => {
                        const blob = new Blob(
                          [
                            JSON.stringify(
                              {
                                exportedAt: new Date().toISOString(),
                                weekMonday: selectedWeekMonday,
                                weekBaseline: activeWeekDays,
                                entries: effectiveLedgerEntries,
                                summary: ledgerScoresSummary
                              },
                              null,
                              2
                            )
                          ],
                          { type: 'application/json' }
                        );
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `institutional-lens-ledger-${selectedWeekMonday}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        triggerToast('已导出该周盲测对账 JSON 报告');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[11.5px] font-medium text-[#1d1d1f] transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>导出</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-[11px] font-semibold text-[#86868b]">
                        <th className="pb-2.5 pr-3">交易日</th>
                        <th className="pb-2.5 px-3">锁定方向与区间</th>
                        <th className="pb-2.5 px-3">实盘高低 / 最新</th>
                        <th className="pb-2.5 pl-3 text-right">实时得分</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04] text-[13px]">
                      {activeWeekDays.map((day) => {
                        const entry = effectiveLedgerEntries[day.id];
                        const sc = ledgerScoresSummary.scoresByDay[day.id];
                        const isSelected = selectedDayCfg.id === day.id;
                        return (
                          <tr
                            key={day.id}
                            onClick={() => setSelectedDayId(day.id)}
                            className={`cursor-pointer transition ${
                              isSelected ? 'bg-[#0071e3]/[0.05]' : 'hover:bg-[#f5f5f7]/70'
                            }`}
                          >
                            <td className="py-3.5 pr-3 font-semibold text-[#1d1d1f] whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span>{day.shortDay}</span>
                                {entry.isAutoLive && (
                                  <span className="px-2 py-0.5 rounded-full bg-[#eafaf0] text-[#1d8338] text-[10px] font-semibold">
                                    实时对账
                                  </span>
                                )}
                                {!entry.isAutoLive && entry.autoCaptured && !entry.archived && (
                                  <span className="px-2 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0066cc] text-[10px] font-semibold">
                                    自动留存
                                  </span>
                                )}
                                {entry.archived && (
                                  <span className="px-2 py-0.5 rounded-full bg-black/[0.06] text-[#1d1d1f] text-[10px] font-semibold">
                                    已归档
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-medium text-[#1d1d1f]">{day.lockedDirectionLabel}</div>
                              <div className="text-[11px] text-[#86868b] tabular-nums">
                                锁定 [{day.lockedLow.toFixed(0)} – {day.lockedHigh.toFixed(0)}]
                              </div>
                            </td>
                            <td className="py-3.5 px-3 tabular-nums">
                              {sc ? (
                                <div>
                                  <div className="font-semibold text-[#1d1d1f]">
                                    {parseFloat(entry.close).toFixed(2)}{' '}
                                    <span
                                      className={`text-[11px] ${
                                        sc.actualPct >= 0 ? 'text-[#1d8338]' : 'text-[#d70015]'
                                      }`}
                                    >
                                      ({sc.actualPct >= 0 ? '+' : ''}
                                      {sc.actualPct.toFixed(2)}%)
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#86868b]">
                                    {parseFloat(entry.low).toFixed(1)} – {parseFloat(entry.high).toFixed(1)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[12px] text-[#86868b]">待开盘自动填入</span>
                              )}
                            </td>
                            <td className="py-3.5 pl-3 text-right tabular-nums">
                              {sc ? (
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                                    sc.totalScore >= 75
                                      ? 'bg-[#eafaf0] text-[#1d8338]'
                                      : sc.totalScore >= 60
                                      ? 'bg-[#fff6e8] text-[#b25000]'
                                      : 'bg-[#fff0ef] text-[#d70015]'
                                  }`}
                                >
                                  {sc.totalScore.toFixed(1)} 分
                                </span>
                              ) : (
                                <span className="text-[12px] text-[#86868b]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right 5 Cols: Apple Minimalist SVG Predicted vs Actual Interval Chart */}
              <div className="lg:col-span-5 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 flex flex-col justify-between space-y-4">
                <div>
                  <div className="text-[12px] font-semibold text-[#86868b]">
                    区间命中可视化 · {formatWeekRangeLabel(selectedWeekMonday)}
                  </div>
                  <h3 className="text-[19px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                    锁定预测箱体 vs 实盘高低极值
                  </h3>
                </div>

                <div className="bg-[#fbfbfd] rounded-[20px] border border-black/[0.04] p-4">
                  <svg viewBox="0 0 420 195" className="w-full h-auto">
                    {/* Dynamic Horizontal Reference Grid Lines */}
                    {ledgerChartBounds.ticks.map((lvl, idx) => {
                      const span = Math.max(10, ledgerChartBounds.maxVal - ledgerChartBounds.minVal);
                      const y = 165 - ((lvl - ledgerChartBounds.minVal) / span) * 138;
                      const is200d = Math.abs(lvl - liveMarket.sma200) < 1.5;
                      return (
                        <g key={idx}>
                          <line
                            x1="46"
                            y1={y}
                            x2="404"
                            y2={y}
                            stroke={is200d ? '#ff9500' : '#e5e5ea'}
                            strokeWidth={is200d ? '1.2' : '1'}
                            strokeDasharray={is200d ? '4 3' : 'none'}
                          />
                          <text
                            x="40"
                            y={y + 3.5}
                            textAnchor="end"
                            fontSize="9.5"
                            fill={is200d ? '#b25000' : '#86868b'}
                            fontWeight={is200d ? '600' : '500'}
                          >
                            {lvl.toFixed(0)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Per-Day Predicted Capsule + Actual Range Stick (Supports 4 or 5 Trading Days) */}
                    {activeWeekDays.map((day, idx) => {
                      const count = activeWeekDays.length;
                      const spacing = count > 4 ? 68 : 86;
                      const startX = count > 4 ? 88 : 98;
                      const cx = startX + idx * spacing;

                      const entry = effectiveLedgerEntries[day.id];
                      const sc = ledgerScoresSummary.scoresByDay[day.id];
                      const pLow = sc ? sc.predLow : day.lockedLow;
                      const pHigh = sc ? sc.predHigh : day.lockedHigh;

                      const span = Math.max(10, ledgerChartBounds.maxVal - ledgerChartBounds.minVal);
                      const toY = (val) =>
                        165 -
                        ((Math.min(ledgerChartBounds.maxVal, Math.max(ledgerChartBounds.minVal, val)) -
                          ledgerChartBounds.minVal) /
                          span) *
                          138;

                      const predTop = toY(pHigh);
                      const predBot = toY(pLow);

                      const actHigh = parseFloat(entry.high);
                      const actLow = parseFloat(entry.low);
                      const actClose = parseFloat(entry.close);
                      const hasActual =
                        Number.isFinite(actHigh) &&
                        Number.isFinite(actLow) &&
                        Number.isFinite(actClose) &&
                        actHigh > 0;

                      return (
                        <g
                          key={day.id}
                          onClick={() => setSelectedDayId(day.id)}
                          className="cursor-pointer"
                        >
                          {/* Locked Prediction Gray Capsule */}
                          <rect
                            x={cx - 15}
                            y={predTop}
                            width="30"
                            height={Math.max(6, predBot - predTop)}
                            rx="9"
                            fill={selectedDayCfg.id === day.id ? '#d2d2d7' : '#e8e8ed'}
                          />

                          {/* Live/Actual High-Low Stick & Close Dot */}
                          {hasActual && (
                            <g>
                              <line
                                x1={cx}
                                y1={toY(actHigh)}
                                x2={cx}
                                y2={toY(actLow)}
                                stroke={sc && sc.actualPct < 0 ? '#ff3b30' : '#0071e3'}
                                strokeWidth="3.5"
                                strokeLinecap="round"
                              />
                              <circle
                                cx={cx}
                                cy={toY(actClose)}
                                r="5.5"
                                fill={sc && sc.actualPct < 0 ? '#ff3b30' : '#0071e3'}
                                stroke="#ffffff"
                                strokeWidth="2"
                              />
                            </g>
                          )}

                          <text
                            x={cx}
                            y="185"
                            textAnchor="middle"
                            fontSize="10.5"
                            fontWeight={selectedDayCfg.id === day.id ? '700' : '500'}
                            fill={selectedDayCfg.id === day.id ? '#1d1d1f' : '#86868b'}
                          >
                            {day.shortDay.split(' ')[1]}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#6e6e73]">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded bg-[#d2d2d7]" />
                      <span>冻结预测区间</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0071e3]" />
                      <span>实盘高低与最新价</span>
                    </span>
                  </div>
                  <span>周均 &gt;=75 分通过验证</span>
                </div>
              </div>
            </div>

            {/* Selected Day Detailed 100pt Auto-Scoring & Archive Workbench */}
            <div className="bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-9 space-y-6">
              {/* Day Tabs + Archive Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  {activeWeekDays.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDayId(d.id)}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition ${
                        selectedDayCfg.id === d.id
                          ? 'bg-[#1d1d1f] text-white shadow-sm'
                          : 'bg-[#f5f5f7] text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {d.dayLabel}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedDayEntry.isAutoLive ? (
                    <button
                      onClick={() => handleArchiveTodayClose(selectedDayCfg.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] font-semibold transition shadow-sm"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>归档锁定今日收盘成绩</span>
                    </button>
                  ) : (
                    <>
                      {selectedDayCfg.id === liveQuoteDate && selectedDayEntry.archived && (
                        <button
                          onClick={() => handleUnlockDayAutoLive(selectedDayCfg.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[12px] font-medium transition"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>恢复实时流自动填入</span>
                        </button>
                      )}
                      <button
                        onClick={() => persistLedgerArchive(archivedLedger)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] font-semibold transition shadow-sm"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>保存复盘数据至云端</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Locked Hypothesis Banner + Friday NFP 3-Branch Selector */}
              <div className="bg-[#f5f5f7] rounded-[20px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[12px] font-semibold text-[#86868b]">
                    {selectedDayCfg.catalysts} · {selectedDayCfg.triggerNote}
                  </div>
                  <div className="text-[14px] font-semibold text-[#1d1d1f]">
                    锁定剧本：{selectedDayCfg.lockedIntent}
                  </div>
                </div>

                {selectedDayCfg.nfpBranches && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {Object.entries(selectedDayCfg.nfpBranches).map(([bKey, bCfg]) => (
                      <button
                        key={bKey}
                        onClick={() => updateManualLedgerField(selectedDayCfg.id, 'nfpBranch', bKey)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition ${
                          (selectedDayEntry.nfpBranch || 'BASE') === bKey
                            ? 'bg-[#0071e3] text-white'
                            : 'bg-white text-[#6e6e73] hover:text-[#1d1d1f]'
                        }`}
                      >
                        {bCfg.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Real-Time / Manual OHLC Inputs + 4-Dimensional 100pt Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 6 Cols: OHLC & Verification Controls */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { field: 'prevClose', label: '昨收基准' },
                      { field: 'open', label: '今开 Open' },
                      { field: 'high', label: '最高 High' },
                      { field: 'low', label: '最低 Low' },
                      { field: 'close', label: '最新/收盘' }
                    ].map((inp) => (
                      <div key={inp.field} className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#86868b]">
                          {inp.label}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder={
                            inp.field === 'prevClose'
                              ? String(selectedDayCfg.defaultPrevClose)
                              : '自动/补录'
                          }
                          value={selectedDayEntry[inp.field] || ''}
                          onChange={(e) =>
                            updateManualLedgerField(selectedDayCfg.id, inp.field, e.target.value)
                          }
                          className="w-full rounded-xl bg-[#f5f5f7] focus:bg-white border border-transparent focus:border-[#0071e3] px-3 py-2 text-[13px] font-semibold text-[#1d1d1f] tabular-nums focus:outline-none transition"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Institutional Intent & Macro Checkboxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5">
                      <label className="block text-[12px] font-semibold text-[#1d1d1f]">
                        机构微观意图吻合度 (25分)
                      </label>
                      <select
                        value={selectedDayEntry.intentScore}
                        onChange={(e) =>
                          updateManualLedgerField(
                            selectedDayCfg.id,
                            'intentScore',
                            Number(e.target.value)
                          )
                        }
                        className="w-full rounded-xl bg-[#f5f5f7] px-3 py-2.5 text-[13px] font-medium text-[#1d1d1f] focus:outline-none"
                      >
                        <option value={25}>完全吻合剧本 (25 / 25分)</option>
                        <option value={15}>次级状态局部吻合 (15 / 25分)</option>
                        <option value={0}>微观特征背离证伪 (0 / 25分)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[12px] font-semibold text-[#1d1d1f]">
                        跨资产传导验证 (15分)
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'us10y', label: '10Y美债传导' },
                          { key: 'crude', label: 'WTI/Brent油价' },
                          { key: 'dxy', label: 'DXY强美元' },
                          { key: 'usdjpy', label: 'USD/JPY套息' }
                        ].map((item) => {
                          const checked = Boolean(selectedDayEntry.macroChecks?.[item.key]);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => toggleManualMacroCheck(selectedDayCfg.id, item.key)}
                              className={`px-2.5 py-1.5 rounded-xl text-[12px] font-medium flex items-center gap-1.5 border transition ${
                                checked
                                  ? 'bg-[#eafaf0] border-[#34c759]/30 text-[#1d8338]'
                                  : 'bg-[#f5f5f7] border-transparent text-[#6e6e73]'
                              }`}
                            >
                              <Check className={`w-3.5 h-3.5 ${checked ? 'opacity-100' : 'opacity-30'}`} />
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 6 Cols: Live 100-Point Quantitative Scorecard */}
                <div className="lg:col-span-6 bg-[#fbfbfd] rounded-[22px] border border-black/[0.04] p-5 flex flex-col justify-between space-y-4">
                  {selectedDayScore ? (
                    <>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#86868b]">
                            四维量化自动评分卡
                          </div>
                          <div className="text-[14px] font-semibold text-[#1d1d1f] mt-0.5">
                            {selectedDayScore.dirSummary}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[32px] font-semibold tracking-tight text-[#1d1d1f]">
                            {selectedDayScore.totalScore.toFixed(1)}
                          </span>
                          <span className="text-[13px] text-[#86868b]"> / 100</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[12px] tabular-nums">
                        <div className="bg-white rounded-2xl p-3.5 border border-black/[0.04]">
                          <div className="text-[#86868b]">1. 方向与K线形态</div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] mt-0.5">
                            {selectedDayScore.dirScore} <span className="text-[11px] text-[#86868b]">/ 30分</span>
                          </div>
                        </div>
                        <div className="bg-white rounded-2xl p-3.5 border border-black/[0.04]">
                          <div className="text-[#86868b]">
                            2. 极值误差 (高±{selectedDayScore.highErr.toFixed(1)} / 低±
                            {selectedDayScore.lowErr.toFixed(1)})
                          </div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] mt-0.5">
                            {selectedDayScore.boundaryScore}{' '}
                            <span className="text-[11px] text-[#86868b]">/ 30分</span>
                          </div>
                        </div>
                        <div className="bg-white rounded-2xl p-3.5 border border-black/[0.04]">
                          <div className="text-[#86868b]">3. 机构微观意图验证</div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] mt-0.5">
                            {selectedDayScore.intentScore}{' '}
                            <span className="text-[11px] text-[#86868b]">/ 25分</span>
                          </div>
                        </div>
                        <div className="bg-white rounded-2xl p-3.5 border border-black/[0.04]">
                          <div className="text-[#86868b]">
                            4. 跨资产联动 ({selectedDayScore.hitCount}/4项)
                          </div>
                          <div className="text-[17px] font-semibold text-[#1d1d1f] mt-0.5">
                            {selectedDayScore.macroScore}{' '}
                            <span className="text-[11px] text-[#86868b]">/ 15分</span>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center py-8 text-[#86868b] space-y-1.5">
                      <Gauge className="w-7 h-7 text-[#86868b]/70" />
                      <div className="text-[14px] font-medium text-[#1d1d1f]">
                        等待该交易日实时行情自动填入或手动补录
                      </div>
                      <p className="text-[12px] max-w-sm">
                        到达对应交易日后，系统将自动提取实时 SPX 开高低收计算 100 分制命中率。
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* VIEW 3: 系统信号与数据源路由 (BOT JSON SIGNAL & LOCAL GATEWAY)     */}
        {/* ---------------------------------------------------------------- */}
        {activeView === 'SIGNALS' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 6 Cols: Live `arete_bot.py` JSON Decision Signal Stream */}
            <div className="lg:col-span-6 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-[#0066cc]">
                    Execution Router · arete_bot.py
                  </div>
                  <h2 className="text-[22px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                    量化机器人实时 JSON 决策信号包
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      copyToClipboard(
                        JSON.stringify(areteBotPayload, null, 2),
                        'bot_json',
                        '已复制实时 JSON 信号包'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[12px] font-medium transition shadow-sm"
                  >
                    {copiedId === 'bot_json' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>复制 JSON</span>
                  </button>
                </div>
              </div>

              {/* Execution Filter Badges */}
              <div className="grid grid-cols-3 gap-3 text-[12px]">
                <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                  <div className="text-[#86868b]">允许追买 Call</div>
                  <div
                    className={`text-[15px] font-semibold mt-0.5 ${
                      areteBotPayload.allow_chase_call ? 'text-[#1d8338]' : 'text-[#d70015]'
                    }`}
                  >
                    {areteBotPayload.allow_chase_call ? 'TRUE (放行)' : 'FALSE (拦截)'}
                  </div>
                </div>
                <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                  <div className="text-[#86868b]">Put 价差性价比</div>
                  <div
                    className={`text-[15px] font-semibold mt-0.5 ${
                      areteBotPayload.put_spread_favorable ? 'text-[#1d8338]' : 'text-[#6e6e73]'
                    }`}
                  >
                    {areteBotPayload.put_spread_favorable ? 'OPTIMAL (优选)' : 'NEUTRAL'}
                  </div>
                </div>
                <div className="bg-[#f5f5f7] rounded-2xl p-3.5">
                  <div className="text-[#86868b]">仓位乘数限制</div>
                  <div className="text-[15px] font-semibold text-[#1d1d1f] tabular-nums mt-0.5">
                    {areteBotPayload.position_size_multiplier.toFixed(2)}x
                  </div>
                </div>
              </div>

              <pre className="bg-[#f5f5f7] text-[#1d1d1f] rounded-[20px] p-5 text-[12px] font-mono leading-relaxed overflow-x-auto max-h-[420px] border border-black/[0.04]">
                {JSON.stringify(areteBotPayload, null, 2)}
              </pre>
            </div>

            {/* Right 6 Cols: Tradier API & Local `realtime_server.py` Bridge */}
            <div className="lg:col-span-6 bg-white rounded-[28px] border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)] p-7 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-[#86868b]">
                    Local Quant Bridge · FastAPI
                  </div>
                  <h2 className="text-[22px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                    本地量化网关与 Tradier 实盘桥接
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowDataSourceModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[12px] font-medium transition"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>配置 Token</span>
                  </button>
                  <button
                    onClick={() =>
                      copyToClipboard(
                        LOCAL_GATEWAY_PYTHON_CODE,
                        'py_gateway',
                        '已复制 realtime_server.py 源码'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1d1d1f] hover:bg-black text-white text-[12px] font-medium transition"
                  >
                    {copiedId === 'py_gateway' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>复制 Python 网关</span>
                  </button>
                </div>
              </div>

              <p className="text-[13px] text-[#515154] leading-relaxed">
                在本地运行下方 <code className="px-1.5 py-0.5 rounded bg-[#f5f5f7] font-mono text-[12px]">realtime_server.py</code> 后，系统将自动检测并优先接入 <code className="px-1.5 py-0.5 rounded bg-[#f5f5f7] font-mono text-[12px]">{localGatewayUrl}</code>，彻底绕开浏览器跨域限制并实时聚合 Tradier 期权链 ORATS Greeks。
              </p>

              <pre className="bg-[#f5f5f7] text-[#1d1d1f] rounded-[20px] p-5 text-[11.5px] font-mono leading-relaxed overflow-x-auto max-h-[420px] border border-black/[0.04]">
                {LOCAL_GATEWAY_PYTHON_CODE}
              </pre>
            </div>
          </div>
        )}
      </main>

      {/* ================================================================== */}
      {/* APPLE MODAL: DATA SOURCE CENTER (Tradier Token & Local Gateway)    */}
      {/* ================================================================== */}
      {showDataSourceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-md">
          <div className="bg-white rounded-[28px] max-w-lg w-full p-7 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.16)] border border-black/[0.06] space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0066cc]">
                  Live Data Bus Configuration
                </div>
                <h3 className="text-[22px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                  实时行情与期权链数据源中心
                </h3>
              </div>
              <button
                onClick={() => setShowDataSourceModal(false)}
                className="p-2 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#6e6e73] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Tradier Token */}
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Tradier Access Token（开启毫秒级 SPX 与实盘期权链 GEX 精算）
                </label>
                <input
                  type="password"
                  placeholder="粘贴你的 Tradier Bearer Token..."
                  value={tradierToken}
                  onChange={(e) => setTradierToken(e.target.value)}
                  className="w-full rounded-2xl bg-[#f5f5f7] focus:bg-white border border-transparent focus:border-[#0071e3] px-4 py-2.5 text-[13px] font-mono text-[#1d1d1f] focus:outline-none transition"
                />
                <div className="flex items-center gap-2 pt-1">
                  {[
                    { id: 'prod', label: '正式实盘 (api.tradier.com)' },
                    { id: 'sandbox', label: '沙盒环境 (sandbox.tradier.com)' }
                  ].map((envOpt) => (
                    <button
                      key={envOpt.id}
                      type="button"
                      onClick={() => setTradierEnv(envOpt.id)}
                      className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition ${
                        tradierEnv === envOpt.id
                          ? 'bg-[#1d1d1f] text-white'
                          : 'bg-[#f5f5f7] text-[#6e6e73]'
                      }`}
                    >
                      {envOpt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Local Python Quant Gateway */}
              <div className="space-y-1.5 pt-2 border-t border-black/[0.06]">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-semibold text-[#1d1d1f]">
                    本地量化桥接网关 URL
                  </label>
                  <button
                    type="button"
                    onClick={() => setEnableLocalGateway((v) => !v)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition ${
                      enableLocalGateway
                        ? 'bg-[#eafaf0] text-[#1d8338]'
                        : 'bg-[#f5f5f7] text-[#86868b]'
                    }`}
                  >
                    {enableLocalGateway ? '自动探测已开启' : '已停用'}
                  </button>
                </div>
                <input
                  type="text"
                  value={localGatewayUrl}
                  onChange={(e) => setLocalGatewayUrl(e.target.value)}
                  className="w-full rounded-2xl bg-[#f5f5f7] focus:bg-white border border-transparent focus:border-[#0071e3] px-4 py-2.5 text-[13px] font-mono text-[#1d1d1f] focus:outline-none transition"
                />
                <div className="text-[11.5px] text-[#86868b] flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5" />
                  <span>
                    当前网关状态：{localGatewayOnline ? '在线直连中' : '未检测到本地 8765 端口服务（默认走 CNBC/FX 云端实时源）'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowDataSourceModal(false)}
                className="px-4 py-2 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] text-[13px] font-medium transition"
              >
                取消
              </button>
              <button
                onClick={async () => {
                  await saveDataSourceConfig({
                    tradierToken,
                    tradierEnv,
                    localGatewayUrl,
                    enableLocalGateway
                  });
                  setShowDataSourceModal(false);
                  fetchAllLiveStreams({ forceProbeLocal: true });
                }}
                className="px-5 py-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[13px] font-semibold transition shadow-sm"
              >
                保存并立即刷新
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimalist Apple Footer */}
      {showDeployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-md">
          <div className="bg-white rounded-[28px] max-w-2xl w-full p-7 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.16)] border border-black/[0.06] space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0066cc]">
                  Cloud Hosting & Deployment
                </div>
                <h3 className="text-[22px] font-semibold tracking-tight text-[#1d1d1f] mt-0.5">
                  将 Institutional Lens 部署到公网独立运行
                </h3>
              </div>
              <button
                onClick={() => setShowDeployModal(false)}
                className="p-2 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#6e6e73] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[12.5px]">
              <div className="bg-[#f5f5f7] rounded-[20px] p-4 space-y-1.5">
                <div className="font-semibold text-[#1d1d1f] flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#0071e3]" />
                  <span>方案 A：Vercel / Cloudflare 免费托管（推荐）</span>
                </div>
                <p className="text-[#515154] leading-relaxed">
                  纯前端静态编译上线，零服务器月费，自动分配全球 HTTPS 域名，手机与电脑浏览器随时打开即连实时行情。
                </p>
              </div>
              <div className="bg-[#f5f5f7] rounded-[20px] p-4 space-y-1.5">
                <div className="font-semibold text-[#1d1d1f] flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-[#34c759]" />
                  <span>方案 B：挂载云端 Python GEX 网关（进阶）</span>
                </div>
                <p className="text-[#515154] leading-relaxed">
                  将「系统信号」页的 <code className="font-mono">realtime_server.py</code> 部署至 Railway / Render，再将公网网关 URL 填入「数据源」即可 24 小时后台精算期权链。
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#1d1d1f]">
                  3 分钟上线终端命令（复制后在电脑终端执行）
                </span>
                <button
                  onClick={() =>
                    copyToClipboard(
                      DEPLOY_COMMANDS_SNIPPET,
                      'deploy_cmd',
                      '已复制一键部署命令'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-[11.5px] font-medium transition"
                >
                  {copiedId === 'deploy_cmd' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>复制部署命令</span>
                </button>
              </div>
              <pre className="bg-[#f5f5f7] text-[#1d1d1f] rounded-[18px] p-4 text-[11.5px] font-mono leading-relaxed overflow-x-auto border border-black/[0.04]">
                {DEPLOY_COMMANDS_SNIPPET}
              </pre>
            </div>

            <div className="bg-[#fff6e8] rounded-[18px] p-4 text-[12px] text-[#6e4200] leading-relaxed">
              <strong>云端账本独立持久化提示：</strong> 在外部域名运行时，前往免费申请一个 Firebase 项目（开启 Anonymous 登录与 Firestore），把你的配置对象填入 <code className="font-mono">App.jsx</code> 顶部的 <code className="font-mono">firebaseConfig</code>，即可在手机与电脑多端永久同步盲测复盘记录。
            </div>
          </div>
        </div>
      )}

      <footer className="border-t border-black/[0.06] bg-[#f5f5f7] py-6">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11.5px] text-[#86868b]">
          <span>
            Institutional Lens · SPX Microstructure v2.0 · 零随机数确定性实时推理架构
          </span>
          <span>
            实时源优先级：本地量化网关 → Tradier 实盘期权链 → CNBC / 全球 FX 实时流 → 实盘校验切片
          </span>
        </div>
      </footer>
    </div>
  );
}