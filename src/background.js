// 拡張機能のインストールまたは更新時にトリガー
chrome.runtime.onInstalled.addListener((details) => {
  console.log("Extension installed or updated:", details.reason);

  if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
    chrome.tabs.create({ url: "chrome://newtab" });
    chrome.storage.local.set({ defaultBookmarkId: null });
    chrome.storage.sync.set({
      openInNewTab: true, // デフォルトで新しいタブで開く
      sidepanelOpenInNewTab: true, // デフォルトで新しいタブで開く
      sidepanelOpenInSidepanel: false // デフォルトでサイドパネル内では開かない
    });
  }

  // コマンドが正しく登録されているか確認
  chrome.commands.getAll((commands) => {
    console.log("Registered commands:", commands);

    // サイドパネルコマンドを検索
    const sidePanelCommand = commands.find(cmd => cmd.name === "open_side_panel");
    if (sidePanelCommand) {
      console.log("Side panel command registered with shortcut:", sidePanelCommand.shortcut);
    } else {
      console.warn("Side panel command not found! Available commands:", commands.map(cmd => cmd.name).join(", "));

      // 他のサイドパネルコマンドの候補を確認
      const alternativeCommand = commands.find(cmd =>
        cmd.name === "_execute_action_with_ui" ||
        cmd.name.includes("side") ||
        cmd.name.includes("panel")
      );

      if (alternativeCommand) {
        console.log("Found alternative command that might be for side panel:", alternativeCommand);
      }
    }
  });

  // サイドパネルナビゲーションコンテンツスクリプトを登録
  registerSidePanelNavigationScript();
});

// サイドパネルナビゲーションコンテンツスクリプトを登録
function registerSidePanelNavigationScript() {
  // chrome.scripting.registerContentScripts は使用しない
  // manifest.json に既に静的に内容スクリプトが登録されているため
  console.log('Using static content script registration from manifest.json');
  // 動的登録は不要。manifest.json に既にこのコンテンツスクリプトが存在するため:
  // {
  //   "matches": ["<all_urls>"],
  //   "js": ["src/sidepanel-navigation.js"],
  //   "run_at": "document_end"
  // }
}

// 重複防止機構を修正
const openingTabs = new Set();
const DEBOUNCE_TIME = 1000;

function createTab(url, options = {}) {
  return new Promise((resolve, reject) => {
    // 同じURLを開こうとしているか確認
    if (openingTabs.has(url)) {
      console.log('Preventing duplicate tab open for URL:', url);
      reject(new Error('Duplicate request'));
      return;
    }

    // 開いている最中のセットに追加
    openingTabs.add(url);

    // 新しいタブを作成
    chrome.tabs.create({
      url: url,
      active: true,
      ...options
    }, (tab) => {
      if (chrome.runtime.lastError) {
        openingTabs.delete(url); // エラー発生時に即座に削除
        reject(chrome.runtime.lastError);
      } else {
        resolve(tab);
      }

      // URLの遅延削除を設定
      setTimeout(() => {
        openingTabs.delete(url);
      }, DEBOUNCE_TIME);
    });
  });
}

