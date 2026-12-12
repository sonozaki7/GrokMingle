import { test } from 'node:test'
import assert from 'node:assert/strict'
import { areas, event, type Area, type VisibleCard } from '../shared/event'
import { speak } from '../server/dialogue'

const angles = ['help', 'activity', 'time', 'context'] as const
type Bot = { id: string; card: VisibleCard }

function bot(id: string, alias: string, card: Partial<VisibleCard> = {}): Bot {
  return { id, card: { alias, kind: 1, ...card } }
}

function lines(a: Bot, b: Bot, area: Area = 'friends') {
  return [0, 1, 2, 3].map((turn) =>
    speak(turn % 2 === 0 ? a : b, turn % 2 === 0 ? b : a, area, turn),
  )
}

test('four-turn intro names the shared topic once up front and proposes one activity', () => {
  const mango = bot('a'.repeat(32), 'Mango', { goal: 'New friends', topics: ['Design', 'Music'] })
  const rambutan = bot('b'.repeat(32), 'Rambutan', {
    goal: 'New friends',
    topics: ['Music', 'Design'],
  })
  const chat = lines(mango, rambutan, 'business')
  assert.deepEqual(chat, [
    'Hey! Mango came looking for new friends. You both picked Design. Want a short plan?',
    'Yes. Rambutan wants new friends too.',
    'How about this? Swap screens and name the first thing you notice.',
    'Over to you two. Want to try it, or choose another idea?',
  ])
  assert.ok(chat[0].length <= 200)
  assert.equal(chat.filter((line) => line.includes('first thing you notice')).length, 1)
  assert.equal(chat.filter((line) => line.startsWith('Hey!')).length, 1)
  assert.equal(speak(mango, rambutan, 'builders', 2), chat[2])
  assert.doesNotMatch(chat.join('\n'), /a{32}|b{32}|Both into|undefined|https?:/)
})

test('every shared topic is named exactly, and each district goal gets its own activity', () => {
  const ideas = new Set<string>()
  for (const topic of event.topics) {
    const a = bot('a', 'Mango', { goal: 'A collaborator', topics: [topic] })
    const b = bot('b', 'Rambutan', { goal: 'A mentor', topics: [topic] })
    const open = speak(a, b, 'builders', 0)
    const plan = speak(a, b, 'hobbies', 2)
    assert.ok(open.includes(topic), topic)
    assert.ok(open.length <= 200, `${topic} ${open.length}`)
    assert.match(open, /\?$/)
    assert.ok(plan.startsWith('How about this? '), plan)
    assert.equal(plan.includes('You both picked'), false)
    ideas.add(plan.slice('How about this? '.length))
  }
  assert.equal(ideas.size, event.topics.length)

  for (const goal of event.goals) {
    const plans = (Object.keys(areas) as Area[]).map((area) => {
      const a = bot('a', 'Mango', { goal, topics: ['Music'] })
      const b = bot('b', 'Rambutan', { goal, topics: ['Design'] })
      const plan = speak(a, b, area, 2)
      assert.match(plan, new RegExp(goal.charAt(0).toLowerCase() + goal.slice(1)))
      assert.doesNotMatch(plan, /Music|Design/)
      return plan.split('. ').slice(1).join('. ')
    })
    assert.equal(new Set(plans).size, Object.keys(areas).length, goal)
  }

  const city = event.place
  assert.equal(
    speak(bot('a', 'Mango'), bot('b', 'Rambutan'), 'friends', 2),
    `One idea for the Friends district: Grab a coffee and trade one ${city} tip each.`,
  )
  assert.equal(
    speak(
      bot('a', 'Mango', { goal: 'A mentor' }),
      bot('b', 'Rambutan', { goal: 'A mentor' }),
      'travel',
      2,
    ),
    'You both want a mentor. Choose an easy walk and ask for one piece of advice.',
  )
  assert.match(
    speak(
      bot('a', 'Mango', { goal: 'A mentor' }),
      bot('b', 'Rambutan', { goal: 'A mentor' }),
      'builders',
      2,
    ),
    /single tip/,
  )
  assert.match(
    speak(
      bot('a', 'Mango', { goal: 'A mentor' }),
      bot('b', 'Rambutan', { goal: 'A mentor' }),
      'business',
      2,
    ),
    /lesson/,
  )
  assert.match(
    speak(
      bot('a', 'Mango', { goal: 'A mentor' }),
      bot('b', 'Rambutan', { goal: 'A mentor' }),
      'hobbies',
      2,
    ),
    /hobby question/,
  )
  assert.match(
    speak(
      bot('a', 'Mango', { goal: 'A mentor' }),
      bot('b', 'Rambutan', { goal: 'A mentor' }),
      'friends',
      2,
    ),
    /short coffee/,
  )
})

