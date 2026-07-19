// グローバルSidePanelManagerクラスを定義
class SidePanelManager {
  constructor() {
    this.history = [];
    this.currentIndex = -1;
    this.isNavigating = false;

    this.init();
  }

  init() {
    if (!this.isSidePanel()) return;

    // 初期化時にナビゲーションバーを直接追加しない
    // this.addNavigationBar();

    // イベントリスナーを初期化
    this.initEventListeners();

    // コンテンツスクリプトからのメッセージを監視
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === "navigateBack") {
        this.navigateBack();
        sendResponse({ success: true });
      } else if (message.action === "navigateForward") {
        this.navigateForward();
        sendResponse({ success: true });
      } else if (message.action === "navigateHome") {
        this.navigateHome();
        sendResponse({ success: true });
      } else if (message.action === "getCurrentHistory") {
        sendResponse({
          history: this.history,
          currentIndex: this.currentIndex
        });
      }
      return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
    });
  }

  // 現在サイドパネルモードかどうかを判定
  isSidePanel() {
    return window.location.pathname.endsWith('sidepanel.html');
  }

  addNavigationBar() {
    // ナビゲーションバーが既に存在するか確認し、重複追加を防ぐ
    if (document.querySelector('.side-panel-nav')) return;

    const navBar = document.createElement('div');
    navBar.className = 'side-panel-nav';
    navBar.innerHTML = `
      <div class="nav-controls">
        <button id="back-btn" disabled>
          <span class="material-icons">arrow_back</span>
        </button>
        <button id="forward-btn" disabled>
          <span class="material-icons">arrow_forward</span>
        </button>
        <button id="refresh-btn">
          <span class="material-icons">refresh</span>
        </button>
        <button id="open-in-tab-btn">
          <span class="material-icons">open_in_new</span>
        </button>
      </div>
      <div class="url-container">
        <input type="text" id="url-input" class="url-input">
      </div>
      <div class="toggle-compact-btn">
        <span class="material-icons">expand_more</span>
      </div>
    `;

    document.body.insertBefore(navBar, document.body.firstChild);

    // ナビゲーションボタンのイベントを初期化
    document.getElementById('back-btn').addEventListener('click', () => this.goBack());
    document.getElementById('forward-btn').addEventListener('click', () => this.goForward());
    document.getElementById('refresh-btn').addEventListener('click', () => this.refresh());
    document.getElementById('open-in-tab-btn').addEventListener('click', () => this.openInNewTab());

    // URL 入力欄のイベント
    const urlInput = document.getElementById('url-input');
    urlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.loadUrl(urlInput.value);
      }
    });

    // コンパクトモード切替イベントを追加
    const toggleCompact = document.querySelector('.toggle-compact-btn');
    if (toggleCompact) {
      toggleCompact.addEventListener('click', () => {
        navBar.classList.toggle('compact-mode');
        document.body.classList.toggle('nav-compact-mode');
        // アイコンの向きを切り替え
        const icon = toggleCompact.querySelector('.material-icons');
        icon.textContent = navBar.classList.contains('compact-mode') ? 'expand_less' : 'expand_more';

        // ユーザーの設定を保存
        chrome.storage.local.set({
          'sidepanel_nav_compact_mode': navBar.classList.contains('compact-mode')
        });
      });
    }

    // ストレージからユーザーのコンパクトモード設定を復元
    chrome.storage.local.get(['sidepanel_nav_compact_mode'], (result) => {
      if (result.sidepanel_nav_compact_mode) {
        navBar.classList.add('compact-mode');
        document.body.classList.add('nav-compact-mode');
        // アイコンを更新
        const icon = toggleCompact.querySelector('.material-icons');
        if (icon) icon.textContent = 'expand_less';
      }
    });
  }

  initEventListeners() {
    // メッセージを監視
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === "updateUrl") {
        this.updateUrlBar(message.url);
        this.addToHistory(message.url);
      }
    });

    // iframeからのメッセージを処理するためwindow messageイベントを監視
    window.addEventListener('message', (event) => {
      console.log('[SidePanelManager] Received message from iframe:', event.data);

      if (!event.data || typeof event.data !== 'object') return;

      const { action } = event.data;

      switch (action) {
        case 'navigateBack':
          console.log('[SidePanelManager] Processing navigateBack from iframe');
          this.navigateBack();
          break;

        case 'navigateForward':
          console.log('[SidePanelManager] Processing navigateForward from iframe');
          this.navigateForward();
          break;

        case 'navigateHome':
          console.log('[SidePanelManager] Processing navigateHome from iframe');
          this.navigateHome();
          break;

        case 'openInNewTab':
          console.log('[SidePanelManager] Processing openInNewTab from iframe');
          this.openInNewTab();
          break;

        case 'navigateToUrl':
          console.log('[SidePanelManager] Processing navigateToUrl from iframe:', event.data.url);
          // loadUrlメソッドを使用してURLを読み込み履歴を更新
          this.loadUrl(event.data.url);
          break;

        case 'updateHistory':
          console.log('[SidePanelManager] Processing updateHistory from iframe:', event.data.url);
          // 履歴を更新するがページを再読み込みしない
          this.addToHistory(event.data.url);
          this.updateUrlBar(event.data.url);
          break;
      }
    });
  }

  // chrome.sidePanel.setOptions APIを使用してURLを読み込む
  loadUrl(url) {
    if (!url.startsWith('http')) {
      url = 'https://' + url;
    }

    // ローディングアニメーションを表示
    this.showLoadingSpinner();

    // サイドパネルで開かれたページであることを示すマーカーパラメータを追加
    if (!url.includes('sidepanel_view=')) {
      url = url + (url.includes('?') ? '&' : '?') + 'sidepanel_view=true';
    }

    console.log('[SidePanelManager] Loading URL with setOptions:', url);

    // バックグラウンドスクリプトにメッセージを送信して処理
    chrome.runtime.sendMessage({
      action: 'openUrlInSidePanel',
      url: url
    }, (response) => {
      if (response && response.success) {
        console.log('[SidePanelManager] Successfully opened URL in side panel');
        // 読み込み成功後にローディングアニメーションを非表示
        setTimeout(() => this.hideLoadingSpinner(), 500);
      } else {
        console.error('[SidePanelManager] Error opening URL in side panel:', response ? response.error : 'Unknown error');
        // エラー時はiframe方式にフォールバック
        this.loadUrlWithIframe(url);
      }
    });
  }

  // 元のiframe方式を代替手段として保持
  loadUrlWithIframe(url) {
    console.log('[SidePanelManager] Falling back to iframe mode for URL:', url);

    // ローディングアニメーションを表示
    this.showLoadingSpinner();

    // URLにマーカーパラメータが含まれているか確認
    if (!url.includes('sidepanel_view=')) {
      url = url + (url.includes('?') ? '&' : '?') + 'sidepanel_view=true';
    }

    // ナビゲーションバーを追加（コンテンツ読み込み時のみ追加）
    this.addNavigationBar();

    // サイドパネルコンテンツコンテナを検索または作成
    let sidePanelContent = document.getElementById('side-panel-content');
    let sidePanelIframe = document.getElementById('side-panel-iframe');

    if (!sidePanelContent) {
      console.log('[SidePanelManager] Creating side panel content container');
      sidePanelContent = document.createElement('div');
      sidePanelContent.id = 'side-panel-content';
      sidePanelContent.className = 'side-panel-content';
      document.body.appendChild(sidePanelContent);
    }

    if (!sidePanelIframe) {
      console.log('[SidePanelManager] Creating side panel iframe');
      sidePanelIframe = document.createElement('iframe');
      sidePanelIframe.id = 'side-panel-iframe';
      sidePanelIframe.className = 'side-panel-iframe';
      sidePanelContent.appendChild(sidePanelIframe);
    }

    // サイドパネルコンテンツを表示
    sidePanelContent.style.display = 'block';

    // iframeのsrcを設定
    sidePanelIframe.src = url;

    // 既存のiframeでも履歴データを送信できるよう、読み込みごとに一度だけloadイベントを登録
    const loadHandler = () => {
      this.hideLoadingSpinner();

      // ナビゲーションバーの状態更新のため、iframeに履歴データを送信
      try {
        sidePanelIframe.contentWindow.postMessage({
          action: 'injectNavBarInIframe',
          history: this.history,
          currentIndex: this.currentIndex,
          url: url
        }, '*');
      } catch (e) {
        console.error('[SidePanelManager] Error sending history data to iframe on load:', e);
      }

      // 重複を避けるためイベントリスナーを削除
      sidePanelIframe.removeEventListener('load', loadHandler);
    };

    sidePanelIframe.addEventListener('load', loadHandler);

    // 戻るボタンを追加
    this.addBackButton();

    // URL表示と履歴を更新
    this.updateUrlBar(url);
  }

  // ローディングアニメーションを表示
  showLoadingSpinner(position = 'top-right') {
    let loadingIndicator = document.getElementById('side-panel-loading-indicator');

    // ローディングインジケーターが存在しない場合は作成
    if (!loadingIndicator) {
      loadingIndicator = document.createElement('div');
      loadingIndicator.id = 'side-panel-loading-indicator';
      loadingIndicator.className = 'loading-indicator';

      // シンプルなローディングアニメーションを作成
      const spinner = document.createElement('div');
      spinner.className = 'loading-spinner';
      loadingIndicator.appendChild(spinner);

      document.body.appendChild(loadingIndicator);
    }

    // すべての位置クラスを削除
    loadingIndicator.classList.remove('center', 'top-center', 'bottom-right', 'nav-adjacent');

    // 要求された位置クラスを追加（デフォルトのtop-right以外の場合）
    if (position !== 'top-right') {
      loadingIndicator.classList.add(position);
    }

    // ローディングインジケーターを表示
    loadingIndicator.style.display = 'block';
  }

  // ローディングアニメーションを非表示
  hideLoadingSpinner() {
    const loadingIndicator = document.getElementById('side-panel-loading-indicator');
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
  }

  // ブックマーク一覧のホームページへ移動
  navigateHome() {
    console.log('[SidePanelManager] Navigating to home page');

    // Chrome サイドパネルAPIを使用してサイドパネルのホームページに戻る
    chrome.sidePanel.setOptions({
      enabled: true,
      path: 'src/sidepanel.html'
    }).then(() => {
      console.log('[SidePanelManager] Successfully navigated to home page');
    }).catch(error => {
      console.error('[SidePanelManager] Error navigating to home page:', error);
    });
  }

  // 履歴の前のURLへ移動
  navigateBack() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      const previousUrl = this.history[this.currentIndex];
      console.log('[SidePanelManager] Navigating back to:', previousUrl);

      // 履歴の重複追加を防ぐためナビゲーション中フラグを設定
      this.isNavigating = true;

      // Chrome サイドパネルAPIを使用して前のURLへ移動
      chrome.sidePanel.setOptions({
        path: previousUrl
      }).then(() => {
        console.log('[SidePanelManager] Successfully navigated back');

        // ストレージの履歴状態を更新
        chrome.storage.local.set({
          sidePanelNavData: {
            history: this.history,
            currentIndex: this.currentIndex
          }
        });

        // iframeにメッセージを送信してナビゲーションバーの状態を更新
        const iframe = document.getElementById('side-panel-iframe');
        if (iframe && iframe.contentWindow) {
          try {
            iframe.contentWindow.postMessage({
              action: 'injectNavBarInIframe',
              history: this.history,
              currentIndex: this.currentIndex,
              url: previousUrl
            }, '*');
          } catch (e) {
            console.error('[SidePanelManager] Error sending message to iframe:', e);
          }
        }
      }).catch(error => {
        console.error('[SidePanelManager] Error navigating back:', error);
        this.isNavigating = false;
      });
    } else {
      console.log('[SidePanelManager] Cannot navigate back, already at oldest history entry');
    }
  }

  // 履歴の次のURLへ移動
  navigateForward() {
    if (this.currentIndex < this.history.length - 1) {
      this.currentIndex++;
      const nextUrl = this.history[this.currentIndex];
      console.log('[SidePanelManager] Navigating forward to:', nextUrl);

      // 履歴の重複追加を防ぐためナビゲーション中フラグを設定
      this.isNavigating = true;

      // Chrome サイドパネルAPIを使用して次のURLへ移動
      chrome.sidePanel.setOptions({
        path: nextUrl
      }).then(() => {
        console.log('[SidePanelManager] Successfully navigated forward');

        // ストレージの履歴状態を更新
        chrome.storage.local.set({
          sidePanelNavData: {
            history: this.history,
            currentIndex: this.currentIndex
          }
        });

        // iframeにメッセージを送信してナビゲーションバーの状態を更新
        const iframe = document.getElementById('side-panel-iframe');
        if (iframe && iframe.contentWindow) {
          try {
            iframe.contentWindow.postMessage({
              action: 'injectNavBarInIframe',
              history: this.history,
              currentIndex: this.currentIndex,
              url: nextUrl
            }, '*');
          } catch (e) {
            console.error('[SidePanelManager] Error sending message to iframe:', e);
          }
        }
      }).catch(error => {
        console.error('[SidePanelManager] Error navigating forward:', error);
        this.isNavigating = false;
      });
    } else {
      console.log('[SidePanelManager] Cannot navigate forward, already at newest history entry');
    }
  }

  // 戻るボタンを追加
  addBackButton() {
    let backButton = document.querySelector('.back-to-links');

    if (!backButton) {
      backButton = document.createElement('div');
      backButton.className = 'back-to-links';
      backButton.innerHTML = '<span class="material-icons">arrow_back</span>';
      document.body.appendChild(backButton);

      // クリックイベントを追加
      backButton.addEventListener('click', () => {
        this.closeIframe();
      });
    }

    // 戻るボタンを表示
    backButton.style.display = 'flex';
  }

  // iframeを閉じる
  closeIframe() {
    const sidePanelContent = document.getElementById('side-panel-content');
    const backButton = document.querySelector('.back-to-links');
    const navBar = document.querySelector('.side-panel-nav');

    if (sidePanelContent) {
      sidePanelContent.style.display = 'none';
    }

    if (backButton) {
      backButton.style.display = 'none';
    }

    // ナビゲーションバーも同時に削除
    if (navBar) {
      navBar.remove();
    }
  }

  goBack() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.loadUrl(this.history[this.currentIndex]);
      this.updateNavigationButtons();
    }
  }

  goForward() {
    if (this.currentIndex < this.history.length - 1) {
      this.currentIndex++;
      this.loadUrl(this.history[this.currentIndex]);
      this.updateNavigationButtons();
    }
  }

  refresh() {
    if (this.currentIndex >= 0) {
      this.loadUrl(this.history[this.currentIndex]);
    }
  }

  openInNewTab() {
    if (this.currentIndex >= 0) {
      chrome.tabs.create({ url: this.history[this.currentIndex] });
    }
  }

  addToHistory(url) {
    if (this.isNavigating) {
      this.isNavigating = false;
      return;
    }

    this.currentIndex++;
    this.history = this.history.slice(0, this.currentIndex);
    this.history.push(url);
    this.updateNavigationButtons();

    // iframeのナビゲーションバーで使用するため履歴をローカルストレージに保存
    chrome.storage.local.set({
      sidePanelNavData: {
        history: this.history,
        currentIndex: this.currentIndex
      }
    });

    // iframeが存在する場合、iframeにメッセージを送信してナビゲーションバーの状態を更新
    const iframe = document.getElementById('side-panel-iframe');
    if (iframe && iframe.contentWindow) {
      try {
        iframe.contentWindow.postMessage({
          action: 'injectNavBarInIframe',
          history: this.history,
          currentIndex: this.currentIndex,
          url: url
        }, '*');
      } catch (e) {
        console.error('[SidePanelManager] Error sending message to iframe:', e);
      }
    }
  }

  updateNavigationButtons() {
    // メイン画面のボタン状態を更新
    const backBtn = document.getElementById('back-btn');
    const forwardBtn = document.getElementById('forward-btn');

    if (backBtn) backBtn.disabled = this.currentIndex <= 0;
    if (forwardBtn) forwardBtn.disabled = this.currentIndex >= this.history.length - 1;

    // 履歴状態をローカルストレージに保存
    chrome.storage.local.set({
      sidePanelNavData: {
        history: this.history,
        currentIndex: this.currentIndex
      }
    }, () => {
      console.log('[SidePanelManager] Saved navigation state to storage:',
                  {history: this.history, currentIndex: this.currentIndex});
    });

    // iframe内のナビゲーションボタン状態を更新
    const iframe = document.getElementById('side-panel-iframe');
    if (iframe && iframe.contentWindow) {
      try {
        iframe.contentWindow.postMessage({
          action: 'injectNavBarInIframe',
          history: this.history,
          currentIndex: this.currentIndex,
          url: this.history[this.currentIndex] || document.getElementById('url-input')?.value
        }, '*');
      } catch (e) {
        console.error('[SidePanelManager] Error sending navigation update to iframe:', e);
      }
    }
  }

  updateUrlBar(url) {
    document.getElementById('url-input').value = url;
  }
}

// グローバルインスタンスを作成
window.addEventListener('DOMContentLoaded', () => {
  // グローバルインスタンスを作成
  window.sidePanelManager = new SidePanelManager();

  // SidePanelManagerクラスをグローバルスコープに公開
  window.SidePanelManager = SidePanelManager;
});