// すべてのメッセージリスナーロジックを一つのリスナーにまとめる
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Received message in background:', request);

  // サイドパネルナビゲーションメッセージを処理
  if (request.action === 'navigateHome') {
    const homePath = 'src/sidepanel.html';

    // サイドパネルのホームに戻る
    chrome.sidePanel.setOptions({
      path: homePath
    }).then(() => {
      console.log('Successfully navigated to sidepanel home');

      // 現在の履歴状態を取得
      chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
        let history = result.sidePanelHistory || [];
        let currentIndex = result.sidePanelCurrentIndex ?? -1;

        console.log('Current history before home navigation:', {
          historyLength: history.length,
          currentIndex: currentIndex,
          history: history.length > 0 ? history.map(u => u.substring(0, 30) + '...') : []
        });

        // 履歴が空の場合は初期化する
        if (history.length === 0) {
          history = [homePath];
          currentIndex = 0;
          console.log('Home: Initialized empty history');
        } else {
          // 通常のナビゲーション
          // 履歴の途中でナビゲートしている場合は履歴を切り捨てる
          if (currentIndex < history.length - 1) {
            history = history.slice(0, currentIndex + 1);
            console.log('Home: Truncated forward history from', history.length, 'to', currentIndex + 1);
          }

          // 履歴の最後のエントリがすでにホームページかどうかを確認
          if (history[history.length - 1] !== homePath) {
            // ホームページを履歴の末尾に追加
            currentIndex++;
            history.push(homePath);
            console.log('Home: Added home page to history at index', currentIndex);
          } else {
            console.log('Home: Last entry is already the home page, not adding duplicate');
          }
        }

        // 履歴を更新
        chrome.storage.local.set({
          sidePanelHistory: history,
          sidePanelCurrentIndex: currentIndex
        }, () => {
          console.log('Updated history state for home navigation:', {
            historyLength: history.length,
            currentIndex: currentIndex,
            history: history.map(u => u.substring(0, 30) + '...'),
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1
          });

          // コンテンツスクリプトにナビゲーション状態の更新を通知
          if (sender.tab && sender.tab.id) {
            try {
              chrome.tabs.sendMessage(sender.tab.id, {
                action: 'updateNavigationState',
                canGoBack: currentIndex > 0,
                canGoForward: currentIndex < history.length - 1,
                url: homePath,
                historyLength: history.length,
                currentIndex: currentIndex
              });
            } catch (error) {
              console.error('Error sending message to tab:', error);
            }
          }

          sendResponse({
            success: true,
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1
          });
        });
      });
    }).catch(error => {
      console.error('Error navigating to sidepanel home:', error);
      sendResponse({ success: false, error: error.message });
    });
    return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
  }

  if (request.action === 'navigateBack' || request.action === 'navigateForward') {
    // 履歴状態を取得
    chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
      if (!result.sidePanelHistory || result.sidePanelCurrentIndex === undefined) {
        console.error('No history state found for navigation');
        sendResponse({ success: false, error: 'No history state found' });
        return;
      }

      const history = result.sidePanelHistory;
      let currentIndex = result.sidePanelCurrentIndex;

      console.log('Current navigation state before operation:', {
        action: request.action,
        historyLength: history.length,
        currentIndex: currentIndex,
        canGoBack: currentIndex > 0,
        canGoForward: currentIndex < history.length - 1,
        history: history.map(u => u.substring(0, 30) + '...')
      });

      // ナビゲーション方向に応じてインデックスを更新
      if (request.action === 'navigateBack' && currentIndex > 0) {
        currentIndex--;
      } else if (request.action === 'navigateForward' && currentIndex < history.length - 1) {
        currentIndex++;
      } else {
        console.log('Cannot navigate in requested direction');
        sendResponse({
          success: false,
          error: 'Cannot navigate in requested direction',
          canGoBack: currentIndex > 0,
          canGoForward: currentIndex < history.length - 1,
          currentIndex: currentIndex,
          historyLength: history.length
        });
        return;
      }

      const targetUrl = history[currentIndex];
      console.log(`Navigating ${request.action === 'navigateBack' ? 'back' : 'forward'} to:`, targetUrl, 'Index:', currentIndex);

      // ストレージの現在のインデックスを更新
      chrome.storage.local.set({ sidePanelCurrentIndex: currentIndex }, () => {
        // サイドパネルのURLを更新
        chrome.sidePanel.setOptions({
          path: targetUrl
        }).then(() => {
          console.log('Successfully navigated to:', targetUrl);
          console.log('Updated navigation state:', {
            historyLength: history.length,
            currentIndex: currentIndex,
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1
          });

          // コンテンツスクリプトにナビゲーション状態の更新を通知
          if (sender.tab && sender.tab.id) {
            try {
              chrome.tabs.sendMessage(sender.tab.id, {
                action: 'updateNavigationState',
                canGoBack: currentIndex > 0,
                canGoForward: currentIndex < history.length - 1,
                url: targetUrl,
                historyLength: history.length,
                currentIndex: currentIndex
              });
            } catch (err) {
              console.log('Error sending message to tab:', err);
            }
          }

          sendResponse({
            success: true,
            currentIndex: currentIndex,
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1,
            url: targetUrl,
            historyLength: history.length
          });
        }).catch(error => {
          console.error('Error navigating:', error);
          sendResponse({ success: false, error: error.message });
        });
      });
    });

    return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
  }

  // ナビゲーション状態取得リクエストを処理
  if (request.action === 'getNavigationState') {
    // 履歴状態を取得
    chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
      if (!result.sidePanelHistory || result.sidePanelCurrentIndex === undefined) {
        console.log('No history state found for navigation status check, initializing empty state');
        // 履歴を初期化
        const initialHistory = ['src/sidepanel.html'];
        const initialIndex = 0;

        chrome.storage.local.set({
          sidePanelHistory: initialHistory,
          sidePanelCurrentIndex: initialIndex
        }, () => {
          sendResponse({
            success: true,
            canGoBack: false,
            canGoForward: false,
            initialized: true,
            historyLength: 1,
            currentIndex: 0
          });
        });
        return;
      }

      const history = result.sidePanelHistory;
      const currentIndex = result.sidePanelCurrentIndex;
      const url = request.url || (history[currentIndex] || '');
      const canGoBack = currentIndex > 0;
      const canGoForward = currentIndex < history.length - 1;

      console.log('Navigation state requested:', {
        historyLength: history.length,
        currentIndex: currentIndex,
        canGoBack: canGoBack,
        canGoForward: canGoForward,
        history: history.map(u => u.substring(0, 30) + '...')
      });

      // コンテンツスクリプトにナビゲーション状態の更新を通知
      if (sender.tab && sender.tab.id) {
        try {
          chrome.tabs.sendMessage(sender.tab.id, {
            action: 'updateNavigationState',
            canGoBack: canGoBack,
            canGoForward: canGoForward,
            url: url,
            historyLength: history.length,
            currentIndex: currentIndex
          }).catch(error => {
            console.log('Failed to send updateNavigationState message:', error);
          });
        } catch (err) {
          console.error('Error sending message to tab:', err);
        }
      }

      sendResponse({
        success: true,
        currentIndex: currentIndex,
        canGoBack: canGoBack,
        canGoForward: canGoForward,
        url: url,
        historyLength: history.length
      });
    });

    return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
  }

  // サイドパネル内部リンクのクリックを処理して履歴に記録
  if (request.action === 'recordAndNavigate') {
    const url = request.url;
    console.log('Recording and navigating to URL in side panel:', url);

    // 現在の履歴状態を取得
    chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
      let history = result.sidePanelHistory || [];
      let currentIndex = result.sidePanelCurrentIndex ?? -1;

      // デバッグ用に現在の状態を記録
      console.log('Before update - History state:', {
        historyLength: history.length,
        currentIndex: currentIndex,
        history: history.length > 0 ? history.map(u => u.substring(0, 30) + '...') : []
      });

      // 初期状態の処理
      if (history.length === 0) {
        // 履歴が空の場合、まずホームページのレコードを追加
        history.push('src/sidepanel.html');
        currentIndex = 0;
        console.log('Initialized empty history with homepage');
      }

      // 新しいインデックス位置を計算
      if (currentIndex < history.length - 1) {
        // 履歴の途中でナビゲートしている場合は履歴を切り捨てる
        currentIndex++;
        console.log(`Navigating from middle of history: Increasing currentIndex to ${currentIndex} and truncating`);
        history = history.slice(0, currentIndex);
      } else {
        // 通常通り履歴の末尾に追加
        currentIndex++;
        console.log(`Adding to end of history: new currentIndex = ${currentIndex}`);
      }

      // 新しいURLを履歴に追加
      history.push(url);

      console.log('Updated history state:', {
        historyLength: history.length,
        currentIndex: currentIndex,
        history: history.map(u => u.substring(0, 30) + '...') // ログにはURLの先頭30文字のみ表示
      });

      // ストレージの履歴状態を更新
      chrome.storage.local.set({
        sidePanelHistory: history,
        sidePanelCurrentIndex: currentIndex
      }, () => {
        // ストレージの状態を再取得して正しく更新されたか確認
        chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (verifyResult) => {
          console.log('Verified storage update:', {
            historyLength: verifyResult.sidePanelHistory.length,
            currentIndex: verifyResult.sidePanelCurrentIndex,
            history: verifyResult.sidePanelHistory.map(u => u.substring(0, 30) + '...')
          });

          // Chrome サイドパネル API を使用して URL を更新
          chrome.sidePanel.setOptions({
            path: url
          }).then(() => {
            console.log('Successfully navigated to intercepted link:', url);
            console.log('Current history after navigation:', {
              historyLength: history.length,
              currentIndex: currentIndex,
              canGoBack: currentIndex > 0,
              canGoForward: currentIndex < history.length - 1
            });

            // コンテンツスクリプトにナビゲーション状態の更新を通知
            if (sender.tab && sender.tab.id) {
              try {
                chrome.tabs.sendMessage(sender.tab.id, {
                  action: 'updateNavigationState',
                  canGoBack: currentIndex > 0,
                  canGoForward: currentIndex < history.length - 1,
                  url: url,
                  historyLength: history.length,
                  currentIndex: currentIndex
                });
              } catch (error) {
                console.error('Error sending message to tab:', error);
              }
            }

            sendResponse({
              success: true,
              currentIndex: currentIndex,
              canGoBack: currentIndex > 0,
              canGoForward: currentIndex < history.length - 1,
              historyLength: history.length
            });
          }).catch(error => {
            console.error('Error navigating to intercepted link:', error);
            sendResponse({ success: false, error: error.message });
          });
        });
      });
    });

    return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
  }

  // サイドパネルでURLを開くリクエストを処理
  if (request.action === 'openUrlInSidePanel') {
    const url = request.url;
    console.log('Opening URL in side panel:', url);

    // 履歴を更新する必要があるか確認
    if (request.updateHistory !== false) {
      // 現在の履歴状態を取得
      chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
        let history = result.sidePanelHistory || [];
        let currentIndex = result.sidePanelCurrentIndex ?? -1;

        // デバッグ用に現在の状態を記録
        console.log('Before update (direct URL) - History state:', {
          historyLength: history.length,
          currentIndex: currentIndex,
          history: history.length > 0 ? history.map(u => u.substring(0, 30) + '...') : []
        });

        // 初期状態の処理
        if (history.length === 0) {
          // 履歴が空の場合、ホームページを最初のエントリとして追加
          history.push('src/sidepanel.html');
          currentIndex = 0;
          console.log('Direct URL: Initialized empty history with homepage');
        }

        // 新しいインデックス位置を計算
        if (currentIndex < history.length - 1) {
          // 履歴の途中でナビゲートしている場合は履歴を切り捨てる
          currentIndex++;
          console.log(`Direct URL: Navigating from middle of history: Increasing currentIndex to ${currentIndex} and truncating`);
          history = history.slice(0, currentIndex);
        } else {
          // 通常通り履歴の末尾に追加
          currentIndex++;
          console.log(`Direct URL: Adding to end of history: new currentIndex = ${currentIndex}`);
        }

        // 新しいURLを履歴に追加
        history.push(url);

        console.log('Updated history state for direct URL open:', {
          historyLength: history.length,
          currentIndex: currentIndex,
          history: history.map(u => u.substring(0, 30) + '...') // ログにはURLの先頭30文字のみ表示
        });

        // ストレージの履歴状態を更新
        chrome.storage.local.set({
          sidePanelHistory: history,
          sidePanelCurrentIndex: currentIndex
        }, () => {
          // ストレージの状態を再取得して正しく更新されたか確認
          chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (verifyResult) => {
            console.log('Verified direct URL storage update:', {
              historyLength: verifyResult.sidePanelHistory.length,
              currentIndex: verifyResult.sidePanelCurrentIndex,
              history: verifyResult.sidePanelHistory.map(u => u.substring(0, 30) + '...')
            });

            // Chrome サイドパネル API を使用して URL を更新
            navigateToUrl(url, sender, sendResponse, request.isNavigating);
          });
        });
      });
    } else {
      // 履歴を更新せず直接ナビゲート
      navigateToUrl(url, sender, sendResponse, request.isNavigating);
    }

    return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
  }

  // ヘルパー関数: Chrome サイドパネル API を使用して URL にナビゲート
  function navigateToUrl(url, sender, sendResponse, isNavigating = false) {
    console.log('Navigating to URL in side panel:', url, 'Is navigating:', isNavigating);

    // 現在のタブにメッセージを送信し、サイドパネルでページを開こうとしていることを通知
    if (!isNavigating) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs.length > 0) {
          try {
            // Add check for tab existence and catch the error
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'sidepanelNavigation',
              isSidePanel: true,
              url: url,
              phase: 'before_navigation'
            }, (response) => {
              // Handle potential errors with chrome.runtime.lastError
              if (chrome.runtime.lastError) {
                console.log('Message sending failed (expected): ', chrome.runtime.lastError.message);
                // We can still proceed as this error is often expected
              } else {
                console.log('サイドパネルプリロードマーク送信成功:', response);
              }
            });
          } catch (e) {
            console.error('サイドパネルプリロードマーク送信失敗:', e);
            // Continue with navigation even if message fails
          }
        }
      });
    }

    // サイドパネルのホームページでなければ URL に sidepanel_view マークが含まれていることを確認
    if (!url.includes('sidepanel.html') && !url.includes('sidepanel_view=')) {
      url = url + (url.includes('?') ? '&' : '?') + 'sidepanel_view=true';
      console.log('Added sidepanel_view parameter to URL:', url);
    }

    // まず Chrome ストレージに状態を保存
    chrome.storage.session.set({
      'sidepanel_view': true,
      'sidepanel_last_url': url,
      'sidepanel_timestamp': Date.now()
    }, () => {
      console.log('サイドパネルの状態を chrome.storage.session に保存しました');
    });

    chrome.sidePanel.setOptions({
      path: url
    }).then(() => {
      console.log('Successfully opened URL in side panel:', url);

      // ナビゲーションボタン更新のため最新の履歴状態を取得
      chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
        if (result.sidePanelHistory && result.sidePanelCurrentIndex !== undefined) {
          const history = result.sidePanelHistory;
          const currentIndex = result.sidePanelCurrentIndex;

          console.log('Current history state after navigation:', {
            historyLength: history.length,
            currentIndex: currentIndex,
            canGoBack: currentIndex > 0,
            canGoForward: currentIndex < history.length - 1,
            history: history.map(u => u.substring(0, 30) + '...')
          });

          // コンテンツスクリプトにナビゲーション状態の更新を通知 - エラーハンドリングを追加
          if (sender && sender.tab && sender.tab.id) {
            try {
              chrome.tabs.sendMessage(sender.tab.id, {
                action: 'updateNavigationState',
                canGoBack: currentIndex > 0,
                canGoForward: currentIndex < history.length - 1
              }, (response) => {
                // Handle potential errors with chrome.runtime.lastError
                if (chrome.runtime.lastError) {
                  console.log('Navigation state update failed (expected): ', chrome.runtime.lastError.message);
                  // This is often expected, as content scripts may not be ready
                }
              });
            } catch (e) {
              console.error('Error sending navigation update:', e);
            }
          }

          // ページ読み込み後にサイドパネル状態マークを送信
          setTimeout(() => {
            // 現在サイドパネルで開いているタブを取得
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
              if (tabs && tabs.length > 0) {
                try {
                  // 受信を確実にするため複数回メッセージ送信を試みる - エラーハンドリングを追加
                  for (let i = 0; i < 3; i++) {
                    setTimeout(() => {
                      chrome.tabs.sendMessage(tabs[0].id, {
                        action: 'sidepanelNavigation',
                        isSidePanel: true,
                        url: url,
                        phase: 'after_navigation',
                        attempt: i + 1
                      }, (response) => {
                        // Handle potential errors with chrome.runtime.lastError
                        if (chrome.runtime.lastError) {
                          console.log(`サイドパネルマーク送信失敗 (試行 ${i+1}): `, chrome.runtime.lastError.message);
                        } else {
                          console.log(`サイドパネルマーク送信成功 (試行 ${i+1}):`, response);
                        }
                      });
                    }, i * 1000); // 送信時間を分散
                  }
                } catch (e) {
                  console.error('サイドパネルマーク送信失敗:', e);
                }
              }
            });
          }, 1500); // ページ読み込みを待つため長めの遅延
        }

        if (sendResponse) {
          sendResponse({ success: true });
        }
      });
    }).catch((error) => {
      console.error('Error opening URL in side panel:', error);
      if (sendResponse) {
        sendResponse({ success: false, error: error.toString() });
      }
    });
  }

  switch (request.action) {
    case 'fetchBookmarks':
      chrome.bookmarks.getTree(async (bookmarkTreeNodes) => {
        if (chrome.runtime.lastError) {
          sendResponse({ error: chrome.runtime.lastError.message });
        } else {
          try {
            const folders = await new Promise((resolve) => {
              chrome.bookmarks.getTree((tree) => {
                resolve(tree);
              });
            });

            const processedBookmarks = [];

            function processBookmarkNode(node) {
              if (node.url) {
                processedBookmarks.push(node);
              }
              if (node.children) {
                node.children.forEach(processBookmarkNode);
              }
            }

            folders.forEach(folder => {
              processBookmarkNode(folder);
            });

            sendResponse({
              bookmarks: bookmarkTreeNodes,
              processedBookmarks: processedBookmarks,
              success: true
            });
          } catch (error) {
            sendResponse({ error: error.message });
          }
        }
      });
      return true;

    case 'getDefaultBookmarkId':
      sendResponse({ defaultBookmarkId });
      break;

    case 'setDefaultBookmarkId':
      defaultBookmarkId = request.defaultBookmarkId;
      chrome.storage.local.set({ defaultBookmarkId: defaultBookmarkId }, function () {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ success: true });
        }
      });
      return true;

    case 'openMultipleTabsAndGroup':
      handleOpenMultipleTabsAndGroup(request, sendResponse);
      return true;

    case 'updateFloatingBallSetting':
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          try {
            chrome.tabs.sendMessage(tab.id, {
              action: 'updateFloatingBall',
              enabled: request.enabled
            });
          } catch (error) {
            console.error('Error sending message to tab:', error);
          }
        });
      });
      chrome.storage.sync.set({ enableFloatingBall: request.enabled });
      sendResponse({ success: true });
      return true;

    case 'openSidePanel':
      toggleSidePanel();
      sendResponse({ success: true });
      return true;

    case 'updateSidePanelHistory':
      // サイドパネル内部ナビゲーションからの履歴更新リクエストを処理
      console.log('Handling updateSidePanelHistory:', request.url, 'source:', request.source);

      // 現在の履歴状態を取得
      chrome.storage.local.get(['sidePanelHistory', 'sidePanelCurrentIndex'], (result) => {
        let history = result.sidePanelHistory || [];
        let currentIndex = result.sidePanelCurrentIndex ?? -1;

        // デバッグ用に現在の状態を記録
        console.log('Before in-page navigation update - History state:', {
          historyLength: history.length,
          currentIndex: currentIndex,
          history: history.length > 0 ? history.map(u => u.substring(0, 30) + '...') : []
        });

        // 初期状態の処理
        if (history.length === 0) {
          // 履歴が空の場合、ホームページを最初のエントリとして追加
          history.push('src/sidepanel.html');
          currentIndex = 0;
        }

        // 新しいインデックス位置を計算
        if (currentIndex < history.length - 1) {
          // 履歴の途中でナビゲートしている場合は履歴を切り捨てる
          currentIndex++;
          history = history.slice(0, currentIndex);
        } else {
          // 通常通り履歴の末尾に追加
          currentIndex++;
        }

        // 新しいURLを履歴に追加
        history.push(request.url);

        // 前後へのナビゲート可否を計算
        const canGoBack = currentIndex > 0;
        const canGoForward = currentIndex < history.length - 1;

        console.log('Updated history state for in-page navigation:', {
          historyLength: history.length,
          currentIndex: currentIndex,
          canGoBack: canGoBack,
          canGoForward: canGoForward,
          history: history.map(u => u.substring(0, 30) + '...')
        });

        // ストレージの履歴状態を更新
        chrome.storage.local.set({
          sidePanelHistory: history,
          sidePanelCurrentIndex: currentIndex
        }, () => {
          // すべてのタブではなく現在のアクティブタブにのみ更新メッセージを送信
          chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs && tabs.length > 0) {
              // try-catch ではなく sendMessage のコールバックでエラーを処理
              chrome.tabs.sendMessage(
                tabs[0].id,
                {
                  action: 'updateNavigationState',
                  canGoBack: canGoBack,
                  canGoForward: canGoForward,
                  url: request.url,
                  historyLength: history.length,
                  currentIndex: currentIndex
                },
                (response) => {
                  if (chrome.runtime.lastError) {
                    // エラーを記録するが例外はスローしない
                    console.log('Message delivery failed (expected for new tabs):', chrome.runtime.lastError.message);
                  } else if (response) {
                    console.log('Navigation state update delivered successfully');
                  }
                }
              );
            }
          });

          if (sendResponse) {
            sendResponse({
              success: true,
              canGoBack: canGoBack,
              canGoForward: canGoForward
            });
          }
        });
      });
      return true;

    case 'reloadExtension':
      chrome.runtime.reload();
      return true;

    case 'openInSidePanel':
      if (openingTabs.has(request.url)) {
        console.log('URL is already being opened:', request.url);
        sendResponse({ success: false, error: 'URL is already being opened' });
        return true;
      }

      // 開いている最中のセットに追加
      openingTabs.add(request.url);

      chrome.tabs.create({
        url: request.url,
        active: true
      }, (tab) => {
        if (chrome.runtime.lastError) {
          console.error('Failed to create tab:', chrome.runtime.lastError);
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        } else {
          console.log('Successfully created new tab:', tab);
          sendResponse({ success: true, tabId: tab.id });
        }

        // URLの遅延削除を設定
        setTimeout(() => {
          openingTabs.delete(request.url);
        }, DEBOUNCE_TIME);
      });
      return true;

    case 'updateBookmarkDisplay':
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          try {
            chrome.tabs.sendMessage(tab.id, {
              action: 'updateBookmarkDisplay',
              folderId: request.folderId
            });
          } catch (error) {
            console.error('Error sending message to tab:', error);
          }
        });
      });
      sendResponse({ success: true });
      return true;

    case 'getBookmarkFolder':
      chrome.bookmarks.get(request.folderId, (folder) => {
        if (chrome.runtime.lastError) {
          sendResponse({
            success: false,
            error: chrome.runtime.lastError.message
          });
          return;
        }

        // フォルダの場合、その子項目を取得
        if (!folder[0].url) {
          chrome.bookmarks.getChildren(request.folderId, (children) => {
            if (chrome.runtime.lastError) {
              sendResponse({
                success: true,
                folder: folder[0],
                error: chrome.runtime.lastError.message
              });
            } else {
              sendResponse({
                success: true,
                folder: folder[0],
                children: children
              });
            }
          });
          return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする
        } else {
          // ブックマークの場合、そのまま返す
          sendResponse({
            success: true,
            folder: folder[0]
          });
        }
      });
      return true; // 非同期レスポンスのためメッセージチャンネルを開いたままにする

    case 'checkSidePanelStatus':
      sendResponse({ isOpen: sidePanelState.isOpen });
      return true;

    default:
      sendResponse({ success: false, error: 'Unknown action' });
      return false;
  }
});

