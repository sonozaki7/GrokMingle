// Original event posters, not official brand assets or claims of product integration.
// Source: event sponsor slide + https://luma.com/exh101mk
export type Banner = {
  x: number
  y: number
  name: string
  lines: string[]
  role: string
  paper: string
  ink: string
  accent: string
  question: string
}

function banner(
  x: number,
  y: number,
  name: string,
  title: string,
  role: string,
  colors: string,
  question: string,
): Banner {
  const [paper, ink, accent] = colors.split(' ')
  return { x, y, name, lines: title.split('|'), role, paper, ink, accent, question }
}

const welcome = banner(
  288,
  243,
  'Grok Bot',
  'Grok Bot',
  'Main sponsor',
  '#fffdf7 #332825 #ff9353',
  'What did your bot figure out today that surprised you?',
)
export const banners = [
  welcome,
  banner(
    400,
    293,
    'Exa',
    'Exa',
    'Prize sponsor',
    '#f5faff #1757b3 #69c5fd',
    'What’s one thing you wish you could find online but never can?',
  ),
  banner(
    800,
    293,
    'Convex',
    'Convex',
    'Prize sponsor',
    '#fff4e3 #522232 #ff723f',
    'If we opened your app on two phones, what would update live?',
  ),
  banner(
    431,
    389,
    'ElevenLabs',
    'Eleven|Labs',
    'Prize sponsor',
    '#fffefd #242322 #b497f9',
    'What would your project sound like if it had a voice?',
  ),
  banner(
    769,
    389,
    'SpaceXSI',
    'SpaceXSI',
    'Presenter',
    '#302732 #ffffff #ffa063',
    'What’s the wildest thing you’d build with another day?',
  ),
  banner(
    53,
    230,
    'Mexty',
    'Mexty',
    'Prize sponsor',
    '#e5ffe9 #145742 #32c68c',
    'What could you teach someone in the time it takes to order coffee?',
  ),
  banner(
    36,
    383,
    'CMU · Faculty of Economics',
    'CMU|ECON',
    'Venue sponsor',
    '#fff1f3 #922447 #fa7998',
    'Which spot on campus should a first-time visitor see?',
  ),
  banner(
    299,
    380,
    'Cursor',
    'CURSOR',
    'Around the venue',
    '#292728 #fffaf0 #b7aba6',
    'Which part of your build took the most debugging?',
  ),

  banner(
    905,
    242,
    'Nomad Summit',
    'Nomad|Summit',
    'Supported by',
    '#fff5cd #49302c #ff983f',
    'Where would you host the next hackathon?',
  ),
  banner(
    1157,
    242,
    'Alt Co-Living',
    'Alt_',
    'Supported by',
    '#fff5e4 #b5420e #ff893b',
    'What makes a place feel like home when you’re working away?',
  ),
  banner(
    902,
    380,
    'WellNest',
    'WellNest',
    'Prize partner',
    '#eaffc6 #35501a #91c146',
    'What’s your favorite reset after a long build?',
  ),
  banner(
    1161,
    380,
    'Nomad’s Ark',
    'Nomad’s|Ark',
    'Made possible by',
    '#fff1e9 #992f1b #fa7b50',
    'Who helped you get started in this community?',
  ),
  banner(
    456,
    547,
    'tibor.io',
    'tibor.io',
    'Made possible by',
    '#fff6d7 #4a3120 #feaa45',
    'Who made your day easier today?',
  ),
  banner(
    552,
    547,
    'ETHChiangmai',
    'ETH|Chiangmai',
    'Supported by',
    '#f1eaff #503882 #b095ff',
    'What project would you keep working on after tonight?',
  ),
  banner(
    648,
    547,
    'depa',
    'depa',
    'Supported by',
    '#ecf8ff #255b85 #68beee',
    'What local problem would you tackle with a team?',
  ),

  banner(
    744,
    547,
    '9 Siblings',
    '9 Siblings',
    'Food partner',
    '#ffe6ef #942454 #fb8ab9',
    'Which Thai dish should we try after the pitches?',
  ),
  banner(
    427,
    633,
    'Van Sweet Stroopwafels',
    'Van|Sweet',
    'Food partner',
    '#fff2c5 #6a361b #eea346',
    'What snack got you through the final sprint?',
  ),
  banner(
    506,
    633,
    'Hummus Garden',
    'Hummus|Garden',
    'Food partner',
    '#eff8cb #40531e #accc52',
    'If your team hosted dinner, what would be on the table?',
  ),
  banner(
    585,
    633,
    'Box Coffee',
    'BOX|COFFEE',
    'Drink partner',
    '#fff7ed #a42e24 #ff8058',
    'Where’s your go-to café for a working session?',
  ),
  banner(
    664,
    633,
    'Monsoon Tea',
    'Monsoon|Tea',
    'Drink partner',
    '#f4eddb #405630 #94b865',
    'Who would you invite for tea to keep an idea going?',
  ),
  banner(
    743,
    633,
    'Amazing Thailand',
    'Amazing|Thailand',
    'Supported by',
    '#ffeeef #a0254d #fe708b',
    'What’s your favorite thing about Chiang Mai?',
  ),
  banner(
    900,
    586,
    'AI Humans',
    'AI|HUMANS',
    'Made possible by',
    '#ddfff3 #0d544c #37d9be',
    'What part of your project would you always keep human?',
  ),
  banner(
    1157,
    586,
    'Pratintip Artist Perfumes',
    'Pratintip|Perfumes',
    'Supported by',
    '#ffeff7 #71324a #f68cb1',
    'What scent would bring you straight back to Chiang Mai?',
  ),
]
