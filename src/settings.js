// 必要な依存関係をインポート
import { ICONS } from './icons.js';

// chrome.storage.sync に保存する全設定の既定値
// リセット時は set(SETTINGS_DEFAULTS) を使う（sync には非設定キーもあるため clear() は禁止）
const SETTINGS_DEFAULTS = {
  enableFloatingBall: true,
  enableQuickLinks: true,
  openInNewTab: true,
  sidepanelOpenInNewTab: true,
  sidepanelOpenInSidepanel: false,
  enableWheelSwitching: false,
  bookmarkWidth: 190,
  bookmarkCardHeight: 48,
  bookmarkContainerWidth: 85,
  showSearchBox: false,
  showWelcomeMessage: true,
  showFooter: true,
  showHistoryLink: true,
  showDownloadsLink: true,
  showPasswordsLink: true,
  showExtensionsLink: true,
  showHistorySuggestions: true,
  showBookmarkSuggestions: true,
  openSearchInNewTab: true,
};

// 設定マネージャークラス
class SettingsManager {
  constructor() {
    this.settingsModal = document.getElementById('settings-modal');
    this.settingsSidebar = document.getElementById('settings-sidebar');
    this.settingsOverlay = document.getElementById('settings-overlay');
    this.settingsIcon = document.querySelector('.settings-icon a');
    this.closeButton = document.querySelector('.settings-sidebar-close');
    this.tabButtons = document.querySelectorAll('.settings-tab-button');
    this.tabContents = document.querySelectorAll('.settings-tab-content');
    this.bgOptions = document.querySelectorAll('.settings-bg-option');
    this.enableFloatingBallCheckbox = document.getElementById('enable-floating-ball');
    this.enableQuickLinksCheckbox = document.getElementById('enable-quick-links');
    this.openInNewTabCheckbox = document.getElementById('open-in-new-tab');

    // サイドパネルモードでのリンク開き方設定要素はすべてのページに存在しない場合がある
    // 要素が存在しないときにエラーが発生しないよう安全チェックを追加
    const sidepanelOpenInNewTab = document.getElementById('sidepanel-open-in-new-tab');
    const sidepanelOpenInSidepanel = document.getElementById('sidepanel-open-in-sidepanel');

    this.sidepanelOpenInNewTabCheckbox = sidepanelOpenInNewTab;
    this.sidepanelOpenInSidepanelCheckbox = sidepanelOpenInSidepanel;

    this.widthSettings = document.getElementById('floating-width-settings');
    this.widthSlider = document.getElementById('width-slider');
    this.widthValue = document.getElementById('width-value');
    this.widthPreviewCount = document.getElementById('width-preview-count');
    this.settingsModalContent = document.querySelector('.settings-modal-content');
    this.showHistorySuggestionsCheckbox = document.getElementById('show-history-suggestions');
    this.showBookmarkSuggestionsCheckbox = document.getElementById('show-bookmark-suggestions');
    this.enableWheelSwitchingCheckbox = document.getElementById('enable-wheel-switching');
    this.openSearchInNewTabCheckbox = document.getElementById('open-search-in-new-tab');
    this.init();
  }

  init() {
    this.loadSavedSettings();
    this.initEventListeners();
    this.initTheme();

    // 関連要素が存在する場合のみ各初期化メソッドを呼び出す
    if (this.enableQuickLinksCheckbox) {
      this.initQuickLinksSettings();
    }

    if (this.enableFloatingBallCheckbox) {
      this.initFloatingBallSettings();
    }

    if (this.openInNewTabCheckbox || this.sidepanelOpenInNewTabCheckbox || this.sidepanelOpenInSidepanelCheckbox) {
      this.initLinkOpeningSettings();
    }

    // ブックマーク管理関連要素を確認
    const bookmarkCleanupButton = document.getElementById('open-bookmark-cleanup');
    if (bookmarkCleanupButton) {
      this.initBookmarkManagementTab();
    }

    // 幅設定関連要素を確認
    if (this.widthSlider && this.widthValue) {
      this.initBookmarkWidthSettings();
    }

    // 高さ設定関連要素を確認
    const heightSlider = document.getElementById('height-slider');
    const heightValue = document.getElementById('height-value');
    if (heightSlider && heightValue) {
      this.initCardHeightSettings();
    }

    // コンテナ幅設定関連要素を確認
    const containerWidthSlider = document.getElementById('container-width-slider');
    if (containerWidthSlider) {
      this.initContainerWidthSettings();
    }

    // レイアウト設定関連要素を確認
    const showSearchBoxCheckbox = document.getElementById('show-search-box');
    const showWelcomeMessageCheckbox = document.getElementById('show-welcome-message');
    const showFooterCheckbox = document.getElementById('show-footer');
    if (showSearchBoxCheckbox || showWelcomeMessageCheckbox || showFooterCheckbox) {
      this.initLayoutSettings();
    }

    // 検索サジェスト設定関連要素を確認
    if (this.showHistorySuggestionsCheckbox || this.showBookmarkSuggestionsCheckbox) {
      this.initSearchSuggestionsSettings();
    }

    // スクロール切替設定関連要素を確認
    if (this.enableWheelSwitchingCheckbox) {
      this.initWheelSwitchingTab();
    }

    // ショートカット設定関連要素を確認
    const configureShortcuts = document.getElementById('configure-shortcuts');
    if (configureShortcuts) {
      this.initShortcutsSettings();
    }

    // 設定検索（sidepanel.html には無いので要素ガード）
    if (document.getElementById('settings-search-input')) {
      this.initSettingsSearch();
    }

    // データ管理（エクスポート/インポート/リセット）
    if (document.getElementById('reset-all-settings')) {
      this.initDataManagement();
    }
  }

