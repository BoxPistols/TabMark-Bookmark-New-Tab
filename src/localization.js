// ユーザーの優先言語を取得する
function getUserLanguage() {
  return chrome.i18n.getUILanguage();
}

window.getLocalizedMessage = function(messageName) {
  const userLang = getUserLanguage();
  let message = chrome.i18n.getMessage(messageName);

  // メッセージが見つからない場合は、メッセージ名をそのまま返す
  if (!message) {
    // console.warn(`No localized message found for: ${messageName}`); // ログ削除済み
    return messageName;
  }

  // console.log(`Getting localized message for ${messageName}:`, message); // ログ削除済み
  return message;
};

window.updateUILanguage = function() {
  const userLang = getUserLanguage();
  // console.log('Current UI language:', userLang); // ログ削除済み

  // 通常の data-i18n 属性を処理する
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const messageName = element.getAttribute('data-i18n');
    const localizedMessage = window.getLocalizedMessage(messageName);
    element.textContent = localizedMessage;
  });

  // placeholder を処理する
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    const messageName = element.getAttribute('data-i18n-placeholder');
    element.placeholder = window.getLocalizedMessage(messageName);
  });

  // title を処理する
  document.querySelectorAll('[data-i18n-title]').forEach((element) => {
    const messageName = element.getAttribute('data-i18n-title');
    element.title = window.getLocalizedMessage(messageName);
  });
};

// ドキュメントの読み込み完了後に自動的に UI 言語を更新する
document.addEventListener('DOMContentLoaded', window.updateUILanguage);
