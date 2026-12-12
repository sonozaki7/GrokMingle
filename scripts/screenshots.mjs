import { chromium } from 'playwright'

const mockCapabilities = {
  exaConfigured: true,
  elevenLabsConfigured: true,
}

const mockProjectHighlights = {
  title: 'GrokMingle - Hackathon Networking App',
  facts: [
    'A hackathon networking platform where Grok Bots help attendees find meaningful connections based on complementary skills and interests.',
    'Built with React, TypeScript, and Express for the Grok Bot Hackathon in Chiang Mai.',
    'Features mutual-match system where both parties must say hello before revealing contact details.',
  ],
  sourceUrl: 'https://github.com/sonozaki7/GrokMingle',
  conversationStarter: 'I noticed your project "GrokMingle" uses a mutual-match system — what inspired the privacy-first approach?',
  fetchedAt: Date.now(),
}

const mockRoomWithMember = {
  visitors: [
    { id: 'user1', alias: 'Happy Mango 42', kind: 1 },
    { id: 'user2', alias: 'Coding Panda', kind: 3 },
  ],
  total: 2,
  me: {
    id: 'user1',
    alias: 'Happy Mango 42',
    kind: 1,
    goal: 'A collaborator',
    topics: ['AI agents', 'Coding', 'Startups'],
    time: 'After the pitches',
    mode: 'Meet in person',
    link: 'https://github.com/sonozaki7/GrokMingle',
    project: true,
    offer: 'I can help test Thai language features and provide UX feedback on mobile apps.',
    ask: 'Looking for a designer to help polish the visual design before the pitch.',
    spark: 'I love playing volleyball on Sundays!',
    projectHighlights: mockProjectHighlights,
  },
  others: [
    {
      id: 'user2',
      alias: 'Coding Panda',
      kind: 3,
      goal: 'Product feedback',
      topics: ['AI agents', 'Design', 'Creative tech'],
      time: 'After the pitches',
      mode: 'Meet in person',
      link: 'https://devpost.com/coding-panda',
      project: false,
      offer: 'I do UI/UX design and can help with Figma mockups.',
      ask: 'Need help deploying my app to production.',
      spark: 'Learning to make Thai food!',
      invited: true,
      meeting: 'ABC-DEF',
      projectHighlights: {
        title: 'SketchBot - AI Design Assistant',
        facts: [
          'An AI-powered design assistant that generates UI mockups from natural language descriptions.',
          'Won Best Design Tool at HackMIT 2026.',
        ],
        sourceUrl: 'https://devpost.com/software/sketchbot',
        conversationStarter: 'Your SketchBot won Best Design Tool — how does the AI interpret design requirements?',
        fetchedAt: Date.now(),
      },
    },
  ],
  paired: true,
  firstDraft: null,
  joinUrl: 'http://localhost:4173/join',
  publicBotUrl: 'http://localhost:4173/bot',
  capabilities: mockCapabilities,
}

const mockRoomForJoin = {
  visitors: [],
  total: 0,
  me: null,
  others: [],
  paired: true,
  firstDraft: {
    offer: 'I can help test Thai language features.',
    ask: 'Looking for a designer to help with the UI.',
    spark: '',
  },
  joinUrl: 'http://localhost:4173/join',
  publicBotUrl: 'http://localhost:4173/bot',
  capabilities: mockCapabilities,
}

const mockExaEnrich = {
  highlights: mockProjectHighlights,
  error: null,
}

const mockSquare = {
  visitors: [
    { id: 'sample0', alias: 'Bean', kind: 0 },
    { id: 'sample1', alias: 'Pip', kind: 1 },
    { id: 'sample2', alias: 'Boba', kind: 2 },
    { id: 'sample3', alias: 'Ziggy', kind: 3 },
    { id: 'sample4', alias: 'Mochi', kind: 4 },
    { id: 'sample5', alias: 'Rio', kind: 5 },
  ],
  total: 6,
  me: null,
  others: [],
  paired: false,
  firstDraft: null,
  joinUrl: 'http://localhost:4173/join',
  publicBotUrl: 'http://localhost:4173/bot',
  capabilities: mockCapabilities,
}

