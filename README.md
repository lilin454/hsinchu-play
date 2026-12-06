# 風城好好玩｜Hsinchu Play!

跟著風出發，玩轉新竹！ — Catch the Wind, Explore Hsinchu! — 風に乗って、新竹を楽しもう！

三語（繁體中文／English／日本語）的新竹城市行銷網頁遊戲：6 款遊戲（各 5 關）、OpenStreetMap 探索地圖、文化手冊、收藏與成就。
無需帳號，進度存在瀏覽器 localStorage。

## 開發
```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # 輸出到 dist/
```
需以 http(s) 提供（OpenStreetMap 圖磚需要 Referer，不能用 file:// 開啟）。

## 操作
W/A/S/D 或方向鍵、Space、Shift、V（視角）、Esc（暫停）；觸控裝置有虛擬按鈕。

## 技術
Vite + React + TypeScript、three.js、Leaflet、zustand、WebAudio 合成音效。
地圖資料 © OpenStreetMap contributors。新竹市青年發展中心 logo 置於 `public/assets/yd-logo.png`。
