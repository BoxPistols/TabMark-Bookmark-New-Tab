// 必要な依存関係をインポート
import { ICONS, getIconHtml } from './icons.js';

// 事前定義されたすべての利用可能な検索エンジンのリスト
const ALL_ENGINES = [
  { name: 'google', icon: '../images/google-logo.svg', label: 'googleLabel', url: 'https://www.google.com/search?q=', aliases: ['谷歌'] },
  { name: 'bing', icon: '../images/bing-logo.png', label: 'bingLabel', url: 'https://www.bing.com/search?q=' },
  { name: 'baidu', icon: '../images/baidu-logo.svg', label: 'baiduLabel', url: 'https://www.baidu.com/s?wd=', aliases: ['百度'] },
  { name: 'kimi', icon: '../images/kimi-logo.svg', label: 'kimiLabel', url: 'https://kimi.moonshot.cn/?q=', aliases: ['Kimi'] },
  { name: 'doubao', icon: '../images/doubao-logo.png', label: 'doubaoLabel', url: 'https://www.doubao.com/?q=', aliases: ['豆包'] },
  { name: 'chatgpt', icon: '../images/chatgpt-logo.svg', label: 'chatgptLabel', url: 'https://chat.openai.com/?q=', aliases: ['ChatGPT'] },
  { name: 'felo', icon: '../images/felo-logo.svg', label: 'feloLabel', url: 'https://felo.ai/search?q=', aliases: ['Felo'] },
  { name: 'metaso', icon: '../images/metaso-logo.png', label: 'metasoLabel', url: 'https://metaso.cn/?q=', aliases: ['Metaso'] },
  { name: 'perplexity', icon: '../images/perplexity-logo.svg', label: 'perplexityLabel', url: 'https://www.perplexity.ai/?q=', aliases: ['Perplexity'] },
  { name: 'semanticscholar', icon: '../images/semanticscholar-logo.png', label: 'semanticscholarLabel', url: 'https://www.semanticscholar.org/search?q=', aliases: ['Semantic Scholar'] },
  { name: 'deepseek', icon: '../images/deepseek-logo.svg', label: 'deepseekLabel', url: 'https://chat.deepseek.com/?q=', aliases: ['DeepSeek'] },
  { name: 'grok', icon: '../images/grok-logo.svg', label: 'grokLabel', url: 'https://grok.com/?q=', aliases: ['Grok'] },
  { name: 'yahoo', icon: '../images/yahoo-logo.svg', label: 'yahooLabel', url: 'https://search.yahoo.com/search?p=', aliases: ['雅虎'] },
  { name: 'duckduckgo', icon: '../images/duckduckgo-logo.svg', label: 'duckduckgoLabel', url: 'https://duckduckgo.com/?q=', aliases: ['DuckDuckGo'] },
  { name: 'yandex', icon: '../images/yandex-logo.svg', label: 'yandexLabel', url: 'https://yandex.com/search/?text=', aliases: ['Yandex'] },
  { name: 'xiaohongshu', icon: '../images/xiaohongshu-logo.svg', label: 'xiaohongshuLabel', url: 'https://www.xiaohongshu.com/search_result?keyword=', aliases: ['小红書'] },
  { name: 'jike', icon: '../images/jike-logo.svg', label: 'jikeLabel', url: 'https://web.okjike.com/search?keyword=', aliases: ['即刻'] },
  { name: 'zhihu', icon: '../images/zhihu-logo.svg', label: 'zhihuLabel', url: 'https://www.zhihu.com/search?q=', aliases: ['知乎'] },
  { name: 'douban', icon: '../images/douban-logo.svg', label: 'doubanLabel', url: 'https://www.douban.com/search?q=', aliases: ['豆瓣'] },
  { name: 'bilibili', icon: '../images/bilibili-logo.svg', label: 'bilibiliLabel', url: 'https://search.bilibili.com/all?keyword=', aliases: ['Bilibili'] },
  { name: 'github', icon: '../images/github-logo.svg', label: 'githubLabel', url: 'https://github.com/search?q=', aliases: ['GitHub'] }
];

