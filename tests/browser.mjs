import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL || 'http://localhost:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(15000)
  const failures = []
  p.on('pageerror', (e) => failures.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') failures.push(m.text())
  })
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('north.sunspire.v2')))
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const act = (selector) => p.locator(selector).first().click()
  const wait = (selector) => p.locator(selector).first().waitFor()
  const home = () => click('Home')
  if (url.endsWith('.html'))
    await p.route('**/*', (route) => {
      if (route.request().url() === url) return route.continue()
      failures.push(route.request().url())
      return route.abort()
    })
  await p.goto(url)
  await click('Paladin')
  await click('Begin adventure')
  await wait('.lobby')
  await click('Formation')
  await act('.pos0')
  await act('.pos1')
  assert.deepEqual((await save()).parties[0].slice(0, 2), [9, 0])
  await act('.pos1')
  await act('.pos0')
  await click('Adventure')
  await act('.info .gold')
  await wait('.fightbar')
  await p.locator('.loading').waitFor({ state: 'hidden' })
  await click('Pause')
  await click('Resume')
  await click('Speed')
  await click('Speed')
  await wait('.dialog')
  assert.ok((await save()).stars[0][0] > 0)
  assert.equal((await save()).items.length, 13)
  console.log('Victory and loot')
  await click('Equipment')
  await click('Equip')
  await act('.inspect .scroll button')
  assert.equal((await save()).items[0].owner, 0)
  assert.equal((await save()).items[0].plus, 1)
  await home()
  await click('Heroes')
  await act('.details .scroll .gold')
  assert.equal((await save()).heroes[0].level, 2)
  await p.reload()
  await wait('.lobby')
  assert.equal((await save()).heroes[0].level, 2)
  console.log('Upgrades and persistence')
  await click('Summon')
  await act('.summondetails .gold')
  await wait('.reveal')
  assert.equal((await save()).history.length, 10)
  assert.ok((await save()).heroes[17])
  await click('Close')
  await home()
  await click('Quests')
  await act('.quests .gold:not(:disabled)')
  await home()
  await click('Settings')
  const download = p.waitForEvent('download')
  await click('Export save')
  const backup = await (await download).path()
  await click('ไทย')
  await p.locator('input[type=file]').setInputFiles(backup)
  await click('กู้คืนความคืบหน้า')
  await wait('.lobby')
  assert.equal((await save()).settings.th, false)
  await click('Settings')
  await click('Battles')
  const old = (await save()).gold
  await act('.settings .scroll button')
  await wait('.dialog')
  assert.equal((await save()).gold, old)
  assert.equal((await save()).records.length, 1)
  await click('Return')
  await click('ไทย')
  assert.ok((await save()).settings.th)
  await click('หน้าหลัก')
  await click('ผจญภัย')
  await wait('.info')
  await p.reload()
  await wait('.lobby')
  for (const [width, height] of [
    [1920, 1080],
    [1600, 900],
    [1366, 768],
    [1280, 720],
    [844, 390],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(
      () =>
        Math.abs(
          document.querySelector('main').getBoundingClientRect().width -
            Math.min(innerWidth, (innerHeight * 1870) / 900),
        ) < 1,
    )
    assert.equal(
      await p.locator('.lobby button').evaluateAll(
        (buttons) =>
          buttons.filter((btn) => {
            const r = btn.getBoundingClientRect()
            return r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
          }).length,
      ),
      0,
    )
  }
  assert.equal(await p.locator('html').getAttribute('lang'), 'th')
  const thai = await browser.newPage({ locale: 'th-TH' })
  await thai.goto(url)
  await thai.getByRole('button', { name: 'เริ่มผจญภัย' }).click()
  await thai.getByRole('button', { name: 'ผจญภัย', exact: true }).waitFor()
  await thai.close()
  assert.deepEqual(failures, [])
  console.log('Summoning, quests, no-payout replay, Thai and landscape sizing OK')
} finally {
  await browser.close()
}
