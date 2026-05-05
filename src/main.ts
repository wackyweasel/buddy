import './style.css'

type LifeStage = 'baby'
type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'
type BuddyMood = 'content' | 'happy' | 'hungry' | 'sleepy'
type EvolutionMetric = 'ageMinutes' | 'feedCount' | 'dayMinutes' | 'nightMinutes' | 'happiness'

interface CareLedger {
  elapsedMinutes: number
  dayMinutes: number
  nightMinutes: number
  longestAwayMinutes: number
  feedsByPhase: Record<DayPhase, number>
}

interface BuddyState {
  version: 1
  stage: LifeStage
  bornAt: number
  lastVisitedAt: number
  lastFedAt: number | null
  feedCount: number
  visits: number
  hunger: number
  happiness: number
  energy: number
  ledger: CareLedger
}

interface EvolutionCondition {
  metric: EvolutionMetric
  minimum: number
}

interface EvolutionPath {
  id: string
  to: string
  conditions: EvolutionCondition[]
}

interface EvolutionNode {
  stage: LifeStage
  possiblePaths: EvolutionPath[]
}

const storageKey = 'buddy-care-v1'
const minuteMs = 60 * 1000
const hourMs = 60 * minuteMs
const maxCatchUpMs = 14 * 24 * hourMs
const phases: DayPhase[] = ['dawn', 'day', 'dusk', 'night']

const evolutionTree: Record<LifeStage, EvolutionNode> = {
  baby: {
    stage: 'baby',
    possiblePaths: [
      {
        id: 'sunny-sprout',
        to: 'sunny-sprout',
        conditions: [
          { metric: 'ageMinutes', minimum: 48 * 60 },
          { metric: 'dayMinutes', minimum: 18 * 60 },
          { metric: 'happiness', minimum: 70 },
        ],
      },
      {
        id: 'midnight-seedling',
        to: 'midnight-seedling',
        conditions: [
          { metric: 'ageMinutes', minimum: 48 * 60 },
          { metric: 'nightMinutes', minimum: 14 * 60 },
        ],
      },
      {
        id: 'snack-sprite',
        to: 'snack-sprite',
        conditions: [
          { metric: 'ageMinutes', minimum: 36 * 60 },
          { metric: 'feedCount', minimum: 16 },
        ],
      },
    ],
  },
}

const babySprite = [
  '.....oooo.....',
  '....obbbbo....',
  '...obbbbbbo...',
  '..obbbbbbbbo..',
  '.obbeebbeebbo.',
  '.obbbbbbbbbbo.',
  '.obbcbbbbcbbo.',
  '.obbbllllbbbo.',
  '..obbbbbbbbo..',
  '...ooffffoo...',
  '....oo..oo....',
]

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('App root not found')
}

const hydratedBuddy = hydrateBuddy()
let buddyState = hydratedBuddy.state
let lastAwayMinutes = hydratedBuddy.awayMinutes
let feedAnimationTimer = 0

app.innerHTML = `
  <main id="world" class="world" data-phase="day" data-mood="content" data-evolution-ready="0">
    <div class="sky" aria-hidden="true">
      <div class="celestial"></div>
      <div class="stars star-field-a"></div>
      <div class="stars star-field-b"></div>
      <div class="cloud cloud-a"></div>
      <div class="cloud cloud-b"></div>
    </div>

    <div class="ground" aria-hidden="true">
      <div class="path"></div>

      <div class="tree tree-main">
        <span class="leaf leaf-1"></span>
        <span class="leaf leaf-2"></span>
        <span class="leaf leaf-3"></span>
        <span class="leaf leaf-4"></span>
        <span class="leaf leaf-5"></span>
        <span class="trunk"></span>
      </div>

      <div class="tree tree-small">
        <span class="leaf leaf-1"></span>
        <span class="leaf leaf-2"></span>
        <span class="leaf leaf-3"></span>
        <span class="trunk"></span>
      </div>

      <div class="bush bush-a"></div>
      <div class="bush bush-b"></div>
      <div class="flower flower-a"></div>
      <div class="flower flower-b"></div>
      <div class="flower flower-c"></div>
      <div class="pond"></div>
    </div>

    <div class="buddy-home">
      <div id="buddy-sprite" class="buddy-sprite" role="img" aria-label="Baby Buddy"></div>
      <div class="buddy-shadow" aria-hidden="true"></div>
    </div>

    <div class="feed-treat" aria-hidden="true"></div>

    <button id="feed-button" class="feed-button" type="button" aria-label="Feed Baby Buddy" title="Feed Baby Buddy">
      <span class="feed-icon" aria-hidden="true"></span>
      <span class="feed-label">Feed</span>
    </button>

    <p id="buddy-status" class="sr-only" aria-live="polite"></p>
  </main>
`

