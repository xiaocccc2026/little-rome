# Game Animation Pipeline
Professional production line standards learned with K.C.
- One module at a time, verify before delivery, don't waste user time.
- Animation: static body + small movement, anchor alignment, whole-body frame no split, no geometric program effects.
- Walk: speed = stride x cadence, normal work walk 100-110 steps/min, measure footfall, no sliding, both arms swing, 4/8 directions.
- Fountain/buildings: body static, only water/smoke/flag move.
- Check frame by frame / video, not static screenshot.
- Efficient: external tools for art/animation frames, code for systems/integration.
- User only reviews key standard-setting modules; assistant self-verifies rest, escalate real problems.
- i18n multi-language support required from start, text externalized.
- Roads square loop like original.
- Data structure from Julius, art redrawn.
- Source art check first: body upright, big stride, feet not crossing, both arms. Bad source = redraw, speed tuning useless.
- Grid footprint square, building shape may vary, isometric diagonal view. Avoid many circles.
- Use Phaser engine, do not hand-write unless better. Motion design first.

## 外部技能採用原則（2026-12-12 K.C. 定）
- 官方團隊技能優先；社群技能先看、再評估，審查來源與程式後才學方法。
- 不直接安裝/執行陌生技能腳本；不貼 API key 連外部服務。
- 檢查清單必含：頭、身、腳、移動方向四者一致，鏡像方向必查；交付前逐方向整體目視，不只量測數字。
- webapp-testing（Anthropic 官方，Playwright 測網頁/截圖/console）方法納入：先等載入完成再檢查、截圖看渲染結果、console 錯誤必查。

## sprite-forge 教訓（社群評估後學方法，2026-12-12）
- 檢查順序：視角→輪廓→陰影→時機。3/4 身體配側面腿，近腿在前遠腿窄而暗。
- 切下翻轉腿不是動畫：靴子會反向、大腿脫胯。腿每幀新畫。
- 步態：contact（身低前腳平後跟離）→recoil→pass（身高擺腳彎膝抬起），經過幀不能等於站立。
- slip factor=1.0：地面速度=每循環步數×步幅/循環秒。
- 靜態圖先修對再動畫；量測後看渲染循環與場景。

## 待補學清單（2026-12-12 K.C. 定：先學必要，不夠再補）
- awesome-gamedev-agent-skills：Phaser 部分優先
- Claude Code Game Studios：QA 模板概念
- Agent Sprite Forge：精靈圖生成
- 觸發規則：做 Phaser 系統前先補學 awesome-gamedev Phaser；做 QA/驗收前補學 Game Studios QA；產精靈圖前補學 Agent Sprite Forge。不要等卡住才想起。

## 原則（2026-12-12 K.C. 定）
- 不要自己想，說不定有人早就做好開闢了一條路。卡住先查別人怎麼做、專門工具，再自己做。
- 走路動畫專門工具：Ludo.ai（8方向走路預設、Phaser JSON）、PixelLab、AutoSprite、God Mode AI、Sprixen。逐幀拼圖不可靠，用影片/預設動作保持一致。
