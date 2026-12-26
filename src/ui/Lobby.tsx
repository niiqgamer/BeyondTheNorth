import { Swords } from 'lucide-react'
import { C } from '../game/data'
import { accountLevel, teamPower, party, progress } from '../game/account'
import { Icon, Line, Model, Particles, Portrait, Resources, art, useGame, type Page } from './common'
function Laurel() {
  return (
    <svg className="laurel" viewBox="0 0 160 150" fill="none">
      <defs>
        <linearGradient id="gild" x2="0" y2="1">
          <stop stopColor="#ffe896" />
          <stop offset=".4" stopColor="#bc7127" />
          <stop offset=".75" stopColor="#f9d983" />
          <stop offset="1" stopColor="#94501b" />
        </linearGradient>
      </defs>
      {[1, -1].map((dir) => (
        <g
          key={dir}
          transform={'translate(' + (dir < 0 ? 160 : 0) + ' 0) scale(' + dir + ' 1)'}
          fill="url(#gild)"
          stroke="#5f3413"
          strokeWidth=".9"
        >
          <path d="M65 132 Q4 117 17 48 Q11 111 65 132Z" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d="M22 84 Q4 75 5 49 Q23 69 22 84Z"
              transform={'rotate(' + -i * 14 + ' 80 70)'}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}
export function Lobby() {
  const { a, go, t, name, fmt } = useGame()
  const menu: [Page, number, string][] = [
    ['heroes', 0, t('heroes')],
    ['formation', 1, t('formation')],
    ['equipment', 2, t('equipment')],
    ['summon', 3, t('summon')],
    ['challenge', 4, t('challenge')],
    ['shop', 5, t('shop')],
  ]
  const side: [Page, number, string, boolean][] = [
    [
      'quests',
      7,
      t('quests'),
      C.quests.some((q) => {
        const p = progress(a, q.id)
        return !p.done && p.value === q.goal
      }),
    ],
    ['events', 8, t('events'), !a.event],
    ['guild', 6, t('guild'), false],
  ]
  const p = party(a),
    team = [...p.filter((id) => id !== a.lead)]
  const order = [team[2], team[1], a.lead, team[0], team[3]]
  return (
    <section className="lobby">
      <div className="sunbeams" />
      <div className="flame" />
      <div className="flame right" />
      <button
        className="castle"
        title={t('explore_the_realm')}
        aria-label={t('world_map')}
        onClick={() => go('adventure')}
      />
      <div className="lineup">
        {order.map((id, i) => (
          <button
            className={'figure fig' + i}
            aria-label={name(id)}
            key={id}
            onClick={() => go('heroes', id)}
          >
            <Model id={id} flip={i > 2} />
            <span className="hovername">
              {name(id)} · Lv. {a.heroes[id].level}
            </span>
          </button>
        ))}
      </div>
      <Particles count={57} />
      <div className="top">
        <button className="player" aria-label={t('player_profile')} onClick={() => go('profile')}>
          <div className="placard">
            <strong>{a.name}</strong>
            <Line n={a.xp % 200} total={200} mp />
            <span>
              <Swords size={23} /> {fmt(teamPower(a))}
            </span>
          </div>
          <Portrait id={a.lead} size={111} plain />
          <Laurel />
          <b>Lv. {accountLevel(a)}</b>
        </button>
        <div className="spacer" />
        <Resources />
        <button className="round utility" aria-label={t('mail')} onClick={() => go('mail')}>
          <Icon n={9} size={41} />
        </button>
        <button className="round utility" aria-label={t('settings')} onClick={() => go('settings')}>
          <Icon n={10} size={42} />
        </button>
      </div>
      <nav className="side">
        {side.map(([page, i, s, dot]) => (
          <button className="shortcut" key={page} onClick={() => go(page)}>
            <Icon n={i} size={67} />
            <span>{s}</span>
            {dot && <i className="dot" />}
          </button>
        ))}
      </nav>
      <nav className="dock">
        <div className="rim" />
        {menu.map(([page, i, s]) => (
          <button className="shortcut" key={page} onClick={() => go(page)}>
            <Icon n={i} size={77} />
            <span>{s}</span>
          </button>
        ))}
        <button
          className="adventure"
          style={{ backgroundImage: 'url(' + art.action + ')' }}
          onClick={() => go('adventure')}
        >
          {t('adventure')}
        </button>
      </nav>
    </section>
  )
}
