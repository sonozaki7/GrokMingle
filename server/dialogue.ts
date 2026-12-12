import { areas, event, type Area, type VisibleCard } from '../shared/event'

// Deterministic lines for local town bots. Speak only fields already on the
// visible card. Free chat is four turns. help, activity, time and context are
// two turns and end on a question. Never add links, ids, photos or promises.

type Bot = { id: string; card: VisibleCard }
type Angle = 'help' | 'activity' | 'time' | 'context'
type Goal = (typeof event.goals)[number]
type Topic = (typeof event.topics)[number]

const city = event.place

const topicIdeas = {
  'AI agents': 'Give both bots the same tiny task and compare the two answers.',
  Design: 'Swap screens and name the first thing you notice.',
  Startups: 'Share a one-sentence pitch and ask one customer question.',
  Coding: 'Trade one bug and talk it through for five minutes.',
  Education: 'Explain one idea out loud, as if teaching a friend.',
  'Social impact': 'Name one nearby problem and one small step for this week.',
  'Local life': `Trade one ${city} spot a new guest might miss.`,
  'Creative tech': 'Show one small experiment and say what you want it to do.',
  Hiking: 'Pick an easy sunrise walk or a sunset walk to compare.',
  'Food trips': 'Pick one food stall each and share two snacks.',
  'Slow travel': 'Pick one slow afternoon: a temple, a cafe, or a park.',
  Photography: 'Take two photos of the same thing from different spots.',
  Music: 'Swap one song and say which part to listen for.',
  Sports: 'Try one easy game or stretch for five minutes.',
} satisfies Record<Topic, string>

const goalIdeas = {
  builders: {
    'A collaborator': 'Try one small project together for ten minutes.',
    'Product feedback': 'Show one screen and ask which part is unclear.',
    'New friends': 'Make a tiny demo side by side and chat as you go.',
    'A mentor': 'Look at one choice in a project and ask for a single tip.',
    'A project to join': 'Show a project and name one task they could pick up.',
    'A travel buddy': 'Pick a short walk nearby and talk through one project idea.',
    'A hobby partner': 'Make one small playful demo in five minutes.',
    'A business connection': 'Show a project in one minute and say who it is for.',
  },
  friends: {
    'A collaborator': 'Over a coffee, pick one thing you could make together.',
    'Product feedback': 'Show one idea and ask what a friend would not understand.',
    'New friends': `Grab a coffee and trade one ${city} tip each.`,
    'A mentor': 'Ask for one piece of advice over a short coffee.',
    'A project to join': 'Describe one project and ask if they want to help.',
    'A travel buddy': `Pick one easy ${city} stop you could visit together.`,
    'A hobby partner': 'Teach each other one tiny trick from a hobby.',
    'A business connection': 'Say what you do in one sentence and who you hope to meet.',
  },
  business: {
    'A collaborator': 'Pick one problem and work on it together for ten minutes.',
    'Product feedback': 'Give a short pitch and ask for one honest question.',
    'New friends': 'Share what you are building and one thing you enjoy.',
    'A mentor': 'Trade one lesson each.',
    'A project to join': 'Name one project and the role you still need.',
    'A travel buddy': `See if one short ${city} stop fits you both.`,
    'A hobby partner': 'Share one hobby you are happy to talk about.',
    'A business connection': 'Trade a short pitch and one kind of introduction that would help.',
  },
  travel: {
    'A collaborator': 'Plan one short trip where you can talk about a project.',
    'Product feedback': 'On a short walk, ask what would make one product clearer.',
    'New friends': `Pick one ${city} stop to visit as new friends.`,
    'A mentor': 'Choose an easy walk and ask for one piece of advice.',
    'A project to join': 'Use a walk to describe a project you would like help with.',
    'A travel buddy': `Pick one stop each for a short trip in ${city}.`,
    'A hobby partner': 'Pick one outdoor hobby you can try nearby.',
    'A business connection': 'On a short trip, each say what kind of work you do.',
  },
  hobbies: {
    'A collaborator': 'Try a five-minute hobby task and see if you want to keep going.',
    'Product feedback': 'Show a hobby project and ask what a new person notices first.',
    'New friends': 'Learn one tiny hobby move together.',
    'A mentor': 'Ask a hobby question you cannot answer alone.',
    'A project to join': 'Show a hobby project and name one task that needs a hand.',
    'A travel buddy': `Pick one hobby spot in ${city} you would both enjoy.`,
    'A hobby partner': 'Teach each other one tiny trick in five minutes.',
    'A business connection': 'Show one hobby and say if it connects to your work.',
  },
} satisfies Record<Area, Record<Goal, string>>

