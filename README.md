# WebMeter

[OpenOWON](https://github.com/halucinatedhex/OpenOWON) を入れたOWON XDM1241 / XDM1041を、ChromeからUSBで操作する測定アプリです。値の表示、15 ms周期のグラフ、統計、CSV記録、メーターの電源OFFができます。

**状態: v0.9.7。** 実機(XDM1241、OpenOWON 0.2.5)で、接続、15 msモードの測定(DC電圧、実測17.1 ms周期、58回/秒)、CSVの自動保存、電源OFFを確認しました。そのほかの機能は、デモの模擬データで確認しています。

OWONおよびOpenOWONの公式アプリではありません。無保証です。測定対象と配線の安全は、使う人が確認してください。

## 使い方

必要なもの: Mac、Google Chrome、OpenOWON 0.2.0以降のメーター

1. `install.command` を開きます。Chromeでページが開きます。
2. 右上の**インストール**を押します。以後は単体のアプリとして起動でき、`install.command` は更新時だけ使います。
3. **メーターに接続**でUSBのポートを選びます。

`index.html` をChromeで直接開いても使えます(インストールと自動接続はできません)。

15 msの測定は、メーター本体に保存された記録を上書きします。

15 msモードでは、メーターが画面を描き直すたびに、50〜80 msほど測定値が抜けることがあります(OpenOWON 0.2.5で確認)。メーターの中で捨てられる値なので、画面の「欠落」には数えられません。前後の値の時刻は、アプリが補正します。

### 起動時の自動接続

メーターのUSBチップ(CH340)にはシリアル番号がないため、Chromeは終了するとポートの許可を忘れます。`autoconnect.mobileconfig` を入れると、`http://localhost:18241` のWebMeterだけに、このチップの使用を常に許可します(実機では未確認)。システム設定の「デバイス管理」から削除できます。

## ファイル

| ファイル | 内容 |
| --- | --- |
| `index.html` | アプリ本体 |
| `sw.js`, `manifest.webmanifest`, `icon.svg`, `icon-*.png` | インストール用 |
| `install.command` | インストールと更新用のローカルサーバー |
| `autoconnect.mobileconfig` | 自動接続用の構成プロファイル |
| `test.js` | テスト: `node test.js` |
| `docs/features.ja.md` | OpenOWON 0.2.5ユーザーガイドの日本語訳 |

## ライセンス

GPL-3.0(`LICENSE`)。`docs/features.ja.md` は、OpenOWON 0.2.5の[docs/features.md](https://github.com/halucinatedhex/OpenOWON/blob/v0.2.5/docs/features.md)を2026年12月31日に日本語へ翻訳したものです。