// 検索エンジンのカテゴリを定義
const ENGINE_CATEGORIES = {
  AI: ['kimi', 'doubao', 'chatgpt', 'perplexity', 'claude', 'felo', 'metaso', 'semanticscholar', 'deepseek', 'grok'],
  SEARCH: ['google', 'bing', 'baidu', 'duckduckgo', 'yahoo', 'yandex'],
  SOCIAL: ['xiaohongshu', 'jike', 'zhihu', 'douban', 'bilibili', 'github']
};

// ストレージ管理関連の関数
const SearchEngineManager = {
  // ユーザーが有効化した検索エンジンのリストを取得
  getEnabledEngines() {
    const stored = localStorage.getItem('enabledSearchEngines');
    if (stored) {
      return JSON.parse(stored);
    }
    // デフォルトで最初の8件の検索エンジンを有効化
    const defaultEngines = ALL_ENGINES.slice(0, 8);
    this.saveEnabledEngines(defaultEngines);
    return defaultEngines;
  },

  // 有効化した検索エンジンのリストを保存
  saveEnabledEngines(engines) {
    localStorage.setItem('enabledSearchEngines', JSON.stringify(engines));
  },

  // すべての利用可能な検索エンジンのリストを取得
  getAllEngines() {
    // 事前定義とカスタム検索エンジンをマージ
    const customEngines = getCustomEngines();
    return [...ALL_ENGINES, ...customEngines];
  },

  // 検索エンジンを有効化リストに追加
  addEngine(engineName) {
    const enabled = this.getEnabledEngines();
    const engine = this.getAllEngines().find(e => e.name === engineName);
    if (engine && !enabled.find(e => e.name === engineName)) {
      enabled.push(engine);
      this.saveEnabledEngines(enabled);
      return true;
    }
    return false;
  },

  // 有効化リストから検索エンジンを削除
  removeEngine(engineName) {
    const enabled = this.getEnabledEngines();
    const filtered = enabled.filter(e => e.name !== engineName);
    if (filtered.length < enabled.length) {
      this.saveEnabledEngines(filtered);
      return true;
    }
    return false;
  },

  // デフォルト検索エンジンを取得
  getDefaultEngine() {
    const defaultEngineName = localStorage.getItem('selectedSearchEngine');
    console.log('[Search] Getting default engine, stored name:', defaultEngineName);

    if (defaultEngineName) {
      const allEngines = this.getAllEngines();
      const engine = allEngines.find(e => e.name === defaultEngineName);
      if (engine) {
        console.log('[Search] Found engine config:', engine);
        return engine;
      }
    }
    console.log('[Search] Using fallback engine (Google)');
    return ALL_ENGINES[0]; // デフォルトで Google を返す
  },

  // デフォルト検索エンジンを設定
  setDefaultEngine(engineName) {
    const allEngines = this.getAllEngines();
    const engine = allEngines.find(e => e.name === engineName);

    if (engine) {
      console.log('[Search] Setting default engine to:', engine);
      localStorage.setItem('selectedSearchEngine', engineName);
      return true;
    }
    console.error('[Search] Engine not found:', engineName);
    return false;
  }
};

// 検索エンジンオプションを作成
function createSearchEngineOption(engine, isAddButton = false) {
  const option = document.createElement('div');
  option.className = 'search-engine-option';

  if (isAddButton) {
    option.innerHTML = `
      <div class="search-engine-option-content add-engine">
        ${getIconHtml('add_circle')}
        <span class="search-engine-option-label">${getLocalizedMessage('addSearchEngine')}</span>
      </div>
    `;
    option.addEventListener('click', () => {
      showSearchEnginesDialog(); // 新しいダイアログ表示関数を使用
    });
  } else {
    // 通常の検索エンジンオプションを作成
    option.innerHTML = `
      <div class="search-engine-option-content">
        <img src="${engine.icon}" alt="${getLocalizedMessage(engine.label)}" class="search-engine-option-icon">
        <span class="search-engine-option-label">${getLocalizedMessage(engine.label)}</span>
      </div>
    `;
    option.onclick = () => handleSearchEngineSelection(engine);
  }

  return option;
}

