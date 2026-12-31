/**
 * 备份导入安全清洗与参数白名单 —— UI 层纯工具 ESM 模块
 * 背景: 备份 JSON 设计为可在用户间分享, 属于不可信输入。原 _importJSON 只用黑名单正则过滤
 * script/onerror/onload/javascript:, 易被 <svg onbegin>、<details ontoggle>、onfocus 等绕过;
 * 且过滤不合格时把 html 置空仍 push 进库造成白屏坏记录、params 原样合并可带任意脏键。
 * 这里改为 DOM 级节点/属性清洗 + 白名单字段重建, 无效记录直接丢弃并由调用方提示真实导入条数。
 */

const VALID_MODES = ['shi', 'ke', 'xin', 'shanxiang', 'chuanren', 'mingli'];
const MODE_TO_PT = { shi: 1, ke: 2, xin: 3, shanxiang: 4, chuanren: 5, mingli: 6 };
const PT_TO_MODE = { 1: 'shi', 2: 'ke', 3: 'xin', 4: 'shanxiang', 5: 'chuanren', 6: 'mingli' };
const DROP_TAGS = 'script,iframe,object,embed,base,link,meta';
const URL_ATTRS = { href: 1, src: 1, 'xlink:href': 1, formaction: 1 };

/** DOM 级清洗存档盘面 HTML: 移除危险标签、所有 on* 事件属性与 javascript:/vbscript: 链接 */
export function sanitizePanHtml(html) {
  if (typeof html !== 'string' || !html || html.length > 600000) return '';
  try {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    tpl.content.querySelectorAll(DROP_TAGS).forEach((el) => el.remove());
    tpl.content.querySelectorAll('*').forEach((el) => {
      const attrs = Array.from(el.attributes || []);
      for (const a of attrs) {
        const name = a.name.toLowerCase();
        if (name.startsWith('on')) { el.removeAttribute(a.name); continue; }
        if (URL_ATTRS[name]) {
          const v = String(a.value || '').replace(/[\s\u0000-\u0020]+/g, '').toLowerCase();
          if (v.startsWith('javascript:') || v.startsWith('vbscript:')) el.removeAttribute(a.name);
        }
      }
    });
    return tpl.innerHTML;
  } catch {
    return '';
  }
}

function cleanInt(v, min, max) {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) return undefined;
  return n;
}

function cleanNumStr(v) {
  if (v === null || v === undefined || v === '') return undefined;
  const s = String(v);
  return /^-?\d+(\.\d+)?$/.test(s) ? s.slice(0, 16) : undefined;
}

// 心盘宫格录入字段(神/星/门/天干)在正常数据下均为纯中文汉字, 非汉字一律剥除
function cleanHan(v, maxLen) {
  return String(v == null ? '' : v).replace(/[^一-龥]/g, '').slice(0, maxLen || 4);
}