const world = document.querySelector<HTMLElement>('#world')!
const buddySpriteElement = document.querySelector<HTMLDivElement>('#buddy-sprite')!
const feedButton = document.querySelector<HTMLButtonElement>('#feed-button')!
const buddyStatus = document.querySelector<HTMLParagraphElement>('#buddy-status')!

buddySpriteElement.innerHTML = renderSprite(babySprite)
feedButton.addEventListener('click', feedBuddy)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    checkpointBuddy()
  }
})
window.addEventListener('pagehide', checkpointBuddy)
window.setInterval(() => {
  checkpointBuddy()
  render()
}, minuteMs)

render()

function hydrateBuddy(): { state: BuddyState; awayMinutes: number } {
  const now = Date.now()
  const savedValue = window.localStorage.getItem(storageKey)
  const savedState = parseSavedState(savedValue, now)
  const awayMs = Math.max(0, now - savedState.lastVisitedAt)
  const caughtUpState = applyElapsedTime(savedState, awayMs, now)
  const state = {
    ...caughtUpState,
    lastVisitedAt: now,
    visits: savedValue ? caughtUpState.visits + 1 : caughtUpState.visits,
  }

  persistBuddy(state)

  return {
    state,
    awayMinutes: Math.floor(awayMs / minuteMs),
  }
}

function parseSavedState(savedValue: string | null, now: number): BuddyState {
  if (!savedValue) {
    return createInitialState(now)
  }

  try {
    const parsed = JSON.parse(savedValue) as Partial<BuddyState>

    if (parsed.version !== 1 || parsed.stage !== 'baby') {
      return createInitialState(now)
    }

    return {
      version: 1,
      stage: 'baby',
      bornAt: readTimestamp(parsed.bornAt, now),
      lastVisitedAt: readTimestamp(parsed.lastVisitedAt, now),
      lastFedAt: typeof parsed.lastFedAt === 'number' ? parsed.lastFedAt : null,
      feedCount: readCount(parsed.feedCount),
      visits: Math.max(1, readCount(parsed.visits)),
      hunger: readStat(parsed.hunger, 72),
      happiness: readStat(parsed.happiness, 68),
      energy: readStat(parsed.energy, 82),
      ledger: normalizeLedger(parsed.ledger),
    }
  } catch {
    return createInitialState(now)
  }
}

function createInitialState(now: number): BuddyState {
  return {
    version: 1,
    stage: 'baby',
    bornAt: now,
    lastVisitedAt: now,
    lastFedAt: null,
    feedCount: 0,
    visits: 1,
    hunger: 72,
    happiness: 68,
    energy: 82,
    ledger: {
      elapsedMinutes: 0,
      dayMinutes: 0,
      nightMinutes: 0,
      longestAwayMinutes: 0,
      feedsByPhase: createPhaseRecord(),
    },
  }
}

