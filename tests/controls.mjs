import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.setDefaultTimeout(18000)
  const messages = []
  p.on('pageerror', (e) => messages.push(e.message))
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('north.sunspire.v2')))
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const act = (selector) => p.locator(selector).first().click()
  await p.goto(process.env.GAME_URL || 'http://localhost:3000')
  await click('Begin adventure')
  await click('Player profile')
  await click('Mage')
  await click('Dusk')
  await click('Save profile')
  assert.equal((await save()).lead, 3)
  await click('Settings')
  await p.getByRole('button', { name: /Auto skills/ }).click()
  await click('Home')
  await click('Adventure')
  await act('.info .gold')
  await p.locator('.fightbar').waitFor()
  await p.locator('.loading').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('.unit-card').count(), 5)
  for (const card of await p.locator('.unit-card').all()) {
    assert.equal(await card.locator('.cast').count(), 3)
    assert.equal(await card.locator('.meter').count(), 2)
  }
  assert.equal(await p.locator('.unit-card:not(.mc) .cast:enabled').count(), 0)
  assert.deepEqual(
    await p.locator('.mc .cast').evaluateAll((nodes) => nodes.map((n) => n.ariaLabel.split(' · ')[0])),
    ['Basic Skill', 'Upper Skill', 'Signature Skill'],
  )
  await act('.unit-card:not(.mc) .fighter')
  await p.locator('.fighter[aria-pressed=true]').waitFor()
  // Wait for the automatic opening attack to land so a new basic attack
  // cannot disable this skill between pointerdown and pointerup.
  await p.waitForFunction(
    () => parseFloat(document.querySelector('.mc .fighter .mp i').style.width) >= 42,
  )
  await act('.mc .cast')
  await p.locator('.mc .cast b').first().waitFor()
  await act('.target.foe')
  await p.locator('.target.foe .hp svg').first().waitFor()
  await click('Pause')
  await click('Retreat')
  await p.getByRole('dialog', { name: 'Defeat' }).waitFor()
  const old = await save()
  assert.equal(old.gold, 24850)
  assert.equal(old.items.length, 12)
  assert.ok(old.records[0].run.commands.some((c) => c.kind === 'cast'))
  assert.ok(old.records[0].run.commands.some((c) => c.kind === 'focus'))
  console.log('Palette, manual casting, focus and retreat OK')
  await click('Sanctuary')
  await click('Adventure')
  await act('.info .gold')
  await p.locator('.fightbar').waitFor()
  await p.locator('.loading').waitFor({ state: 'hidden' })
  await click('Auto')
  await click('Speed')
  await click('Speed')
  await click('Auto repeat')
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('north.sunspire.v2')).records.length >= 3,
  )
  await click('Stop auto repeat')
  await click('Sanctuary')
  const current = await save()
  assert.equal(current.records.length, 3)
  assert.equal(current.items.length, 14)
  assert.equal(current.energy, 108)
  assert.equal(current.crystal, 1680 + 120 + 20)
  assert.deepEqual(messages, [])
  console.log('Canvas fallback, repeat and cancellation OK')
  await click('Challenge')
  await act('.full .gold')
  await p.getByRole('button', { name: /Floor 2/ }).click()
  await p.locator('.fightbar').waitFor()
  await p.locator('.loading').waitFor({ state: 'hidden' })
  await click('Pause')
  await click('Retreat')
  await p.getByRole('dialog', { name: 'Defeat' }).waitFor()
  const tower = await save()
  assert.equal(tower.tower, 1)
  assert.equal(tower.records[0].run.stage, 1)
  assert.equal(tower.records[1].run.stage, 0)
  assert.deepEqual(messages, [])
  console.log('Next tower floor and defeat OK')
} finally {
  await browser.close()
}
