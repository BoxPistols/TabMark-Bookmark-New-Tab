document.addEventListener('DOMContentLoaded', () => {
    // WelcomeManager が読み込まれているか確認
    if (!window.WelcomeManager) {
        console.error('WelcomeManager not found. Make sure welcome.js is loaded before wallpaper.js');
    }
    const wallpaperManager = new WallpaperManager();
});

// WallpaperManager クラス — 壁紙に関するすべての操作を処理する
class WallpaperManager {
    constructor() {
        // まず必要なプロパティをすべて初期化する
        this.wallpaperOptions = document.querySelectorAll('.wallpaper-option');
        this.uploadInput = document.getElementById('upload-wallpaper');
        this.mainElement = document.querySelector('main');

        // プリセット壁紙リストを初期化する
        this.initializePresetWallpapers();

        // プリロードキューを初期化する
        this.preloadQueue = new Set();
        this.preloadedImages = new Map();

        // ユーザー壁紙配列を初期化する
        this.userWallpapers = [];

        // その他のプロパティを初期化する
        this.activeOption = null;

        // ユーザー壁紙を読み込む
        this.loadUserWallpapers();

        // イベントリスナーおよびその他の設定を初期化する
        this.initializeEventListeners();
        this.initialize();

        // Bing 壁紙を初期化する
        this.bingWallpapers = [];
        this.initBingWallpapers();
    }

    // 新規メソッド：プリセット壁紙リストを初期化する
    initializePresetWallpapers() {
        this.presetWallpapers = [
            {
                url: './../images/wallpapers/wallpaper-1.jpg',
                title: 'Foggy Forest'
            },
            {
                url: './../images/wallpapers/wallpaper-2.jpg',
                title: 'Mountain Lake'
            },
            {
                url: './../images/wallpapers/wallpaper-3.jpg',
                title: 'Sunset Beach'
            },
            {
                url: '../images/wallpapers/wallpaper-4.jpg',
                title: 'City Night'
            },
            {
                url: './../images/wallpapers/wallpaper-5.jpg',
                title: 'Aurora'
            },
            {
                url: './../images/wallpapers/wallpaper-6.jpg',
                title: 'Desert Dunes'
            },
            {
                url: './../images/wallpapers/wallpaper-7.jpg',
                title: 'Mountain View'
            },
            {
                url: './../images/wallpapers/wallpaper-8.jpg',
                title: 'Forest Lake'
            },
            {
                url: './../images/wallpapers/wallpaper-9.jpg',
                title: 'Sunset Hills'
            },
            {
                url: './../images/wallpapers/wallpaper-10.jpg',
                title: 'Ocean View'
            }
        ];
    }

    // loadPresetWallpapers メソッドを修正し、エラー処理を追加する
    async loadPresetWallpapers() {
        const wallpaperContainer = document.querySelector('.wallpaper-options');
        if (!wallpaperContainer) {
            console.error('Wallpaper container not found');
            return;
        }

        wallpaperContainer.innerHTML = '';

        // プリセット壁紙を追加する
        if (Array.isArray(this.presetWallpapers)) {
            this.presetWallpapers.forEach(preset => {
                const option = this.createWallpaperOption(preset.url, preset.title);
                wallpaperContainer.appendChild(option);
            });
        }

        // ユーザーがアップロードした壁紙を追加する
        if (Array.isArray(this.userWallpapers)) {
            this.userWallpapers.forEach(wallpaper => {
                const option = this.createWallpaperOption(
                    wallpaper.url,
                    chrome.i18n.getMessage('uploadedWallpaperBadge'),
                    true
                );
                wallpaperContainer.appendChild(option);
            });
        }
    }

    initialize() {
        this.preloadWallpapers();
        this.loadPresetWallpapers();
        this.initializeWallpaper().then(() => {
            document.documentElement.classList.remove('loading-wallpaper');
        });
    }