// 検索エンジン選択を処理
function handleSearchEngineSelection(engine) {
  console.log('[Search] Selecting engine:', engine);

  // ドロップダウンメニューを閉じる
  const dropdownContainer = document.querySelector('.search-engine-dropdown');
  if (dropdownContainer) {
    dropdownContainer.style.display = 'none';
  }

  // SearchEngineManager を使用してデフォルト検索エンジンを設定
  if (SearchEngineManager.setDefaultEngine(engine.name)) {
    console.log('[Search] Default engine set to:', engine);

    // 検索エンジンアイコンを更新
    updateSearchEngineIcon(engine);

    // タブバーの状態を更新
    updateTabsState(engine.name);

    // 検索フォームのデフォルト検索エンジンを即時更新
    const searchForm = document.querySelector('.search-form');
    if (searchForm) {
      searchForm.setAttribute('data-current-engine', engine.name);
    }

    // カスタムイベントを発火
    const event = new CustomEvent('defaultSearchEngineChanged', {
      detail: { engine: engine }
    });
    document.dispatchEvent(event);
  } else {
    console.error('[Search] Failed to set default engine:', engine);
  }
}

// タブバーの状態を更新
function updateTabsState(engineName) {
  const defaultEngine = engineName.toLowerCase();
  const tabs = document.querySelectorAll('.tab');

  // すべての active クラスを先に削除
  tabs.forEach(tab => tab.classList.remove('active'));

  // 対応するタブを探して active クラスを追加
  const matchingTab = Array.from(tabs).find(tab => {
    const tabEngine = tab.getAttribute('data-engine').toLowerCase();
    return tabEngine === defaultEngine;
  });

  if (matchingTab) {
    matchingTab.classList.add('active');
  }
  // カスタムエンジンの場合、対応するタブがない場合があるが、これは正常
}

// 初期化関数を修正
function initializeSearchEngine() {
  console.log('[Search] Initializing search engine');

  // DOM の読み込みが完了していることを確認
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initializeSearchEngineUI();
    });
  } else {
    initializeSearchEngineUI();
  }
}

// UI 初期化関数を新規追加
function initializeSearchEngineUI() {
  const defaultEngine = SearchEngineManager.getDefaultEngine();
  console.log('[Search] Default engine:', defaultEngine);

  if (defaultEngine) {
    console.log('[Search] Updating UI for engine:', defaultEngine.name);

    // 検索フォームとアイコン要素が存在することを確認
    const searchForm = document.querySelector('.search-form');
    const searchEngineIcon = document.getElementById('search-engine-icon');

    if (searchForm && searchEngineIcon) {
      // 検索エンジンアイコンを更新
      updateSearchEngineIcon(defaultEngine);

      // タブバーの状態を更新
      updateTabsState(defaultEngine.name);

      // 検索フォームのデフォルト検索エンジンを更新
      searchForm.setAttribute('data-current-engine', defaultEngine.name);

      // アイコンが正しく読み込まれていることを確認
      if (searchEngineIcon.src !== defaultEngine.icon) {
        searchEngineIcon.src = defaultEngine.icon;
        searchEngineIcon.alt = `${getLocalizedMessage(defaultEngine.label)} Search`;
      }

      console.log('[Search] UI successfully updated for engine:', defaultEngine.name);
    } else {
      console.error('[Search] Required DOM elements not found');
    }
  } else {
    console.warn('[Search] No default engine found, using fallback');
  }
}

// getSearchUrl 関数を追加
function getSearchUrl(engine, query) {
  const allEngines = SearchEngineManager.getAllEngines();
  const engineConfig = allEngines.find(e => {
    // エンジン名またはエイリアスで照合
    return e.name.toLowerCase() === engine.toLowerCase() ||
           (e.aliases && e.aliases.some(alias => alias.toLowerCase() === engine.toLowerCase()));
  });

  if (!engineConfig) {
    // 対応するエンジン設定が見つからない場合、デフォルトエンジンを使用
    const defaultEngine = SearchEngineManager.getDefaultEngine();
    return defaultEngine.url + encodeURIComponent(query);
  }

  // URL にクエリパラメータのプレースホルダーが含まれていることを確認
  const url = engineConfig.url.includes('%s') ?
    engineConfig.url.replace('%s', encodeURIComponent(query)) :
    engineConfig.url + encodeURIComponent(query);

  return url;
}