function handleOpenMultipleTabsAndGroup(request, sendResponse) {
  const { urls, groupName } = request;
  const tabIds = [];

  const createTabPromises = urls.map(url => {
    return new Promise((resolve) => {
      chrome.tabs.create({ url: url, active: false }, function (tab) {
        if (!chrome.runtime.lastError) {
          tabIds.push(tab.id);
        }
        resolve();
      });
    });
  });

  Promise.all(createTabPromises).then(() => {
    if (tabIds.length > 1) {
      chrome.tabs.group({ tabIds: tabIds }, function (groupId) {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
          return;
        }
        if (chrome.tabGroups) {
          chrome.tabGroups.update(groupId, {
            title: groupName,
            color: 'cyan'
          }, function () {
            if (chrome.runtime.lastError) {
              sendResponse({ success: true, warning: chrome.runtime.lastError.message });
            } else {
              sendResponse({ success: true });
            }
          });
        } else {
          sendResponse({ success: true, warning: 'tabGroups API は利用不可のため、グループ名と色を設定できません' });
        }
      });
    } else {
      sendResponse({ success: true, message: 'URL の数が 1 以下のため、タブをそのまま開きタブグループは作成しません' });
    }
  });
}

// サイドパネルの開閉時に状態を更新
let sidePanelState = { isOpen: false };

