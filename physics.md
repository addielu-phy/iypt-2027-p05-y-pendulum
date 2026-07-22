# Physics notes：Y-shaped / Bowditch pendulum

## 1. 座標與靜態幾何

固定點為

\[
P_L=(-a,0,0),\qquad P_R=(a,0,0),\qquad s=2a.
\]

兩支上繩長均為`Lu`，靜止結點在`J0=(0,0,-h)`，因此

\[
a^2+h^2=L_u^2,\qquad h=\sqrt{L_u^2-a^2},\qquad L_u>a.
\]

下繩長為`Ll`。x軸平行固定點連線，y軸垂直固定點連線，z軸鉛直向上。

## 2. 小振幅主模態

### x方向

理想對稱下，結點不能沿固定點連線平移，擺錘主要繞下繩擺動：

\[
L_x=L_l,\quad \omega_x=\sqrt{\frac{g}{L_l}},\quad f_x=\frac{\omega_x}{2\pi}.
\]

### y方向

結點可在y–z平面移動，小振幅有效長度：

\[
L_y=h+L_l,\quad \omega_y=\sqrt{\frac{g}{h+L_l}},\quad f_y=\frac{\omega_y}{2\pi}.
\]

幾何頻率比：

\[
r=\frac{\omega_x}{\omega_y}=\sqrt{\frac{h+L_l}{L_l}}.
\]

質量不在理想頻率或軌跡方程中。本網站保留`m`作為實驗紀錄參數，但本版不計算靜態或動態繩張力。

## 3. 線性解析解

本網站在線性模式直接依規格使用位移域的指數包絡近似：

\[
A_x=L_l\sin\alpha_x,\qquad A_y=(h+L_l)\sin\alpha_y,
\]

\[
x(t)=A_xe^{-\gamma_xt}\cos(\omega_xt),
\]

\[
y(t)=A_ye^{-\gamma_yt}\cos(\omega_yt+\Delta\phi).
\]

速度由解析微分取得，CSV並非有限差分估計：

\[
v_x=A_xe^{-\gamma_xt}\left[-\gamma_x\cos(\omega_xt)-\omega_x\sin(\omega_xt)\right],
\]

y方向同理。

此處保留未阻尼自然頻率`ω_i`，再乘上`exp(-γ_i t)`作為現象學衰減包絡；它不是從標準黏滯阻尼振子方程推導出的完整精確解析解。

因此線性解只依物理時間`t`，不依螢幕更新幀率。

## 4. 保持三條繩長的3D重建

由總y位移分配

\[
y_J=\frac{h}{h+L_l}y,\qquad \Delta y_{lower}=y-y_J=\frac{L_l}{h+L_l}y.
\]

結點：

\[
J=(0,y_J,-\sqrt{L_u^2-a^2-y_J^2}).
\]

擺錘：

\[
C=(x,y,J_z-\sqrt{L_l^2-x^2-(y-y_J)^2}).
\]

`constraintErrors()`每幀計算：

```text
abs(|PL-J|-Lu)
abs(|PR-J|-Lu)
abs(|J-C|-Ll)
```

若下繩水平分量超過`Ll`，`reconstructGeometry()`會同比縮小`x,y`至可行域內，回傳`geometryClamped=true`並由UI警告；不以`max(0,radicand)`靜默掩蓋錯誤幾何。

## 5. Lissajous閉合

以分母上限`N`搜尋最小

\[
\left|r-\frac pq\right|.
\]

若相對誤差小於容許值，無阻尼理論閉合時間為

\[
T_{close}=\frac{2\pi p}{\omega_x}=\frac{2\pi q}{\omega_y}.
\]

阻尼存在時，相位仍可在此時間附近重複，但振幅已衰減，所以不會精確返回同一條幾何曲線。本網站不硬編瓣數規則。

## 6. 手動頻率比教學模式

手動模式保留目前Y形幾何以重建3D位置，但把`ωy`設為長模態基準，並指定

\[
\omega_x=\omega_y\frac pq.
\]

因此它是教學探索，不代表所選幾何真的有該頻率比。UI以洋紅色警示持續標示這件事。

手動頻率比只用於線性教學模式。啟用解耦非線性模式時，網站會停用手動頻率比，確保非線性方程中的`ω₀,i²`仍等於`g/L_i`。

## 7. 解耦非線性近似

每一主方向分別求解

\[
\ddot\theta_i+2\gamma_i\dot\theta_i+\omega_{0,i}^2\sin\theta_i=0,
\]

使用固定步長`dt=1/240 s`的四階Runge–Kutta。無阻尼單模態的無因次單位質量能量：

\[
E=\frac12\dot\theta^2+\omega_0^2(1-\cos\theta).
\]

Node測試比較`dt=1/120、1/240、1/480 s`，要求降步長後誤差顯著收斂，並量化20秒能量漂移。另由速度零點估算週期，驗證25°週期大於2°。

這仍**不是**含質量結點、三條瞬時張力、繩鬆弛與完整三維約束的Lagrange multiplier模型。若未來要加入，必須先另建`physics_spike.md`推導並驗證約束與能量，再決定是否整合。

## 8. 適用範圍

- 線性模式UI限制0–15°；超過10°即警告。
- 上方兩繩等長、固定點等高、幾何對稱。
- 結點質量與繩質量忽略。
- 繩不可伸長且始終張緊。
- 阻尼為線性現象學模型。
- 真實裝置的接點摩擦、空氣阻力、弦伸長與固定點不對稱必須由實驗資料辨識。