// createTemporarySearchTabs 関数のクリックイベント処理を修正
function createTemporarySearchTabs() {
  const tabsContainer = document.getElementById('tabs-container');
  if (!tabsContainer) return;

  // 検索ヒントのテキストを保持
  const searchTips = tabsContainer.querySelector('.search-tips');
  tabsContainer.innerHTML = '';
  if (searchTips) {
    tabsContainer.appendChild(searchTips);
  }

  // 有効化された検索エンジンを取得
  const enabledEngines = SearchEngineManager.getEnabledEngines();
  const defaultEngine = SearchEngineManager.getDefaultEngine();

  // 有効化された各検索エンジンのタブを作成
  enabledEngines.forEach(engine => {
    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.setAttribute('data-engine', engine.name);

    if (engine.name === defaultEngine.name) {
      tab.classList.add('active');
    }

    if (engine.label) {
      const label = getLocalizedMessage(engine.label) || engine.name;
      tab.textContent = label;
    } else {
      tab.textContent = engine.name;
    }

    tab.addEventListener('click', function() {
      const searchInput = document.querySelector('.search-input');
      const searchQuery = searchInput.value.trim();

      if (searchQuery) {
        // すべてのタブのアクティブ状態を削除
        tabsContainer.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        // クリックされたタブにアクティブ状態を追加
        this.classList.add('active');

        // 検索を実行
        const searchUrl = getSearchUrl(engine.name, searchQuery);
        window.open(searchUrl, '_blank');

        // 検索サジェストを非表示
        const searchSuggestions = document.querySelector('.search-suggestions-wrapper');
        if (searchSuggestions) {
          searchSuggestions.style.display = 'none';
        }

        // 遅延してデフォルト検索エンジンの状態を復元
        setTimeout(() => {
          const defaultEngine = SearchEngineManager.getDefaultEngine();
          tabsContainer.querySelectorAll('.tab').forEach(t => {
            if (t.getAttribute('data-engine') === defaultEngine.name) {
              t.classList.add('active');
            } else {
              t.classList.remove('active');
            }
          });
        }, 300);
      }
    });

    tabsContainer.appendChild(tab);
  });
}

// createSearchEngineDropdown 関数を修正し、一時検索タブの更新を追加
function createSearchEngineDropdown() {
  console.log('[Search] Creating dropdown menu');

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initializeSearchEngine();
      createDropdownUI();
      createTemporarySearchTabs();
    });
  } else {
    initializeSearchEngine();
    createDropdownUI();
    createTemporarySearchTabs();
  }
}

// ドロップダウンメニュー UI 作成関数を新規追加
function createDropdownUI() {
  // 元の createSearchEngineDropdown の UI 作成コードをここに移動
  const existingDropdown = document.querySelector('.search-engine-dropdown');
  if (existingDropdown) {
    existingDropdown.remove();
  }

  const searchForm = document.querySelector('.search-form');
  const iconContainer = document.querySelector('.search-icon-container');
  const dropdownContainer = document.createElement('div');
  dropdownContainer.className = 'search-engine-dropdown';
  dropdownContainer.style.display = 'none';

  // オプションコンテナを作成
  const optionsContainer = document.createElement('div');
  optionsContainer.className = 'search-engine-options-container';

  // 有効化された検索エンジンのリストを取得
  const enabledEngines = SearchEngineManager.getEnabledEngines();

  // 有効化された検索エンジンのオプションを追加
  enabledEngines.forEach(engine => {
    const option = createSearchEngineOption(engine);
    optionsContainer.appendChild(option);
  });

  // 「検索エンジンを追加」オプションを追加
  const addOption = createSearchEngineOption(null, true);
  optionsContainer.appendChild(addOption);

  // イベントリスナーを追加
  iconContainer.addEventListener('click', (e) => {
    e.stopPropagation();
    const isVisible = dropdownContainer.style.display === 'block';
    dropdownContainer.style.display = isVisible ? 'none' : 'block';
  });

  // 他の領域をクリックした時にドロップダウンを閉じる
  document.addEventListener('click', () => {
    dropdownContainer.style.display = 'none';
  });

  dropdownContainer.appendChild(optionsContainer);
  searchForm.appendChild(dropdownContainer);
}

