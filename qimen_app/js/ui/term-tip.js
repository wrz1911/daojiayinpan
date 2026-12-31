/**
 * 术语/十神/神煞释义弹窗与词条生成 —— UI 层 ESM 模块(第二阶段, 2026-12-31)
 * 由 qimen_click_tips.js 迁移(原文件已删除); 释义数据直接 import 自 ./tips-shensha.js 与 ./tips-terms.js。
 * - termSpan 生成带 data-term-cat/data-term-name 的可点击词条 HTML(纯字符串, 不含内联事件);
 * - 点击弹窗由 install() 在 document 捕获阶段统一事件委托触发, 支持点背景 / Esc / 关闭按钮三种关闭;
 * - 数据表通过 getTable(tableName) 注入(默认实例读取 core/constants.js 的 QM 上的 * _TIPS 表)。
 */
import { SHENSHA_TIPS } from './tips-shensha.js';
import { SHISHEN_TIPS, ZHANGSHENG_TIPS, NAYIN_TIPS } from './tips-terms.js';
import { pushDismissLayer } from './dismiss-stack.js';
import { playSoftFadeIn } from './motion.js';

const TIP_TABLES = { SHENSHA_TIPS, SHISHEN_TIPS, ZHANGSHENG_TIPS, NAYIN_TIPS };

/**
 * 创建释义组件实例
 * @param {{ getTable: (tableName: string) => object|null }} deps
 */
