import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'

const prefix = '/BeyondTheNorth/'
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
}
// Mirror Pages without any Vite fallback. A root-relative request must fail.
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  const name = path.slice(prefix.length) || 'index.html'
  if (
    path.startsWith(prefix) &&
    /^(index\.html|play\/game\.(css|js)|public\/(art|audio)\/[\w-]+\.(webp|mp3))$/.test(name)
  ) {
    try {
      const data = await readFile(name)
      response.setHeader('content-type', types[name.split('.').pop()])
      response.end(data)
      return
    } catch {
      /* Report missing files as normal HTTP errors */
    }
  }
  response.writeHead(404).end()
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = 'http://127.0.0.1:' + server.address().port + prefix
  for (const mode of ['pages', 'offline']) {
    const page = await browser.newPage({ locale: 'th-TH' })
    page.setDefaultTimeout(20000)
    const failures = []
    page.on('pageerror', (error) => failures.push(error.message))
    page.on('response', (r) => {
      if (r.status() >= 400) failures.push(r.url())
    })
    if (mode === 'pages') {
      await page.goto(address)
    } else {
      // No origin, storage, or secondary HTTP requests are available in this check.
      await page.route('**/*', (route) => {
        failures.push(route.request().url().slice(0, 120))
        return route.abort()
      })
      await page.context().setOffline(true)
      await page.setContent(await readFile('dist/Beyond-the-North.html', 'utf8'))
    }
    await page.getByRole('button', { name: /Rogue/ }).click()
    await page.getByRole('button', { name: 'เริ่มผจญภัย' }).click()
    await page.locator('.lobby').waitFor()
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()))
    })
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
    if (mode === 'pages') {
      const save = () => page.evaluate(() => localStorage.getItem('north.sunspire.v2'))
      const before = await save()
      assert.ok(before)
      await page.evaluate(() => localStorage.setItem('unrelated', 'keep'))
      await click('ตั้งค่า')
      await click('ลบเซฟ')
      await click('ยกเลิก')
      assert.equal(await save(), before)
      await click('ลบเซฟ')
      await page.evaluate(() => {
        Storage.prototype.removeItem = () => {
          throw new Error('blocked')
        }
      })
      await click('ยืนยันลบถาวร')
      await page.getByRole('alert').waitFor()
      assert.equal(await save(), before)
      await page.reload()
      await click('ตั้งค่า')
      await click('ลบเซฟ')
      await click('ยืนยันลบถาวร')
      await page.locator('.origins').waitFor()
      assert.equal(await save(), null)
      assert.equal(await page.evaluate(() => localStorage.getItem('unrelated')), 'keep')
      await page.reload()
      await page.locator('.origins').waitFor()
      assert.equal(await page.locator('.origins-list button').count(), 7)
      await page.getByRole('button', { name: /Mage/ }).click()
      await click('เริ่มผจญภัย')
      await page.locator('.lobby').waitFor()
      assert.equal(JSON.parse(await save()).lead, 3)
    }
    await click('อัญเชิญ')
    await page.locator('.summon').waitFor()
    await click('หน้าหลัก')
    await click('ผจญภัย')
    await page.locator('.info .gold').click()
    await page.locator('.fightbar').waitFor()
    assert.equal(await page.locator('.unit-card').count(), 5)
    assert.equal(await page.locator('.unit-skills .cast').count(), 15)
    await page.locator('.loading').waitFor({ state: 'hidden' })
    await page.locator('.fighthead .round').click()
    await page.getByRole('dialog', { name: 'หยุดชั่วคราว' }).waitFor()
    assert.deepEqual(failures, [])
    console.log(mode, 'Thai lobby, summon and battle OK')
    await page.close()
  }
} finally {
  server.close()
  await browser.close()
}