// 検索エンジンダイアログを表示する関数を追加
function showSearchEnginesDialog() {
  const dialog = document.getElementById('search-engines-dialog');
  if (!dialog) return;

  // 検索エンジンリストを生成
  createSearchEnginesList();

  // ダイアログを表示
  dialog.style.display = 'block';

  // 閉じるボタンのイベントを追加
  const closeButton = dialog.querySelector('.close-button');
  if (closeButton) {
    closeButton.onclick = () => {
      dialog.style.display = 'none';
      // ダイアログを閉じる際にドロップダウンも更新
      createSearchEngineDropdown();
    };
  }

  // ダイアログ外部をクリックして閉じる
  dialog.onclick = (e) => {
    if (e.target === dialog) {
      dialog.style.display = 'none';
      // ダイアログを閉じる際にドロップダウンも更新
      createSearchEngineDropdown();
    }
  };

  // ダイアログコンテンツ領域のクリックイベントのバブリングを阻止
  const modalContent = dialog.querySelector('.modal-content');
  if (modalContent) {
    modalContent.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }
}

// 検索エンジンリスト作成関数を修正
function createSearchEnginesList() {
  const aiContainer = document.getElementById('ai-search-engines');
  const searchContainer = document.getElementById('search-engines');
  const socialContainer = document.getElementById('social-media-engines');

  if (!aiContainer || !searchContainer || !socialContainer) return;

  // すべてのコンテナの既存コンテンツを空にする
  aiContainer.innerHTML = '';
  searchContainer.innerHTML = '';
  socialContainer.innerHTML = '';

  // 有効化された検索エンジンを取得
  const enabledEngines = SearchEngineManager.getEnabledEngines();
  const enabledEngineNames = enabledEngines.map(e => e.name);

  // 検索エンジンアイテム作成関数を修正
  const createEngineItem = (engine) => {
    const engineItem = document.createElement('div');
    engineItem.className = 'search-engine-item';

    const checkboxContainer = document.createElement('label');
    checkboxContainer.className = 'custom-checkbox';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = enabledEngineNames.includes(engine.name);

    const checkmark = document.createElement('span');
    checkmark.className = 'checkmark';

    checkboxContainer.appendChild(checkbox);
    checkboxContainer.appendChild(checkmark);

    const engineInfo = document.createElement('div');
    engineInfo.className = 'search-engine-info';

    const engineIcon = document.createElement('img');
    engineIcon.src = engine.icon;
    engineIcon.alt = getLocalizedMessage(engine.label);
    engineIcon.className = 'search-engine-icon';

    const engineName = document.createElement('span');
    engineName.className = 'search-engine-name';
    engineName.textContent = getLocalizedMessage(engine.label);

    engineInfo.appendChild(engineIcon);
    engineInfo.appendChild(engineName);

    engineItem.appendChild(checkboxContainer);
    engineItem.appendChild(engineInfo);

    // イベント処理ロジックを簡略化
    const toggleEngine = (e) => {
      // 実際のチェックボックス要素を取得
      const checkbox = e.currentTarget.querySelector('input[type="checkbox"]');

      // 削除ボタンとチェックボックス自体のクリックを除外
      if (e.target.closest('.delete-custom-engine') || e.target === checkbox) {
        return;
      }

      // チェックボックスの状態を切り替え
      checkbox.checked = !checkbox.checked;

      // change イベントを発火して状態を同期
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));

      // スタイルと状態を更新
      e.currentTarget.classList.toggle('selected', checkbox.checked);
      handleEngineToggle(engine, checkbox.checked);
    };

    // アイテム全体にクリックイベントを追加
    engineItem.addEventListener('click', toggleEngine);

    // チェックボックスのクリックイベント阻止を削除
    checkbox.addEventListener('change', (e) => {
      // 状態を直接更新
      engineItem.classList.toggle('selected', e.target.checked);
      handleEngineToggle(engine, e.target.checked);
    });

    return engineItem;
  };

  // 各カテゴリに入力
  ENGINE_CATEGORIES.AI.forEach(engineName => {
    const engine = ALL_ENGINES.find(e => e.name === engineName);
    if (engine) {
      aiContainer.appendChild(createEngineItem(engine));
    }
  });

  ENGINE_CATEGORIES.SEARCH.forEach(engineName => {
    const engine = ALL_ENGINES.find(e => e.name === engineName);
    if (engine) {
      searchContainer.appendChild(createEngineItem(engine));
    }
  });

  ENGINE_CATEGORIES.SOCIAL.forEach(engineName => {
    const engine = ALL_ENGINES.find(e => e.name === engineName);
    if (engine) {
      socialContainer.appendChild(createEngineItem(engine));
    }
  });
}

