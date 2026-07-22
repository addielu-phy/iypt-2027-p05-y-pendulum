# IYPT 2027 P05 — Y形擺（Bowditch Pendulum）互動模擬

可直接部署至 GitHub Pages 的純靜態科學模擬器。核心目標是把**可驗證的小振幅理論**、**真實維持繩長的3D幾何**、**手動頻率比教學工具**與**明確標示邊界的解耦非線性近似**放在同一個儀器型資料面板中。

## 功能

- Three.js真3D Y形擺：OrbitControls旋轉、縮放、重設視角。
- 頂視等比例x–y Lissajous軌跡。
- 位移、速度與兩主模態相位圖切換。
- Y形幾何推導模式：`Lx=Ll`、`Ly=h+Ll`。
- 教學探索模式：手動設定`ωx:ωy=p:q`，醒目標示不一定對應幾何。
- 線性解析模式與固定`dt=1/240 s`的雙模態RK4非線性近似。
- 有理數逼近、相對誤差、無阻尼理論閉合時間。
- CSV（含`time_s,x_m,y_m,z_m,vx_m_s,vy_m_s,mode,parameters`）。
- 3D＋頂視＋時間圖合成PNG。
- URL hash參數重現、複製參數摘要。
- 手機單欄版面、鍵盤操作、ARIA狀態、`prefers-reduced-motion`。

## 物理模型

固定點：

```text
PL=(-a,0,0), PR=(a,0,0), s=2a
h=sqrt(Lu²-a²), Lu>a
```

小振幅有效擺長與頻率：

```text
Lx=Ll              ωx=sqrt(g/Ll)
Ly=h+Ll            ωy=sqrt(g/(h+Ll))
r=ωx/ωy=sqrt((h+Ll)/Ll)
```

線性位移解：

```text
x=Ll sin(αx) exp(-γx t) cos(ωx t)
y=(h+Ll) sin(αy) exp(-γy t) cos(ωy t+Δφ)
```

每幀以`x,y`重建結點與擺錘z座標，並檢查三條繩長。詳見[`physics.md`](physics.md)。

## 模型層級與限制

1. **小振幅線性解析模式**是主要、可直接驗證的模型。
2. **手動頻率比模式**是線性教學工具，不保證對應目前幾何，不能與非線性模式同時啟用。
3. **解耦非線性模式**只使用幾何有效擺長，積分兩個`sin θ`方程；不是完整含質量結點、瞬時繩張力耦合、鬆弛與三維約束的精確Bowditch pendulum模型。
4. 沒有內建或捏造實驗數據。
5. 真實裝置的繩質量、結點摩擦、空氣阻力、弦伸長、固定點不對稱與大角度三維耦合需用實驗殘差另行研究。

擺錘質量`m`保留為實驗紀錄參數；它不進入本版理想頻率或軌跡方程，本版亦不計算靜態或動態繩張力。

## 相依套件（固定版本）

- Three.js **0.180.0**：`https://cdn.jsdelivr.net/npm/three@0.180.0/`
- OrbitControls：同一Three.js 0.180.0發行版
- MathJax **3.2.2**：`https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js`

網站本身無npm執行期相依套件；CDN失敗時3D區會顯示錯誤，物理核心仍是本地檔案。

## 本機執行

在repo根目錄：

```bash
python -m http.server 8765
```

開啟：

```text
http://127.0.0.1:8765/
http://127.0.0.1:8765/tests.html
```

不要直接雙擊`index.html`；瀏覽器的ES module與CDN CORS行為需要HTTP server。

## 自動測試

```bash
npm test
npm run check
uv run --with pytest pytest tests/test_site_contract.py -q
```

最近一次實際量測詳見[`test-results.md`](test-results.md)。

測試涵蓋：

- 幾何與自然頻率公式。
- 線性位移解析式與無阻尼振幅。
- 手動1:1圓／直線、2:1與3:2閉合。
- 1000點三條繩長誤差小於`1e-6 m`。
- 過大位移自動限制且不出現NaN。
- RK4降步長收斂、無阻尼能量漂移量化。
- 非線性週期隨振幅增長。
- CSV欄位與URL allowlist round-trip。
- UI契約、2027標示、Three.js、手機與文件交付。

`tests.html`會在瀏覽器實際再跑一組核心測試並顯示即時結果。

## GitHub Pages部署

本專案使用獨立repo，從`main`根目錄部署GitHub Pages：

1. 將變更合併到`main`並推送。
2. 等待`pages-build-deployment`成功。
3. 開啟：
   `https://addielu-phy.github.io/iypt-2027-p05-y-pendulum/`
4. 用cache-busting參數確認最新標記：`?v=<commit>`。
5. 在公開頁實測3D、模式切換、CSV與PNG，並檢查console。

## 檔案

```text
index.html          介面與模型說明
style.css           深色儀器型響應式設計
app.js              模擬時間、圖表、互動與輸出整合
physics-model.js    純物理核心
three-scene.js      Three.js場景與OrbitControls
charts.js           （未另拆；目前2D圖集中於app.js）
data-export.js      CSV與公開安全參數紀錄
state-codec.js      URL allowlist編碼／解碼
tests.html          瀏覽器核心測試
physics.md          推導、假設與數值驗證說明
tests/*.test.mjs    Node自動測試
screenshots/        桌面與真390px手機QA截圖
test-results.md     實際執行結果與量測值
```

## 實驗比較的下一版

尚未加入「上傳實驗CSV、擬合`fx,fy,γx,γy`、殘差與RMSE」。這是建議第二版功能；本版不會把任何上傳資料混入預設或稱為官方數據。