  // 設定検索: ラベルテキストで .setting-option / セクション見出しをフィルター
  initSettingsSearch() {
    const input = document.getElementById('settings-search-input');
    const tabContents = document.querySelectorAll('.settings-tab-content');

    const applyFilter = () => {
      const query = input.value.trim().toLowerCase();
      const matchCounts = new Map();

      tabContents.forEach(content => {
        let matches = 0;
        const rows = content.querySelectorAll('.setting-option, .settings-section-title');
        rows.forEach(row => {
          if (!query) {
            row.classList.remove('search-hidden');
            return;
          }
          const hit = row.textContent.toLowerCase().includes(query);
          row.classList.toggle('search-hidden', !hit);
          if (hit && row.classList.contains('setting-option')) matches++;
        });
        // content id "xxx-settings" → data-tab "xxx"
        const tabName = content.id.replace(/-settings$/, '');
        matchCounts.set(tabName, matches);
      });

      // タブボタンの減光と自動切り替え
      this.tabButtons.forEach(btn => {
        const tabName = btn.getAttribute('data-tab');
        const count = matchCounts.get(tabName) ?? 0;
        btn.classList.toggle('no-match', Boolean(query) && count === 0);
      });

      if (query) {
        const activeContent = document.querySelector('.settings-tab-content.active')
          || document.querySelector('.settings-tab-content:not([style*="none"])');
        const activeTab = activeContent ? activeContent.id.replace(/-settings$/, '') : null;
        if (activeTab && (matchCounts.get(activeTab) ?? 0) === 0) {
          const firstMatch = [...matchCounts.entries()].find(([, c]) => c > 0);
          if (firstMatch) this.switchTab(firstMatch[0]);
        }
      }
    };

    input.addEventListener('input', this.debounce(applyFilter, 150));
  }