    initializeEventListeners() {
        // アップロードイベントリスナーを初期化する
        this.uploadInput.addEventListener('change', (event) => this.handleFileUpload(event));

        // リセットボタンのイベントリスナーを初期化する
        const resetButton = document.getElementById('reset-wallpaper');
        if (resetButton) {
            resetButton.addEventListener('click', () => this.resetWallpaper());
        }

        // 画像読み込みエラー処理を追加する
        window.addEventListener('error', (e) => this.handleImageError(e), true);

        // キャッシュ確認ボタンのイベントリスナーを追加する
        const checkCacheButton = document.getElementById('check-wallpaper-cache');
        if (checkCacheButton) {
            checkCacheButton.addEventListener('click', () => this.checkWallpaperCache());
        }

        // 単色背景オプションのクリックイベント
        document.querySelectorAll('.settings-bg-option').forEach(option => {
            option.addEventListener('click', () => {
                this.handleBackgroundOptionClick(option);
            });
        });

        // 壁紙オプションのクリックイベント
        document.querySelectorAll('.wallpaper-option').forEach(option => {
            option.addEventListener('click', () => {
                this.handleWallpaperOptionClick(option);
            });
        });
    }

    handleBackgroundOptionClick(option) {
        // すべてのオプションの active 状態を解除する
        this.clearAllActiveStates();

        // 現在のオプションを active に設定する
        option.classList.add('active');
        this.activeOption = option;

        // 単色背景を適用する
        const bgClass = option.getAttribute('data-bg');
        // ダークモードかどうかを確認する
        const isDarkMode = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDarkMode) {
            // ダークモードでは暗い背景を維持する
            document.documentElement.className = bgClass;
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.className = bgClass;
        }

        // 壁紙をクリアする
        this.clearWallpaper();
        localStorage.setItem('useDefaultBackground', 'true');

