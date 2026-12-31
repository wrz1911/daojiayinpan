/**
 * 会话时间状态(UI 层单一数据源) —— ESM 状态模块(第 26 轮)
 * 替代原主文件向 window.Y/M/D/hr/mn 双写、再由 qimen_mingli.js / qimen_bazi.js 回读的全局镜像。
 * 主文件在排盘时间与初始化更新时调用 setSessionTime 写入; 消费方通过 getSessionTime() 读取当前字段。
 */
const _time = { Y: undefined, M: undefined, D: undefined, hr: undefined, mn: undefined };

export function getSessionTime() { return _time; }

export function setSessionTime(Y, M, D, hr, mn) {
  _time.Y = Y; _time.M = M; _time.D = D; _time.hr = hr; _time.mn = mn;
}
