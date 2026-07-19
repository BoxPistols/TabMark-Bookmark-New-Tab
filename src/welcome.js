let userName = localStorage.getItem('userName') || 'Sowhale';

// ウェルカムメッセージの色ロジックを一元管理
const WelcomeManager = {
    colorCache: {
        lastBackground: null,
        lastTextColor: null
    },

    // 初期化メソッド
    initialize() {
        // ウェルカムメッセージを表示すべきか先に確認してからコンテンツを更新
        chrome.storage.sync.get(['showWelcomeMessage'], (result) => {
            const welcomeElement = document.getElementById('welcome-message');
            if (welcomeElement) {
                // 点滅を避けるためすぐに表示状態を設定
                welcomeElement.style.display = result.showWelcomeMessage !== false ? '' : 'none';

                // 表示が必要な場合のみコンテンツを更新
                if (result.showWelcomeMessage !== false) {
                    this.updateWelcomeMessage(false); // falseを渡すことで表示状態の確認を省略
                }
            }

            // その他の初期化を続行
            this.initializeColorCache();
            this.setupEventListeners();
            this.setupThemeChangeListener();
        });
    },

    // ウェルカムメッセージを更新
    updateWelcomeMessage(checkVisibility = true) {
        const now = new Date();
        const hours = now.getHours();
        let greeting;

        if (hours < 12) {
            greeting = window.getLocalizedMessage('morningGreeting');
        } else if (hours < 18) {
            greeting = window.getLocalizedMessage('afternoonGreeting');
        } else {
            greeting = window.getLocalizedMessage('eveningGreeting');
        }

        const welcomeMessage = `${greeting}, ${userName}`;
        const welcomeElement = document.getElementById('welcome-message');
        if (welcomeElement) {
            welcomeElement.textContent = welcomeMessage;

            // 必要な場合のみ表示状態を確認
            if (checkVisibility) {
                chrome.storage.sync.get(['showWelcomeMessage'], (result) => {
                    welcomeElement.style.display = result.showWelcomeMessage !== false ? '' : 'none';
                });
            }

            this.adjustTextColor(welcomeElement);
        }
    },

    // カラーキャッシュを初期化
    initializeColorCache() {
        const computedStyle = window.getComputedStyle(document.documentElement);
        const backgroundColor = computedStyle.backgroundColor;
        const backgroundImage = document.body.style.backgroundImage;

        // 初期文字色を計算
        if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
            const rgb = backgroundColor.match(/\d+/g);
            if (rgb && rgb.length >= 3) {
                const brightness = (parseInt(rgb[0]) * 0.299 + parseInt(rgb[1]) * 0.587 + parseInt(rgb[2]) * 0.114);
                this.colorCache.lastTextColor = brightness > 128 ? 'rgba(51, 51, 51, 0.9)' : 'rgba(255, 255, 255, 0.9)';
            }
        }

        this.colorCache.lastBackground = backgroundImage !== 'none' ? backgroundImage : backgroundColor;

        // 初期色を適用
        const welcomeElement = document.getElementById('welcome-message');
        if (welcomeElement) {
            welcomeElement.style.color = this.colorCache.lastTextColor || 'rgba(51, 51, 51, 0.9)';
        }
    },

    // 文字色を調整
    adjustTextColor(element) {
        const computedStyle = window.getComputedStyle(document.documentElement);
        const backgroundColor = computedStyle.backgroundColor;
        const backgroundImage = document.body.style.backgroundImage;
        const isDarkMode = document.documentElement.getAttribute('data-theme') === 'dark';

        // 単色背景の場合を処理
        if (!backgroundImage || backgroundImage === 'none') {
            // ダークモードの場合は明るい文字色を直接使用
            if (isDarkMode) {
                element.style.color = 'rgba(255, 255, 255, 0.9)';
                this.colorCache.lastTextColor = 'rgba(255, 255, 255, 0.9)';
                return;
            }

            // ライトモードでは背景色から文字色を計算
            let textColor = 'rgba(51, 51, 51, 0.9)'; // デフォルトの濃色テキスト

            if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
                const rgb = backgroundColor.match(/\d+/g);
                if (rgb && rgb.length >= 3) {
                    const brightness = (parseInt(rgb[0]) * 0.299 + parseInt(rgb[1]) * 0.587 + parseInt(rgb[2]) * 0.114);
                    textColor = brightness > 128 ? 'rgba(51, 51, 51, 0.9)' : 'rgba(255, 255, 255, 0.9)';
                }
            }

            this.colorCache.lastTextColor = textColor;
            element.style.color = textColor;
            return;
        }

        // 壁紙背景の場合を処理
        if (backgroundImage && backgroundImage !== 'none') {
            // キャッシュを先に確認
            if (this.colorCache.lastBackground === backgroundImage && this.colorCache.lastTextColor) {
                element.style.color = this.colorCache.lastTextColor;
                // キャッシュがある場合も新しい計算を行うが、暫定の白色テキストは設定しない
            } else {
                // キャッシュがない場合のみ暫定の白色テキストを設定
                element.style.color = 'rgba(255, 255, 255, 0.9)';
            }

            // 新しい計算を実行...
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.src = backgroundImage.slice(5, -2);

            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const sampleSize = 50;

                // ウェルカムテキスト要素の位置とサイズを取得
                const elementRect = element.getBoundingClientRect();

                // サンプリング領域を計算
                const sampleArea = {
                    x: Math.max(0, elementRect.x),
                    y: Math.max(0, elementRect.y),
                    width: Math.min(elementRect.width, window.innerWidth),
                    height: Math.min(elementRect.height, window.innerHeight)
                };

                // キャンバスのサイズを設定
                canvas.width = sampleSize;
                canvas.height = sampleSize;

                // 背景内の画像の実際のサイズと位置を計算
                const backgroundSize = getComputedStyle(document.body).backgroundSize;
                const backgroundPosition = getComputedStyle(document.body).backgroundPosition;

                // 画像のスケール比率を計算
                const scale = {
                    x: img.width / window.innerWidth,
                    y: img.height / window.innerHeight
                };

                // 背景プロパティに基づいて実際のサンプリング領域を計算
                const sourceArea = {
                    x: (sampleArea.x * scale.x),
                    y: (sampleArea.y * scale.y),
                    width: (sampleArea.width * scale.x),
                    height: (sampleArea.height * scale.y)
                };

                // サンプリング領域をキャンバスに描画
                ctx.drawImage(
                    img,
                    sourceArea.x, sourceArea.y, sourceArea.width, sourceArea.height,  // ソース画像領域
                    0, 0, sampleSize, sampleSize  // 描画先キャンバス領域
                );

                try {
                    const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
                    const data = imageData.data;
                    let r = 0, g = 0, b = 0;
                    let count = 0;

                    // サンプリング領域の平均色を計算
                    for (let x = 0, len = data.length; x < len; x += 4) {
                        r += data[x];
                        g += data[x + 1];
                        b += data[x + 2];
                        count++;
                    }

                    r = Math.floor(r / count);
                    g = Math.floor(g / count);
                    b = Math.floor(b / count);

                    const brightness = (r * 0.299 + g * 0.587 + b * 0.114);
                    console.log('[WelcomeManager] Sampled area color:', {
                        area: sampleArea,
                        color: {r, g, b},
                        brightness
                    });

                    const textColor = brightness > 128 ?
                        'rgba(51, 51, 51, 0.9)' :
                        'rgba(255, 255, 255, 0.9)';

                    // キャッシュを更新して色を適用
                    this.colorCache.lastBackground = backgroundImage;
                    this.colorCache.lastTextColor = textColor;
                    element.style.color = textColor;
                    element.style.transition = 'color 0.3s ease';
                } catch (error) {
                    console.error('背景色の分析に失敗しました:', error, {
                        sampleArea,
                        sourceArea
                    });
                    element.style.color = 'rgba(255, 255, 255, 0.9)';
                }
            };

            img.onerror = () => {
                console.error('背景画像の読み込みに失敗しました');
                if (!this.colorCache.lastTextColor) {
                    // キャッシュされた色がない場合のみデフォルト色を設定
                    element.style.color = 'rgba(255, 255, 255, 0.9)';
                }
            };

            // 画像の読み込み中は白色テキストを使用
            element.style.color = 'rgba(255, 255, 255, 0.9)';
            return;
        }
    },

    // イベントリスナーを設定
    setupEventListeners() {
        document.getElementById('welcome-message').addEventListener('click', () => {
            // chrome.i18n.getMessage でローカライズされたプロンプトテキストを取得
            const newUserName = prompt(chrome.i18n.getMessage("namePrompt"), userName);
            if (newUserName && newUserName.trim() !== "") {
                userName = newUserName.trim();
                localStorage.setItem('userName', userName);
                this.updateWelcomeMessage();
            }
        });

        // ウェルカムメッセージの内容変化を監視
        const welcomeElement = document.getElementById('welcome-message');
        if (welcomeElement) {
            const observer = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    if (mutation.type === 'childList' || mutation.type === 'characterData') {
                        const currentText = welcomeElement.textContent;
                        // ユーザー名が欠けているか確認
                        if (currentText && !currentText.includes(userName) &&
                            (currentText.includes('早上好') || currentText.includes('下午好') || currentText.includes('晚上好'))) {
                            this.updateWelcomeMessage();
                        }
                    }
                });
            });

            observer.observe(welcomeElement, {
                childList: true,
                characterData: true,
                subtree: true
            });
        }
    },

    // テーマ変化の監視メソッドを追加
    setupThemeChangeListener() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName === 'data-theme') {
                    const welcomeElement = document.getElementById('welcome-message');
                    if (welcomeElement) {
                        this.adjustTextColor(welcomeElement);
                    }
                }
            });
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme']
        });
    }
};

// 他のモジュールへエクスポート
window.WelcomeManager = WelcomeManager;

// DOM読み込み完了後に初期化
document.addEventListener('DOMContentLoaded', () => {
    WelcomeManager.initialize();
    // 1分ごとにウェルカムメッセージを更新
    setInterval(() => WelcomeManager.updateWelcomeMessage(), 60000);
});
