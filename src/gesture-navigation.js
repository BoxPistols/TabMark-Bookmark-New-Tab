// プラットフォーム検出
const isWindows = navigator.platform.includes('Win');
const isMac = navigator.platform.includes('Mac');

// ナビゲーション制御変数
let isNavigating = false;
let lastNavigationTime = 0;
const NAVIGATION_COOLDOWN = 350;
const NAVIGATION_LOCK_TIME = 500; // ロック時間を短縮
let isTwoFingerSwipe = false;
let touchStartX = 0;
let touchStartY = 0;
let isPointerDown = false;
let hasNavigated = false; // フラグを追加し、1回のスワイプで複数回のナビゲーションが発生しないように防止

// ナビゲーション関数
function navigateToParent(currentFolderId, updateDisplay) {
  const now = Date.now();

  // ナビゲーション状態のみチェック、時間ロックチェックを削除
  if (isNavigating) {
    console.log('[Navigation] Skipped - navigation in progress');
    return;
  }

  isNavigating = true;
  lastNavigationTime = now;

  chrome.bookmarks.get(currentFolderId, function(nodes) {
    if (chrome.runtime.lastError) {
      console.error('[Navigation] Error:', chrome.runtime.lastError);
      isNavigating = false;
      return;
    }

    if (nodes && nodes[0] && nodes[0].parentId) {
      const parentId = nodes[0].parentId;
      console.log('[Navigation] Navigating to parent folder:', parentId);

      if (parentId === "0") {
        updateDisplay("1").finally(() => {
          setTimeout(() => {
            isNavigating = false;
            // すべてのナビゲーションフラグをリセット
            resetNavigationFlags();
          }, NAVIGATION_COOLDOWN);
        });
      } else {
        updateDisplay(parentId).finally(() => {
          setTimeout(() => {
            isNavigating = false;
            // すべてのナビゲーションフラグをリセット
            resetNavigationFlags();
          }, NAVIGATION_COOLDOWN);
        });
      }
    } else {
      console.log('[Navigation] Failed to get parent folder info');
      isNavigating = false;
    }
  });
}

// ナビゲーションフラグをリセットする関数を追加
function resetNavigationFlags() {
  isNavigating = false;
  hasNavigated = false; // 外部からこの変数にアクセスする必要がある場合は、グローバル変数として宣言する必要があります
}

// Mac トラックパッド 2本指スワイプ処理
function initTouchGestures(navigateToParent) {
  const minSwipeDistance = 250; // 最小スワイプ距離を大幅に増加
  let swipeStartTime = 0;

  document.addEventListener('touchstart', function(e) {
    if (e.touches.length === 2) {
      isTwoFingerSwipe = true;
      touchStartX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      touchStartY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      swipeStartTime = Date.now();
      hasNavigated = false; // タッチ開始時にフラグをリセット

      document.body.style.transition = 'transform 0.2s';
    }
  });

  document.addEventListener('touchmove', function(e) {
    if (!isTwoFingerSwipe) return;
    e.preventDefault();

    const currentX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const deltaX = currentX - touchStartX;

    // 追従感をさらに低下
    if (deltaX > 0) {
      const transform = Math.min(deltaX / 6, 150); // 移動比率を大幅低下、最大移動量を増加
      document.body.style.transform = `translateX(${transform}px)`;
    }
  }, { passive: false });

  document.addEventListener('touchend', function(e) {
    if (!isTwoFingerSwipe) return;

    const touchEndX = (e.changedTouches[0].clientX + (e.changedTouches[1]?.clientX || e.changedTouches[0].clientX)) / 2;
    const touchEndY = (e.changedTouches[0].clientY + (e.changedTouches[1]?.clientY || e.changedTouches[0].clientY)) / 2;

    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;
    const swipeTime = Date.now() - swipeStartTime;

    document.body.style.transition = 'transform 0.3s';
    document.body.style.transform = '';

    if (Math.abs(deltaX) > Math.abs(deltaY) &&
        deltaX > minSwipeDistance &&
        Math.abs(deltaY) < minSwipeDistance / 4 && // 垂直方向の許容範囲をさらに低下
        swipeTime > 150 && swipeTime < 1000) { // 時間ウィンドウを拡大

      const currentFolderId = document.getElementById('bookmarks-list').dataset.parentId;
      if (currentFolderId && currentFolderId !== '1' && !hasNavigated) {
        navigateToParent(currentFolderId);
        hasNavigated = true;
      }
    }

    isTwoFingerSwipe = false;
  });
}