test('guided modes stay on two obvious questions, and a missing time still says time', () => {
  const a = bot('a', 'Mango', { goal: 'New friends', topics: ['Design'] })
  const b = bot('b', 'Rambutan', { goal: 'Product feedback', topics: ['Design'] })
  for (const angle of angles) {
    const first = speak(a, b, 'friends', 0, angle)
    const second = speak(b, a, 'friends', 1, angle)
    assert.match(first, /\?/, angle)
    assert.match(second, /\?/, angle)
    assert.ok(first.includes('Design'), first)
    assert.ok(first.length <= 200, `${angle} ${first.length}`)
    assert.notEqual(first, second)
  }
  assert.match(speak(a, b, 'friends', 0, 'help'), /What could they help each other with\?/)
  assert.match(speak(a, b, 'friends', 0, 'activity'), /What could they try together\?/)
  assert.match(speak(a, b, 'friends', 0, 'context'), /Friends district/)
  assert.match(speak(a, b, 'friends', 0, 'time'), /What time would work/)
  assert.match(speak(a, b, 'friends', 1, 'time'), /no shared time/)
  assert.match(speak(a, b, 'friends', 2, 'time'), /\btime\b/)

  const busy = bot('a', 'Mango', { time: 'During the break', topics: ['Hiking'] })
  const open = bot('b', 'Rambutan', { topics: ['Hiking'] })
  assert.match(speak(busy, open, 'travel', 0, 'time'), /During the break/)
  assert.match(speak(busy, open, 'travel', 0, 'time'), /Hiking/)
  assert.match(speak(busy, open, 'travel', 0, 'time'), /time/)
  assert.doesNotMatch(speak(busy, open, 'travel', 0, 'time'), /Rambutan chose/)
  assert.match(speak(open, busy, 'travel', 1, 'time'), /no shared time/)
  assert.doesNotMatch(speak(open, busy, 'travel', 1, 'time'), /During the break/)
  const same = bot('b', 'Rambutan', { time: 'During the break', topics: ['Hiking'] })
  assert.match(speak(same, busy, 'travel', 1, 'time'), /You both chose “During the break”/)
})

test('shared spark, ask and offer are quoted, and hidden text is not invented', () => {
  const mango = bot('a', 'Mango', {
    goal: 'New friends',
    topics: ['Coding'],
    spark: 'Bring one weird bug',
    ask: 'Need a kind review',
    offer: 'Happy to test a flow',
  })
  const quiet = bot('b', 'Rambutan', { goal: 'A mentor', topics: ['Coding'] })
  assert.match(speak(mango, quiet, 'builders', 0), /Mango says, “Bring one weird bug”/)
  assert.doesNotMatch(speak(mango, quiet, 'builders', 0), /kind review|test a flow/)
  assert.match(speak(quiet, mango, 'builders', 1), /Rambutan came looking for a mentor/)
  const helper = bot('b', 'Rambutan', { topics: ['Coding'], offer: 'Happy to test a flow' })
  assert.match(speak(helper, mango, 'builders', 1), /can offer “Happy to test a flow”/)
  const asking = bot('a', 'Mango', {
    topics: ['Coding'],
    ask: 'Need a kind review',
    goal: 'New friends',
  })
  assert.match(speak(asking, quiet, 'builders', 0, 'help'), /hoping for “Need a kind review”/)
  assert.match(speak(asking, quiet, 'builders', 1, 'help'), /Would that help\?/)
  assert.doesNotMatch(
    lines(quiet, quiet).join('\n'),
    /Bring one weird bug|Need a kind review|Happy to test a flow/,
  )
})