// 検索エンジンの有効化/無効化を処理
function handleEngineToggle(engine, enabled) {
  if (enabled) {
    SearchEngineManager.addEngine(engine.name);
  } else {
    SearchEngineManager.removeEngine(engine.name);
  }
  // ドロップダウンメニューと一時検索タブを更新
  createSearchEngineDropdown();
  createTemporarySearchTabs();
}

// initCustomEngineForm 関数を修正
function initCustomEngineForm() {
  const addButton = document.getElementById('add-custom-engine');
  if (!addButton) return;

  addButton.addEventListener('click', async () => {
    const nameInput = document.getElementById('custom-engine-name');
    const urlInput = document.getElementById('custom-engine-url');
    const iconInput = document.getElementById('custom-engine-icon');

    const name = nameInput.value.trim();
    const url = urlInput.value.trim();
    let icon = iconInput.value.trim();

    if (!name) {
      alert(chrome.i18n.getMessage('searchEngineNameRequired'));
      return;
    }
    if (!url) {
      alert(chrome.i18n.getMessage('searchEngineUrlRequired'));
      return;
    }
    if (!url.includes('%s')) {
      alert(chrome.i18n.getMessage('searchEngineUrlInvalid'));
      return;
    }

    // %s を実際のクエリパラメータのプレースホルダーに置換
    const processedUrl = url.includes('%s') ? url : `${url}${url.includes('?') ? '&' : '?'}q=%s`;

    const customEngine = {
      name: `custom_${Date.now()}`,
      label: name,
      url: processedUrl,
      icon: icon,
      isCustom: true
    };

    // カスタム検索エンジンを保存
    await saveCustomEngine(customEngine);

    // 入力欄をクリア
    nameInput.value = '';
    urlInput.value = '';
    iconInput.value = '';

    // カスタム検索エンジンリストを更新
    refreshCustomEngines();

    // 追加成功の通知
    alert(chrome.i18n.getMessage('searchEngineAddSuccess'));
  });

  // URL 入力欄のリアルタイムアイコンプレビューを追加
  const urlInput = document.getElementById('custom-engine-url');
  const iconInput = document.getElementById('custom-engine-icon');

  urlInput.addEventListener('blur', async () => {
    const url = urlInput.value.trim();
    const nameInput = document.getElementById('custom-engine-name');
    const name = nameInput.value.trim();

    if (url && !iconInput.value.trim()) {
      // ローディングアニメーションを表示
      const loadingIcon = document.createElement('div');
      loadingIcon.className = 'icon-loading-spinner';
      iconInput.parentNode.insertBefore(loadingIcon, iconInput.nextSibling);
      iconInput.classList.add('loading');

      try {
        const favicon = await getFavicon(url);
        iconInput.value = favicon || generateTextIcon(name || new URL(url).hostname);
      } finally {
        // ローディングアニメーションを削除
        iconInput.classList.remove('loading');
        if (loadingIcon) {
          loadingIcon.remove();
        }
      }
    }
  });
}

