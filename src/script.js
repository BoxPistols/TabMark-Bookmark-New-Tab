});

  // マウスがブックマークリストに入ったとき、スクロール可能であればスクロール中クラスを追加
  bookmarksList.addEventListener('mouseenter', () => {
    if (bookmarksList.scrollHeight > bookmarksList.clientHeight) {
      bookmarksList.classList.add('scrolling');

      // マウスが離れたとき、スクロール中でなければスクロール中クラスを削除
      const handleMouseLeave = () => {
        if (!isScrolling) {
          bookmarksList.classList.remove('scrolling');
        }
        bookmarksList.removeEventListener('mouseleave', handleMouseLeave);
      };

      bookmarksList.addEventListener('mouseleave', handleMouseLeave);
    }
  });

  // 初期チェックおよびウィンドウサイズ変更時に再チェック
  checkScrollable();
  window.addEventListener('resize', _.debounce(checkScrollable, 200));

  // ブックマークリストの内容が変化したとき再チェック
  const observer = new MutationObserver(_.debounce(checkScrollable, 200));
  observer.observe(bookmarksList, { childList: true, subtree: true });

  // インジケーターをクリックして次の画面へスクロール
  scrollIndicator.addEventListener('click', () => {
    const currentScroll = bookmarksList.scrollTop;
    const nextScroll = currentScroll + bookmarksList.clientHeight * 0.8;
    bookmarksList.scrollTo({
      top: nextScroll,
      behavior: 'smooth'
    });

    // クリック時にスクロール中クラスを追加
    bookmarksList.classList.add('scrolling');
    isScrolling = true;

    // 以前のタイマーをクリア
    clearTimeout(scrollTimeout);

    // 新しいタイマーを設定
    scrollTimeout = setTimeout(() => {
      isScrolling = false;
      bookmarksList.classList.remove('scrolling');
    }, 1500);
  });

  // タッチイベントを監視し、タッチデバイスをサポート
  bookmarksList.addEventListener('touchstart', () => {
    bookmarksList.classList.add('scrolling');
    isScrolling = true;

    // 以前のタイマーをクリア
    clearTimeout(scrollTimeout);
  });

  bookmarksList.addEventListener('touchend', () => {
    // 新しいタイマーを設定し、タッチ終了後1.5秒でスクロール中クラスを削除
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      isScrolling = false;
      bookmarksList.classList.remove('scrolling');
    }, 1500);
  });

  // 初期チェックおよびウィンドウサイズ変更時に再チェック
}

// DOMContentLoadedイベント内で呼び出す
document.addEventListener('DOMContentLoaded', function() {
  // 仮想スクロールを初期化
  initVirtualScroll();

  // スクロールインジケーターを初期化
  initScrollIndicator();

  // その他の初期化コード...
  startPeriodicSync();
});