        // ウェルカムメッセージの色を更新する
        const welcomeElement = document.getElementById('welcome-message');
        if (welcomeElement && window.WelcomeManager) {
            window.WelcomeManager.adjustTextColor(welcomeElement);
        }
    }

    handleWallpaperOptionClick(option) {
        // すべてのオプションの active 状態を解除する
        this.clearAllActiveStates();

        // 現在のオプションを active に設定する
        option.classList.add('active');
        this.activeOption = option;

        // 壁紙を適用する
        const wallpaperUrl = option.getAttribute('data-wallpaper-url');
        this.setWallpaper(wallpaperUrl);

        // 単色背景をクリアする
        document.documentElement.className = '';
        localStorage.removeItem('useDefaultBackground');
    }

    clearAllActiveStates() {
        // すべての単色背景オプションの active 状態を解除する
        document.querySelectorAll('.settings-bg-option').forEach(option => {
            option.classList.remove('active');
        });

        // すべての壁紙オプションの active 状態を解除する
        document.querySelectorAll('.wallpaper-option').forEach(option => {
            option.classList.remove('active');
        });
        // すべての Bing 壁紙オプションの active 状態を解除する
        document.querySelectorAll('.bing-wallpaper-item').forEach(option => {
            option.classList.remove('active');
        });
    }

    // プリロードメソッドを最適化する
    preloadWallpapers() {
        this.presetWallpapers.forEach(preset => {
            if (!this.preloadedImages.has(preset.url)) {
                const img = new Image();
                img.src = preset.url;
                this.preloadQueue.add(preset.url);

                img.onload = () => {
                    this.preloadedImages.set(preset.url, img);
                    this.preloadQueue.delete(preset.url);
                };
            }
        });
    }

    // 壁紙の状態を初期化する
    async initializeWallpaper() {
        const savedWallpaper = localStorage.getItem('originalWallpaper');
        const useDefaultBackground = localStorage.getItem('useDefaultBackground');
        const savedBg = localStorage.getItem('selectedBackground');
        const isDarkMode = document.documentElement.getAttribute('data-theme') === 'dark';

        // すべての選択状態をクリアする
        this.clearAllActiveStates();

        if (useDefaultBackground === 'true') {
            // 単色背景を使用する場合、対応するオプションをアクティブにする
            const bgClass = savedBg || 'gradient-background-7';
            const bgOption = document.querySelector(`.settings-bg-option[data-bg="${bgClass}"]`);

            if (bgOption) {
                bgOption.classList.add('active');
                this.activeOption = bgOption;
                // ダークモードでは暗い背景を維持する
                if (isDarkMode) {
                    document.documentElement.className = bgClass;
                    document.documentElement.setAttribute('data-theme', 'dark');
                } else {
                    document.documentElement.className = bgClass;
                }
            }
            return;
        }

        if (savedWallpaper) {
            // 壁紙を使用する場合、対応するオプションを検索する（ユーザーアップロード壁紙を含む）
            let wallpaperOption = document.querySelector(`.wallpaper-option[data-wallpaper-url="${savedWallpaper}"]`);

            // 対応するオプションが見つからない場合、ユーザーがアップロードした壁紙の可能性がある
            if (!wallpaperOption) {
                // 壁紙オプションを再読み込みする
                await this.loadPresetWallpapers();
                wallpaperOption = document.querySelector(`.wallpaper-option[data-wallpaper-url="${savedWallpaper}"]`);
            }

            if (wallpaperOption) {
                wallpaperOption.classList.add('active');
                this.activeOption = wallpaperOption;
            }

            await new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    this.applyWallpaper(savedWallpaper);
                    resolve();
                };
                img.onerror = resolve;
                img.src = savedWallpaper;
            });
        } else {
            // 保存された壁紙も背景もない場合、デフォルト背景を使用する
            const defaultBgOption = document.querySelector('.settings-bg-option[data-bg="gradient-background-7"]');
            if (defaultBgOption) {
                defaultBgOption.classList.add('active');
                this.activeOption = defaultBgOption;
                document.documentElement.className = 'gradient-background-7';
                localStorage.setItem('useDefaultBackground', 'true');
                localStorage.setItem('selectedBackground', 'gradient-background-7');
            }
        }
    }

    // 壁紙をリセットする
    resetWallpaper() {
        // すべての選択状態をクリアする
        this.clearAllActiveStates();
        this.clearWallpaper();

        // デフォルト背景を設定する
        const defaultBgOption = document.querySelector('.settings-bg-option[data-bg="gradient-background-7"]');
        if (defaultBgOption) {
            defaultBgOption.classList.add('active');
            this.activeOption = defaultBgOption;
            document.documentElement.className = 'gradient-background-7';
            // デフォルト背景設定を保存する
            localStorage.setItem('useDefaultBackground', 'true');
            localStorage.setItem('selectedBackground', 'gradient-background-7');
        }

        // ローカライズされた成功メッセージを使用する
        alert(chrome.i18n.getMessage('wallpaperResetSuccess'));
    }

    // 壁紙スタイルをクリアする
    clearWallpaper() {
        document.body.classList.remove('has-wallpaper');
        document.body.style.removeProperty('--wallpaper-image');
        document.body.style.backgroundImage = 'none';
        this.mainElement.style.backgroundImage = 'none';
    }

    // 壁紙適用メソッドを修正する
    applyWallpaper(url) {
        const backgroundStyle = {
            backgroundImage: `url("${url}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            backgroundAttachment: 'fixed'
        };

        // requestAnimationFrame を使用してスタイル更新を次のフレームで実行する
        requestAnimationFrame(() => {
            document.body.classList.add('has-wallpaper');
            document.body.style.setProperty('--wallpaper-image', `url("${url}")`);
            Object.assign(this.mainElement.style, backgroundStyle);
            Object.assign(document.body.style, backgroundStyle);

            // ウェルカムメッセージの色を更新する
            const welcomeElement = document.getElementById('welcome-message');
            if (welcomeElement && window.WelcomeManager) {
                window.WelcomeManager.adjustTextColor(welcomeElement);
            }
        });
    }

    // 新しい壁紙を設定する
    async setWallpaper(url) {
        if (!url) return;

        try {
            // Unsplash 画像の場合、最適化パラメータを追加する
            if (url.includes('images.unsplash.com')) {
                url = `${url}?q=80&w=1920&auto=format&fit=crop`;
            }

            localStorage.removeItem('useDefaultBackground');
            document.querySelectorAll('.settings-bg-option').forEach(option => {
                option.classList.remove('active');
            });
            document.documentElement.className = '';
            await this.applyAndSaveWallpaper(url);
        } catch (error) {
            console.error('壁紙の設定に失敗しました:', error);
            alert('壁紙の設定に失敗しました。もう一度お試しください');
        }
    }

    // applyAndSaveWallpaper メソッドを修正する
    async applyAndSaveWallpaper(dataUrl) {
        try {
            // 新しい壁紙を保存する前に、関連するすべてのストレージをクリアする
            this.clearWallpaperCache();

            // ストレージサイズを削減するために画像データを圧縮する
            const compressedDataUrl = await this.compressImageForStorage(dataUrl);

            try {
                // 圧縮後のデータを保存する
                localStorage.setItem('originalWallpaper', compressedDataUrl);
            } catch (storageError) {
                console.warn('壁紙をローカルストレージに保存できません。メモリのみに保存します');
            }

            // メモリキャッシュを更新する
            if (this.wallpaperCache) {
                URL.revokeObjectURL(this.wallpaperCache.src);
                this.wallpaperCache.src = '';
            }
            this.wallpaperCache = new Image();
            this.wallpaperCache.src = dataUrl;

            // 壁紙を適用する
            await this.applyWallpaper(dataUrl);
        } catch (error) {
            console.error('Failed to save wallpaper:', error);
            alert('壁紙の設定に失敗しました。もう一度お試しください');
        }
    }

    // 新規メソッド：画像データを圧縮する
    async compressImageForStorage(dataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                // 圧縮後のサイズを計算する（最大幅 1920px）
                const maxWidth = 1920;
                const scale = Math.min(1, maxWidth / img.width);
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;

                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                // データサイズを削減するために低品質を使用する
                const compressedDataUrl = canvas.toDataURL('image/jpeg', 1);

                // メモリを解放する
                URL.revokeObjectURL(img.src);
                resolve(compressedDataUrl);
            };
            img.src = dataUrl;
        });
    }

    // サムネイルを作成する
    createThumbnail(dataUrl, callback) {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const thumbnailSize = { width: 200, height: 200 };

            canvas.width = thumbnailSize.width;
            canvas.height = thumbnailSize.height;
            ctx.drawImage(img, 0, 0, thumbnailSize.width, thumbnailSize.height);

            const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.7);
            callback(thumbnailDataUrl);
        };
        img.src = dataUrl;
    }

    // ファイルアップロードを処理する
    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!this.validateFile(file)) return;

        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const compressedDataUrl = await this.compressImageForStorage(e.target.result);

                // ユーザー壁紙リストに保存する
                this.userWallpapers.unshift({
                    url: compressedDataUrl,
                    title: 'カスタム壁紙',
                    timestamp: Date.now()
                });

                // 上限枚数を変更する（例: 10枚に変更）
                const MAX_WALLPAPERS = 1;
                if (this.userWallpapers.length > MAX_WALLPAPERS) {
                    // 最も古い壁紙を削除する
                    const removedWallpapers = this.userWallpapers.splice(MAX_WALLPAPERS);
                    // 削除された壁紙のリソースをクリアする
                    removedWallpapers.forEach(wallpaper => {
                        if (wallpaper.url) {
                            URL.revokeObjectURL(wallpaper.url);
                        }
                    });
                }

                // localStorage に保存する
                try {
                    localStorage.setItem('userWallpapers', JSON.stringify(this.userWallpapers));
                } catch (storageError) {
                    console.warn('Storage quota exceeded, removing oldest wallpapers');
                    // ストレージが失敗した場合、保存できるまで古い壁紙を削除し続ける
                    while (this.userWallpapers.length > 1) {
                        this.userWallpapers.pop();
                        try {
                            localStorage.setItem('userWallpapers', JSON.stringify(this.userWallpapers));
                            break;
                        } catch (e) {
                            continue;
                        }
                    }
                }

                await this.loadPresetWallpapers();
                await this.setWallpaper(compressedDataUrl);

            } catch (error) {
                console.error('壁紙の処理中にエラーが発生しました:', error);
                alert('壁紙の設定に失敗しました。もう一度お試しください');
            }
        };
        reader.onerror = () => alert(chrome.i18n.getMessage('fileReadError'));
        reader.readAsDataURL(file);

        event.target.value = '';
    }

    // アップロードされたファイルを検証する
    validateFile(file) {
        if (!file) return false;
        if (!file.type.startsWith('image/')) {
            alert(chrome.i18n.getMessage('pleaseUploadImage'));
            return false;
        }
        if (file.size > 10 * 1024 * 1024) {
            alert(chrome.i18n.getMessage('imageSizeExceeded'));
            return false;
        }
        return true;
    }

    // 最大画面解像度を取得する
    getMaxScreenResolution() {
        const pixelRatio = window.devicePixelRatio || 1;
        let maxWidth = window.screen.width;
        let maxHeight = window.screen.height;

        // 基準解像度を 1920x1080 に設定する
        const baseWidth = 1920;
        const baseHeight = 1080;

        // 高解像度ディスプレイの場合、解像度を適度に上げるが 2K を超えない
        if (pixelRatio > 1) {
            maxWidth = Math.min(maxWidth * pixelRatio, 2560);
            maxHeight = Math.min(maxHeight * pixelRatio, 1440);
        }

        // 小さい方の値を返す：実際の解像度または基準解像度
        return {
            width: Math.min(maxWidth, baseWidth),
            height: Math.min(maxHeight, baseHeight)
        };
    }

    // 最大ファイルサイズを計算する
    calculateMaxFileSize() {
        const maxResolution = this.getMaxScreenResolution();
        const pixelCount = maxResolution.width * maxResolution.height;
        const baseSize = pixelCount * 4; // 4 bytes per pixel (RGBA)

        // 圧縮率を簡略化する
        let compressionRatio = 0.7; // デフォルト 70% 品質
        if (pixelCount > 1920 * 1080) {
            compressionRatio = 0.5; // より高い解像度では 50% 品質を使用する
        }

        // 最終ファイルサイズを 2MB〜5MB の範囲に制限する
        const maxSize = Math.round(baseSize * compressionRatio);
        return Math.min(Math.max(maxSize, 2 * 1024 * 1024), 5 * 1024 * 1024);
    }

    // 壁紙を圧縮して設定する
    compressAndSetWallpaper(img, maxResolution) {
        // まず低品質プレビューを生成して表示する
        const previewCanvas = document.createElement('canvas');
        const previewCtx = previewCanvas.getContext('2d');
        const previewWidth = Math.round(img.width * 0.1);
        const previewHeight = Math.round(img.height * 0.1);

        previewCanvas.width = previewWidth;
        previewCanvas.height = previewHeight;
        previewCtx.drawImage(img, 0, 0, previewWidth, previewHeight);

        // ぼかしプレビューを表示する
        const previewUrl = previewCanvas.toDataURL('image/jpeg', 0.5);
        this.setWallpaper(previewUrl);

        // 次に高品質版を非同期処理する
        requestAnimationFrame(() => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // 画像の比率を維持する
            const ratio = Math.min(
                maxResolution.width / img.width,
                maxResolution.height / img.height
            );

            const width = Math.round(img.width * ratio);
            const height = Math.round(img.height * ratio);

            canvas.width = width;
            canvas.height = height;

            // より良い画像スムージングアルゴリズムを使用する
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            ctx.drawImage(img, 0, 0, width, height);

            // より高い圧縮品質を使用する
            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
            this.setWallpaper(compressedDataUrl);
        });
    }

    // 画像読み込みエラーを処理する
    handleImageError(e) {
        if (e.target.tagName === 'IMG' || e.target.tagName === 'IMAGE') {
            console.error('画像の読み込みに失敗しました:', e.target.src);
            if (e.target.src !== this.defaultWallpaper) {
                this.setWallpaper(this.defaultWallpaper);
            }
        }
    }

    // 新規メソッド：壁紙オプション要素を作成する
    createWallpaperOption(url, title, isUploaded = false) {
        const option = document.createElement('div');
        option.className = 'wallpaper-option';
        option.dataset.wallpaperUrl = url;
        option.title = title;
        option.style.backgroundImage = `url('${url}')`;

        // アップロードされた壁紙の場合、識別バッジを追加する
        if (isUploaded) {
            const badge = document.createElement('span');
            badge.className = 'uploaded-wallpaper-badge';
            badge.textContent = chrome.i18n.getMessage('uploadedWallpaperBadge');
            option.appendChild(badge);
        }

        option.addEventListener('click', () => {
            document.querySelectorAll('.settings-bg-option').forEach(opt => {
                opt.classList.remove('active');
            });
            document.querySelectorAll('.wallpaper-option').forEach(opt => {
                opt.classList.remove('active');
            });
            option.classList.add('active');
            document.documentElement.className = '';
            this.setWallpaper(url);
        });

        return option;
    }

    // 新規：サムネイル生成メソッド
    generateThumbnail(imageUrl) {
        return new Promise((resolve, reject) => {
            const img = new Image();

            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                // 適切なサムネイルサイズを計算する
                const maxSize = 150; // より小さいサムネイルサイズ
                const ratio = Math.min(maxSize / img.width, maxSize / img.height);
                const width = Math.round(img.width * ratio);
                const height = Math.round(img.height * ratio);

                canvas.width = width;
                canvas.height = height;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, width, height);

                // WebP 形式を使用する（ブラウザがサポートしている場合）
                if (this.supportsWebP()) {
                    resolve(canvas.toDataURL('image/webp', 0.8));
                } else {
                    resolve(canvas.toDataURL('image/jpeg', 0.8));
                }
            };

            img.onerror = reject;
            img.src = imageUrl;
        });
    }

    // WebP サポートを確認する
    supportsWebP() {
        const canvas = document.createElement('canvas');
        return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    }

    // キャッシュをクリアするメソッドを追加する
    clearWallpaperCache() {
        if (this.wallpaperCache) {
            URL.revokeObjectURL(this.wallpaperCache.src);
            this.wallpaperCache.src = '';
            this.wallpaperCache = null;
        }

        localStorage.removeItem('originalWallpaper');
        localStorage.removeItem('selectedWallpaper');
        localStorage.removeItem('wallpaperThumbnail');
        // ユーザー壁紙リストはクリアしない
        // localStorage.removeItem('userWallpapers');
    }

    // オンライン壁紙を読み込むメソッドを追加する
    loadOnlineWallpapers() {
        const container = document.querySelector('.wallpaper-options-container');
        if (!container) return;

        this.onlineWallpapers.forEach(wallpaper => {
            const option = document.createElement('div');
            option.className = 'wallpaper-option';
            option.setAttribute('data-wallpaper-url', wallpaper.url);

            // サムネイルを作成する
            const img = document.createElement('img');
            img.src = wallpaper.thumbnail;
            img.alt = 'Online Wallpaper';
            img.className = 'wallpaper-thumbnail';

            option.appendChild(img);
            container.appendChild(option);

            // クリックイベントを追加する
            option.addEventListener('click', () => {
                this.setWallpaper(wallpaper.url);
            });
        });
    }

    // 新規メソッド：ユーザー壁紙を読み込む
    loadUserWallpapers() {
        try {
            const savedWallpapers = localStorage.getItem('userWallpapers');
            if (savedWallpapers) {
                this.userWallpapers = JSON.parse(savedWallpapers);
                // 各壁紙の有効性を検証する
                this.userWallpapers = this.userWallpapers.filter(wallpaper => {
                    return wallpaper && wallpaper.url && typeof wallpaper.url === 'string';
                });
                // localStorage を更新する
                localStorage.setItem('userWallpapers', JSON.stringify(this.userWallpapers));
            }
        } catch (error) {
            console.error('Failed to load user wallpapers:', error);
            this.userWallpapers = [];
        }
    }

    // getLocalizedMessage メソッドを修正してパラメータをサポートする
    getLocalizedMessage(key, fallback, substitutions = []) {
        try {
            const message = chrome.i18n.getMessage(key, substitutions);
            return message || fallback;
        } catch (error) {
            console.warn(`Failed to get localized message for key: ${key}`, error);
            if (substitutions.length > 0) {
                // 置換パラメータがある場合、fallback 内のプレースホルダーを手動で置換する
                return fallback.replace(/\$1/g, substitutions[0])
                             .replace(/\$2/g, substitutions[1]);
            }
            return fallback;
        }
    }

    // 解像度警告表示コードを修正する
    handleFileRead(e, file, maxSize) {
        const img = new Image();
        img.onload = () => {
            const maxResolution = this.getMaxScreenResolution();

            if (img.width < maxResolution.width || img.height < maxResolution.height) {
                // 解像度パラメータを渡す
                const warning = this.getLocalizedMessage(
                    'lowResolutionWarning',
                    `画像の解像度が低すぎます。最良の結果を得るには少なくとも ${maxResolution.width}x${maxResolution.height} の画像を使用することをお勧めします`,
                    [maxResolution.width.toString(), maxResolution.height.toString()]
                );
                alert(warning);
            }

            try {
                if (file.size <= maxSize) {
                    this.setWallpaper(e.target.result);
                } else {
                    this.compressAndSetWallpaper(img, maxResolution);
                }
            } catch (error) {
                console.error('壁紙の処理中にエラーが発生しました:', error);
                alert(this.getLocalizedMessage('wallpaperSetError', '壁紙の設定に失敗しました。もう一度お試しください'));
            } finally {
                URL.revokeObjectURL(img.src);
            }
        };
        img.onerror = () => {
            alert(this.getLocalizedMessage('imageLoadError', '画像の読み込みに失敗しました。別の画像をお試しください'));
            URL.revokeObjectURL(img.src);
        };
        img.src = e.target.result;
    }

    // Bing 壁紙を初期化する
    async initBingWallpapers() {
        try {
            // 8日分の Bing 壁紙を取得する
            const wallpapers = await this.fetchBingWallpapers(4);
            this.bingWallpapers = wallpapers;

            // 壁紙をレンダリングする
            this.renderBingWallpapers();
        } catch (error) {
            console.error('Failed to initialize Bing wallpapers:', error);
        }
    }

    // Bing 壁紙を取得する
    async fetchBingWallpapers(count = 4) {
        try {
            // 中国の Bing API を使用し、UHD パラメータを追加して高解像度壁紙を取得する
            const response = await fetch(
                `https://cn.bing.com/HPImageArchive.aspx?format=js&idx=0&n=${count}&mkt=zh-CN&uhd=1&uhdwidth=3840&uhdheight=2160`
            );
            const data = await response.json();

            if (!data?.images) {
                console.error('No images data in response');
                return [];
            }

            // 分割代入とアロー関数を使用してコードを簡略化する
            return data.images.map(({ url, title, copyright, startdate }) => ({
                // 中国の Bing ドメインを使用する
                url: `https://cn.bing.com${url}`,
                title: title || copyright?.split('(')[0]?.trim() || 'Bing Wallpaper',
                copyright,
                date: startdate
            }));
        } catch (error) {
            console.error('Failed to fetch Bing wallpapers:', error);
            return [];
        }
    }

    // Bing 壁紙をレンダリングする
    renderBingWallpapers() {
        const container = document.querySelector('.bing-wallpapers-grid');
        if (!container) return;

        container.innerHTML = '';
        const fragment = document.createDocumentFragment();
        this.bingWallpapers.forEach(wallpaper =>
            fragment.appendChild(this.createBingWallpaperElement(wallpaper))
        );
        container.appendChild(fragment);
    }

    // Bing 壁紙要素を作成する
    createBingWallpaperElement(wallpaper) {
        const { url, title, date } = wallpaper;
        const element = document.createElement('div');
        element.className = 'bing-wallpaper-item';
        element.setAttribute('data-wallpaper-url', url);
        element.title = title;
        element.innerHTML = `
            <div class="bing-wallpaper-thumbnail" style="background-image: url(${url})"></div>
            <div class="bing-wallpaper-info">
                <div class="bing-wallpaper-title">${title}</div>
                <div class="bing-wallpaper-date">${this.formatDate(date)}</div>
            </div>
        `;

        // クリックイベントを修正し、handleWallpaperOptionClick を使用する
        element.addEventListener('click', () => {
            this.handleWallpaperOptionClick(element);
        });

        return element;
    }

    // 日付をフォーマットする
    formatDate(dateStr) {
        try {
            const year = dateStr.slice(0, 4);
            const month = parseInt(dateStr.slice(4, 6));
            const day = parseInt(dateStr.slice(6, 8));
            const date = new Date(year, month - 1, day);
            return `${month}月${day}日`;
        } catch (error) {
            console.error('Error formatting date:', error);
            return dateStr;
        }
    }
}

function optimizeMemoryUsage(img) {
    // 圧縮完了後に元の画像のメモリを解放する
    const url = img.src;
    img.onload = null;
    img.src = '';
    URL.revokeObjectURL(url);
}
