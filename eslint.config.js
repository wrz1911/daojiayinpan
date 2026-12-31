// ESLint 静态检查配置(flat config)
// 核心目标: no-undef 根治 strict IIFE 下未声明赋值/引用的运行时错误
// 用法: npx eslint qimen_app/js/*.js
const globals = require('globals');

module.exports = [
  {
    files: ['qimen_app/js/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        // 项目跨文件全局(各 IIFE 挂到 window 的导出, 下游文件直接引用)
        // 注: QM 不在全局表——各 ESM 模块一律显式 import { QM } from core/constants.js
        XING: 'readonly',
        MEN: 'readonly',
        SHEN: 'readonly',
        SHEN_ABBR: 'readonly',
        XING_ABBR: 'readonly',
        MEN_ABBR: 'readonly',
        GAN_LIST: 'readonly',
        ZHI_LIST: 'readonly',
        GAN10: 'readonly',
        ZHI12: 'readonly',
        SHENJIANG_NAMES: 'readonly',
        SHENJUE: 'readonly',
        ZXJ_NAMES: 'readonly',
        GONG_FULL: 'readonly',
        tyme4j: 'readonly',
        tyme: 'readonly',
        Capacitor: 'readonly',
        // 调试/运行时代码
        __TAURI__: 'readonly'
      }
    },
    rules: {
      // 未声明变量 = 历史 3 次运行时雷(h/agColor/ag)的根因, 必须报错
      'no-undef': 'error',
      // 重复声明(同作用域二次 let)也是 strict 雷源
      'no-redeclare': 'error',
      // 未使用变量仅警告(历史代码较多, 逐步清理)
      'no-unused-vars': 'warn',
      // 基础防御
      'no-extra-semi': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error'
    }
  },
  {
    // 领域纯计算层 core/: 禁止读取任何项目自定义 window 全局(不注入 QM/XING 等全局表), 靠 no-undef 强制显式 import
    files: ['qimen_app/js/core/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.es2026,
      }
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-unused-vars': 'warn',
      'no-extra-semi': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error'
    }
  },
  {
    // UI 模块层 ui/: 允许 document 等浏览器 DOM API, 但不注入 QM 等项目自定义全局, 强制显式 import 或参数注入
    files: ['qimen_app/js/ui/*.js', 'qimen_app/js/ui/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      }
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-unused-vars': 'warn',
      'no-extra-semi': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error'
    }
  },
  {
    ignores: [
      'node_modules/**',
      'qimen_app/js/qimen_bundle.min.js',
      'qimen_app/js/tyme4j-browser.js',
      'qimen_app/js/gong_detail_data.js',
      'qimen_app/js/qimen_constants.js',
      'qimen_app/js/qimen_engine_min.js',
      'web/**',
      'www/**',
      'android/**',
      'src-tauri/target/**'
    ]
  }
];