// サイドパネルを開くコードを修正
function toggleSidePanel() {
  // 現在のタブを取得
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || tabs.length === 0) {
      console.error("No active tabs found");
      return;
    }

    const tabId = tabs[0].id;

    // サイドパネルがすでに開いている場合は閉じる
    if (sidePanelState.isOpen) {
      chrome.sidePanel.setOptions({
        enabled: false
      });
      sidePanelState.isOpen = false;
      console.log("Side panel closed");
      return;
    }

    // サイドパネルを開こうとする
    chrome.sidePanel.setOptions({
      enabled: true,
      path: 'src/sidepanel.html'
    });

    // サイドパネルを開く
    chrome.sidePanel.open({
      tabId: tabId
    }).then(() => {
      console.log("Side panel opened successfully");
      sidePanelState.isOpen = true;

      // 異なるページ間で共有できるようサイドパネルの状態をストレージに保存
      chrome.storage.session.set({ 'sidepanel_active': true }, () => {
        if (chrome.runtime.lastError) {
          console.error('サイドパネルの状態保存エラー:', chrome.runtime.lastError);
        } else {
          console.log('サイドパネルの状態を session storage に保存しました');
        }
      });

      // サイドパネルの読み込み完了を待ってからメッセージを送信するための遅延を設定
      setTimeout(() => {
        try {
          chrome.tabs.sendMessage(tabId, {
            action: 'sidepanelNavigation',
            isSidePanel: true
          }, (response) => {
            // Handle potential errors with chrome.runtime.lastError
            if (chrome.runtime.lastError) {
              console.log('サイドパネル開封マーク送信失敗 (expected):', chrome.runtime.lastError.message);
              // This error is expected if content script is not ready, we can ignore it
            } else {
              console.log('サイドパネル開封マーク送信成功:', response);
            }
          });
        } catch (e) {
          console.error('サイドパネル開封マーク送信失敗:', e);
          // Continue even if message fails - this doesn't affect functionality
        }
      }, 1000);
    }).catch((error) => {
      console.error("Failed to open side panel:", error);
    });
  });
}

// コマンドリスナーをトグル機能を使用するよう修正
chrome.commands.onCommand.addListener((command) => {
  console.log(`Command received: ${command}`);

  if (command === "open_side_panel") {
    console.log("Toggling side panel with shortcut");
    toggleSidePanel();
  }
});

// 拡張機能アイコンクリックイベントのハンドラーを追加
chrome.action.onClicked.addListener((tab) => {
  console.log("Extension icon clicked");
  // 拡張機能アイコンをクリックしたときにサイドパネルをトグル
  toggleSidePanel();
});

// background.js の先頭にこれらの変数を追加
let lastOpenedUrl = '';
let lastOpenTime = 0;
