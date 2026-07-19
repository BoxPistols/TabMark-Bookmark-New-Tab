// ナビゲーション処理スクリプト - iframeのナビゲーションバーを処理するため

// 現在のURLを保存し、ナビゲーション変化を検出するため
let currentUrl = window.location.href;

// ドキュメント読み込み完了時にサイドバーiframeかどうかを検出
document.addEventListener('DOMContentLoaded', function() {
  // URLパラメータにサイドバーフラグが含まれているか確認
  const urlParams = new URLSearchParams(window.location.search);
  const isSidePanel = urlParams.get('is_sidepanel') === 'true' ||
                      urlParams.get('sidepanel_view') === 'true';

  console.log('[Navigation Handler] Page loaded, is side panel:', isSidePanel);

  // iframeの中にいるか確認
  const isInIframe = window !== window.top;

  // サイドバーiframeの中にいる場合
  if (isSidePanel && isInIframe) {
    console.log('[Navigation Handler] This page is loaded in a side panel iframe');

    // 保存されたナビゲーションデータを取得
    chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], function(data) {
      if (data && data.sidePanelHistory) {
        const history = data.sidePanelHistory;
        const currentIndex = data.sidePanelCurrentIndex ?? -1;
        injectNavBarInIframe(history, currentIndex, window.location.href);
      } else {
        // データが見つからない場合はデフォルト値を使用
        injectNavBarInIframe([], 0, window.location.href);
      }
    });

    // キーボードショートカットのリスナーを追加
    document.addEventListener('keydown', function(e) {
      // Alt+Home または Alt+H キーでホームに戻る
      if ((e.altKey && e.key === 'Home') || (e.altKey && e.key === 'h')) {
        e.preventDefault();
        console.log('[Navigation Handler] Keyboard shortcut for home detected');

        // Chrome APIを直接呼び出してホームに戻る
        try {
          chrome.runtime.sendMessage({
            action: 'navigateHome',
            source: 'keyboard-shortcut',
            timestamp: Date.now()
          });
        } catch(err) {
          console.error('[Navigation Handler] Failed to trigger home navigation via keyboard:', err);
        }
      }
      // Alt+左矢印 - 戻る
      if (e.altKey && e.key === 'ArrowLeft') {
        window.parent.postMessage({ action: 'navigateBack' }, '*');
      }
      // Alt+右矢印 - 進む
      else if (e.altKey && e.key === 'ArrowRight') {
        window.parent.postMessage({ action: 'navigateForward' }, '*');
      }
    });

    // ページ内のリンククリックを監視
    document.addEventListener('click', function(e) {
      // クリックされたのがリンクかどうかを検索
      let linkElement = e.target;
      while (linkElement && linkElement.tagName !== 'A') {
        linkElement = linkElement.parentElement;
      }

      // クリックされたのがリンクの場合
      if (linkElement && linkElement.tagName === 'A') {
        const href = linkElement.getAttribute('href');
        if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
          // リンククリックのイベントを記録し、後で親ウィンドウに履歴更新を通知するため
          console.log('[Navigation Handler] Link clicked:', href);

          // 相対パスの場合、絶対パスに変換
          const absoluteUrl = new URL(href, window.location.href).href;

          // 新しいウィンドウまたは新しいタブで開く場合は、引き続きブラウザに処理させる
          if (linkElement.target === '_blank' || e.ctrlKey || e.metaKey) {
            return;
          }

          // そうでない場合はクリックをインターセプトし、親ウィンドウにナビゲーションを通知
          e.preventDefault();

          // sidepanel_viewパラメータを追加
          const urlObj = new URL(absoluteUrl);
          urlObj.searchParams.set('sidepanel_view', 'true');
          const urlWithParam = urlObj.toString();

          // 親ウィンドウに履歴の更新とナビゲーションを通知
          window.parent.postMessage({
            action: 'navigateToUrl',
            url: urlWithParam
          }, '*');

          // 現在のウィンドウで直接ナビゲート
          window.location.href = urlWithParam;
        }
      }
    });

    // URL変化を監視 (SPAアプリとpushState変化)
    let lastUrl = window.location.href;
    // URLの変化を確認するリスナーを作成
    const urlChangeChecker = setInterval(() => {
      if (lastUrl !== window.location.href) {
        console.log('[Navigation Handler] URL changed from:', lastUrl, 'to:', window.location.href);
        // 親ウィンドウに履歴の更新を通知
        window.parent.postMessage({
          action: 'updateHistory',
          url: window.location.href
        }, '*');
        lastUrl = window.location.href;
      }
    }, 500);

    // ページアンロード時にチェッカーをクリア
    window.addEventListener('unload', () => {
      clearInterval(urlChangeChecker);
    });
  } else {
    console.log('[Navigation Handler] Not in side panel iframe, not injecting navigation bar');
  }
});