export function createTermTips(deps) {
  const { getTable } = deps;
  let popLayer = null;

  const CATS = {
    '神煞': { table: 'SHENSHA_TIPS', title: '神煞', showJX: true, file: 'ui/tips-shensha.js' },
    '十神': { table: 'SHISHEN_TIPS', title: '十神', showJX: false, file: 'ui/tips-terms.js' },
    '长生': { table: 'ZHANGSHENG_TIPS', title: '十二长生', showJX: false, file: 'ui/tips-terms.js' },
    '纳音': { table: 'NAYIN_TIPS', title: '纳音', showJX: false, file: 'ui/tips-terms.js' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }


  const JX_STYLE = {
    '吉': 'background:var(--wx-mu,#3a7);color:#fff',
    '凶': 'background:var(--wx-huo,#c33);color:#fff',
    '中': 'background:var(--c-text-3,#888);color:#fff'
  };

  const JX_COLOR = {
    '吉': 'var(--sha-ji,#2e7d32)',
    '凶': 'var(--sha-xiong,#c62828)',
    '中': 'var(--sha-ping,#7a7a7a)'
  };

  /* 盘面显示用的是项目惯用的简称（国印/文昌/红艳/童子），
     而释义表的键是全名（国印贵人/文昌贵人/红艳煞/童子煞）——
     这里做一次归一把简称映射到释义键，否则这几条点了会显示"暂无释义"。 */
  const ALIAS = {
    '神煞': {
      '国印': '国印贵人',
      '文昌': '文昌贵人',
      '红艳': '红艳煞',
      '童子': '童子煞'
    }
  };

  function resolveName(cat, name) {
    let m = ALIAS[cat];
    return (m && m[name]) ? m[name] : name;
  }


  function overlay() {
    let ov = document.getElementById('termTipOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'termTipOverlay';
    ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.45);' +
      'z-index:1000;display:none;align-items:center;justify-content:center';
    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeTermTip();
    });
    document.body.appendChild(ov);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ov.style.display === 'flex') closeTermTip();
    });
    return ov;
  }

  // 统一关闭出口: 先注销返回栈项再同步隐藏单例 DOM(与宫详情等弹窗一样支持 Android 返回键先关气泡再关底层弹窗)
  function closeTermTip() {
    if (popLayer) { popLayer(); popLayer = null; }
    const ov = document.getElementById('termTipOverlay');
    if (ov) ov.style.display = 'none';
  }


  function showTermTip(cat, name) {
    let cfg = CATS[cat] || CATS['神煞'];
    const table = getTable(cfg.table) || null;
    let key = resolveName(cat, name);
    let item = table ? table[key] : null;
    let ov = overlay();

    let h = '<div style="background:var(--c-bg,#fff);border-radius:12px;padding:16px;' +
      'max-width:400px;width:92%;max-height:var(--vh85,85vh);overflow-y:auto;' +
      'box-shadow:0 8px 30px rgba(0,0,0,.25)">';

    /* 标题行 */
    h += '<div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:12px">';
    h += '<span style="font-weight:bold;font-size:18px;color:var(--c-text,#222)">' + esc(name) + '</span>';
    if (item && cfg.showJX && item.jx) {
      h += '<span style="font-size:11px;padding:1px 8px;border-radius:10px;' +
        (JX_STYLE[item.jx] || JX_STYLE['中']) + '">' + esc(item.jx) + '</span>';
    }
    h += '<span style="font-size:11px;color:var(--c-text-3,#999)">' + esc(cfg.title) + '</span>';
    h += '</div>';

    if (!item) {
      h += '<div style="font-size:13px;color:var(--c-text-3,#999);text-align:center;padding:12px 0">' +
        '暂无「' + esc(name) + '」的释义。<br><span style="font-size:12px">' +
        '（可在 ' + esc(cfg.file || 'qimen_shensha_tips.js') + ' 中补充该条目）</span></div>';
    } else {
      function block(label, txt) {
        if (!txt) return '';
        return '<div style="margin-bottom:10px">' +
          '<div style="font-size:12px;color:var(--c-theme,#7a5);font-weight:bold;margin-bottom:3px">' + label + '</div>' +
          '<div style="font-size:14px;line-height:1.7;color:var(--c-text,#222)">' + esc(txt) + '</div></div>';
      }
      h += block('含义', item.c);
      h += block('查法', item.q);
      h += block('古诀', item.g);
    }

    h += '<div style="text-align:center;margin-top:10px">' +
      '<span id="termTipClose" style="font-size:14px;color:var(--c-btn-fg);background:var(--c-btn-bg);font-weight:500;' +
      'cursor:pointer;padding:9px 36px;display:inline-block;border-radius:999px;letter-spacing:0.5px;' +
      'box-shadow:0 4px 12px rgba(47,111,104,0.22)">关闭</span></div>';
    h += '</div>';

    ov.innerHTML = h;
    ov.style.display = 'flex';
    let btn = document.getElementById('termTipClose');
    if (btn) btn.addEventListener('click', closeTermTip);
    // 连续打开不同词条时替换旧的栈项, 保证栈内最多只有一条术语气泡记录不堆积
    if (popLayer) { popLayer(); popLayer = null; }
    popLayer = pushDismissLayer(closeTermTip, () => ov.style.display === 'flex');
    playSoftFadeIn(ov.firstElementChild, 8, 200);
  }

  function termSpan(cat, name, colorStyle, label) {
    let cfg = CATS[cat] || CATS['神煞'];
    const table = getTable(cfg.table) || null;
    let item = table ? table[resolveName(cat, name)] : null;
    let st = 'cursor:pointer;';
    let attr = '';
    if (cfg.showJX && item && item.jx && JX_COLOR[item.jx]) {
      st += 'color:' + JX_COLOR[item.jx] + ';' + (item.jx === '吉' ? 'font-weight:bold;' : '');
      attr = ' title="' + esc(item.jx) + '·' + esc(name) + '"';
    } else if (!item) {
      attr = ' title="暂无释义"';
    }
    if (colorStyle) st += colorStyle;
    return '<span class="term-tap" style="' + st + '" data-term-cat="' + esc(cat) + '" data-term-name="' +
      esc(name) + '"' + attr + '>' + esc(label || name) + '</span>';
  }

  let _installed = false;
  function install() {
    if (_installed) return;
    _installed = true;
    // 捕获阶段统一委托(拦截冒泡防止触发底层宫格短按/长按)
    document.addEventListener('click', function (e) {
      let el = e.target;
      while (el && el !== document.body) {
        if (el.getAttribute && el.getAttribute('data-term-name')) {
          showTermTip(el.getAttribute('data-term-cat') || '神煞', el.getAttribute('data-term-name'));
          e.stopPropagation();
          return;
        }
        el = el.parentNode;
      }
    }, true);
  }

  return { termSpan, showTermTip, install };
}

// 默认共享实例: 释义表在运行时由 qimen_shensha_tips.js / qimen_term_tips.js 挂到 QM 上(getTable 调用时惰性读取)
const _defaultTips = createTermTips({ getTable: (name) => TIP_TABLES[name] || null });

export function termSpan(cat, name, colorStyle, label) { return _defaultTips.termSpan(cat, name, colorStyle, label); }
export function showTermTip(cat, name) { return _defaultTips.showTermTip(cat, name); }
export function initTermTips() { _defaultTips.install(); }
