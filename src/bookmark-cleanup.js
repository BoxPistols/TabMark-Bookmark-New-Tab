import { featureTips } from './feature-tips.js';

// ブックマーク整理プラグイン関連の定数
const CLEANUP_EXTENSION = {
  ID: 'aeehapalakdoclgmfeondmephgiandef',
  STORE_URL: 'https://chromewebstore.google.com/detail/lazycat-bookmark-cleaner/aeehapalakdoclgmfeondmephgiandef'
};

// プラグインがインストール済みかどうかを確認する
function checkExtensionInstalled() {
  return new Promise((resolve, reject) => {
    chrome.management.get(CLEANUP_EXTENSION.ID, (extensionInfo) => {
      if (chrome.runtime.lastError) {
        reject(new Error('Extension not installed'));
      } else {
        resolve(true);
      }
    });
  });
}

// 設定から整理ツールを開くハンドラーを追加する
function initBookmarkCleanupSettings() {
  const openCleanupButton = document.getElementById('open-bookmark-cleanup');
  if (openCleanupButton) {
    openCleanupButton.addEventListener('click', async () => {
      try {
        await checkExtensionInstalled();
        window.open(`chrome-extension://${CLEANUP_EXTENSION.ID}/index.html`, '_blank');
      } catch (error) {
        const confirmInstall = confirm(chrome.i18n.getMessage('bookmarkCleanupNotInstalled'));
        if (confirmInstall) {
          window.open(CLEANUP_EXTENSION.STORE_URL, '_blank');
        }
      }
    });
  }
}

// 初期化
document.addEventListener('DOMContentLoaded', () => {
  initBookmarkCleanupSettings();
});

export {};
