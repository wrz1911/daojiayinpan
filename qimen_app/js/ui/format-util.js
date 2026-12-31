/**
 * 通用 HTML 字符串转义 —— UI 层 ESM 模块
 * 用于把用户输入或导入备份中的字符串(姓名、标题等)安全拼进 innerHTML。
 * 排盘历史支持导出分享备份文件, 导入内容属于不可信输入, 必须转义。
 */
export function escHtml(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