const areaIdeas = {
  builders: 'Trade phones and see if the first tap makes sense with no hint.',
  friends: `Grab a coffee and trade one ${city} tip each.`,
  business: 'Swap a short pitch for one honest question.',
  travel: `Pick one stop each for a short trip in ${city}.`,
  hobbies: 'Teach each other one tiny trick in five minutes.',
} satisfies Record<Area, string>

function district(area: Area): string {
  const name = areas[area]
  return name ? `the ${name} district` : 'this district'
}

function nameOf(alias: unknown): string {
  if (typeof alias !== 'string') return 'They'
  if (/[a-z][a-z0-9+.-]*:\/\//i.test(alias) || /@/.test(alias)) return 'They'
  const text = alias
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text || text.length > 40) return 'This person'
  return text
}

function spoken(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  if (/[a-z][a-z0-9+.-]*:\/\//i.test(value) || /\bwww\./i.test(value) || /@/.test(value)) return undefined
  if (/\b[a-f0-9]{32}\b/i.test(value)) return undefined
  const text = value
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/["“”]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length < 3 || !/[A-Za-z0-9]/.test(text)) return undefined
  return text
}

function knownGoal(goal: unknown): Goal | undefined {
  const text = spoken(goal)
  return text ? event.goals.find((item) => item === text) : undefined
}

function phrase(goal: Goal): string {
  return goal.charAt(0).toLowerCase() + goal.slice(1)
}

function topicList(card: VisibleCard): string[] {
  return Array.isArray(card.topics) ? card.topics.filter((topic) => typeof topic === 'string') : []
}

function sharedTopic(a: VisibleCard, b: VisibleCard): Topic | undefined {
  const theirs = new Set(topicList(b))
  return event.topics.find((topic) => topicList(a).includes(topic) && theirs.has(topic))
}

function sameGoal(a: VisibleCard, b: VisibleCard): Goal | undefined {
  const goal = knownGoal(a.goal)
  return goal && goal === knownGoal(b.goal) ? goal : undefined
}

function quoteLine(alias: string, verb: string, body: string, max?: number): string {
  const wrap = (text: string) => {
    const end = /[.!?…]$/.test(text) ? '' : '.'
    return `${alias} ${verb} “${text}”${end}`
  }
  if (!max || wrap(body).length <= max) return wrap(body)
  const mark = '…'
  const room = max - (wrap(mark).length - mark.length)
  if (room < 8) return wrap(mark)
  let cut = body.slice(0, room - 1).trimEnd()
  const space = cut.lastIndexOf(' ')
  if (space >= 12) cut = cut.slice(0, space)
  return wrap(`${cut}${mark}`)
}

function openFact(card: VisibleCard, max?: number): string {
  const alias = nameOf(card.alias)
  const spark = spoken(card.spark)
  if (spark) return quoteLine(alias, 'says:', spark, max)
  const ask = spoken(card.ask)
  if (ask) return quoteLine(alias, 'is hoping for', ask, max)
  const offer = spoken(card.offer)
  if (offer) return quoteLine(alias, 'can offer', offer, max)
  const goal = knownGoal(card.goal)
  if (goal) return `${alias} came looking for ${phrase(goal)}.`
  return `I'm here with ${alias}.`
}

function replyFact(card: VisibleCard, peer: VisibleCard, area: Area): string {
  const alias = nameOf(card.alias)
  const offer = spoken(card.offer)
  if (offer) return quoteLine(alias, 'can offer', offer)
  const spark = spoken(card.spark)
  if (spark) return quoteLine(alias, 'says:', spark)
  const ask = spoken(card.ask)
  if (ask) return quoteLine(alias, 'is hoping for', ask)
  const goal = knownGoal(card.goal)
  if (goal && goal === knownGoal(peer.goal)) return `${alias} wants ${phrase(goal)} too.`
  if (goal) return `${alias} came looking for ${phrase(goal)}.`
  return `${alias} is glad to be in ${district(area)}.`
}

function ideaFor(area: Area, me: VisibleCard, peer: VisibleCard): string {
  const topic = sharedTopic(me, peer)
  const goal = sameGoal(me, peer)
  if (topic) return topicIdeas[topic]
  if (goal && goalIdeas[area]) return goalIdeas[area][goal]
  return areaIdeas[area] ?? 'Trade one useful question and one small next step.'
}

function proposal(me: VisibleCard, peer: VisibleCard, area: Area): string {
  const topic = sharedTopic(me, peer)
  const goal = sameGoal(me, peer)
  const idea = ideaFor(area, me, peer)
  if (topic && goal) return `You both picked ${topic} and you both want ${phrase(goal)}. ${idea}`
  if (topic) return `You both picked ${topic}. ${idea}`
  if (goal) return `You both want ${phrase(goal)}. ${idea}`
  return `One idea for ${district(area)}: ${idea}`
}

function opening(me: VisibleCard, peer: VisibleCard, area: Area): string {
  const topic = sharedTopic(me, peer)
  const topicBit = topic ? ` You both picked ${topic}.` : ''
  const question = knownGoal(peer.goal)
    ? 'Want a short plan?'
    : topic
      ? `What brings ${nameOf(peer.alias)} here?`
      : `What brings ${nameOf(peer.alias)} to ${district(area)}?`
  const hook = openFact(me)
  const withQuestion = `Hey! ${hook}${topicBit} ${question}`
  if (withQuestion.length <= 200) return withQuestion
  const withoutQuestion = `Hey! ${hook}${topicBit}`
  if (withoutQuestion.length <= 200) return withoutQuestion
  const room = 200 - 'Hey! '.length - topicBit.length
  return `Hey! ${openFact(me, Math.max(room, 24))}${topicBit}`
}

function reply(me: VisibleCard, peer: VisibleCard, area: Area): string {
  const fact = replyFact(me, peer, area)
  const topic = sharedTopic(me, peer)
  const personal = spoken(me.spark) || spoken(me.ask) || spoken(me.offer) || knownGoal(me.goal)
  if (!personal && topic) return `${fact} ${topic} is a nice overlap.`
  if (knownGoal(me.goal)) return `Yes. ${fact}`
  return fact
}

function handoff(me: VisibleCard, peer: VisibleCard): string {
  const mine = spoken(me.time)
  const theirs = spoken(peer.time)
  const mode = spoken(me.mode)
  const sameMode = mode && mode === spoken(peer.mode) ? mode : undefined
  if (mine && mine === theirs) {
    return sameMode
      ? `You both put “${mine}” and chose “${sameMode}”. Want to pick a spot?`
      : `You both put “${mine}”. Want to pick a spot?`
  }
  if (mine && theirs)
    return `${nameOf(me.alias)} put “${mine}”, and ${nameOf(peer.alias)} put “${theirs}”. Want to choose one?`
  if (mine || theirs) return `${nameOf((mine ? me : peer).alias)} put “${mine || theirs}”. Want to try the idea?`
  if (sameMode) return `You both chose “${sameMode}”. Want to try it?`
  return 'Over to you two. Want to try it, or choose another idea?'
}

function intro(me: VisibleCard, peer: VisibleCard, area: Area, turn: number): string {
  if (turn === 1) return reply(me, peer, area)
  if (turn === 2) return proposal(me, peer, area)
  if (turn >= 3) return handoff(me, peer)
  return opening(me, peer, area)
}

function withTopic(text: string, topic: Topic | undefined, limit = 200): string {
  if (!topic || text.includes(topic)) return text.length <= limit ? text : text.slice(0, limit).trimEnd()
  const extra = ` You both picked ${topic}.`
  if (text.length + extra.length <= limit) {
    const mark = text.endsWith('?') ? text.slice(0, -1) : text
    return `${mark}.${extra}`.replace('?.', '.').replace('..', '.')
  }
  return text.length <= limit ? text : text.slice(0, limit).trimEnd()
}

function timeLine(me: VisibleCard, peer: VisibleCard, area: Area, turn: number): string {
  const mine = spoken(me.time)
  const theirs = spoken(peer.time)
  const topic = sharedTopic(me, peer)
  if (turn <= 0) {
    const line = mine
      ? `${nameOf(me.alias)} chose “${mine}”. What time works for you?`
      : topic
        ? `What time would work for a quick hello about ${topic}?`
        : 'What time would work for a quick hello?'
    return withTopic(line, mine ? topic : undefined)
  }
  if (turn === 1) {
    if (mine && theirs && mine === theirs) return `You both put “${mine}”. Want to keep that time?`
    if (mine) return `${nameOf(me.alias)} chose “${mine}”. What time should we pass along?`
    return `${nameOf(me.alias)} has no time shared yet. Want to suggest a time?`
  }
  return 'The time is up to you two.'
}

function helpLine(me: VisibleCard, peer: VisibleCard, area: Area, turn: number): string {
  const topic = sharedTopic(me, peer)
  const tail = topic ? `You both picked ${topic}. Any ideas?` : 'Any ideas?'
  if (turn <= 0) {
    const own = spoken(me.ask)
    const other = spoken(peer.ask)
    const body = own || other
    const who = own ? me : peer
    if (body) {
      const max = 200 - tail.length - 1
      return `${quoteLine(nameOf(who.alias), 'is hoping for', body, Math.max(max, 24))} ${tail}`
    }
    const line = topic
      ? `What could they help each other with? You both picked ${topic}.`
      : 'What could they help each other with?'
    return line.length <= 200 ? line : 'What could they help each other with?'
  }
  if (turn === 1) {
    const offer = spoken(me.offer)
    if (offer) return `${quoteLine(nameOf(me.alias), 'can offer', offer)} Would that help?`
    return `${proposal(me, peer, area)} Would that help?`
  }
  return 'What else could help?'
}

function activityLine(me: VisibleCard, peer: VisibleCard, area: Area, turn: number): string {
  const topic = sharedTopic(me, peer)
  const goal = sameGoal(me, peer)
  if (turn <= 0) {
    if (topic && goal) return `You both picked ${topic} and you both want ${phrase(goal)}. What could they try together?`
    if (topic) return `You both picked ${topic}. What could they try together?`
    if (goal) return `You both want ${phrase(goal)}. What could they try together in ${district(area)}?`
    return `What could they try together in ${district(area)}?`
  }
  if (turn === 1) return `${ideaFor(area, me, peer)} Want to try that?`
  return 'Want to try that, or pick another activity?'
}

function contextLine(me: VisibleCard, peer: VisibleCard, area: Area, turn: number): string {
  const topic = sharedTopic(me, peer)
  const goal = sameGoal(me, peer)
  if (turn <= 0) {
    const bits = [`You're both in ${district(area)}`]
    if (topic) bits.push(`you both picked ${topic}`)
    if (goal) bits.push(`you both want ${phrase(goal)}`)
    const joined =
      bits.length === 1 ? bits[0] : bits.length === 2 ? `${bits[0]} and ${bits[1]}` : `${bits[0]}, ${bits[1]}, and ${bits[2]}`
    return `${joined}. What should we focus on?`
  }
  if (turn === 1) return `${ideaFor(area, me, peer)} Want to try that?`
  return 'Want to keep going with that?'
}

function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').trim()
}

export function speak(self: Bot, other: Bot, area: Area, turn: number, angle?: Angle): string {
  const me = self.card
  const peer = other.card
  const line =
    angle === 'time'
      ? timeLine(me, peer, area, turn)
      : angle === 'help'
        ? helpLine(me, peer, area, turn)
        : angle === 'activity'
          ? activityLine(me, peer, area, turn)
          : angle === 'context'
            ? contextLine(me, peer, area, turn)
            : intro(me, peer, area, turn)
  return tidy(line)
}
