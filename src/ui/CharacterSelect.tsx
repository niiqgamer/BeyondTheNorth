import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { choose } from '../game/account'
import { H, job, protagonists } from '../game/data'
import { Model, useGame } from './common'

export function CharacterSelect() {
  const { t, update, th } = useGame()
  const [id, select] = useState(protagonists[0])
  const [name, rename] = useState<string>()
  const hero = H[id],
    role = job(id)
  const text = name ?? hero.name
  return (
    <form
      className="origins"
      onSubmit={(event) => {
        event.preventDefault()
        if (text.trim()) update((draft) => choose(draft, id, text), 'Main character')
      }}
    >
      <div className="origins-title">
        <small>Beyond the North</small>
        <h1>{t('Choose your main character', 'เลือกตัวละครหลัก')}</h1>
        <p>
          {t(
            'Your hero leads the party and speaks for you in the story.',
            'ตัวละครที่เลือกจะนำทีมและดำเนินเรื่องราวของคุณ',
          )}
        </p>
      </div>
      <div className="origins-list">
        {protagonists.map((key) => {
          const role = job(key)
          return (
            <button key={key} type="button" aria-pressed={key === id} onClick={() => select(key)}>
              <Model id={key} />
              <strong>{role.name}</strong>
              {th && <span>{role.thai}</span>}
            </button>
          )
        })}
      </div>
      <div className="origins-details">
        <div>
          <h2>
            {role.name} · {t(role.passive, role.passiveThai)}
          </h2>
          <p>{t(hero.bio, hero.bioThai)}</p>
        </div>
        <label>
          {t('name')}
          <input maxLength={16} value={text} onChange={(event) => rename(event.target.value)} />
        </label>
        <button type="submit" className="btn gold" disabled={!text.trim()}>
          {t('Begin adventure', 'เริ่มผจญภัย')} <ArrowRight />
        </button>
      </div>
    </form>
  )
}
