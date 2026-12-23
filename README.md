# 環球狂飆 World Rush

手機橫式 3D 街機賽車。一場約 4 分鐘，從台北一路不停開過巴黎、倫敦、埃及、京都、新加坡、南極、紐約，衝上聖母峰。

- 自動油門，左手滑動轉向，右手甩尾集氣、放氮氣
- 車後與第一人稱視角
- 改車：顏色、花紋、車身、翼片、輪框、貼字，以及可混搭的動物頭、四肢、尾巴
- 連線對戰：開房間、傳房號，最多 8 人，空位由電腦車補上

鍵盤：方向鍵或 A／D 轉向，空白鍵甩尾，Shift 氮氣，C 切換視角，P 暫停。

## 開發

```
npm install
npm run dev      # 單人版 http://localhost:5178
npm run online   # 含連線對戰 http://localhost:8787
npm test
npm run pages    # 產生 docs/，供 GitHub Pages 使用
```

`net-test.mjs` 會用多個模擬玩家實測連線（需先執行 `npm run online`）。

## 連線伺服器

GitHub Pages 只提供網頁，連線對戰需要另外部署 `worker/`（Cloudflare Workers + Durable Objects）：

1. `npx wrangler login`
2. 在 `wrangler.jsonc` 的 `ALLOW` 填入遊戲網址的來源，例如 `https://帳號.github.io`
3. `npm run deploy`
4. 把 `build.mjs` 裡 `--pages` 用的伺服器網址改成自己的（或用環境變數 `SERVER` 指定），再執行 `npm run pages`

沒有設定伺服器時，遊戲會自動隱藏「和朋友玩」。

使用 [three.js](https://threejs.org/)（MIT）。