// 干支/局数/农历等展示文本允许汉字+数字+空格, 只剥除可构成 HTML 标签或属性的特殊字符
function cleanText(v, maxLen) {
  return String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/[<>&"'`]/g, '').slice(0, maxLen || 30);
}

function sanitizeXpBgPalaces(bp) {
  if (!bp || typeof bp !== 'object' || Array.isArray(bp)) return {};
  const out = {};
  for (let g = 1; g <= 9; g++) {
    const d = bp[g] || bp['gong' + g];
    if (d && typeof d === 'object') out[g] = { anGan: cleanHan(d.anGan, 2) };
  }
  return out;
}

function sanitizeXpData(xd) {
  if (!xd || typeof xd !== 'object' || Array.isArray(xd)) return null;
  const out = {};
  for (let g = 1; g <= 9; g++) {
    const d = xd[g] || xd[String(g)];
    if (!d || typeof d !== 'object') continue;
    out[g] = {
      shen: cleanHan(d.shen, 3), tian: cleanHan(d.tian, 2), tian2: cleanHan(d.tian2, 2),
      di: cleanHan(d.di, 2), di2: cleanHan(d.di2, 2),
      xing: cleanHan(d.xing, 3), men: cleanHan(d.men, 3),
    };
  }
  return Object.keys(out).length ? out : null;
}

function sanitizeParams(p, mode) {
  const src = (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
  const out = {};
  const pt = cleanInt(src.panType, 1, 6) || MODE_TO_PT[mode] || 1;
  out.panType = pt;
  const year = cleanInt(src.year, -9999, 9999);
  const month = cleanInt(src.month, 1, 12);
  const day = cleanInt(src.day, 1, 31);
  const hour = cleanInt(src.hour, 0, 23);
  const minute = cleanInt(src.minute, 0, 59);
  if (year !== undefined) out.year = year;
  if (month !== undefined) out.month = month;
  if (day !== undefined) out.day = day;
  if (hour !== undefined) out.hour = hour;
  if (minute !== undefined) out.minute = minute;
  if (src.gender === '男' || src.gender === '女') out.gender = src.gender;
  if (src.name !== undefined && src.name !== null) out.name = String(src.name).replace(/[<>"'`]/g, '').slice(0, 30);
  for (const k of ['_xjuDegSaved', '_xjuYearSaved', '_sxYear']) {
    const s = cleanNumStr(src[k]);
    if (s !== undefined) out[k] = s;
  }
  return out;
}

/** 白名单过滤并重建可安全导入的存档数组; 丢弃无有效 HTML 的坏记录 */
export function sanitizeImportedRecords(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (const r of rawList) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    if (typeof r.html !== 'string' || !r.html.trim() || r.html.length > 600000) continue;
    const html = sanitizePanHtml(r.html);
    if (!html.trim()) continue;

    let mode = VALID_MODES.indexOf(r.mode) !== -1 ? r.mode : '';
    const pRaw = (r.params && typeof r.params === 'object' && !Array.isArray(r.params)) ? r.params : {};
    if (!mode) {
      const pt = cleanInt(pRaw.panType, 1, 6);
      mode = (pt && PT_TO_MODE[pt]) || 'shi';
    }

    const params = sanitizeParams(r.params, mode);
    params.panType = MODE_TO_PT[mode] || 1; // 强制 mode 与 panType 自洽, 防畸形记录回放时标签与盘面错位
    const rec = {
      title: (typeof r.title === 'string' && r.title.trim()) ? r.title.slice(0, 80) : '未命名',
      time: typeof r.time === 'string' ? r.time.slice(0, 60) : '',
      date: typeof r.date === 'string' ? r.date.slice(0, 60) : '',
      mode,
      params,
      html,
    };
    // zhiFu 为存档兼容字段(正常为 {shen,star,men,gong} 对象或 null), 按原结构白名单保留
    if (r.zhiFu && typeof r.zhiFu === 'object' && !Array.isArray(r.zhiFu)) {
      rec.zhiFu = {
        shen: cleanHan(r.zhiFu.shen, 4), star: cleanHan(r.zhiFu.star, 4),
        men: cleanHan(r.zhiFu.men, 4), gong: cleanInt(r.zhiFu.gong, 1, 9) || null,
      };
    } else {
      rec.zhiFu = null;
    }

    if (mode === 'xin') {
      const xd = sanitizeXpData(r._xpData);
      if (xd) {
        rec._xpData = xd;
        rec._xpBgSizhu = cleanText(r._xpBgSizhu, 24);
        rec._xpBgPalaces = sanitizeXpBgPalaces(r._xpBgPalaces);
        rec._xpBgKongWang = cleanText(r._xpBgKongWang, 4);
        rec._xpBgMaXing = cleanText(r._xpBgMaXing, 2);
        rec._xpBgXunShou = cleanText(r._xpBgXunShou, 4);
        rec._xpCalcJu = cleanText(r._xpCalcJu, 16);
        if (r._xpBgNongli !== undefined) rec._xpBgNongli = cleanText(r._xpBgNongli, 30);
        if (r._xpBgIsYin !== undefined) rec._xpBgIsYin = !!r._xpBgIsYin;
      }
    }
    out.push(rec);
  }
  return out;
}
