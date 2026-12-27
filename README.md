# Beyond the North · Crown of Dawn

**[เล่นเกมในเบราว์เซอร์ · Play Beyond the North](https://niiqgamer.github.io/BeyondTheNorth/)**

A single-player, landscape browser RPG. Lead a company of five from Sunspire to the Hollow Court. The portrait at the top left changes your class, name and color palette. Choose **Formation** to change positions, then **Adventure → Start battle**. Choose your main character and name on first launch. You start with a complete party, supplies and a spare companion. Gear starts in the inventory.

## เริ่มเล่น

- **เล่นบนเว็บ** เปิด [หน้าเกม](https://niiqgamer.github.io/BeyondTheNorth/) โดยตรง หากยังเห็นหน้าเดิม ให้กด Ctrl + Shift + R หรือ Cmd + Shift + R
- **ดาวน์โหลดจาก GitHub** เลือก **Code → Download ZIP** แตกไฟล์ทั้งหมด แล้วเปิด `index.html` ในโฟลเดอร์ที่มี `play` และ `public` อยู่ด้วย เปิดด้วย Chrome หรือ Edge ได้เลย
- **ไฟล์เดี่ยว** หากได้รับ `Beyond-the-North.html` ให้บันทึกไฟล์ลงเครื่องก่อน จากนั้นเปิดในเว็บเบราว์เซอร์ หน้าพรีวิวในแอปบางตัวไม่อนุญาตให้รันเกม

เมื่อเริ่มเกมใหม่ ให้เลือก Warrior, Ranger, Rogue, Mage, Incanter, Priest หรือ Paladin ตั้งชื่อ แล้วกด **เริ่มผจญภัย** ตัวละครที่เลือกจะนำทีมและเป็นผู้พูดในเนื้อเรื่อง เซฟเดิมจะเข้าเกมได้ทันที

เกมจะใช้ภาษาไทยเมื่อเบราว์เซอร์ใช้ภาษาไทย หากเมนูเป็นภาษาอังกฤษให้กดรูปเฟืองมุมขวาบน เลือก **ไทย** แล้วกลับหน้าหลัก หากต้องการเปลี่ยนอาชีพ ให้แตะรูปตัวละครมุมซ้ายบน เลือกอาชีพแล้วกด **บันทึกโปรไฟล์** จากนั้นกด **จัดทีม → ผจญภัย → เริ่มต่อสู้**

หลังชนะ ให้เปิด **อุปกรณ์** เพื่อสวมใส่และตีบวก หรือเปิด **วีรชน** เพื่อเพิ่มเลเวล ใช้ **ตั้งค่า → สำรองเซฟ** ก่อนย้ายไฟล์เกม ล้างข้อมูลเบราว์เซอร์ หรือเปลี่ยนอุปกรณ์ แล้วกด **นำเข้าเซฟ** บนอุปกรณ์ใหม่

หากต้องการเริ่มใหม่ เลือก **ตั้งค่า → สำรองเซฟ** เพื่อเก็บไฟล์ไว้ก่อน แล้วเลือก **ลบเซฟ → ยืนยันลบถาวร** เกมจะกลับไปหน้าเลือกตัวละครทั้ง 7 อาชีพ ไฟล์สำรองที่ดาวน์โหลดไว้จะยังอยู่

## Play

- [Play on GitHub Pages](https://niiqgamer.github.io/BeyondTheNorth/) or extract the complete repository ZIP and open the top-level `index.html` alongside `play/` and `public/`. The GitHub file viewer shows source code.
- Open the standalone HTML in a recent desktop browser with JavaScript enabled. All images, fonts, audio and scripts are included. If local HTML execution is restricted, serve the production build over HTTP.
- Each portrait has its own three skill icons and cooldowns. Tap a portrait to focus healing. The MC is your profile hero, wherever you place them in formation. Only the MC accepts skill taps. Allies always use AI. Select an enemy or ally on the field to direct attacks or healing. Tap the same target to clear it. Turn off Auto for manual MC skills. Normal Attack continues automatically and can be interrupted by a skill. The three active slots are Basic Skill, Upper Skill and Signature Skill. With Auto enabled, Auto Signature allows the MC to use their Signature Skill. Pause to retreat. Replays in **Settings → Battles** grant no rewards.
- Each campaign win grants account and party XP, equipment and materials. Use **Heroes → Train**, **Skills** and **Equipment → Refine** before the later stages. Claim login and milestone rewards in **Quests**. **Events** has a one-time gift.
- The game uses local browser storage. File URLs can have different storage per path and browser. Keep a JSON backup from Settings. Importing replaces the current save after confirmation. Use one tab at a time. A reload during combat spends the entry cost and abandons that attempt.
- Fullscreen landscape gives the controls more room on phones. Audio starts after a pointer gesture. There are no payments, remote services, real-player opponents or analytics.

## Character art

เริ่มสร้างตัวละครใหม่ด้วย [แม่แบบ prompt และแนวทางศิลป์สำหรับตัวละคร](ART_DIRECTION.md#character-sprite-prompt) แล้วกรอกรายละเอียดในวงเล็บเหลี่ยมให้ตรงกับตัวละครแต่ละตัว

## Run from source

Use Node.js 22.12 or newer and npm. The tested environment used Node 24.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --port 3000
```

## Builds

- GitHub Pages serves the root of `main`. Run `npm run pages` after changing the app and commit the generated `play/game.js` and `play/game.css` alongside the sources. The root HTML uses that bundle and the files in `public/`. The Vite dev server uses the source entry for live updates.
- Run `npm run build` to produce a web-only build in `dist/`. Serve it over HTTP at the root or in a subfolder with a trailing slash. Use `npm run preview -- --port 4190` to test locally.
- Run `npm run standalone` to create a single offline file at `dist/Beyond-the-North.html`. Building the web version again clears that directory. Opening local files uses Canvas 2D to avoid WebGL texture restrictions. The online build uses WebGL when available.

## Tests and authoring

- `npm test` runs seeded simulation, campaign, reward, gear, account, save, migration and content checks.
- `npm run test:launch` after `npm run pages` and `npm run standalone` checks the Thai lobby, summoning and combat under the GitHub Pages subpath and in an offline document without storage. It starts its own temporary server.
- `npm run test:browser` uses Playwright and a running server at http://localhost:3000. Set `CHROMIUM` to a Chromium executable if it is outside /usr/bin. Set `GAME_URL` to change the target. For a standalone check use `GAME_URL=http://localhost:4190/Beyond-the-North.html npm run test:browser`. This check blocks secondary network requests.
- `npm run test:controls` uses the same Playwright settings with WebGL disabled. It covers switching profiles, changing palette, targeting, manual skills, retreat, automatic repeats and tower progression.
- The development build adds **Settings → Battle sandbox**, with team simulation, a combat log, JSON export and pose preview. Keep that server private. The production build excludes this entry and module.

See [game design](GAME_DESIGN.md), [architecture](ARCHITECTURE.md), [content](CONTENT_SCHEMA.md), [visual and audio direction](ART_DIRECTION.md), and [remaining work](DEVELOPMENT_ROADMAP.md).