// スクロールホイール処理関数を最適化
function createWheelHandler(navigateToParent) {
  let accumulatedDeltaX = 0;
  let lastWheelTime = 0;

  return _.throttle(function(e) {
    const currentTime = Date.now();

    if (currentTime - lastNavigationTime < NAVIGATION_COOLDOWN) {
      return;
    }

    const SCROLL_THRESHOLD = isWindows ? 30 : 60; // スクロール閾値をさらに増加
    const MIN_DELTA_Y = isWindows ? 20 : 45;
    const HORIZONTAL_RATIO = isWindows ? 1.8 : 2.0; // 水平比率要件を大幅に増加

    accumulatedDeltaX += e.deltaX;

    if (currentTime - lastWheelTime > 400) { // リセット時間ウィンドウを増加
      accumulatedDeltaX = e.deltaX;
    }
    lastWheelTime = currentTime;

    if (Math.abs(accumulatedDeltaX) > SCROLL_THRESHOLD &&
        Math.abs(e.deltaX) > Math.abs(e.deltaY) * HORIZONTAL_RATIO &&
        Math.abs(e.deltaY) < MIN_DELTA_Y &&
        e.deltaX < 0 &&
        e.deltaMode === 0) {

      if (isWindows && e.deltaMode !== 0) return;

      const currentFolderId = document.getElementById('bookmarks-list').dataset.parentId;
      if (currentFolderId && currentFolderId !== '1') {
        navigateToParent(currentFolderId);
        accumulatedDeltaX = 0;
      }
    }
  }, 200, { // スロットル時間をさらに増加
    trailing: false,
    leading: true
  });
}

// Windows タッチパッドサポート
function initWindowsTouchpad(navigateToParent) {
  document.addEventListener('pointerdown', function(e) {
    if (e.pointerType === 'touch') {
      isPointerDown = true;
      touchStartX = e.clientX;
      touchStartY = e.clientY;
    }
  });

  document.addEventListener('pointermove', function(e) {
    if (!isPointerDown || e.pointerType !== 'touch') return;

    const deltaX = e.clientX - touchStartX;
    const deltaY = e.clientY - touchStartY;
    const MIN_SWIPE_DISTANCE = 220; // 最小スワイプ距離を大幅に増加

    if (Math.abs(deltaX) > MIN_SWIPE_DISTANCE &&
        Math.abs(deltaX) > Math.abs(deltaY) * 2.0 && // 比率要件を大幅に増加
        deltaX < 0) {
      const currentFolderId = document.getElementById('bookmarks-list').dataset.parentId;
      if (currentFolderId && currentFolderId !== '1') {
        navigateToParent(currentFolderId);
      }
      isPointerDown = false;
    }
  });

  document.addEventListener('pointerup', () => isPointerDown = false);
  document.addEventListener('pointercancel', () => isPointerDown = false);
}

// 初期化関数を修正し、updateDisplay パラメータを受け取る
function initGestureNavigation(updateDisplay) {
  // updateDisplay をバインドしたナビゲーション関数を作成
  const boundNavigateToParent = (folderId) => navigateToParent(folderId, updateDisplay);

  // ナビゲーション関数を渡してタッチパッドジェスチャーを初期化
  initTouchGestures(boundNavigateToParent);

  // 新しい処理関数を使用してホイールイベントを初期化
  const boundWheelHandler = createWheelHandler(boundNavigateToParent);
  document.addEventListener('wheel', boundWheelHandler, { passive: true });

  // Windows の場合、Windows タッチパッドサポートを初期化
  if (isWindows) {
    initWindowsTouchpad(boundNavigateToParent);
  }
}

export {
  initGestureNavigation
};
