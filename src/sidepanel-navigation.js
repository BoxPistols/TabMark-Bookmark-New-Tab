// サイドパネルナビゲーションスクリプト
(function() {
  console.log('[SidePanel Navigation] スクリプトの読み込みを開始');

  // Chrome APIが利用可能かチェック
  const isChromeExtension = typeof chrome !== 'undefined' &&
                            typeof chrome.runtime !== 'undefined' &&
                            typeof chrome.storage !== 'undefined';

  // 現在のページがサイドパネルページかチェック
  const isSidePanelPage = window.location.pathname.endsWith('sidepanel.html');

  // URLパラメータにサイドパネルのマークが含まれているかチェック
  const urlParams = new URLSearchParams(window.location.search);
  const hasSidePanelParam = urlParams.get('sidepanel_view') === 'true' || urlParams.get('is_sidepanel') === 'true';

  // 現在のページがメインページ（newtab）かチェック
  const isNewTabPage = window.location.pathname.endsWith('index.html') ||
                      window.location.pathname.endsWith('newtab.html') ||
                      window.location.href.includes('chrome://newtab') ||
                      document.querySelector('#sidebar-container') !== null;

  // URLにサイドパネルパラメータが含まれている場合のみ続行、またはこれが新しいタブ/サイドパネルのメインページであればナビゲーションバーを追加しない
  if (isSidePanelPage || isNewTabPage || !hasSidePanelParam) {
    console.log('[SidePanel Navigation] Not adding navigation bar: isSidePanelPage=', isSidePanelPage,
                'isNewTabPage=', isNewTabPage, 'hasSidePanelParam=', hasSidePanelParam);
    return;
  }

  // 状態追跡とデバッグ用のグローバル変数
  let inSidePanel = false;  // 現在サイドパネル内にいるかどうかの最終結果
  let detectionMethods = [];  // 検出方法の結果追跡
  let detectionAttempts = 0;  // 検出試行回数
  let navigationBarAdded = false; // ナビゲーションバーが追加済みかどうか

  // ページ読み込み完了後、再度ナビゲーションバーの追加が必要かチェック
  window.addEventListener('load', function() {
    // すでにナビゲーションバーが追加されている場合は再チェック不要
    if (navigationBarAdded) return;

    // URLパラメータにサイドパネルのマークが含まれているかチェック
    const urlParams = new URLSearchParams(window.location.search);
    const hasSidePanelParam = urlParams.get('sidepanel_view') === 'true' ||
                            urlParams.get('is_sidepanel') === 'true';

    // URLにサイドパネルパラメータが含まれているがナビゲーションバーがまだ追加されていない場合、追加する
    if (hasSidePanelParam && !document.querySelector('.sidepanel-nav-bar')) {
      console.log('[SidePanel Navigation] ページ読み込み完了後にサイドパネルパラメータを検出、ナビゲーションバーを追加');
      inSidePanel = true;
      initOrRefreshNavigationBar();
      navigationBarAdded = true;

      // サイドパネルのマークをbodyクラスに追加
      document.body.classList.add('is-sidepanel');
    }
  });

  // グローバルイベントリスナーを追加 - 直接注入されたスクリプトからのシグナル
  document.addEventListener('sidepanel_loaded', (event) => {
    console.log('[SidePanel Navigation] カスタムイベントを受信:', event.detail);
    inSidePanel = true;

    if (!navigationBarAdded) {
      initOrRefreshNavigationBar();
      navigationBarAdded = true;
    }
  });

  // Chromeメッセージリスナー - background.jsからのメッセージ
  if (isChromeExtension) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log('[SidePanel Navigation] Chromeメッセージを受信:', message);

      try {
        if (message && message.action === 'sidepanelNavigation' && message.isSidePanel === true) {
          console.log('[SidePanel Navigation] サイドパネルマークメッセージを受信:', message);

          // マークをストレージに保存して後続の使用に備える
          try {
            sessionStorage.setItem('sidepanel_view', 'true');
            localStorage.setItem('sidepanel_view', 'true');
          } catch (e) {
            console.log('[SidePanel Navigation] マークの保存中にエラー:', e);
          }

          inSidePanel = true;

          if (!navigationBarAdded) {
            initOrRefreshNavigationBar();
            navigationBarAdded = true;
          }

          // Always send a response to prevent "Receiving end does not exist" errors
          if (sendResponse) {
            sendResponse({ success: true, message: 'Sidepanel navigation message received' });
          }
          return true;
        }
      } catch (e) {
        console.error('[SidePanel Navigation] メッセージ処理中にエラー:', e);
        if (sendResponse) {
          sendResponse({ success: false, error: e.message });
        }
        return true;
      }
    });
  }

  // グローバルリンククリックイベントリスナーを追加、ローディングインジケーターを表示
  document.addEventListener('click', function(event) {
    // クリックされたリンクまたはその親要素内のリンクを検索
    let linkElement = event.target.closest('a');

    // クリックされたのがリンクで、かつ新しいウィンドウで開くものでない場合
    if (linkElement &&
        linkElement.href &&
        (!linkElement.target || linkElement.target !== '_blank') &&
        !event.ctrlKey &&
        !event.metaKey) {

      // ローディングインジケーターを表示
      showLoadingSpinner();

      // sidepanel_viewパラメータをリンクURLに追加
      try {
        // リンクURLを解析
        const linkUrl = new URL(linkElement.href);

        // リンクURLにsidepanel_viewパラメータが含まれていない場合のみ追加
        if (!linkUrl.searchParams.has('sidepanel_view')) {
          linkUrl.searchParams.set('sidepanel_view', 'true');
          linkElement.href = linkUrl.toString();
          console.log('[SidePanel Navigation] サイドパネルパラメータをリンクに追加:', linkElement.href);
        }
      } catch (e) {
        console.error('[SidePanel Navigation] リンクURL変更中にエラー:', e);
      }

      // 内部ナビゲーション履歴を記録
      if (inSidePanel && isChromeExtension) {
        // リンククリックをインターセプトし、ナビゲーション履歴に追加
        try {
          // ターゲットURL（現在はsidepanel_viewパラメータを含む）を取得
          const targetUrl = linkElement.href;

          // バックグラウンドスクリプトにメッセージを送信し、ナビゲーション履歴を更新
          chrome.runtime.sendMessage({
            action: 'updateSidePanelHistory',
            url: targetUrl,
            source: 'in_page_navigation'
          }, response => {
            console.log('[SidePanel Navigation] 内部ナビゲーション履歴記録のレスポンス:', response);
          });

          console.log('[SidePanel Navigation] 内部ナビゲーションを記録:', targetUrl);
        } catch (e) {
          console.error('[SidePanel Navigation] 内部ナビゲーション記録中にエラー:', e);
        }
      }

      // デフォルトのリンククリック動作を継続させる
    }
  });

  // 履歴変化リスナーを追加
  if (inSidePanel && window.history && window.history.pushState) {
    // ネイティブのhistory.pushStateとreplaceStateメソッドをラップ
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;

    window.history.pushState = function(state, title, url) {
      // URLが指定されている場合、sidepanel_viewパラメータが含まれていることを確認
      if (url) {
        try {
          const newUrl = new URL(url, window.location.href);
          if (!newUrl.searchParams.has('sidepanel_view')) {
            newUrl.searchParams.set('sidepanel_view', 'true');
            url = newUrl.toString();
            console.log('[SidePanel Navigation] サイドパネルパラメータをpushState URLに追加:', url);
          }
        } catch (e) {
          console.error('[SidePanel Navigation] pushState URL変更中にエラー:', e);
        }
      }

      // 元のメソッドを呼び出す
      const result = originalPushState.apply(this, arguments.length === 3 ? [state, title, url] : arguments);

      // URL変化を記録
      if (isChromeExtension) {
        try {
          chrome.runtime.sendMessage({
            action: 'updateSidePanelHistory',
            url: window.location.href,
            source: 'pushState'
          });
          console.log('[SidePanel Navigation] pushStateナビゲーションを記録:', window.location.href);
        } catch (e) {
          console.error('[SidePanel Navigation] pushStateナビゲーション記録中にエラー:', e);
        }
      }

      return result;
    };

    window.history.replaceState = function(state, title, url) {
      // URLが指定されている場合、sidepanel_viewパラメータが含まれていることを確認
      if (url) {
        try {
          const newUrl = new URL(url, window.location.href);
          if (!newUrl.searchParams.has('sidepanel_view')) {
            newUrl.searchParams.set('sidepanel_view', 'true');
            url = newUrl.toString();
            console.log('[SidePanel Navigation] サイドパネルパラメータをreplaceState URLに追加:', url);
          }
        } catch (e) {
          console.error('[SidePanel Navigation] replaceState URL変更中にエラー:', e);
        }
      }

      // 元のメソッドを呼び出す
      const result = originalReplaceState.apply(this, arguments.length === 3 ? [state, title, url] : arguments);

      // URL変化を記録
      if (isChromeExtension) {
        try {
          chrome.runtime.sendMessage({
            action: 'updateSidePanelHistory',
            url: window.location.href,
            source: 'replaceState'
          });
          console.log('[SidePanel Navigation] replaceStateナビゲーションを記録:', window.location.href);
        } catch (e) {
          console.error('[SidePanel Navigation] replaceStateナビゲーション記録中にエラー:', e);
        }
      }

      return result;
    };

    // popstateイベントを監視（ユーザーがブラウザの前進または後退ボタンをクリック）
    window.addEventListener('popstate', function() {
      if (isChromeExtension) {
        try {
          chrome.runtime.sendMessage({
            action: 'updateSidePanelHistory',
            url: window.location.href,
            source: 'popstate'
          });
          console.log('[SidePanel Navigation] popstateナビゲーションを記録:', window.location.href);
        } catch (e) {
          console.error('[SidePanel Navigation] popstateナビゲーション記録中にエラー:', e);
        }
      }
    });
  }

  // ローディングアニメーションを表示
  function showLoadingSpinner(position = 'top-right') {
    let loadingIndicator = document.getElementById('side-panel-loading-indicator');

    // ローディングインジケーターが存在しない場合、作成する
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

    // すべての可能な位置クラスをクリア
    loadingIndicator.classList.remove('center', 'top-center', 'bottom-right', 'nav-adjacent');

    // 要求された位置クラスを追加（デフォルトのtop-right位置でない場合）
    if (position !== 'top-right') {
      loadingIndicator.classList.add(position);
    }

    // ローディングインジケーターを表示
    loadingIndicator.style.display = 'block';

    // ページ離脱時または5秒後に自動的に非表示（ページ読み込み失敗に備えて）
    setTimeout(() => {
      if (loadingIndicator) {
        loadingIndicator.style.display = 'none';
      }
    }, 5000);
  }

  // 複数の検出方法を実行して結果を集約
  runDetectionMethods();

  // フォールバック検出 - 1秒ごとに5回チェック
  const maxBackupChecks = 5;
  for (let i = 0; i < maxBackupChecks; i++) {
    setTimeout(() => {
      if (!navigationBarAdded) {
        console.log(`[SidePanel Navigation] フォールバック検出 #${i+1}`);
        runDetectionMethods();
      }
    }, (i + 1) * 1000);
  }

  // すべての検出方法を実行して結果を統合
  function runDetectionMethods() {
    detectionAttempts++;
    console.log(`[SidePanel Navigation] 検出方法を実行中 (試行 #${detectionAttempts})`);

    // 検出結果配列をリセット
    detectionMethods = [];

    // 方法1：chrome.runtime.getContexts APIを使用 (Chrome 116+)
    if (isChromeExtension && chrome.runtime.getContexts) {
      const apiDetection = new Promise((resolve) => {
        try {
          chrome.runtime.getContexts({
            contextTypes: ["SIDE_PANEL"]
          }, (contexts) => {
            if (chrome.runtime.lastError) {
              console.log('[SidePanel Navigation] API検出エラー:', chrome.runtime.lastError);
              resolve(false);
              return;
            }

            // コンテキストなしまたは空配列
            if (!contexts || contexts.length === 0) {
              console.log('[SidePanel Navigation] サイドパネルコンテキストが見つかりません');
              resolve(false);
              return;
            }

            // すべてのサイドパネルコンテキストのIDを取得
            const sidePanelContextIds = contexts.map(context => context.contextId);

            // 現在のコンテキストがサイドパネルかチェック
            chrome.runtime.getContextId((currentContext) => {
              if (chrome.runtime.lastError) {
                console.log('[SidePanel Navigation] 現在のコンテキスト取得エラー:', chrome.runtime.lastError);
                resolve(false);
                return;
              }

              if (!currentContext) {
                console.log('[SidePanel Navigation] 現在のコンテキストを取得できません');
                resolve(false);
                return;
              }

              const isInSidePanel = sidePanelContextIds.includes(currentContext.contextId);
              console.log('[SidePanel Navigation] Chrome API検出結果:', isInSidePanel, {
                sidePanelContextIds,
                currentContextId: currentContext.contextId
              });

              // サイドパネル内であることが確認された場合、後続ページ用にマークを保存
              if (isInSidePanel) {
                saveDetectionResult(true);
              }

              resolve(isInSidePanel);
            });
          });
        } catch (e) {
          console.log('[SidePanel Navigation] API検出実行中にエラー:', e);
          resolve(false);
        }
      });

      detectionMethods.push(apiDetection);
    }

    // 方法2：従来のURLとストレージによる検出
    const traditionalDetection = new Promise((resolve) => {
      // URLにマークパラメータが存在するかチェック
      const urlParams = new URLSearchParams(window.location.search);
      const isSidePanelView = urlParams.has('sidepanel_view');

      // sessionStorageとlocalStorageにマークが存在するかチェック
      let isSidePanelSession = false;
      let isSidePanelLocal = false;

      try {
        isSidePanelSession = sessionStorage.getItem('sidepanel_view') === 'true';
      } catch (e) {
        console.log('[SidePanel Navigation] sessionStorageが利用不可:', e);
      }

      try {
        isSidePanelLocal = localStorage.getItem('sidepanel_view') === 'true';
      } catch (e) {
        console.log('[SidePanel Navigation] localStorageが利用不可:', e);
      }

      // chrome.storage.sessionをチェック（より信頼性の高いストレージ）
      if (isChromeExtension && chrome.storage && chrome.storage.session) {
        chrome.storage.session.get(['sidepanel_view', 'sidepanel_last_url'], (result) => {
          const isSidePanelChromeStorage = result && result.sidepanel_view === true;
          const lastUrl = result && result.sidepanel_last_url;

          // 最後のURLと現在のURLの類似度をチェック
          const urlMatchScore = lastUrl ? calculateUrlSimilarity(lastUrl, window.location.href) : 0;
          console.log('[SidePanel Navigation] URL類似度スコア:', urlMatchScore, {
            lastUrl: lastUrl && lastUrl.substring(0, 50) + '...',
            currentUrl: window.location.href.substring(0, 50) + '...'
          });

          // URLが非常に類似している場合（スコア>0.7）、サイドパネルナビゲーションの結果である可能性が高い
          const isUrlMatch = urlMatchScore > 0.7;

          checkTraditionalResults(
            isSidePanelView,
            isSidePanelSession,
            isSidePanelLocal,
            isSidePanelChromeStorage,
            isUrlMatch
          );
        });
      } else {
        checkTraditionalResults(isSidePanelView, isSidePanelSession, isSidePanelLocal, false, false);
      }

      function checkTraditionalResults(fromUrl, fromSession, fromLocal, fromChromeStorage, fromUrlMatch) {
        // リファラーをチェックして、サイドパネルから遷移してきたかどうか確認
        const referrerIsSidePanel = document.referrer && (
          document.referrer.includes('sidepanel.html') ||
          document.referrer.includes('sidepanel_view=true') ||
          document.referrer.includes('is_sidepanel=true')
        );

        // 現在のURLと参照URLを比較し、同一ドメイン内部ナビゲーションかどうか検出
        const isInternalNavigation = document.referrer &&
          (new URL(document.referrer)).origin === window.location.origin;

        // URLパラメータを再度強制チェック
        const urlParams = new URLSearchParams(window.location.search);
        const hasSidePanelParam = urlParams.get('sidepanel_view') === 'true' ||
                                 urlParams.get('is_sidepanel') === 'true';

        // 同一ドメイン内部ナビゲーションかつ参照ページがサイドパネル、またはサイドパネルパラメータが直接存在する場合、現在のページもサイドパネルとみなす
        const isDefinitelySidePanel = (isInternalNavigation && referrerIsSidePanel) || hasSidePanelParam;

        // URLにマークパラメータがある場合、各種ストレージに保存
        if (hasSidePanelParam) {
          saveDetectionResult(true);
        }

        // すべての従来の検出結果を統合するが、URLパラメータと参照ページチェックに高い優先度を与える
        const result = isDefinitelySidePanel || fromUrl || fromSession || fromLocal ||
                      fromChromeStorage || fromUrlMatch;

        console.log('[SidePanel Navigation] 従来の検出結果:', result, {
          hasSidePanelParam, isInternalNavigation, referrerIsSidePanel, isDefinitelySidePanel,
          fromUrl, fromSession, fromLocal, fromChromeStorage, fromUrlMatch
        });

        // サイドパネルであることが確定した場合、すぐにサイドパネルスタイルを適用
        if (isDefinitelySidePanel) {
          document.body.classList.add('is-sidepanel');
        }

        resolve(result);
      }
    });

    detectionMethods.push(traditionalDetection);

    // 方法3：DOM特性検出 - ページ内にサイドパネルを示す可能性のあるHTML構造やスタイルを探す
    const domDetection = new Promise((resolve) => {
      // DOMが完全に読み込まれるまで待機してから実行
      setTimeout(() => {
        // サイドパネル固有の要素やスタイルが存在するかチェック
        const hasSidePanelClasses = document.body.classList.contains('is-sidepanel') ||
                                   document.documentElement.classList.contains('is-sidepanel');

        // ウィンドウサイズをチェック - サイドパネルは通常幅が狭い
        const isNarrowViewport = window.innerWidth <= 480;

        console.log('[SidePanel Navigation] DOM検出結果:', {
          hasSidePanelClasses,
          isNarrowViewport,
          windowWidth: window.innerWidth
        });

        // 明確なサイドパネルの特徴がある場合
        const result = hasSidePanelClasses || isNarrowViewport;

        if (result) {
          saveDetectionResult(true);
        }

        resolve(result);
      }, 500);
    });

    detectionMethods.push(domDetection);

    // すべての検出結果を統合して対応する処理を実行
    Promise.all(detectionMethods).then(results => {
      // 少なくとも1つの検出方法がtrueを返した場合、サイドパネル内にいるとみなす
      const detectionResult = results.some(result => result === true);

      console.log('[SidePanel Navigation] すべての検出方法の結果:', results);
      console.log('[SidePanel Navigation] 最終検出結果:', detectionResult);

      // URLパラメータを再度チェックし、真のサイドパネルビューにのみナビゲーションバーを追加することを確認
      const urlParams = new URLSearchParams(window.location.search);
      const hasSidePanelParam = urlParams.get('sidepanel_view') === 'true' || urlParams.get('is_sidepanel') === 'true';

      if (detectionResult && hasSidePanelParam && !navigationBarAdded) {
        inSidePanel = true;
        console.log('[SidePanel Navigation] サイドパネル内であることを確認、ナビゲーションバーを追加');
        initOrRefreshNavigationBar();
        navigationBarAdded = true;
      } else if (!detectionResult || !hasSidePanelParam) {
        console.log('[SidePanel Navigation] サイドパネル内ではないため、ナビゲーションバーを追加しない (detectionResult=', detectionResult, ', hasSidePanelParam=', hasSidePanelParam, ')');
      }
    });
  }

  // 検出結果をストレージに保存
  function saveDetectionResult(isInSidePanel) {
    // URLパラメータを再度チェックし、真のサイドパネルビューにのみ状態を保存することを確認
    const urlParams = new URLSearchParams(window.location.search);
    const hasSidePanelParam = urlParams.get('sidepanel_view') === 'true' || urlParams.get('is_sidepanel') === 'true';

    if (isInSidePanel && hasSidePanelParam) {
      try {
        sessionStorage.setItem('sidepanel_view', 'true');
        localStorage.setItem('sidepanel_view', 'true');

        if (isChromeExtension && chrome.storage && chrome.storage.session) {
          chrome.storage.session.set({ 'sidepanel_view': true });
        }
      } catch (e) {
        console.log('[SidePanel Navigation] 検出結果の保存中にエラー:', e);
      }
    }
  }

  // 2つのURL間の類似度を計算
  function calculateUrlSimilarity(url1, url2) {
    // URLを簡略化
    const simplifyUrl = (url) => {
      return url.replace(/^https?:\/\//, '')  // プロトコルを削除
              .replace(/www\./, '')          // www.を削除
              .replace(/\?.*$/, '')          // クエリパラメータを削除
              .replace(/#.*$/, '')           // アンカーを削除
              .toLowerCase();                // 小文字に変換
    };

    const simple1 = simplifyUrl(url1);
    const simple2 = simplifyUrl(url2);

    // ドメインが異なる場合、類似度なしと判断
    const domain1 = simple1.split('/')[0];
    const domain2 = simple2.split('/')[0];

    if (domain1 !== domain2) {
      return 0;
    }

    // パス部分が同じ場合、高い類似度
    const path1 = simple1.substring(domain1.length);
    const path2 = simple2.substring(domain2.length);

    if (path1 === path2) {
      return 1;
    }

    // パス部分の類似度を計算
    const similarity = calculateStringSimilarity(path1, path2);
    return 0.5 + (similarity * 0.5); // ドメインが同じなら少なくとも0.5の類似度
  }

  // 文字列類似度を計算（レーベンシュタイン距離の簡略版）
  function calculateStringSimilarity(str1, str2) {
    // どちらかが空文字列の場合、もう一方の文字列の長さを返す
    if (str1.length === 0) return 0;
    if (str2.length === 0) return 0;

    // 文字列が同じ場合、類似度は1
    if (str1 === str2) return 1;

    // シンプルな方法：2つの文字列の同じ位置にある文字数を比較
    const minLength = Math.min(str1.length, str2.length);
    let matchCount = 0;

    for (let i = 0; i < minLength; i++) {
      if (str1[i] === str2[i]) {
        matchCount++;
      }
    }

    // 類似度を返す（0〜1の間）
    return matchCount / Math.max(str1.length, str2.length);
  }

  // ナビゲーションバーの初期化と更新を簡略化した関数
  function initOrRefreshNavigationBar() {
    if (document.querySelector('.sidepanel-nav-bar')) {
      console.log('[SidePanel Navigation] ナビゲーションバーはすでに存在します、再追加は不要');
      return;
    }

    console.log('[SidePanel Navigation] ナビゲーションバーを初期化');
      initializeNavigationBar();

    // DOMContentLoaded後に二次チェックを行い、ナビゲーションバーの存在を確認
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', ensureNavigationBar);
    } else {
      ensureNavigationBar();
    }

    // ページ読み込み後にも一度チェック、非同期読み込みのサイトに対応
    if (document.readyState !== 'complete') {
      window.addEventListener('load', ensureNavigationBar);
    } else {
      ensureNavigationBar();
    }

    // MutationObserverを設定してナビゲーションバーが削除されないようにする
    setupMutationObserver(document.querySelector('.sidepanel-nav-bar'));
  }

  // ナビゲーションバーの存在を確認する関数
  function ensureNavigationBar() {
    if (!document.querySelector('.sidepanel-nav-bar')) {
      console.log('[SidePanel Navigation] Navigation bar not found, reinitializing');
      initializeNavigationBar();
    }
  }

  // MutationObserverを設定してナビゲーションバーが削除されないようにする
  function setupMutationObserver(navBar) {
    if (!navBar) {
      console.log('[SidePanel Navigation] No navigation bar to observe');
      return null;
    }

    console.log('[SidePanel Navigation] Setting up mutation observer for navigation bar');

    // MutationObserverインスタンスを作成
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          const navBarStillExists = document.body.contains(navBar);

          if (!navBarStillExists) {
            console.log('[SidePanel Navigation] Navigation bar was removed, adding it back');
            // ナビゲーションバーが削除された場合、再作成して追加
            initializeNavigationBar();

            // 新しいナビゲーションバーが作成された場合、新しいオブザーバーを設定
            const newNavBar = document.querySelector('.sidepanel-nav-bar');
            if (newNavBar && newNavBar !== navBar) {
              setupMutationObserver(newNavBar);

              // 新しいオブザーバーを作成したので、現在のオブザーバーを停止
              observer.disconnect();
              return;
            }
          }
        }
      }
    });

    // document.bodyの子ノード変化を監視開始
    observer.observe(document.body, { childList: true, subtree: true });

    // DOMコンテンツ読み込みとloadイベントも監視し、ナビゲーションバーの存在を確認
    const ensureNavBarExists = () => {
      const navBarExists = document.querySelector('.sidepanel-nav-bar');
      if (!navBarExists) {
        console.log('[SidePanel Navigation] Navigation bar not found on page load, adding it');
        initializeNavigationBar();
      }
    };

    if (document.readyState !== 'complete') {
      window.addEventListener('load', ensureNavBarExists, { once: true });
    }

    return observer;
  }

  function initializeNavigationBar() {
    console.log('[SidePanel Navigation] Initializing navigation bar for:', window.location.href);

    // ナビゲーションバーがすでに存在する場合は追加しない
    if (document.querySelector('.sidepanel-nav-bar')) {
      console.log('[SidePanel Navigation] Navigation bar already exists, not adding again');
      return;
    }

    // ナビゲーションバーのスタイルを作成
    const style = document.createElement('style');
    style.textContent = `
      .sidepanel-nav-bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 32px;
        background-color: rgba(248, 249, 250, 0.95);
        border-bottom: 1px solid #dee2e6;
        display: flex;
        align-items: center;
        padding: 0 5px;
        z-index: 99999 !important; /* z-indexを上げて最前面に表示されることを確認 */
        font-family: Arial, sans-serif;
        box-shadow: 0 1px 2px rgba(0,0,0,0.1);
        transition: transform 0.3s ease, opacity 0.3s ease;
        pointer-events: auto !important;
      }

      /* Compact mode styles */
      .sidepanel-nav-bar.compact-mode {
        transform: translateY(-28px);
      }

      .sidepanel-nav-bar.compact-mode:hover,
      .sidepanel-nav-bar:has(.url-display:focus) {
        transform: translateY(0);
      }

      .sidepanel-nav-bar .toggle-compact {
        position: absolute;
        bottom: -14px;
        left: 50%;
        transform: translateX(-50%);
        width: 28px;
        height: 14px;
        background-color: rgba(248, 249, 250, 0.95);
        border: 1px solid #dee2e6;
        border-top: none;
        border-radius: 0 0 14px 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 1px 2px rgba(0,0,0,0.1);
        z-index: 99998 !important;
        pointer-events: auto !important;
      }

      .sidepanel-nav-bar .toggle-compact svg {
        width: 12px;
        height: 12px;
        transition: transform 0.3s ease;
      }

      .sidepanel-nav-bar.compact-mode .toggle-compact svg {
        transform: rotate(180deg);
      }

      .sidepanel-nav-bar button {
        background: none;
        border: none;
        cursor: pointer;
        padding: 3px 5px;
        margin-right: 3px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #555;
        pointer-events: auto !important;
      }

      .sidepanel-nav-bar button:hover {
        background-color: #e9ecef;
      }

      .sidepanel-nav-bar button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .sidepanel-nav-bar button svg {
        width: 14px;
        height: 14px;
      }

      .sidepanel-nav-bar .url-display {
        flex-grow: 1;
        margin: 0 5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 11px;
        color: #666;
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid transparent;
        pointer-events: auto !important;
      }

      .sidepanel-nav-bar .url-display:hover {
        border-color: #dee2e6;
        background-color: white;
      }

      /* ページコンテンツに上マージンを追加し、ナビゲーションバーに隠れないようにする */
      body {
        margin-top: 32px !important;
        transition: margin-top 0.3s ease;
      }

      /* ナビゲーションバーがコンパクトモードの場合、ページ上マージンを減らす */
      body.nav-compact-mode {
        margin-top: 4px !important;
      }

      /* ダークモード */
      @media (prefers-color-scheme: dark) {
        .sidepanel-nav-bar {
          background-color: rgba(41, 42, 45, 0.95);
          border-bottom-color: #3c4043;
          color: #e8eaed;
        }

        .sidepanel-nav-bar .toggle-compact {
          background-color: rgba(41, 42, 45, 0.95);
          border-color: #3c4043;
        }

        .sidepanel-nav-bar button {
          color: #e8eaed;
        }

        .sidepanel-nav-bar button:hover {
          background-color: #3c4043;
        }

        .sidepanel-nav-bar .url-display {
          color: #9aa0a6;
        }

        .sidepanel-nav-bar .url-display:hover {
          background-color: #202124;
          border-color: #3c4043;
        }
      }

      /* あらゆる条件下でナビゲーションバーが表示されることを確認 */
      .sidepanel-nav-bar {
        opacity: 1 !important;
        visibility: visible !important;
        display: flex !important;
      }
    `;
    document.head.appendChild(style);

    // ナビゲーションバーを作成
    const navBar = document.createElement('div');
    navBar.className = 'sidepanel-nav-bar';
    navBar.id = 'sidepanel-navigation-bar'; // 検索しやすいようIDを追加

    // ホームボタンを追加
    const homeButton = document.createElement('button');
    homeButton.title = 'ブックマーク一覧に戻る';
    homeButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>';
    homeButton.addEventListener('click', () => {
      if (isChromeExtension) {
        chrome.runtime.sendMessage({ action: 'navigateHome' });
      } else {
        console.log('[SidePanel Navigation] Chrome Extension API not available for navigateHome');
      }
    });

    // 戻るボタンを追加
    const backButton = document.createElement('button');
    backButton.title = '前のページに戻る';
    backButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
    backButton.disabled = true; // デフォルトで無効、履歴の読み込みを待つ
    backButton.addEventListener('click', () => {
      if (isChromeExtension) {
        chrome.runtime.sendMessage({ action: 'navigateBack' });
      } else {
        console.log('[SidePanel Navigation] Chrome Extension API not available for navigateBack');
        // 通常のウェブページではブラウザの戻る機能を使用
        window.history.back();
      }
    });

    // 進むボタンを追加
    const forwardButton = document.createElement('button');
    forwardButton.title = '次のページに進む';
    forwardButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg>';
    forwardButton.disabled = true; // デフォルトで無効、履歴の読み込みを待つ
    forwardButton.addEventListener('click', () => {
      if (isChromeExtension) {
        chrome.runtime.sendMessage({ action: 'navigateForward' });
      } else {
        console.log('[SidePanel Navigation] Chrome Extension API not available for navigateForward');
        // 通常のウェブページではブラウザの進む機能を使用
        window.history.forward();
      }
    });

    // 更新ボタンを追加
    const refreshButton = document.createElement('button');
    refreshButton.title = 'ページを更新';
    refreshButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>';
    refreshButton.addEventListener('click', () => {
      // カスタム更新メソッドを使用し、更新後もナビゲーションバーが表示されるようにする
      refreshWithNavigation();
    });

    // 新しいタブで開くボタンを追加
    const openInNewTabButton = document.createElement('button');
    openInNewTabButton.title = '新しいタブで開く';
    openInNewTabButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>';
    openInNewTabButton.addEventListener('click', () => {
      if (isChromeExtension) {
        chrome.tabs.create({ url: window.location.href });
      } else {
        console.log('[SidePanel Navigation] Chrome Extension API not available for openInNewTab');
        // 通常のウェブページではwindow.openを使用
        window.open(window.location.href, '_blank');
      }
    });

    // URL表示を追加
    const urlDisplay = document.createElement('div');
    urlDisplay.className = 'url-display';
    urlDisplay.textContent = window.location.href;

    // コンパクトモード切替ボタンを追加
    const toggleCompact = document.createElement('div');
    toggleCompact.className = 'toggle-compact';
    toggleCompact.title = 'ナビゲーションバーモードを切替';
    toggleCompact.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
    toggleCompact.addEventListener('click', () => {
      navBar.classList.toggle('compact-mode');
      document.body.classList.toggle('nav-compact-mode');

      // ユーザー設定を保存、Chrome APIが利用可能な場合のみ
      if (isChromeExtension) {
        chrome.storage.local.set({
          'sidepanel_nav_compact_mode': navBar.classList.contains('compact-mode')
        });
      } else {
        console.log('[SidePanel Navigation] Chrome Extension API not available for storage');
        // 通常のウェブページではlocalStorageを代替として使用
        try {
          localStorage.setItem('sidepanel_nav_compact_mode', navBar.classList.contains('compact-mode'));
        } catch (e) {
          console.log('[SidePanel Navigation] localStorage not available:', e);
        }
      }
    });

    // ボタンをナビゲーションバーに追加
    navBar.appendChild(homeButton);
    navBar.appendChild(backButton);
    navBar.appendChild(forwardButton);
    navBar.appendChild(refreshButton);
    navBar.appendChild(openInNewTabButton);
    navBar.appendChild(urlDisplay);
    navBar.appendChild(toggleCompact);

    // ナビゲーションバーをページに追加
    document.body.insertBefore(navBar, document.body.firstChild);

    // MutationObserverを設定してDOM変化を監視
    const observer = setupMutationObserver(navBar);

    // Chrome APIが利用可能な場合、ストレージから履歴状態を取得
    if (isChromeExtension) {
      // ストレージから履歴状態を取得し、ボタンの状態を更新
      chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex', 'sidepanel_nav_compact_mode'], (result) => {
        // ユーザーのコンパクトモード設定を復元
        if (result.sidepanel_nav_compact_mode) {
          navBar.classList.add('compact-mode');
          document.body.classList.add('nav-compact-mode');
        }

        if (result.sidePanelHistory && result.sidePanelCurrentIndex !== undefined) {
          const history = result.sidePanelHistory;
          const currentIndex = result.sidePanelCurrentIndex;

          // 戻るボタンの状態を更新
          backButton.disabled = currentIndex <= 0;

          // 進むボタンの状態を更新
          forwardButton.disabled = currentIndex >= history.length - 1;

          console.log('[SidePanel Navigation] Loaded history state:', {
            historyLength: history.length,
            currentIndex: currentIndex,
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1
          });
        } else {
          console.log('[SidePanel Navigation] No history state found in storage');
        }
      });

      // バックグラウンドスクリプトからのメッセージを監視
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        try {
          if (message && message.action === "updateNavigationState") {
            console.log('[SidePanel Navigation] Received navigation state update:', message);

            // ナビゲーションボタンの状態を更新
            const navBar = document.querySelector('.sidepanel-nav-bar');
            if (navBar) {
              // ボタンを検索（2番目のボタンは通常戻る、3番目のボタンは通常進む）
              const buttons = navBar.querySelectorAll('button');
              const backButton = buttons[1]; // 戻るボタン
              const forwardButton = buttons[2]; // 進むボタン

              if (backButton && forwardButton) {
                backButton.disabled = !message.canGoBack;
                forwardButton.disabled = !message.canGoForward;
                console.log('[SidePanel Navigation] Updated navigation buttons - Back:',
                          !message.canGoBack ? 'disabled' : 'enabled',
                          'Forward:', !message.canGoForward ? 'disabled' : 'enabled');
              } else {
                console.log('[SidePanel Navigation] Could not find navigation buttons');
              }
            } else {
              console.log('[SidePanel Navigation] Navigation bar not found');
              // ナビゲーションバーが見つからない場合、再作成が必要な可能性がある
              initOrRefreshNavigationBar();
            }

            // Send a response to prevent "Receiving end does not exist" errors
            if (sendResponse) {
              sendResponse({ success: true, message: 'Navigation state updated' });
            }
          }
        } catch (e) {
          console.error('[SidePanel Navigation] Error processing navigation state update:', e);
          if (sendResponse) {
            sendResponse({ success: false, error: e.message });
          }
        }

        return true; // Keep the message channel open for async response
      });
    } else {
      // Chrome APIが利用不可の場合、ブラウザのナビゲーション履歴を使用
      backButton.disabled = !window.history.length;

      // 通常のウェブページでは進める状態を正確に判断できないため、進むボタンを無効化
      forwardButton.disabled = true;

      // localStorageからコンパクトモード設定を取得
      try {
        const compactMode = localStorage.getItem('sidepanel_nav_compact_mode') === 'true';
        if (compactMode) {
          navBar.classList.add('compact-mode');
          document.body.classList.add('nav-compact-mode');
        }
      } catch (e) {
        console.log('[SidePanel Navigation] localStorage not available:', e);
      }
    }

    // setTimeoutを使用してナビゲーションバーが正しく追加されることを確認し、非同期読み込みの問題を回避
    setTimeout(() => {
      if (!document.body.contains(navBar)) {
        console.log('[SidePanel Navigation] Navigation bar was not properly added, retrying');
        document.body.insertBefore(navBar, document.body.firstChild);
      }
    }, 500);
  }

  // カスタム更新メソッド、更新後もナビゲーションバーが表示されるようにする
  function refreshWithNavigation() {
    // 先にセッションマークを保存
    sessionStorage.setItem('sidepanel_view', 'true');
    try {
      localStorage.setItem('sidepanel_view', 'true');
    } catch (e) {
      console.log('[SidePanel Navigation] localStorage not available:', e);
    }

    // その後ページを更新
    // URLにすでにパラメータがある場合、sidepanel_viewパラメータを追加または更新
    if (window.location.search) {
      // 既存のURLパラメータを解析
      const currentUrl = new URL(window.location.href);
      const searchParams = currentUrl.searchParams;

      // sidepanel_viewパラメータを設定
      searchParams.set('sidepanel_view', 'true');

      // URLを更新して更新
      window.location.href = currentUrl.toString();
    } else {
      // パラメータがない場合、sidepanel_viewパラメータを追加
      window.location.href = window.location.href + (window.location.href.includes('?') ? '&' : '?') + 'sidepanel_view=true';
    }
  }
})();
