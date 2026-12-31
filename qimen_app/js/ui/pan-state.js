/**
 * 当前盘面共享视图状态 —— UI 层 ESM 状态模块(第二阶段第 27 轮)
 * 替代原 window._palaces / _kongGongs / _maPosId / _sizhuObj / _yueJiang / _shiZhi / _isYin / _nongliFull
 * 双写镜像。主盘 renderPan、心盘 renderXinpan、命理 doMingli 排盘后写入;
 * 外圈(outer-ring)、存档(storage-panel)、宫位弹窗(palace-dialog)等经注入读取器或显式 import 读取。
 */
const _state = {
  palaces: null,
  kongGongs: null,
  maPosId: '',
  sizhuObj: null,
  yueJiang: '',
  shiZhi: '',
  isYin: false,
  nongliFull: '',
};

export function panState() { return _state; }

export function setPanState(patch) { Object.assign(_state, patch); }
