import { ICONS } from './icons.js';

// 新機能ヒント管理クラス
class FeatureTips {
    constructor() {
        this.fadeOutDuration = 300; // フェードアウトアニメーションの時間（ミリ秒）
        this.tipQueue = []; // ヒントキュー、順番にヒントを表示するために使用
        this.isShowingTip = false; // ヒントを表示中かどうか
        this.tipsInitialized = false; // ヒントが初期化済みかどうかのフラグ
        this.isProcessing = false; // 重複処理を防ぐ
        this.checkTimeout = null; // デバウンス処理に使用
        this.hasCheckedSettingsTip = false; // 設定ヒントを確認済みかどうかのフラグ
        this.domReady = false; // DOMの準備が完了しているかのフラグ
        this.pageLoaded = false; // ページが完全に読み込まれたかのフラグ
        this.initStarted = false; // 初期化が開始済みかどうかのフラグ

        // すべてのヒントを即座に非表示にし、チラつきを防ぐ
        this.hideAllTipsImmediately();

        // DOMの読み込み完了を待つ
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.domReady = true;
                this.hideAllTipsImmediately();
                this.startInit();
            });
        } else {
            this.domReady = true;
            this.startInit();
        }

        // ページの完全な読み込みを監視
        window.addEventListener('load', () => {
            this.pageLoaded = true;
            this.startInit();
        });
    }

    // 初期化フローを開始
    startInit() {
        if (this.initStarted || !this.domReady || !this.pageLoaded) {
            return;
        }
        this.initStarted = true;
        this.init();
    }

    // すべてのヒントを即座に非表示にする
    hideAllTipsImmediately() {
        // style タグを使ってヒントを即座に非表示にし、CSS読み込み遅延によるチラつきを防ぐ
        const style = document.createElement('style');
        style.textContent = `
            .settings-update-tip {
                display: none !important;
                opacity: 0 !important;
                visibility: hidden !important;
            }
        `;
        document.head.appendChild(style);

        // 既存の古いスタイルを削除
        const oldStyle = document.getElementById('feature-tips-style');
        if (oldStyle) {
            oldStyle.remove();
        }
        style.id = 'feature-tips-style';
    }

    // ヒントのスタイルをリセット
    resetTipStyle(tipContainer) {
        // インラインスタイルと以前追加したクラスを削除
        tipContainer.style.cssText = '';
        tipContainer.classList.remove('tip-fade-out');

        // !important スタイルの影響を解除
        const style = document.getElementById('feature-tips-style');
        if (style) {
            style.remove();
        }

        // 初期スタイルを設定
        tipContainer.style.display = 'block';
        tipContainer.style.opacity = '0';
        tipContainer.style.visibility = 'visible';

        // スタイルを確実に反映させるために強制リフローを行う
        void tipContainer.offsetHeight;
    }

    // 初期化
    async init() {
        try {
            // 現在のバージョン番号を取得
            this.currentVersion = await this.getExtensionVersion();
            console.log('[FeatureTips] 現在のバージョン:', this.currentVersion);

            // バージョン更新を確認
            await this.checkVersionUpdate();

            // ヒントキューの処理を開始
            setTimeout(() => {
                this.processNextTip();
            }, 1000);
        } catch (error) {
            console.error('[FeatureTips] 初期化エラー:', error);
        }
    }

    // 拡張機能のバージョン番号を取得
    async getExtensionVersion() {
        const manifest = chrome.runtime.getManifest();
        return manifest.version;
    }

    // バージョン更新を確認
    async checkVersionUpdate() {
        const lastVersion = localStorage.getItem('lastVersion');
        console.log('[FeatureTips] 現在のバージョン:', this.currentVersion, '前回のバージョン:', lastVersion);

        if (!lastVersion || this.isNewerVersion(this.currentVersion, lastVersion)) {
            // このバージョンのすべての新機能ヒントを取得
            const features = await this.getVersionFeatures(lastVersion, this.currentVersion);
            console.log('[FeatureTips] 新機能リスト:', features);

            // 新機能ヒントをキューに追加
            for (const feature of features) {
                this.queueShowTips(feature);
            }

            // 保存されているバージョン番号を更新
            localStorage.setItem('lastVersion', this.currentVersion);
        }
    }

    // バージョン番号を比較
    isNewerVersion(current, last) {
        if (!last) return true;

        const currentParts = current.split('.').map(Number);
        const lastParts = last.split('.').map(Number);

        for (let i = 0; i < currentParts.length; i++) {
            if (currentParts[i] > (lastParts[i] || 0)) return true;
            if (currentParts[i] < (lastParts[i] || 0)) return false;
        }
        return false;
    }

    // バージョン間の新機能を取得
    getVersionFeatures(lastVersion, currentVersion) {
        // バージョン機能マッピングテーブル
        const versionFeatures = {
            '1.238': ['bookmarkCleanup'],
            '1.239': ['sidebarFeatures'],
            '1.241': ['searchEngineUpdate'],
            '1.243': ['customTab'],
            '1.244': ['shortcuts'],
            '1.245': ['searchSuggestions'],
        };

        const features = [];

        // 新規インストールの場合（lastVersion が null）、現在のバージョンの機能のみ表示
        if (!lastVersion) {
            const currentFeatures = versionFeatures[currentVersion];
            return currentFeatures ? currentFeatures : [];
        }

        // バージョン間のすべての新機能を取得
        for (const [version, featureList] of Object.entries(versionFeatures)) {
            if (this.isNewerVersion(version, lastVersion) &&
                !this.isNewerVersion(version, currentVersion)) {
                features.push(...featureList);
            }
        }

        return features;
    }

    // ヒントをキューに追加
    queueShowTips(featureKey) {
        const storageKey = `hasShown${featureKey}Tips`;
        const hasShownTips = localStorage.getItem(storageKey);

        console.log('[FeatureTips] ヒントを確認:', featureKey, '表示済み:', hasShownTips);

        if (!hasShownTips) {
            this.tipQueue.push({
                featureKey,
                storageKey
            });
        }
    }

    // キュー内の次のヒントを処理
    processNextTip() {
        // 処理中またはすべてのヒントを確認済みの場合は直ちに返す
        if (this.isProcessing || (this.hasCheckedSettingsTip)) {
            return;
        }

        console.log('[FeatureTips] 次のヒントを処理, キュー長:', this.tipQueue.length, '表示中:', this.isShowingTip);

        if (this.isShowingTip || this.tipQueue.length === 0) {
            // 新機能ヒントがないか表示が完了した場合、設定ヒントの表示が必要か確認
            if (!this.isShowingTip && this.tipQueue.length === 0 && !this.hasCheckedSettingsTip) {
                console.log('[FeatureTips] 新機能ヒントキューが空のため、設定ヒントを確認');
                this.isProcessing = true;
                this.checkSettingsTip();
            }
            return;
        }

        this.isProcessing = true;
        const { featureKey, storageKey } = this.tipQueue.shift();
        this.isShowingTip = true;

        requestAnimationFrame(() => {
            this.showTips(featureKey);
            localStorage.setItem(storageKey, 'true');
        });
    }

    // 設定ヒントの表示が必要か確認
    checkSettingsTip() {
        if (this.checkTimeout) {
            clearTimeout(this.checkTimeout);
        }

        // 設定ヒントを既に確認済みの場合は直ちに返す
        if (this.hasCheckedSettingsTip && localStorage.getItem('settingsUpdateTipShown') === 'true') {
            this.isProcessing = false;
            return;
        }

        this.hasCheckedSettingsTip = true;
        this.checkTimeout = setTimeout(() => {
            const settingsTipShown = localStorage.getItem('settingsUpdateTipShown') === 'true';
            if (!settingsTipShown) {
                console.log('[FeatureTips] 設定ヒントを表示');
                this.showSettingsUpdateTip();
            } else {
                this.isProcessing = false;
            }
        }, 100);
    }

    // 新機能ヒントを表示
    showTips(featureKey) {
        console.log('[FeatureTips] ヒントを表示:', featureKey);

        const tipsElement = document.createElement('div');
        tipsElement.className = 'feature-tips';

        // メッセージテキストを取得し \n を <br> に変換
        const messageText = chrome.i18n.getMessage(featureKey + 'Feature').replace(/\n/g, '<br>');

        tipsElement.innerHTML = `
      <div class="feature-tips-content">
        <div class="tip-content">
          ${ICONS.info}
          <div class="tip-text">
            <div class="feature-tips-title">${chrome.i18n.getMessage('newFeatureTitle')}</div>
            <div class="feature-description">${messageText}</div>
          </div>
          <button class="tip-close" aria-label="ヒントを閉じる">
            ${ICONS.close}
          </button>
        </div>
      </div>
    `;

        document.body.appendChild(tipsElement);

        // 閉じるボタンのイベントリスナーを追加
        const closeButton = tipsElement.querySelector('.tip-close');
        closeButton.addEventListener('click', () => {
            this.closeTips(tipsElement);
        });
    }

    // ヒントを閉じる
    closeTips(tipsElement) {
        tipsElement.style.opacity = '0';
        setTimeout(() => {
            tipsElement.remove();
            this.isShowingTip = false;
            this.isProcessing = false; // 処理状態をリセット
            // キュー内の次のヒントを処理
            this.processNextTip();
        }, this.fadeOutDuration);
    }

    // すべてのヒントを初期化
    initAllTips() {
        // 重複初期化を防ぐ
        if (this.tipsInitialized) {
            return;
        }
        this.tipsInitialized = true;

        // 確認状態をリセット
        this.hasCheckedSettingsTip = false;

        // DOMが完全に読み込まれていることを確認
        if (!this.domReady || !this.pageLoaded) {
            return;
        }

        // すべてのヒントを事前に非表示にする
        this.hideAllTipsImmediately();

        // ヒントの確認を開始
        this.startTipsCheck();
    }

    // 設定更新ヒントを表示
    showSettingsUpdateTip() {
        if (this.isShowingTip || !this.domReady || !this.pageLoaded) {
            return;
        }

        // localStorageを確認し、既に表示済みの場合は直ちに返す
        if (localStorage.getItem('settingsUpdateTipShown') === 'true') {
            this.isShowingTip = false;
            this.isProcessing = false;
            return;
        }

        this.isShowingTip = true;
        const tipContainer = document.querySelector('.settings-update-tip');
        if (tipContainer) {
            console.log('[FeatureTips] 設定更新ヒントを表示');

            // ヒントのスタイルをリセット
            this.resetTipStyle(tipContainer);

            // requestAnimationFrame と setTimeout を使ってアニメーションを滑らかにする
            requestAnimationFrame(() => {
                setTimeout(() => {
                    tipContainer.style.opacity = '1';
                }, 50);
            });

            const closeButton = tipContainer.querySelector('.tip-close');
            if (closeButton) {
                const newCloseButton = closeButton.cloneNode(true);
                closeButton.parentNode.replaceChild(newCloseButton, closeButton);

                newCloseButton.addEventListener('click', () => {
                    tipContainer.classList.add('tip-fade-out');
                    tipContainer.style.opacity = '0';
                    setTimeout(() => {
                        tipContainer.style.display = 'none';
                        localStorage.setItem('settingsUpdateTipShown', 'true');
                        this.isShowingTip = false;
                        this.isProcessing = false;
                    }, 300);
                });
            } else {
                console.warn('[FeatureTips] 設定ヒントの閉じるボタンが見つかりません');
                this.isShowingTip = false;
                this.isProcessing = false;
            }
        } else {
            console.warn('[FeatureTips] 設定ヒントのコンテナが見つかりません');
            this.isShowingTip = false;
            this.isProcessing = false;
        }
    }

    // ヒントの確認を開始
    startTipsCheck() {
        if (this.checkTimeout) {
            clearTimeout(this.checkTimeout);
        }

        // ページとDOMの両方が読み込み完了していることを確認
        if (!this.domReady || !this.pageLoaded) {
            return;
        }

        this.checkTimeout = setTimeout(() => {
            if (this.tipQueue.length === 0 && !this.isShowingTip && !this.isProcessing) {
                this.processNextTip();
            }
        }, 1000);
    }
}

// シングルトンインスタンスをエクスポート
export const featureTips = new FeatureTips();