function applyElapsedTime(state: BuddyState, elapsedMs: number, now: number): BuddyState {
  const cappedElapsedMs = Math.min(Math.max(0, elapsedMs), maxCatchUpMs)
  const elapsedMinutes = Math.floor(cappedElapsedMs / minuteMs)

  if (elapsedMinutes <= 0) {
    return state
  }

  const phaseMinutes = splitElapsedMinutesByPhase(state.lastVisitedAt, state.lastVisitedAt + cappedElapsedMs)
  const nightMinutes = phaseMinutes.night
  const lightMinutes = phaseMinutes.dawn + phaseMinutes.day + phaseMinutes.dusk
  const ageMinutes = Math.floor((now - state.bornAt) / minuteMs)
  const babyGrace = ageMinutes < 24 * 60 ? 0.72 : 1

  return {
    ...state,
    hunger: clamp(state.hunger - elapsedMinutes * 0.085 * babyGrace, 0, 100),
    happiness: clamp(state.happiness - elapsedMinutes * 0.028 * babyGrace, 0, 100),
    energy: clamp(state.energy - lightMinutes * 0.018 + nightMinutes * 0.07, 0, 100),
    ledger: {
      elapsedMinutes: state.ledger.elapsedMinutes + elapsedMinutes,
      dayMinutes: state.ledger.dayMinutes + lightMinutes,
      nightMinutes: state.ledger.nightMinutes + nightMinutes,
      longestAwayMinutes: Math.max(state.ledger.longestAwayMinutes, elapsedMinutes),
      feedsByPhase: state.ledger.feedsByPhase,
    },
  }
}

function splitElapsedMinutesByPhase(startMs: number, endMs: number): Record<DayPhase, number> {
  const totals = createPhaseRecord()
  let cursor = startMs

  while (cursor < endMs) {
    totals[getDayPhase(new Date(cursor))] += 1
    cursor += minuteMs
  }

  return totals
}

function feedBuddy() {
  const now = Date.now()
  const phase = getDayPhase(new Date(now))
  const feedsByPhase = {
    ...buddyState.ledger.feedsByPhase,
    [phase]: buddyState.ledger.feedsByPhase[phase] + 1,
  }

  buddyState = {
    ...buddyState,
    lastFedAt: now,
    lastVisitedAt: now,
    feedCount: buddyState.feedCount + 1,
    hunger: clamp(buddyState.hunger + 18, 0, 100),
    happiness: clamp(buddyState.happiness + 9, 0, 100),
    energy: clamp(buddyState.energy + 3, 0, 100),
    ledger: {
      ...buddyState.ledger,
      feedsByPhase,
    },
  }
  lastAwayMinutes = 0
  persistBuddy(buddyState)
  playFeedAnimation()
  render()
}

function checkpointBuddy() {
  const now = Date.now()
  buddyState = {
    ...applyElapsedTime(buddyState, now - buddyState.lastVisitedAt, now),
    lastVisitedAt: now,
  }
  persistBuddy(buddyState)
}

function render() {
  const now = new Date()
  const phase = getDayPhase(now)
  const mood = getBuddyMood(buddyState, phase, now.getTime())
  const readyEvolutionPaths = getReadyEvolutionPaths(buddyState)

  world.dataset.phase = phase
  world.dataset.mood = mood
  world.dataset.evolutionReady = String(readyEvolutionPaths.length)
  buddyStatus.textContent = createStatusText(buddyState, phase, mood, lastAwayMinutes)
}

function getDayPhase(date: Date): DayPhase {
  const hour = date.getHours()

  if (hour >= 5 && hour < 8) {
    return 'dawn'
  }

  if (hour >= 8 && hour < 17) {
    return 'day'
  }

  if (hour >= 17 && hour < 20) {
    return 'dusk'
  }

  return 'night'
}

function getBuddyMood(state: BuddyState, phase: DayPhase, now: number): BuddyMood {
  if (state.lastFedAt && now - state.lastFedAt < 90 * 1000) {
    return 'happy'
  }

  if (state.hunger < 32) {
    return 'hungry'
  }

  if (phase === 'night' || state.energy < 34) {
    return 'sleepy'
  }

  return 'content'
}