// テキストアイコン生成関数を修正
function generateTextIcon(name) {
  // 最初の有効な文字を取得
  let firstChar = name.trim().charAt(0);

  // 中国語の場合はそのまま使用
  // 英語の場合は大文字に変換
  // スペースがある場合は最初の単語の頭文字を取得
  if (/^[一-龥]/.test(firstChar)) {
    // 中国語文字
    firstChar = firstChar;
  } else {
    // 非中国語文字、最初の単語を取得して大文字に変換
    firstChar = name.trim().split(/\s+/)[0].charAt(0).toUpperCase();
  }

  // SVG アイコンを作成
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
      <rect width="40" height="40" rx="8" fill="#f0f0f0"/>
      <text
        x="50%"
        y="50%"
        font-family="Arial, sans-serif"
        font-size="${/^[一-龥]/.test(firstChar) ? '18' : '20'}"
        font-weight="bold"
        fill="#666"
        text-anchor="middle"
        dominant-baseline="central"
      >
        ${firstChar}
      </text>
    </svg>
  `;

  // SVG を data URL に変換
  const svgBlob = new Blob([svg], { type: 'image/svg+xml' });
  return URL.createObjectURL(svgBlob);
}

// getFavicon 関数を修正
async function getFavicon(url) {
  try {
    // 複数の候補ソースからアイコンを取得
    const domain = new URL(url).hostname;
    const iconSources = [
      `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      `https://icon.horse/icon/${domain}`,
      `https://${domain}/favicon.ico`
    ];

    // アイコンが利用可能かテスト
    for (const src of iconSources) {
      try {
        const response = await fetch(src);
        if (response.ok) {
          return src;
        }
      } catch (e) {
        continue;
      }
    }

    // すべてのアイコンソースが失敗した場合、テキストアイコンを返す
    return null;
  } catch (e) {
    return null;
  }
}

// saveCustomEngine 関数を修正
async function saveCustomEngine(engine) {
  try {
    // アイコンが提供されていない場合、サイトアイコンの取得を試みる
    if (!engine.icon) {
      const favicon = await getFavicon(engine.url);
      engine.icon = favicon || generateTextIcon(engine.label);
    }

    const customEngines = getCustomEngines();
    customEngines.push(engine);
    localStorage.setItem('customSearchEngines', JSON.stringify(customEngines));

    // 新しく追加された検索エンジンを自動的に有効化
    SearchEngineManager.addEngine(engine.name);
    // ドロップダウンメニューを即時更新
    createSearchEngineDropdown();
  } catch (error) {
    console.error('Error saving custom engine:', error);
    // フォールバックとしてテキストアイコンを使用
    engine.icon = generateTextIcon(engine.label);
    const customEngines = getCustomEngines();
    customEngines.push(engine);
    localStorage.setItem('customSearchEngines', JSON.stringify(customEngines));
    // ドロップダウンメニューを即時更新
    createSearchEngineDropdown();
  }
}

// カスタム検索エンジンリストを取得
function getCustomEngines() {
  const stored = localStorage.getItem('customSearchEngines');
  return stored ? JSON.parse(stored) : [];
}

// deleteCustomEngine 関数を修正
function deleteCustomEngine(engineId) {
  if (confirm(chrome.i18n.getMessage('searchEngineDeleteConfirm'))) {
    const customEngines = getCustomEngines();
    const filtered = customEngines.filter(e => e.name !== engineId);
    localStorage.setItem('customSearchEngines', JSON.stringify(filtered));

    // そのエンジンが有効化されていた場合、有効化リストから削除
    SearchEngineManager.removeEngine(engineId);
    // ドロップダウンメニューを即時更新
    createSearchEngineDropdown();

    refreshCustomEngines();
  }
}

