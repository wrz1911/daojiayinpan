/**
 * 存档回放内存状态同步 —— UI 层 ESM 模块
 * 背景: loadSaved 非命理分支把存档 HTML(r.html)贴回屏幕以保持原快照视觉, 但共享 panState 与外圈
 * 缓存(_qrData)仍是上一张盘的, 导致回放后长按宫解释/外圈「天门地户·神将·长生」读到旧盘数据。
 * 策略: 视觉 DOM 不动(非命理严格保持 r.html), 用确定性排盘引擎按已恢复的时间/参数重算一次纯数据,
 * 只写入共享 panState 与外圈缓存, 让「看到的画面」与「交互读到的数据」严格同源。
 */
import { qimenChart } from '../core/qimen-engine.js';
import { shanxiangChart } from '../core/shanxiang-engine.js';
import { ZHI2G_OBJ, MP } from '../core/constants.js';
import { recalcPalaceMarks } from '../core/palace-rules.js';
import { setPanState } from './pan-state.js';
import { setQrData } from './outer-ring.js';
import { logErr } from './error-log.js';

export function createReplaySync(deps) {
  const { renderPan, getXpRecord, shenFull, xingFull, menFull } = deps;

  return function syncReplayState(r, mlData) {
    try {
      if (!r) return;
      // 先清掉上一张盘的外圈缓存, 防止天门地户命中旧盘 _qrData
      setQrData(null);
      const p = r.params || {};
      const pt = deps.getPanType ? deps.getPanType() : ({ shi: 1, ke: 2, xin: 3, shanxiang: 4, chuanren: 5, mingli: 6 })[r.mode];

      if (pt === 1 || pt === 2) {
        const t = deps.getTime();
        const copts = {
          year: p.year || t.Y, month: p.month != null ? p.month : t.M,
          day: p.day || t.D, hour: p.hour != null ? p.hour : t.hr,
          minute: p.minute != null ? p.minute : t.mn,
          panType: pt,
        };
        // 自选局快照: r.html 表头带 cx-zixuan 与阴阳/局数时还原 customJu, 保证内存盘与自选快照一致
        if (typeof r.html === 'string' && r.html.indexOf('cx-zixuan') !== -1) {
          const mY = /id="yinYang"[^>]*>([^<]*)</.exec(r.html);
          const mJ = /id="juNum"[^>]*>(\d+)</.exec(r.html);
          if (mY && mJ) copts.customJu = { yinYang: mY[1], number: parseInt(mJ[1], 10) };
        }
        const qr = qimenChart(copts);
        if (qr && qr.pals && qr.sizhu) {
          // renderPan 会把 palaces/kongGongs/maPosId/yueJiang/shiZhi/isYin/nongliFull 一次写全;
          // 这里只取它的状态副作用并显式丢弃返回 HTML, 屏幕继续显示存档原快照 r.html。
          renderPan(qr);
          setPanState({ sizhuObj: qr.sizhu });
          setQrData(qr);
        }
        return;
      }

      if (pt === 4) {
        const sdEl = document.getElementById('selShanXiangDeg');
        const syEl = document.getElementById('selShanXiangYear');
        const t = deps.getTime();
        const deg = ((parseInt(sdEl && sdEl.value, 10) || 0) % 360 + 360) % 360;
        const year = parseInt(syEl && syEl.value, 10) || p._sxYear || t.Y;
        const it = shanxiangChart(deg, year)[6];
        const palaces = {};
        for (let g = 1; g <= 9; g++) {
          if (g === 5) continue;
          const ep = (it.palsT && it.palsT['gong' + g]) || {};
          palaces['gong' + g] = {
            shen: ep.shen || '', tian: ep.tian || '', di: ep.di || '',
            xing: ep.xing || '', men: ep.men || '', anGan: ep.anGan || '', isMenPo: false,
          };
        }
        recalcPalaceMarks(palaces);
        const kongGongs = {};
        const kw = it.kongWangStr || '';
        if (kw.length >= 2) { kongGongs[ZHI2G_OBJ[kw[0]]] = true; kongGongs[ZHI2G_OBJ[kw[1]]] = true; }
        setPanState({ palaces, kongGongs, maPosId: it.maPosId || '' });
        return;
      }

      if (pt === 6) {
        if (mlData && mlData.qr) {
          const palaces = {};
          for (let g = 1; g <= 9; g++) {
            if (g !== 5) palaces['gong' + g] = (mlData.qr.pals && mlData.qr.pals[g]) || null;
          }
          setPanState({ sizhuObj: mlData.qr.sizhu || null, palaces });
        }
        return;
      }

      if (pt === 3) {
        // 须在 restoreXp(r) 之后调用: 从恢复后的 _xpData 闭包记录同步宫解释数据(不动 r.html 视觉)
        const rec = (getXpRecord && getXpRecord()) || {};
        const xd = rec._xpData || r._xpData || {};
        const shenLookup = {}, xingLookup = {}, menLookup = {};
        for (const k in (shenFull || {})) { shenLookup[k] = shenFull[k]; shenLookup[shenFull[k]] = shenFull[k]; }
        for (const k in (xingFull || {})) { xingLookup[k] = xingFull[k]; xingLookup[xingFull[k]] = xingFull[k]; }
        for (const k in (menFull || {})) { menLookup[k] = menFull[k]; menLookup[menFull[k]] = menFull[k]; }
        const palaces = {};
        const kongGongs = {};
        for (let g = 1; g <= 9; g++) {
          if (g === 5) continue;
          const d = xd[g] || xd[String(g)] || {};
          palaces['gong' + g] = {
            shen: shenLookup[d.shen] || d.shen || '',
            tian: (d.tian || '') + (d.tian2 || ''),
            di: (d.di || '') + (d.di2 || ''),
            xing: xingLookup[d.xing] || d.xing || '',
            men: menLookup[d.men] || d.men || '',
            anGan: '', isMenPo: false,
          };
        }
        recalcPalaceMarks(palaces);
        const kw = rec._xpBgKongWang || '';
        if (kw.length >= 2) { kongGongs[ZHI2G_OBJ[kw[0]]] = true; kongGongs[ZHI2G_OBJ[kw[1]]] = true; }
        const maGong = rec._xpBgMaXing ? (ZHI2G_OBJ[rec._xpBgMaXing] || 0) : 0;
        setPanState({ palaces, kongGongs, maPosId: MP[maGong] || '' });
      }
    } catch (e) {
      logErr('replaySync', (e && e.message) ? e.message : String(e));
    }
  };
}
