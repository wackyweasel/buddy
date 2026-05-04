import './style.css'

type BuddyKind = 'idea' | 'todo' | 'spark'

interface BuddyItem {
  id: string
  text: string
  kind: BuddyKind
  done: boolean
  createdAt: number
}

const storageKey = 'buddy-items-v1'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('App root not found')
}

let items = loadItems()

app.innerHTML = `
  <main class="shell">
    <section class="hero panel">
      <div class="hero-copy">
        <p class="eyebrow">Tiny browser-only stash</p>
        <h1>buddy</h1>
        <p class="lede">
          A low-stakes place for ideas, reminders, and half-baked plans. Everything lives in this browser only.
        </p>
      </div>
      <div class="hero-meta">
        <div class="hero-chip">TypeScript</div>
        <div class="hero-chip">GitHub Pages</div>
        <div class="hero-chip">localStorage</div>
      </div>
    </section>

    <section class="panel panel-form">
      <form id="buddy-form" class="composer">
        <label class="field">
          <span>What do you want to keep?</span>
          <textarea
            id="buddy-text"
            name="text"
            rows="3"
            maxlength="240"
            placeholder="Weird side quest, movie to watch, thing to remember..."
            required
          ></textarea>
        </label>

        <div class="row">
          <label class="field field-select">
            <span>Lane</span>
            <select id="buddy-kind" name="kind">
              <option value="idea">Idea</option>
              <option value="todo">Todo</option>
              <option value="spark">Spark</option>
            </select>
          </label>

          <button type="submit" class="button button-primary">Save to browser</button>
        </div>
      </form>

      <div class="actions">
        <button id="seed-button" type="button" class="button">Load sample items</button>
        <button id="clear-button" type="button" class="button button-ghost">Clear everything</button>
      </div>
    </section>

    <section class="panel panel-list">
      <div class="list-header">
        <div>
          <p class="eyebrow">Saved locally</p>
          <h2>Your stash</h2>
        </div>
        <p id="status" class="status"></p>
      </div>

      <p id="empty-state" class="empty-state">Nothing saved yet. Add one thing and it stays in this browser.</p>
      <ul id="buddy-list" class="buddy-list" aria-live="polite"></ul>
    </section>
  </main>
`

const buddyForm = document.querySelector<HTMLFormElement>('#buddy-form')!
const textInput = document.querySelector<HTMLTextAreaElement>('#buddy-text')!
const kindInput = document.querySelector<HTMLSelectElement>('#buddy-kind')!
const list = document.querySelector<HTMLUListElement>('#buddy-list')!
const emptyState = document.querySelector<HTMLParagraphElement>('#empty-state')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const seedButton = document.querySelector<HTMLButtonElement>('#seed-button')!
const clearButton = document.querySelector<HTMLButtonElement>('#clear-button')!

buddyForm.addEventListener('submit', (event) => {
  event.preventDefault()

  const text = textInput.value.trim()
  const kind = kindInput.value as BuddyKind

  if (!text) {
    return
  }

  items = [
    createItem(text, kind),
    ...items,
  ]

  persistItems(items)
  buddyForm.reset()
  kindInput.value = 'idea'
  textInput.focus()
  render()
})

seedButton.addEventListener('click', () => {
  items = [
    ...createSampleItems(),
    ...items,
  ]
  persistItems(items)
  render()
})

clearButton.addEventListener('click', () => {
  if (!window.confirm('Clear the entire stash from this browser?')) {
    return
  }

  items = []
  persistItems(items)
  render()
})

list.addEventListener('click', (event) => {
  const actionButton = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')

  if (!actionButton) {
    return
  }

  const { action, id } = actionButton.dataset

  if (!id) {
    return
  }

  if (action === 'toggle') {
    items = items.map((item) => item.id === id ? { ...item, done: !item.done } : item)
  }

  if (action === 'delete') {
    items = items.filter((item) => item.id !== id)
  }

  persistItems(items)
  render()
})

render()

function render() {
  if (items.length === 0) {
    emptyState.hidden = false
    list.innerHTML = ''
  } else {
    emptyState.hidden = true
    list.innerHTML = items
      .map((item) => `
        <li class="item" data-done="${item.done}">
          <div class="item-top">
            <span class="badge badge-${item.kind}">${item.kind}</span>
            <span class="stamp">${formatDate(item.createdAt)}</span>
          </div>
          <p class="item-text">${escapeHtml(item.text)}</p>
          <div class="item-actions">
            <button type="button" class="button button-small" data-action="toggle" data-id="${item.id}">
              ${item.done ? 'Mark active' : 'Mark done'}
            </button>
            <button type="button" class="button button-small button-ghost" data-action="delete" data-id="${item.id}">
              Delete
            </button>
          </div>
        </li>
      `)
      .join('')
  }

  const doneCount = items.filter((item) => item.done).length
  status.textContent = `${items.length} saved in localStorage${items.length > 0 ? `, ${doneCount} done` : ''}`
}

function loadItems(): BuddyItem[] {
  const saved = window.localStorage.getItem(storageKey)

  if (!saved) {
    return []
  }

  try {
    const parsed = JSON.parse(saved) as BuddyItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persistItems(nextItems: BuddyItem[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(nextItems))
}

function createItem(text: string, kind: BuddyKind): BuddyItem {
  return {
    id: crypto.randomUUID(),
    text,
    kind,
    done: false,
    createdAt: Date.now(),
  }
}

function createSampleItems(): BuddyItem[] {
  return [
    createItem('Look up tiny synths for a rainy weekend project.', 'spark'),
    createItem('Figure out a better name for the backyard tomato plan.', 'idea'),
    createItem('Pack coffee before the next early train.', 'todo'),
  ]
}

function formatDate(value: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(value)
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