// postMessageメッセージを監視
window.addEventListener('message', function(event) {
  console.log('[Navigation Handler] Received message:', event.data);

  if (!event.data || typeof event.data !== 'object') return;

  const { action } = event.data;

  // ナビゲーション操作の場合、親ウィンドウに転送
  if (action === 'navigateHome' || action === 'navigateBack' || action === 'navigateForward') {
    if (window !== window.top) {
      // iframeの中で、親ウィンドウにメッセージを送信
      window.parent.postMessage(event.data, '*');
    }
  } else if (action === 'injectNavBarInIframe') {
    // sidepanel-manager.jsからのメッセージを受信し、iframeにナビゲーションバーを注入
    const { history, currentIndex, url } = event.data;
    injectNavBarInIframe(history, currentIndex, url);
  }
});

// iframeにナビゲーションバーを注入
function injectNavBarInIframe(history, currentIndex, url) {
  console.log('[Navigation Handler] Injecting navigation bar in iframe');

  // ナビゲーションバーがすでに存在するか確認
  if (document.querySelector('.iframe-sidepanel-nav-bar') ||
      document.querySelector('.sidepanel-nav-bar') ||
      document.querySelector('.simple-nav-bar')) {
    console.log('[Navigation Handler] Navigation bar already exists');
    return;
  }

  // スタイルを作成
  const style = document.createElement('style');
  style.textContent = `
    .iframe-sidepanel-nav-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 40px;
      background-color: #f8f9fa;
      border-bottom: 1px solid #dee2e6;
      display: flex;
      align-items: center;
      padding: 0 10px;
      z-index: 9999;
      font-family: Arial, sans-serif;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .iframe-sidepanel-nav-bar button {
      background: none;
      border: none;
      cursor: pointer;
      padding: 5px 8px;
      margin-right: 5px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #555;
    }

    .iframe-sidepanel-nav-bar button span {
      font-size: 14px;
      margin-left: 4px;
    }

    .iframe-sidepanel-nav-bar button:hover {
      background-color: #e9ecef;
    }

    .iframe-sidepanel-nav-bar button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .iframe-sidepanel-nav-bar .url-display {
      flex-grow: 1;
      margin: 0 10px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 12px;
      color: #666;
    }

    body {
      margin-top: 40px !important;
      padding-top: 10px;
    }

    @media (prefers-color-scheme: dark) {
      .iframe-sidepanel-nav-bar {
        background-color: #292a2d;
        border-bottom-color: #3c4043;
        color: #e8eaed;
      }

      .iframe-sidepanel-nav-bar button {
        color: #e8eaed;
      }

      .iframe-sidepanel-nav-bar button:hover {
        background-color: #3c4043;
      }

      .iframe-sidepanel-nav-bar .url-display {
        color: #e8eaed;
      }
    }
  `;

  // ナビゲーションバーを作成
  const navBar = document.createElement('div');
  navBar.className = 'iframe-sidepanel-nav-bar';

  // ホームに戻るボタンを追加
  const homeButton = document.createElement('button');
  homeButton.id = 'iframe-home-button'; // セレクターで選択しやすいようIDを追加
  homeButton.title = 'ブックマーク一覧に戻る'; // セレクターマッチング用のtitle属性を追加
  homeButton.innerHTML = '<span>ブックマーク一覧に戻る</span>';

  // Chrome APIを使って直接ホームへのナビゲーションを実装
  const navigateToHome = () => {
    console.log('[Navigation Handler] Executing direct home navigation');

    // 複数の方法でホームに戻ることを試みる
    let succeeded = false;

    // 1. 直接URLを設定することを試みる
    try {
      console.log('[Navigation Handler] Attempting direct URL navigation');
      // 拡張機能のルートURLを取得
      const extensionUrl = chrome.runtime.getURL('src/sidepanel.html');

      // iframeでは制限を受ける可能性があるため、親ウィンドウにナビゲーションを実行させる
      window.parent.postMessage({
        action: 'directNavigate',
        url: extensionUrl
      }, '*');

      // 自分自身でもナビゲーションを試みる（ブロックされる可能性あり）
      try {
        window.top.location.href = extensionUrl;
        succeeded = true;
      } catch (e) {
        console.log('[Navigation Handler] Could not navigate top window, continuing with other methods');
      }

      return true;
    } catch (e) {
      console.error('[Navigation Handler] Direct URL navigation failed:', e);
    }

    // 2. Chrome APIを優先して使用
    if (!succeeded && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({
          action: 'navigateHome',
          source: 'iframe-direct',
          timestamp: Date.now()
        }, (response) => {
          console.log('[Navigation Handler] Direct home navigation response:', response);
        });
        return true;
      } catch (e) {
        console.error('[Navigation Handler] Chrome API navigation failed:', e);
      }
    }

    // 3. 代替方法：親ウィンドウ経由で通信
    if (!succeeded) {
      try {
        window.parent.postMessage({
          action: 'navigateHome',
          source: 'iframe-backup',
          timestamp: Date.now()
        }, '*');
        console.log('[Navigation Handler] Sent home navigation message to parent');
        return true;
      } catch (e) {
        console.error('[Navigation Handler] Parent window messaging failed:', e);
        return false;
      }
    }
  };

  // クリックやその他のイベントを追加
  homeButton.addEventListener('click', (e) => {
    e.preventDefault();
    console.log('[Navigation Handler] Home button clicked in iframe');
    navigateToHome();
  });

  // バックアップとしてダブルクリックイベントを追加
  homeButton.addEventListener('dblclick', (e) => {
    e.preventDefault();
    console.log('[Navigation Handler] Home button double-clicked in iframe');
    navigateToHome();
  });

  // 進む・戻るボタンを追加
  const backButton = document.createElement('button');
  backButton.innerHTML = '<span>戻る</span>';
  backButton.disabled = !history || currentIndex <= 0;
  backButton.addEventListener('click', () => {
    // 親ウィンドウにメッセージを送信し、戻るを要求
    window.parent.postMessage({ action: 'navigateBack' }, '*');
  });

  const forwardButton = document.createElement('button');
  forwardButton.innerHTML = '<span>進む</span>';
  forwardButton.disabled = !history || currentIndex >= history.length - 1;
  forwardButton.addEventListener('click', () => {
    // 親ウィンドウにメッセージを送信し、進むを要求
    window.parent.postMessage({ action: 'navigateForward' }, '*');
  });

  // 更新ボタンを追加
  const refreshButton = document.createElement('button');
  refreshButton.innerHTML = '<span>更新</span>';
  refreshButton.addEventListener('click', () => {
    window.location.reload();
  });

  // 新しいタブで開くボタンを追加
  const openInTabButton = document.createElement('button');
  openInTabButton.innerHTML = '<span>新しいタブ</span>';
  openInTabButton.addEventListener('click', () => {
    // 親ウィンドウにメッセージを送信し、新しいタブで開くことを要求
    window.parent.postMessage({ action: 'openInNewTab' }, '*');
  });

  // URL表示を追加
  const urlDisplay = document.createElement('div');
  urlDisplay.className = 'url-display';
  urlDisplay.textContent = url || window.location.href.split('?')[0]; // URLパラメータを除去

  // 要素をナビゲーションバーに追加
  navBar.appendChild(homeButton);
  navBar.appendChild(backButton);
  navBar.appendChild(forwardButton);
  navBar.appendChild(refreshButton);
  navBar.appendChild(openInTabButton);
  navBar.appendChild(urlDisplay);

  // スタイルとナビゲーションバーをドキュメントに追加
  document.head.appendChild(style);
  document.body.insertBefore(navBar, document.body.firstChild);

  console.log('[Navigation Handler] Navigation bar injected successfully');

  // ナビゲーションボタンのイベントリスナーを追加
  const iframeHomeButton = document.querySelector('.iframe-sidepanel-nav-bar button[title="ブックマーク一覧に戻る"]');
  const iframeBackButton = document.querySelector('.iframe-sidepanel-nav-bar button[title="前のページに戻る"]');
  const iframeForwardButton = document.querySelector('.iframe-sidepanel-nav-bar button[title="次のページに進む"]');

  if (iframeHomeButton) {
    iframeHomeButton.addEventListener('click', () => {
      console.log('[Navigation Handler] Home button clicked in iframe');
      // 親ウィンドウにメッセージを送信
      window.parent.postMessage({ action: 'navigateHome' }, '*');
      // chrome APIでも送信を試みる
      try {
        chrome.runtime.sendMessage({ action: 'navigateHome' });
      } catch (e) {
        console.log('[Navigation Handler] Failed to send message via chrome API:', e);
      }
    });
  }

  if (iframeBackButton) {
    iframeBackButton.addEventListener('click', () => {
      console.log('[Navigation Handler] Back button clicked in iframe');
      window.parent.postMessage({ action: 'navigateBack' }, '*');
      try {
        chrome.runtime.sendMessage({ action: 'navigateBack' });
      } catch (e) {
        console.log('[Navigation Handler] Failed to send message via chrome API:', e);
      }
    });
  }

  if (iframeForwardButton) {
    iframeForwardButton.addEventListener('click', () => {
      console.log('[Navigation Handler] Forward button clicked in iframe');
      window.parent.postMessage({ action: 'navigateForward' }, '*');
      try {
        chrome.runtime.sendMessage({ action: 'navigateForward' });
      } catch (e) {
        console.log('[Navigation Handler] Failed to send message via chrome API:', e);
      }
    });
  }
}