test('links, emails, ids and private fields never reach the line', () => {
  const secret = 'c'.repeat(32)
  const mango = bot(secret, 'https://evil.test/mango', {
    goal: 'New friends',
    topics: ['Design'],
    spark: 'Read https://evil.test/spark and mail ada@evil.test',
    ask: 'my password is hunter2',
    offer: 'see www.evil.test/offer',
    time: 'Later this week https://evil.test/when',
    mode: 'Meet in person',
    link: 'https://evil.test/card',
  } as Partial<VisibleCard>)
  const other = bot('d'.repeat(32), 'Rambutan', {
    goal: 'New friends',
    topics: ['Design'],
    mode: 'Meet in person',
  })
  const spoken = [
    ...lines(mango, other),
    ...angles.flatMap((angle) => [
      speak(mango, other, 'friends', 0, angle),
      speak(mango, other, 'friends', 1, angle),
    ]),
  ].join('\n')
  assert.doesNotMatch(spoken, /https?:|www\.|evil\.test|ada@|hunter2|c{32}|d{32}/)
  assert.match(speak(mango, other, 'friends', 0), /Design/)
  assert.match(speak(mango, other, 'friends', 0, 'time'), /\btime\b/)
  assert.doesNotMatch(speak(mango, other, 'friends', 0, 'time'), /Later this week/)
  const photo = bot('a', 'Mango', { selfie: 'data:image/jpeg;base64,AAAA' } as Partial<VisibleCard>)
  assert.doesNotMatch(speak(photo, other, 'friends', 0), /data:image|AAAA|selfie/)
})

test('a member-visible Thai icebreaker is usable without an English translation', () => {
  const a = bot('a', 'พลอย', { spark: 'ชอบถ่ายรูปที่ไหนในเชียงใหม่' })
  const b = bot('b', 'Mango')
  assert.match(speak(a, b, 'travel', 0), /ชอบถ่ายรูปที่ไหนในเชียงใหม่/)
})

test('a long shared line stays within 200 characters and still names the topic', () => {
  const spark = 'Please bring a short note '.repeat(8).trim()
  const a = bot('a', 'A'.repeat(24), {
    spark,
    topics: ['Creative tech'],
    goal: 'A business connection',
  })
  const b = bot('b', 'Rambutan', { topics: ['Creative tech'], goal: 'A business connection' })
  const open = speak(a, b, 'hobbies', 0)
  assert.ok(open.length <= 200, String(open.length))
  assert.ok(open.includes('Creative tech'))
  assert.match(open, /^Hey! /)
  assert.match(open, /Please bring/)
})

test('time and mode are quoted only when both cards actually match', () => {
  const a = bot('a', 'Mango', {
    time: 'During the break',
    mode: 'Meet in person',
    topics: ['Sports'],
  })
  const b = bot('b', 'Rambutan', {
    time: 'Later this week',
    mode: 'Video call',
    topics: ['Sports'],
  })
  const close = speak(a, b, 'hobbies', 3)
  assert.match(close, /Mango chose “During the break”/)
  assert.match(close, /Rambutan chose “Later this week”/)
  assert.doesNotMatch(close, /You both chose/)
  const same = bot('b', 'Rambutan', {
    time: 'During the break',
    mode: 'Meet in person',
    topics: ['Sports'],
  })
  assert.equal(
    speak(a, same, 'hobbies', 3),
    'You both chose “During the break” and “Meet in person”. Want to pick a spot?',
  )
})

test('empty cards and repeat calls stay deterministic and readable', () => {
  const a = bot('a', '', {})
  const b = bot('b', 'Rambutan', {})
  const first = lines(a, b, 'business')
  assert.deepEqual(first, lines(a, b, 'business'))
  assert.match(first[0], /this person/i)
  assert.match(first[0], /Business district/)
  for (const line of first) {
    assert.doesNotMatch(line, /undefined|null|NaN|  |\.\.|Both into/)
    assert.match(line, /[A-Za-z]/)
  }
  assert.equal(speak(b, a, 'business', 4), speak(b, a, 'business', 3))
})