function getReadyEvolutionPaths(state: BuddyState): EvolutionPath[] {
  return evolutionTree[state.stage].possiblePaths.filter((path) => {
    return path.conditions.every((condition) => isEvolutionConditionMet(state, condition))
  })
}

function isEvolutionConditionMet(state: BuddyState, condition: EvolutionCondition): boolean {
  if (condition.metric === 'ageMinutes') {
    return Math.floor((Date.now() - state.bornAt) / minuteMs) >= condition.minimum
  }

  if (condition.metric === 'feedCount') {
    return state.feedCount >= condition.minimum
  }

  if (condition.metric === 'dayMinutes') {
    return state.ledger.dayMinutes >= condition.minimum
  }

  if (condition.metric === 'nightMinutes') {
    return state.ledger.nightMinutes >= condition.minimum
  }

  return state.happiness >= condition.minimum
}

function renderSprite(pattern: string[]): string {
  return pattern
    .flatMap((row, rowIndex) => {
      return [...row].map((token, columnIndex) => {
        if (token === '.') {
          return ''
        }

        return `<span class="pixel pixel-${getPixelName(token)}" style="grid-column: ${columnIndex + 1}; grid-row: ${rowIndex + 1};"></span>`
      })
    })
    .join('')
}

function getPixelName(token: string): string {
  const pixelNames: Record<string, string> = {
    b: 'body',
    c: 'cheek',
    e: 'eye',
    f: 'foot',
    l: 'belly',
    o: 'outline',
  }

  return pixelNames[token] ?? 'body'
}

function playFeedAnimation() {
  window.clearTimeout(feedAnimationTimer)
  world.classList.remove('is-feeding')
  world.offsetHeight
  world.classList.add('is-feeding')
  feedAnimationTimer = window.setTimeout(() => {
    world.classList.remove('is-feeding')
  }, 900)
}

function createStatusText(state: BuddyState, phase: DayPhase, mood: BuddyMood, awayMinutes: number): string {
  return [
    `Baby Buddy is ${mood}.`,
    `The local time of day is ${phase}.`,
    `You were away for ${formatMinutes(awayMinutes)} before this visit.`,
    `Baby Buddy has been fed ${state.feedCount} times.`,
  ].join(' ')
}

function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 1) {
    return 'less than a minute'
  }

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) {
    return `${minutes} minute${minutes === 1 ? '' : 's'}`
  }

  if (minutes === 0) {
    return `${hours} hour${hours === 1 ? '' : 's'}`
  }

  return `${hours} hour${hours === 1 ? '' : 's'} and ${minutes} minute${minutes === 1 ? '' : 's'}`
}

function persistBuddy(state: BuddyState) {
  window.localStorage.setItem(storageKey, JSON.stringify(state))
}

function normalizeLedger(ledger: CareLedger | undefined): CareLedger {
  return {
    elapsedMinutes: readCount(ledger?.elapsedMinutes),
    dayMinutes: readCount(ledger?.dayMinutes),
    nightMinutes: readCount(ledger?.nightMinutes),
    longestAwayMinutes: readCount(ledger?.longestAwayMinutes),
    feedsByPhase: normalizePhaseRecord(ledger?.feedsByPhase),
  }
}

function normalizePhaseRecord(record: Partial<Record<DayPhase, number>> | undefined): Record<DayPhase, number> {
  const normalized = createPhaseRecord()

  for (const phase of phases) {
    normalized[phase] = readCount(record?.[phase])
  }

  return normalized
}

function createPhaseRecord(): Record<DayPhase, number> {
  return {
    dawn: 0,
    day: 0,
    dusk: 0,
    night: 0,
  }
}

function readTimestamp(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function readCount(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

function readStat(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 100) : fallback
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}