// カスタム検索エンジンリストを更新
function refreshCustomEngines() {
  const container = document.getElementById('custom-engines');
  if (!container) return;

  container.innerHTML = '';
  const customEngines = getCustomEngines();
  const enabledEngines = SearchEngineManager.getEnabledEngines();
  const enabledEngineNames = enabledEngines.map(e => e.name);

  customEngines.forEach(engine => {
    const engineItem = document.createElement('div');
    engineItem.className = 'search-engine-item';

    const checkboxContainer = document.createElement('label');
    checkboxContainer.className = 'custom-checkbox';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = enabledEngineNames.includes(engine.name);

    const checkmark = document.createElement('span');
    checkmark.className = 'checkmark';

    checkboxContainer.appendChild(checkbox);
    checkboxContainer.appendChild(checkmark);

    const engineInfo = document.createElement('div');
    engineInfo.className = 'search-engine-info';

    const engineIcon = document.createElement('img');
    engineIcon.src = engine.icon;
    engineIcon.alt = engine.label;
    engineIcon.className = 'search-engine-icon';

    const engineName = document.createElement('span');
    engineName.className = 'search-engine-name';
    engineName.textContent = engine.label;

    const deleteButton = document.createElement('button');
    deleteButton.className = 'delete-custom-engine';
    deleteButton.innerHTML = '×';
    deleteButton.onclick = (e) => {
      e.stopPropagation();
      deleteCustomEngine(engine.name);
    };

    engineInfo.appendChild(engineIcon);
    engineInfo.appendChild(engineName);
    engineItem.appendChild(checkboxContainer);
    engineItem.appendChild(engineInfo);
    engineItem.appendChild(deleteButton);

    // イベント処理ロジックを簡略化
    const toggleEngine = (e) => {
      // 実際のチェックボックス要素を取得
      const checkbox = e.currentTarget.querySelector('input[type="checkbox"]');

      // 削除ボタンとチェックボックス自体のクリックを除外
      if (e.target.closest('.delete-custom-engine') || e.target === checkbox) {
        return;
      }

      // チェックボックスの状態を切り替え
      checkbox.checked = !checkbox.checked;

      // change イベントを発火して状態を同期
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));

      // スタイルと状態を更新
      e.currentTarget.classList.toggle('selected', checkbox.checked);
      handleEngineToggle(engine, checkbox.checked);
    };

    // アイテム全体にクリックイベントを追加
    engineItem.addEventListener('click', toggleEngine);

    // チェックボックスのクリックイベント阻止を削除
    checkbox.addEventListener('change', (e) => {
      // 状態を直接更新
      engineItem.classList.toggle('selected', e.target.checked);
      handleEngineToggle(engine, e.target.checked);
    });

    container.appendChild(engineItem);
  });
}

// 新しい初期化関数を作成
function initializeSearchEngineDialog() {
  const dialog = document.getElementById('search-engines-dialog');
  if (dialog) {
    const closeButton = dialog.querySelector('.close-button');
    if (closeButton) {
      closeButton.addEventListener('click', () => {
        dialog.style.display = 'none';
      });
    }

    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        dialog.style.display = 'none';
      }
    });

    const modalContent = dialog.querySelector('.modal-content');
    if (modalContent) {
      modalContent.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }
  }

  // カスタム検索エンジンフォームを初期化
  initCustomEngineForm();
  // カスタム検索エンジンリストを更新
  refreshCustomEngines();
}

// updateSearchEngineIcon 関数を修正
function updateSearchEngineIcon(engine) {
  if (typeof engine === 'string') {
    setSearchEngineIcon(engine);
  } else if (engine && engine.name) {
    setSearchEngineIcon(engine.name);
  }
}

// setSearchEngineIcon 関数を追加
function setSearchEngineIcon(engineName) {
  const searchEngineIcon = document.getElementById('search-engine-icon');
  if (!searchEngineIcon) return;

  const allEngines = SearchEngineManager.getAllEngines();
  const engine = allEngines.find(e => e.name === engineName);

  if (engine) {
    searchEngineIcon.src = engine.icon;
    searchEngineIcon.alt = `${getLocalizedMessage(engine.label)} Search`;
  } else {
    // デフォルトアイコンを使用
    searchEngineIcon.src = '../images/placeholder-icon.svg';
    searchEngineIcon.alt = 'Search';
  }
}

// Add this function if it doesn't exist
function getSearchEngineIconPath(engineName) {
  const allEngines = SearchEngineManager.getAllEngines();
  const engine = allEngines.find(e => e.name === engineName);
  return engine ? engine.icon : '../images/placeholder-icon.svg';
}

// ファイル末尾で必要なすべての関数と変数をまとめてエクスポート
export {
  SearchEngineManager,
  updateSearchEngineIcon,
  setSearchEngineIcon,
  createSearchEngineDropdown,
  initializeSearchEngineDialog,
  getSearchUrl,
  createTemporarySearchTabs,
  getSearchEngineIconPath
};