  // データ管理: リセット / エクスポート / インポート
  initDataManagement() {
    const resetBtn = document.getElementById('reset-all-settings');
    const exportBtn = document.getElementById('export-settings');
    const importFile = document.getElementById('import-settings-file');

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const message = chrome.i18n.getMessage('resetAllConfirmMessage')
          || 'すべての設定を既定値に戻しますか？テーマと壁紙は保持されます。';
        const doReset = () => {
          chrome.storage.sync.set(SETTINGS_DEFAULTS, () => location.reload());
        };
        if (typeof window.showConfirmDialog === 'function') {
          window.showConfirmDialog(message, doReset);
        } else if (confirm(message)) {
          doReset();
        }
      });
    }

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        chrome.storage.sync.get(Object.keys(SETTINGS_DEFAULTS), (settings) => {
          const payload = {
            app: 'TabMark',
            version: chrome.runtime.getManifest().version,
            exportedAt: new Date().toISOString(),
            settings,
          };
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `tabmark-settings-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        });
      });
    }

    if (importFile) {
      importFile.addEventListener('change', async () => {
        const file = importFile.files?.[0];
        importFile.value = ''; // 同一ファイル再選択でも change を発火させる
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const raw = parsed.settings ?? parsed; // ラップ形式と素の形式の両対応
          const filtered = {};
          for (const [key, defaultValue] of Object.entries(SETTINGS_DEFAULTS)) {
            if (key in raw && typeof raw[key] === typeof defaultValue) {
              filtered[key] = raw[key];
            }
          }
          if (Object.keys(filtered).length === 0) throw new Error('no valid keys');
          chrome.storage.sync.set(filtered, () => location.reload());
        } catch (e) {
          alert(chrome.i18n.getMessage('importSettingsError')
            || 'インポート失敗: 設定ファイルが不正です。');
        }
      });
    }
  }

  initEventListeners() {
    // 設定サイドバーを開く
    this.settingsIcon.addEventListener('click', (e) => {
      e.preventDefault();
      this.openSettingsSidebar();
    });

    // 設定サイドバーを閉じる
    if (this.closeButton) {
      this.closeButton.addEventListener('click', () => {
        this.closeSettingsSidebar();

        // サイドバーを閉じるときにウェルカムメッセージを更新
        if (window.WelcomeManager) {
          window.WelcomeManager.updateWelcomeMessage();
        }
      });
    }

    // タブ切り替え（CSS :has() radio + JS 同期）
    document.querySelectorAll('.tab-radio').forEach(radio => {
      radio.addEventListener('change', () => {
        const tabName = radio.id.replace('tab-', '');
        this.tabButtons.forEach(b => b.classList.remove('active'));
        const btn = document.querySelector(`[data-tab="${tabName}"]`);
        if (btn) btn.classList.add('active');
        window.updateUILanguage?.();
        if (window.WelcomeManager) window.WelcomeManager.updateWelcomeMessage();
      });
    });

    // 背景色の選択
    this.bgOptions.forEach(option => {
      option.addEventListener('click', () => this.handleBackgroundChange(option));
    });

    // フローティングボール設定
    if (this.enableFloatingBallCheckbox) {
      this.enableFloatingBallCheckbox.addEventListener('change', () => {
        chrome.storage.sync.set({
          enableFloatingBall: this.enableFloatingBallCheckbox.checked
        });
      });
    }

    // キーボードイベントリスナーを追加し、ESCキーでサイドバーを閉じる
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.settingsSidebar && this.settingsSidebar.classList.contains('open')) {
        this.closeSettingsSidebar();
      }
    });

    // サイドバー外部クリックで閉じる機能を追加
    document.addEventListener('click', (e) => {
      // サイドバーが開いており、クリックがサイドバー内部の要素でない場合
      if (this.settingsSidebar &&
          this.settingsSidebar.classList.contains('open') &&
          !this.settingsSidebar.contains(e.target) &&
          !this.settingsIcon.contains(e.target)) {
        this.closeSettingsSidebar();

        // サイドバーを閉じるときにウェルカムメッセージを更新
        if (window.WelcomeManager) {
          window.WelcomeManager.updateWelcomeMessage();
        }
      }
    });

    // サイドバー内部のクリックイベントがドキュメントにバブリングするのを防ぐ
    this.settingsSidebar.addEventListener('click', (e) => {
      // クリックがリンクの場合はイベントのバブリングを止めない
      if (e.target.tagName === 'A' || e.target.closest('a')) {
        return; // リンクのクリックイベントを正常に伝播させる
      }
      e.stopPropagation();
    });

    // 設定アイコンのクリックイベントがドキュメントにバブリングするのを防ぐ
    this.settingsIcon.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  // 設定サイドバーを開く
  openSettingsSidebar() {
    if (this.settingsSidebar) {
      this.settingsSidebar.classList.add('open');
    }
  }

  // 設定サイドバーを閉じる
  closeSettingsSidebar() {
    if (this.settingsSidebar) {
      this.settingsSidebar.classList.remove('open');
    }
  }

  switchTab(tabName) {
    // CSS :has() 制御用 radio を同期
    const radio = document.getElementById(`tab-${tabName}`);
    if (radio) radio.checked = true;

    // ボタンのアクティブスタイルを同期
    this.tabButtons.forEach(button => button.classList.remove('active'));
    const selectedButton = document.querySelector(`[data-tab="${tabName}"]`);
    if (selectedButton) selectedButton.classList.add('active');

    // UI言語を更新
    window.updateUILanguage?.();

    // ウェルカムメッセージも更新
    if (window.WelcomeManager) {
      window.WelcomeManager.updateWelcomeMessage();
    }
  }

  handleBackgroundChange(option) {
    const bgClass = option.getAttribute('data-bg');

    // すべての背景オプションから active 状態を削除
    this.bgOptions.forEach(opt => opt.classList.remove('active'));

    // 現在のオプションに active 状態を追加
    option.classList.add('active');

    document.documentElement.className = bgClass;
    localStorage.setItem('selectedBackground', bgClass);
    localStorage.setItem('useDefaultBackground', 'true');

    // 壁紙関連の状態をクリア
    this.clearWallpaper();

    // ウェルカムメッセージを更新
    if (window.WelcomeManager) {
      window.WelcomeManager.updateWelcomeMessage();
    }
  }

  clearWallpaper() {
    document.querySelectorAll('.wallpaper-option').forEach(opt => {
      opt.classList.remove('active');
    });

    const mainElement = document.querySelector('main');
    if (mainElement) {
      mainElement.style.backgroundImage = 'none';
      document.body.style.backgroundImage = 'none';
    }
    localStorage.removeItem('originalWallpaper');

    // ウェルカムメッセージの色を更新
    const welcomeElement = document.getElementById('welcome-message');
    if (welcomeElement && window.WelcomeManager) {
      window.WelcomeManager.adjustTextColor(welcomeElement);
    }
  }

  loadSavedSettings() {
    // フローティングボール設定を読み込む
    chrome.storage.sync.get(['enableFloatingBall'], (result) => {
      this.enableFloatingBallCheckbox.checked = result.enableFloatingBall !== false;
    });

    // 背景設定を読み込む
    const savedBg = localStorage.getItem('selectedBackground');
    if (savedBg) {
      document.documentElement.className = savedBg;
      this.bgOptions.forEach(option => {
        if (option.getAttribute('data-bg') === savedBg) {
          option.classList.add('active');
        }
      });
    }
  }

  initTheme() {
    const themeSelect = document.getElementById('theme-select');
    const savedTheme = localStorage.getItem('theme') || 'auto';

    // ドロップダウンメニューの初期値を設定
    themeSelect.value = savedTheme;

    // 自動モードの場合、システムテーマに基づいて初期テーマを設定
    if (savedTheme === 'auto') {
      this.setThemeBasedOnSystem();
    } else {
      document.documentElement.setAttribute('data-theme', savedTheme);
      this.updateThemeIcon(savedTheme === 'dark');
    }

    // システムテーマの変化を監視
    window.matchMedia('(prefers-color-scheme: dark)').addListener((e) => {
      if (localStorage.getItem('theme') === 'auto') {
        const isDark = e.matches;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        this.updateThemeIcon(isDark);
      }
    });

    // テーマ選択の変化を監視
    themeSelect.addEventListener('change', (e) => {
      const selectedTheme = e.target.value;
      localStorage.setItem('theme', selectedTheme);

      if (selectedTheme === 'auto') {
        this.setThemeBasedOnSystem();
      } else {
        document.documentElement.setAttribute('data-theme', selectedTheme);
        this.updateThemeIcon(selectedTheme === 'dark');
      }
    });

    // 既存のテーマ切替ボタンの機能を維持
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        themeSelect.value = newTheme;

        this.updateThemeIcon(newTheme === 'dark');
      });
    }
  }

  setThemeBasedOnSystem() {
    const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = isDarkMode ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    this.updateThemeIcon(isDarkMode);
  }

  updateThemeIcon(isDark) {
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (!themeToggleBtn) return;

    themeToggleBtn.innerHTML = isDark ? ICONS.dark_mode : ICONS.light_mode;
  }

  initQuickLinksSettings() {
    // クイックリンク設定を読み込む
    chrome.storage.sync.get(['enableQuickLinks'], (result) => {
      this.enableQuickLinksCheckbox.checked = result.enableQuickLinks !== false;
      this.toggleQuickLinksVisibility(this.enableQuickLinksCheckbox.checked);
    });

    // クイックリンク設定の変化を監視
    this.enableQuickLinksCheckbox.addEventListener('change', () => {
      const isEnabled = this.enableQuickLinksCheckbox.checked;
      chrome.storage.sync.set({ enableQuickLinks: isEnabled }, () => {
        this.toggleQuickLinksVisibility(isEnabled);
      });
    });
  }

  toggleQuickLinksVisibility(show) {
    const quickLinksWrapper = document.querySelector('.quick-links-wrapper');
    if (quickLinksWrapper) {
      quickLinksWrapper.style.display = show ? 'flex' : 'none';
    }
  }

  initFloatingBallSettings() {
    // フローティングボール設定を読み込む
    chrome.storage.sync.get(['enableFloatingBall'], (result) => {
      this.enableFloatingBallCheckbox.checked = result.enableFloatingBall !== false;
    });

    // フローティングボール設定の変化を監視
    this.enableFloatingBallCheckbox.addEventListener('change', () => {
      const isEnabled = this.enableFloatingBallCheckbox.checked;
      // background script にメッセージを送信
      chrome.runtime.sendMessage({
        action: 'updateFloatingBallSetting',
        enabled: isEnabled
      }, () => {
        // 設定を storage に保存
        chrome.storage.sync.set({ enableFloatingBall: isEnabled });
      });
    });
  }

  initLinkOpeningSettings() {
    // 要素が存在するか確認
    if (!this.openInNewTabCheckbox) {
      console.log('openInNewTabCheckbox not found, skipping settings initialization');
      return;
    }

    // サイドパネルモードでのリンク開き方設定要素が存在するか確認
    const hasSidepanelSettings = this.sidepanelOpenInNewTabCheckbox && this.sidepanelOpenInSidepanelCheckbox;

    // リンクの開き方設定を読み込む
    chrome.storage.sync.get(['openInNewTab'], (result) => {
      this.openInNewTabCheckbox.checked = result.openInNewTab !== false;
    });

    // 設定の変化を監視
    this.openInNewTabCheckbox.addEventListener('change', () => {
      const isEnabled = this.openInNewTabCheckbox.checked;
      chrome.storage.sync.set({ openInNewTab: isEnabled });
    });

    // サイドパネルモードでのリンク開き方設定要素が存在しない場合はスキップ
    if (!hasSidepanelSettings) {
      console.log('Sidepanel checkboxes not found, skipping sidepanel settings initialization');
      return;
    }

    // サイドパネルモードでのリンク開き方設定を読み込む
    chrome.storage.sync.get(['sidepanelOpenInNewTab', 'sidepanelOpenInSidepanel'], (result) => {
      // デフォルトは新しいタブで開く
      this.sidepanelOpenInNewTabCheckbox.checked = result.sidepanelOpenInNewTab !== false;
      this.sidepanelOpenInSidepanelCheckbox.checked = result.sidepanelOpenInSidepanel === true;

      // 2つのオプションが排他的であることを確認
      if (this.sidepanelOpenInNewTabCheckbox.checked && this.sidepanelOpenInSidepanelCheckbox.checked) {
        // 両方が選択されている場合は新しいタブで開くを優先
        this.sidepanelOpenInSidepanelCheckbox.checked = false;
        chrome.storage.sync.set({ sidepanelOpenInSidepanel: false });
      }
    });

    // サイドパネルモードでのリンク開き方設定の変化を監視
    this.sidepanelOpenInNewTabCheckbox.addEventListener('change', () => {
      const isEnabled = this.sidepanelOpenInNewTabCheckbox.checked;
      chrome.storage.sync.set({ sidepanelOpenInNewTab: isEnabled });

      // 新しいタブで開くが有効な場合、サイドパネル内で開くを無効にする
      if (isEnabled && this.sidepanelOpenInSidepanelCheckbox.checked) {
        this.sidepanelOpenInSidepanelCheckbox.checked = false;
        chrome.storage.sync.set({ sidepanelOpenInSidepanel: false });
      }
    });

    this.sidepanelOpenInSidepanelCheckbox.addEventListener('change', () => {
      const isEnabled = this.sidepanelOpenInSidepanelCheckbox.checked;
      chrome.storage.sync.set({ sidepanelOpenInSidepanel: isEnabled });

      // サイドパネル内で開くが有効な場合、新しいタブで開くを無効にする
      if (isEnabled && this.sidepanelOpenInNewTabCheckbox.checked) {
        this.sidepanelOpenInNewTabCheckbox.checked = false;
        chrome.storage.sync.set({ sidepanelOpenInNewTab: false });
      }
    });
  }

  initBookmarkManagementTab() {
    const tabButton = document.querySelector('[data-tab="bookmark-management"]');
    if (tabButton) {
      tabButton.addEventListener('click', () => {
        this.switchTab('bookmark-management');
      });
    }
  }

  initWheelSwitchingTab() {
    const tabButton = document.querySelector('[data-tab="wheel-switching"]');
    if (tabButton) {
      tabButton.addEventListener('click', () => {
        this.switchTab('wheel-switching');
      });
    }

    // 保存された設定を読み込む
    chrome.storage.sync.get({ enableWheelSwitching: false }, (result) => {
      if (this.enableWheelSwitchingCheckbox) {
        this.enableWheelSwitchingCheckbox.checked = result.enableWheelSwitching;

        // イベントリスナーを追加
        this.enableWheelSwitchingCheckbox.addEventListener('change', () => {
          const isEnabled = this.enableWheelSwitchingCheckbox.checked;
          chrome.storage.sync.set({ enableWheelSwitching: isEnabled });

          // カスタムイベントを発火し、スクロール切替状態の変化を通知
          document.dispatchEvent(new CustomEvent('wheelSwitchingChanged', {
            detail: { enabled: isEnabled }
          }));
        });
      }
    });
  }

  // パフォーマンス最適化のための debounce メソッドを追加
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  initBookmarkWidthSettings() {
    // 要素の参照を取得
    this.widthSlider = document.getElementById('width-slider');
    this.widthValue = document.getElementById('width-value');
    this.widthPreviewCount = document.getElementById('width-preview-count');

    if (!this.widthSlider || !this.widthValue) {
      console.log('Width slider elements not found, skipping bookmark width settings initialization');
      return;
    }

    // ストレージから保存された幅の値を取得
    chrome.storage.sync.get(['bookmarkWidth'], (result) => {
      const savedWidth = result.bookmarkWidth || 190; // デフォルト190px
      this.widthSlider.value = savedWidth;
      this.widthValue.textContent = savedWidth;
      this.updatePreviewCount(savedWidth);
      this.updateBookmarkWidth(savedWidth);
    });

    // スライダーの変化を監視
    this.widthSlider.addEventListener('input', (e) => {
      const width = e.target.value;
      this.widthValue.textContent = width;
      this.updatePreviewCount(width);
      this.updateBookmarkWidth(width);
    });

    // スライダーのマウスボタン離上イベントを監視
    this.widthSlider.addEventListener('mouseup', () => {
      // 設定を保存
      chrome.storage.sync.set({ bookmarkWidth: this.widthSlider.value });
    });

    // ウィンドウサイズ変更のリスナーを追加
    const debouncedUpdate = this.debounce(() => {
      this.updatePreviewCount(this.widthSlider.value);
    }, 250);
    window.addEventListener('resize', debouncedUpdate);
  }

  // ブックマークカード高さ設定関数を新規追加
  initCardHeightSettings() {
    // スライダーと表示要素を取得
    this.heightSlider = document.getElementById('height-slider');
    this.heightValue = document.getElementById('height-value');

    if (!this.heightSlider || !this.heightValue) {
      console.log('Height slider elements not found, skipping card height settings initialization');
      return;
    }

    // ストレージから保存された高さの値を取得
    chrome.storage.sync.get('bookmarkCardHeight', (result) => {
      const savedHeight = result.bookmarkCardHeight || 48; // デフォルト値は48px

      // スライダーと表示値を設定
      this.heightSlider.value = savedHeight;
      this.heightValue.textContent = savedHeight;

      // 高さ設定を適用
      this.updateCardHeight(savedHeight);
    });

    // スライダーの変化を監視
    this.heightSlider.addEventListener('input', (e) => {
      const height = e.target.value;
      this.heightValue.textContent = height;
      this.updateCardHeight(height);
    });

    // スライダーのマウスボタン離上イベントを監視
    this.heightSlider.addEventListener('mouseup', () => {
      // 設定を保存
      chrome.storage.sync.set({ bookmarkCardHeight: this.heightSlider.value });
    });
  }

  // ブックマークカードの高さを更新
  updateCardHeight(height) {
    // カスタムスタイルを作成または更新
    let styleElement = document.getElementById('custom-card-height');
    if (!styleElement) {
      styleElement = document.createElement('style');
      styleElement.id = 'custom-card-height';
      document.head.appendChild(styleElement);
    }

    // カードの高さを設定
    styleElement.textContent = `
      .card {
        height: ${height}px !important;
      }
    `;
  }

  updatePreviewCount(width) {
    // ブックマークリストのコンテナを取得
    const bookmarksList = document.getElementById('bookmarks-list');
    if (!bookmarksList) return;

    // コンテナが表示されていることを確認
    const originalDisplay = bookmarksList.style.display;
    if (getComputedStyle(bookmarksList).display === 'none') {
      bookmarksList.style.display = 'grid';
    }

    // コンテナの実際の利用可能な幅を取得
    const containerStyle = getComputedStyle(bookmarksList);
    const containerWidth = bookmarksList.offsetWidth
      - parseFloat(containerStyle.paddingLeft)
      - parseFloat(containerStyle.paddingRight);

    // コンテナの表示状態を元に戻す
    bookmarksList.style.display = originalDisplay;

    // CSS Grid と同じ計算ロジックを使用
    const gap = 16; // gap: 1rem
    const minWidth = parseInt(width);

    // 1行に収まる最大数を計算
    // Math.floor を使用してコンテナ幅を超えないよう確認
    const count = Math.floor((containerWidth + gap) / (minWidth + gap));

    // 表示を更新 - ローカライズされたテキストを使用
    const previewText = chrome.i18n.getMessage("bookmarksPerRow", [count]) || `${count} 個/行`;
    this.widthPreviewCount.textContent = previewText;
  }

  updateBookmarkWidth(width) {
    // CSS変数を更新
    document.documentElement.style.setProperty('--bookmark-width', width + 'px');

    // Gridレイアウトを更新
    const bookmarksList = document.getElementById('bookmarks-list');
    if (bookmarksList) {
      // minmax を使用して最小幅を確保しつつ、スペースが十分な場合は拡張を許可
      bookmarksList.style.gridTemplateColumns = `repeat(auto-fit, minmax(${width}px, 1fr))`;
      // gap を設定
      bookmarksList.style.gap = '1rem';
    }
  }

  initContainerWidthSettings() {
    // 要素の参照を取得
    this.containerWidthSlider = document.getElementById('container-width-slider');
    this.containerWidthValue = document.getElementById('container-width-value');

    if (!this.containerWidthSlider || !this.containerWidthValue) {
      console.log('Container width slider elements not found, skipping container width settings initialization');
      return;
    }

    // ストレージから保存された幅の値を取得
    chrome.storage.sync.get(['bookmarkContainerWidth'], (result) => {
      const savedWidth = result.bookmarkContainerWidth || 85; // デフォルト85%
      this.containerWidthSlider.value = savedWidth;
      this.containerWidthValue.textContent = savedWidth;
      this.updateContainerWidth(savedWidth);
    });

    // スライダーの変化を監視
    this.containerWidthSlider.addEventListener('input', (e) => {
      const width = e.target.value;
      this.containerWidthValue.textContent = width;
      this.updateContainerWidth(width);
    });

    // スライダーのマウスボタン離上イベントを監視し、設定を保存
    this.containerWidthSlider.addEventListener('mouseup', () => {
      // 設定を保存
      chrome.storage.sync.set({ bookmarkContainerWidth: this.containerWidthSlider.value });
    });
  }

  // ブックマークコンテナの幅を更新するメソッド
  updateContainerWidth(widthPercent) {
    const bookmarksContainer = document.querySelector('.bookmarks-container');
    if (bookmarksContainer) {
      bookmarksContainer.style.width = `${widthPercent}%`;
    }
  }

  initLayoutSettings() {
    // 要素の参照を取得
    this.showSearchBoxCheckbox = document.getElementById('show-search-box');
    this.showWelcomeMessageCheckbox = document.getElementById('show-welcome-message');
    this.showFooterCheckbox = document.getElementById('show-footer');

    // クイックリンクアイコンの設定を追加
    this.showHistoryLinkCheckbox = document.getElementById('show-history-link');
    this.showDownloadsLinkCheckbox = document.getElementById('show-downloads-link');
    this.showPasswordsLinkCheckbox = document.getElementById('show-passwords-link');
    this.showExtensionsLinkCheckbox = document.getElementById('show-extensions-link');

    // 保存された設定を読み込む
    chrome.storage.sync.get(
      [
        'showSearchBox',
        'showWelcomeMessage',
        'showFooter',
        'showHistoryLink',
        'showDownloadsLink',
        'showPasswordsLink',
        'showExtensionsLink'
      ],
      (result) => {
        // チェックボックスの状態を設定 - 検索ボックスのデフォルト値を false に変更
        this.showSearchBoxCheckbox.checked = result.showSearchBox === true; // デフォルトは false
        this.showWelcomeMessageCheckbox.checked = result.showWelcomeMessage !== false;
        this.showFooterCheckbox.checked = result.showFooter !== false;

        // クイックリンクアイコンの状態を設定
        this.showHistoryLinkCheckbox.checked = result.showHistoryLink !== false;
        this.showDownloadsLinkCheckbox.checked = result.showDownloadsLink !== false;
        this.showPasswordsLinkCheckbox.checked = result.showPasswordsLink !== false;
        this.showExtensionsLinkCheckbox.checked = result.showExtensionsLink !== false;

        // 設定をインターフェースに適用
        this.toggleElementVisibility('#history-link', result.showHistoryLink !== false);
        this.toggleElementVisibility('#downloads-link', result.showDownloadsLink !== false);
        this.toggleElementVisibility('#passwords-link', result.showPasswordsLink !== false);
        this.toggleElementVisibility('#extensions-link', result.showExtensionsLink !== false);

        // すべてのリンクが非表示かどうかを確認
        const linksContainer = document.querySelector('.links-icons');
        if (linksContainer) {
          const allLinksHidden =
            result.showHistoryLink === false &&
            result.showDownloadsLink === false &&
            result.showPasswordsLink === false &&
            result.showExtensionsLink === false;

          linksContainer.style.display = allLinksHidden ? 'none' : '';
        }
      }
    );

    // 設定の変化を監視
    this.showSearchBoxCheckbox.addEventListener('change', () => {
      const isVisible = this.showSearchBoxCheckbox.checked;
      chrome.storage.sync.set({ showSearchBox: isVisible });

      // 即座に設定を適用
      const searchContainer = document.querySelector('.search-container');
      if (searchContainer) {
        searchContainer.style.display = isVisible ? '' : 'none';
      }

      // ウェルカム表示を即座に更新
      if (window.WelcomeManager) {
        window.WelcomeManager.updateWelcomeMessage();
      }
    });

    this.showWelcomeMessageCheckbox.addEventListener('change', () => {
      const isVisible = this.showWelcomeMessageCheckbox.checked;
      chrome.storage.sync.set({ showWelcomeMessage: isVisible });

      // 即座に設定を適用
      const welcomeMessage = document.getElementById('welcome-message');
      if (welcomeMessage) {
        welcomeMessage.style.display = isVisible ? '' : 'none';
      }
    });

    this.showFooterCheckbox.addEventListener('change', () => {
      const isVisible = this.showFooterCheckbox.checked;
      chrome.storage.sync.set({ showFooter: isVisible });

      // 即座に設定を適用
      const footer = document.querySelector('footer');
      if (footer) {
        footer.style.display = isVisible ? '' : 'none';
      }
    });

    // イベントリスナーを追加
    this.showHistoryLinkCheckbox.addEventListener('change', () => {
      const isVisible = this.showHistoryLinkCheckbox.checked;
      chrome.storage.sync.set({ showHistoryLink: isVisible });
      this.toggleElementVisibility('#history-link', isVisible);
    });

    this.showDownloadsLinkCheckbox.addEventListener('change', () => {
      const isVisible = this.showDownloadsLinkCheckbox.checked;
      chrome.storage.sync.set({ showDownloadsLink: isVisible });
      this.toggleElementVisibility('#downloads-link', isVisible);
    });

    this.showPasswordsLinkCheckbox.addEventListener('change', () => {
      const isVisible = this.showPasswordsLinkCheckbox.checked;
      chrome.storage.sync.set({ showPasswordsLink: isVisible });
      this.toggleElementVisibility('#passwords-link', isVisible);
    });

    this.showExtensionsLinkCheckbox.addEventListener('change', () => {
      const isVisible = this.showExtensionsLinkCheckbox.checked;
      chrome.storage.sync.set({ showExtensionsLink: isVisible });
      this.toggleElementVisibility('#extensions-link', isVisible);
    });
  }

  // 補助メソッド：要素の表示切替
  toggleElementVisibility(selector, isVisible) {
    const element = document.querySelector(selector);
    if (element) {
      element.style.display = isVisible ? '' : 'none';

      // links-icons コンテナの特別処理
      if (selector.includes('link')) {
        const linksContainer = document.querySelector('.links-icons');
        if (linksContainer) {
          // すべてのリンクが非表示かどうかを確認
          const visibleLinks = Array.from(linksContainer.querySelectorAll('a')).filter(
            link => link.style.display !== 'none'
          ).length;

          linksContainer.style.display = visibleLinks === 0 ? 'none' : '';
        }
      }
    }
  }

  initSearchSuggestionsSettings() {
    // 要素の参照を取得
    this.showHistorySuggestionsCheckbox = document.getElementById('show-history-suggestions');
    this.showBookmarkSuggestionsCheckbox = document.getElementById('show-bookmark-suggestions');
    this.openSearchInNewTabCheckbox = document.getElementById('open-search-in-new-tab');

    // 検索サジェスト設定を読み込む
    chrome.storage.sync.get(
      ['showHistorySuggestions', 'showBookmarkSuggestions', 'showSearchBox', 'openSearchInNewTab'],
      (result) => {
        // 設定が存在しない(undefined)か明示的に false に設定されていない場合、デフォルトは true
        this.showHistorySuggestionsCheckbox.checked = result.showHistorySuggestions !== false;
        this.showBookmarkSuggestionsCheckbox.checked = result.showBookmarkSuggestions !== false;
        this.openSearchInNewTabCheckbox.checked = result.openSearchInNewTab !== false;

        // 初期化時に新規ユーザー(設定が存在しない)の場合、デフォルト値を保存
        if (!('showHistorySuggestions' in result)) {
          chrome.storage.sync.set({ showHistorySuggestions: true });
        }
        if (!('showBookmarkSuggestions' in result)) {
          chrome.storage.sync.set({ showBookmarkSuggestions: true });
        }
        if (!('showSearchBox' in result)) {
          chrome.storage.sync.set({ showSearchBox: false });
        }
        if (!('openSearchInNewTab' in result)) {
          chrome.storage.sync.set({ openSearchInNewTab: true });
        }
      }
    );

    // 設定の変化を監視
    this.showHistorySuggestionsCheckbox.addEventListener('change', () => {
      const isEnabled = this.showHistorySuggestionsCheckbox.checked;
      chrome.storage.sync.set({ showHistorySuggestions: isEnabled });
    });

    this.showBookmarkSuggestionsCheckbox.addEventListener('change', () => {
      const isEnabled = this.showBookmarkSuggestionsCheckbox.checked;
      chrome.storage.sync.set({ showBookmarkSuggestions: isEnabled });
    });

    this.openSearchInNewTabCheckbox.addEventListener('change', () => {
      const isEnabled = this.openSearchInNewTabCheckbox.checked;
      chrome.storage.sync.set({ openSearchInNewTab: isEnabled });
    });
  }

  initShortcutsSettings() {
    const shortcutItem = document.getElementById('configure-shortcuts');
    if (shortcutItem) {
      shortcutItem.addEventListener('click', () => {
        chrome.tabs.create({
          url: 'chrome://extensions/shortcuts'
        });
      });
    }
  }
}

// 設定マネージャーインスタンスをエクスポート
export const settingsManager = new SettingsManager();
