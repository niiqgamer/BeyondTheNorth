# Beyond the North · Crown of Dawn

A single-player, landscape browser RPG. Lead a company of five from Sunspire to the Hollow Court. The portrait at the top left changes your class, name and color palette. Choose **Formation** to change positions, then **Adventure → Start battle**. You start with a complete party, supplies and a spare companion. Gear starts in the inventory.

## เริ่มเล่น

เปิดไฟล์ `Beyond-the-North.html` ในเบราว์เซอร์ เกมจะใช้ภาษาไทยเมื่อเบราว์เซอร์ใช้ภาษาไทย หากเมนูเป็นภาษาอังกฤษให้กดรูปเฟืองมุมขวาบน เลือก **ไทย** แล้วกลับหน้าหลัก หากต้องการเปลี่ยนอาชีพ ให้แตะรูปตัวละครมุมซ้ายบน เลือกอาชีพแล้วกด **บันทึกโปรไฟล์** จากนั้นกด **จัดทีม → ผจญภัย → เริ่มต่อสู้**

หลังชนะ ให้เปิด **อุปกรณ์** เพื่อสวมใส่และตีบวก หรือเปิด **วีรชน** เพื่อเพิ่มเลเวล ใช้ **ตั้งค่า → สำรองเซฟ** ก่อนย้ายไฟล์เกม ล้างข้อมูลเบราว์เซอร์ หรือเปลี่ยนอุปกรณ์ แล้วกด **นำเข้าเซฟ** บนอุปกรณ์ใหม่

## Play

- Open the standalone HTML in a recent desktop browser with JavaScript enabled. All images, fonts, audio and scripts are included. If local HTML execution is restricted, serve the production build over HTTP.
- Tap a portrait during combat to select a skill bar. Select an enemy or ally on the field to direct attacks or healing. Tap the same target to clear it. Auto skills and automatic ultimates are independent. Pause to retreat. Replays in **Settings → Battles** grant no rewards.
- Each campaign win grants account and party XP, equipment and materials. Use **Heroes → Train**, **Skills** and **Equipment → Refine** before the later stages. Claim login and milestone rewards in **Quests**. **Events** has a one-time gift.
- The game uses local browser storage. File URLs can have different storage per path and browser. Keep a JSON backup from Settings. Importing replaces the current save after confirmation. Use one tab at a time. A reload during combat spends the entry cost and abandons that attempt.
- Fullscreen landscape gives the controls more room on phones. Audio starts after a pointer gesture. There are no payments, remote services, real-player opponents or analytics.

## Run from source

Use Node.js 22.12 or newer and npm. The tested environment used Node 24.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 3000
```

For a production web build run `npm run build`. Serve the resulting `dist/` directory at the root of a static site. Use `npm run preview -- --port 4190` for a local check. Run `npm run standalone` after the web build to create `dist/Beyond-the-North.html`. Building the web version again clears that directory.

## Tests and authoring

- `npm test` runs seeded simulation, campaign, reward, gear, account, save, migration and content checks.
- `npm run test:browser` uses Playwright and a running server at http://localhost:3000. Set `CHROMIUM` to a Chromium executable if it is outside /usr/bin. Set `GAME_URL` to change the target. For a standalone check use `GAME_URL=http://localhost:4190/Beyond-the-North.html npm run test:browser`. This check blocks secondary network requests.
- `npm run test:controls` uses the same Playwright settings with WebGL disabled. It covers switching profiles, changing palette, targeting, manual skills, retreat, automatic repeats and tower progression.
- The development build adds **Settings → Battle sandbox**, with team simulation, a combat log, JSON export and pose preview. Keep that server private. The production build excludes this entry and module.

See [game design](GAME_DESIGN.md), [architecture](ARCHITECTURE.md), [content](CONTENT_SCHEMA.md), [visual and audio direction](ART_DIRECTION.md), and [remaining work](DEVELOPMENT_ROADMAP.md).