async function main() {
  const browser = await chromium.launch({ headless: true })

  // Desktop context for Town view
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  })
  const desktopPage = await desktopContext.newPage()

  // Mobile context for Join and Directory views
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  })

  // Set up route interception for desktop
  await desktopPage.route('**/api/square', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockSquare),
    })
  })
  await desktopPage.route('**/api/capabilities', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCapabilities),
    })
  })

  // 1. Screenshot: Town/Market desktop view
  console.log('Taking screenshot: Town/Market desktop view...')
  await desktopPage.goto('http://localhost:4173/')
  await desktopPage.waitForSelector('.town', { timeout: 10000 })
  await desktopPage.waitForTimeout(1000) // Let animations settle
  await desktopPage.screenshot({
    path: '/opt/cursor/artifacts/01-town-market-desktop.png',
    fullPage: false,
  })
  console.log('Saved: /opt/cursor/artifacts/01-town-market-desktop.png')

  // 2. Screenshot: Join/My Card mobile view with Exa preview
  console.log('Taking screenshot: Join form with Exa preview...')
  const joinPage = await mobileContext.newPage()
  
  await joinPage.route('**/api/room', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockRoomForJoin),
    })
  })
  await joinPage.route('**/api/capabilities', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCapabilities),
    })
  })
  await joinPage.route('**/api/exa/enrich', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockExaEnrich),
    })
  })

  await joinPage.goto('http://localhost:4173/join')
  await joinPage.waitForSelector('form', { timeout: 10000 })
  await joinPage.waitForTimeout(500)

  // Step 0: Fill nickname and select goal
  await joinPage.fill('input[placeholder*="nickname"]', 'Happy Mango 42')
  await joinPage.click('button[aria-label="Orange bean"]') // Select bot icon
  await joinPage.click('button:has-text("A collaborator")')
  await joinPage.waitForTimeout(200)

  // Click Continue to go to Step 1
  await joinPage.click('button.primary')
  await joinPage.waitForTimeout(500)

  // Step 1: Fill form fields (should have draft pre-filled)
  // Clear and refill to show our data
  const offerTextarea = await joinPage.$('textarea:first-of-type')
  if (offerTextarea) {
    await offerTextarea.fill('I can help test Thai language features and provide UX feedback on mobile apps.')
  }
  
  const askTextarea = await joinPage.$('textarea:nth-of-type(2)')
  if (askTextarea) {
    await askTextarea.fill('Looking for a designer to help polish the visual design before the pitch.')
  }

  // Fill spark input
  const sparkInput = await joinPage.$('input[placeholder*="volleyball"]')
  if (sparkInput) {
    await sparkInput.fill('I love playing volleyball on Sundays!')
  }

  // Select topics
  await joinPage.click('button:has-text("AI agents")')
  await joinPage.waitForTimeout(100)
  await joinPage.click('button:has-text("Coding")')
  await joinPage.waitForTimeout(100)
  await joinPage.click('button:has-text("Startups")')
  await joinPage.waitForTimeout(100)

  // Select time and mode
  await joinPage.click('button:has-text("After the pitches")')
  await joinPage.waitForTimeout(100)
  await joinPage.click('button:has-text("Meet in person")')
  await joinPage.waitForTimeout(200)

  // Enter project link
  const urlInput = await joinPage.$('input[type="url"]')
  if (urlInput) {
    await urlInput.fill('https://github.com/sonozaki7/GrokMingle')
  }
  await joinPage.waitForTimeout(500)

  // Click the preview button
  const previewButton = await joinPage.$('button:has-text("Preview project highlights")')
  if (previewButton) {
    await previewButton.click()
    await joinPage.waitForSelector('.highlights-preview', { timeout: 5000 })
    await joinPage.waitForTimeout(500)
  }

  // Scroll to show form with highlights and mic button
  await joinPage.evaluate(() => window.scrollTo(0, 150))
  await joinPage.waitForTimeout(300)

  await joinPage.screenshot({
    path: '/opt/cursor/artifacts/02-join-form-exa-preview-mobile.png',
    fullPage: true,
  })
  console.log('Saved: /opt/cursor/artifacts/02-join-form-exa-preview-mobile.png')

  // 3. Screenshot: Directory with mutual match and Listen buttons
  console.log('Taking screenshot: Directory with mutual match...')
  
  const directoryPage = await mobileContext.newPage()
  await directoryPage.route('**/api/room', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockRoomWithMember),
    })
  })
  await directoryPage.route('**/api/capabilities', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCapabilities),
    })
  })

  await directoryPage.goto('http://localhost:4173/join')
  await directoryPage.waitForSelector('.sheet', { timeout: 10000 })
  await directoryPage.waitForTimeout(800)

  // Scroll down to show the mutual match card with highlights and Listen buttons
  await directoryPage.evaluate(() => window.scrollTo(0, 500))
  await directoryPage.waitForTimeout(300)

  await directoryPage.screenshot({
    path: '/opt/cursor/artifacts/03-directory-mutual-match-mobile.png',
    fullPage: true,
  })
  console.log('Saved: /opt/cursor/artifacts/03-directory-mutual-match-mobile.png')

  await browser.close()
  console.log('All screenshots saved successfully!')
}

main().catch((err) => {
  console.error('Screenshot error:', err)
  process.exit(1)
})
