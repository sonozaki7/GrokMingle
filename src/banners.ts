// Original event posters, not official brand assets or claims of product integration.
// Source: event sponsor slide + https://luma.com/exh101mk
export type Banner = {
  name: string
  lines: string[]
  role: string
  paper: string
  ink: string
  accent: string
  question: string
}

function banner(name: string, title: string, role: string, colors: string, question: string): Banner {
  const [paper, ink, accent] = colors.split(' ')
  return { name, lines: title.split('|'), role, paper, ink, accent, question }
}

const welcome = banner(
  'Grok Bot',
  'Grok Bot',
  'Hackathon',
  '#fffdf7 #332825 #ff9353',
  'What did your bot figure out today that surprised you?',
)
export const streets = [
  [
    welcome,
    banner(
      'Exa',
      'Exa',
      'Prize sponsor',
      '#f5faff #1757b3 #69c5fd',
      'What’s one thing you wish you could find online but never can?',
    ),
    banner(
      'Convex',
      'Convex',
      'Prize sponsor',
      '#fff4e3 #522232 #ff723f',
      'If we opened your app on two phones, what would update live?',
    ),
    banner(
      'ElevenLabs',
      'Eleven|Labs',
      'Prize sponsor',
      '#fffefd #242322 #b497f9',
      'What would your project sound like if it had a voice?',
    ),
    banner(
      'SpaceXSI',
      'SpaceXSI',
      'Main sponsor',
      '#302732 #ffffff #ffa063',
      'What’s the wildest thing you’d build with another day?',
    ),
    banner(
      'Mexty',
      'Mexty',
      'Prize sponsor',
      '#e5ffe9 #145742 #32c68c',
      'What could you teach someone in the time it takes to order coffee?',
    ),
    banner(
      'CMU · Faculty of Economics',
      'CMU|ECON',
      'Venue sponsor',
      '#fff1f3 #922447 #fa7998',
      'Which spot on campus should a first-time visitor see?',
    ),
    banner(
      'Cursor',
      'CURSOR',
      'Around the venue',
      '#292728 #fffaf0 #b7aba6',
      'Which part of your build took the most debugging?',
    ),
  ],
  [
    welcome,
    banner(
      'Nomad Summit',
      'Nomad|Summit',
      'Community',
      '#fff5cd #49302c #ff983f',
      'Where would you host the next hackathon?',
    ),
    banner(
      'Alt Co-Living',
      'Alt_',
      'Community',
      '#3a3029 #fffdea #ffc753',
      'What makes a place feel like home when you’re working away?',
    ),
    banner(
      'WellNest',
      'WellNest',
      'Prize partner',
      '#eaffc6 #35501a #91c146',
      'What’s your favorite reset after a long build?',
    ),
    banner(
      'Nomad’s Ark',
      'Nomad’s|Ark',
      'Event partner',
      '#fff1e9 #992f1b #fa7b50',
      'Who helped you get started in this community?',
    ),
    banner(
      'tibor.io',
      'tibor.io',
      'Event partner',
      '#fff6d7 #4a3120 #feaa45',
      'Who made your day easier today?',
    ),
    banner(
      'ETHChiangmai',
      'ETH|Chiangmai',
      'Community',
      '#f1eaff #503882 #b095ff',
      'What project would you keep working on after tonight?',
    ),
    banner(
      'depa',
      'depa',
      'Community',
      '#ecf8ff #255b85 #68beee',
      'What local problem would you tackle with a team?',
    ),
  ],
  [
    welcome,
    banner(
      '9 Siblings',
      '9 Siblings',
      'Food partner',
      '#ffe6ef #942454 #fb8ab9',
      'Which Thai dish should we try after the pitches?',
    ),
    banner(
      'Van Sweet Stroopwafels',
      'Van|Sweet',
      'Food partner',
      '#fff2c5 #6a361b #eea346',
      'What snack got you through the final sprint?',
    ),
    banner(
      'Hummus Garden',
      'Hummus|Garden',
      'Food partner',
      '#eff8cb #40531e #accc52',
      'If your team hosted dinner, what would be on the table?',
    ),
    banner(
      'Box Coffee',
      'BOX|COFFEE',
      'Drink partner',
      '#fff7ed #a42e24 #ff8058',
      'Where’s your go-to café for a working session?',
    ),
    banner(
      'Monsoon Tea',
      'Monsoon|Tea',
      'Drink partner',
      '#f4eddb #405630 #94b865',
      'Who would you invite for tea to keep an idea going?',
    ),
    banner(
      'Amazing Thailand',
      'Amazing|Thailand',
      'Community',
      '#ffeeef #a0254d #fe708b',
      'What’s your favorite thing about Chiang Mai?',
    ),
    banner(
      'AI Humans',
      'AI|Humans',
      'Event partner',
      '#ecf8fe #205273 #62bbde',
      'What part of your project would you always keep human?',
    ),
  ],
]
