import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { course, lessons, answers, initial, attempt, replyTo } from '../src/course.ts'
import { coord, index, play } from '../src/go.ts'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const point = (p: Page, at: string) => p.locator('[data-point="' + at + '"]')
const playAt = (p: Page, at: string) => point(p, at).click()
async function open(p: Page) {
  await p.goto('./')
  await expect(p.locator('h1')).toHaveText('Your first stone')
  await p.evaluate(() => document.fonts.ready)
}

test('play the full course on a phone, including opponent replies and ko', async ({ browser }) => {
  test.setTimeout(90000)
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const failures: string[] = []
  page.on('pageerror', (err) => failures.push(err.message))
  await open(page)
  for (const [id, puzzle] of course.entries()) {
    let pos = initial(puzzle)
    if (puzzle.number === 0) {
      const chapter = page.locator('.chapter')
      const label = 'Lesson ' + String(puzzle.chapter + 1).padStart(2, '0')
      await expect(chapter).toHaveText(label)
      await expect(chapter).toHaveAccessibleName(label + ', choose a lesson')
    }
    const opening = puzzle.number === 0 && lessons[puzzle.chapter].opening
    if (opening) {
      await expect(page.locator('h1')).toHaveText(opening.title)
      await point(page, coord(pos, answers(pos, opening)[0])).tap()
    }
    if (puzzle.lastWhite) await button(page, 'Watch capture').tap()
    for (const s of puzzle.steps) {
      await expect(page.locator('h1')).toHaveText(s.title)
      const move = answers(pos, s)[0]
      const next = attempt(pos, s, move)
      const choice = point(page, coord(pos, move))
      await expect(choice).toBeEnabled()
      await choice.tap()
      const reply = replyTo(s, pos, move)
      if (s.check === 'eyes') await point(page, 'C1').tap()
      if (s.check === 'area') await button(page, '10').tap()
      if (reply) {
        if (puzzle.chapter) await button(page, 'Watch White').tap()
        const res = play(next.pos, index(pos, reply), 'W')
        if (!res.ok) throw Error('invalid reply')
        pos = res.pos
        await expect(point(page, reply)).toHaveAccessibleName(/white stone, last move/)
      }
    }
    await expect(page.locator('.copy p')).toHaveText(puzzle.success)
    if (id === course.length - 1) break
    const next = page.locator('.coach .primary')
    await expect(next).toHaveText(course[id + 1].chapter !== puzzle.chapter ? 'Next lesson' : 'Continue')
    await next.tap()
  }
  await expect(page.locator('h1')).toHaveText('Course complete!')
  await page.locator('.coach .primary').tap()
  await expect(page.locator('.score-card strong')).toHaveText('34 / 34')
  await expect(page.locator('.statistics')).toContainText('8 of 8')
  await expect(page.locator('.review')).toHaveCount(0)
  expect(failures).toEqual([])
  await page.close()
})

async function firstCapture(page: Page) {
  for (const move of ['B3', 'C4', 'C2', 'D3']) await playAt(page, move)
}

test('learn placement, open sides and captures, then compare before and after', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page)
  const dots = page.locator('.liberty')
  const center = point(page, 'C3')
  const copy = page.locator('.copy p')
  await expect(page.locator('.crossing')).toHaveCount(25)
  await expect(page.locator('.crossing > .stone')).toHaveCount(0)
  await expect(copy).toContainText('take turns')
  await expect(copy).toContainText('You’re Black')
  await expect(point(page, 'B3')).toHaveAccessibleName(/suggested move/)
  await playAt(page, 'B3')
  await expect(center).toHaveAccessibleName(/white stone/)
  await expect(copy).toContainText('remove it from the board')
  await expect(dots).toHaveCount(3)
  await playAt(page, 'C3')
  await expect(copy).toContainText('surrounding')
  await playAt(page, 'B3')
  await expect(copy).toContainText('stay where you place them')
  await playAt(page, 'B4')
  await expect(copy).toContainText('diagonal')
  await expect(point(page, 'B4')).toHaveAccessibleName(/black stone, last move/)
  await button(page, 'Try again').click()
  await expect(point(page, 'B4')).toHaveAccessibleName('B4, empty')
  await expect(dots).toHaveCount(3)
  await playAt(page, 'D3')
  await expect(page.locator('h1')).toHaveText('Two liberties')
  await expect(dots).toHaveCount(2)
  await playAt(page, 'C2')
  await expect(page.locator('h1')).toHaveText('One liberty left')
  await expect(dots).toHaveCount(1)
  await expect(point(page, 'C4')).toHaveAccessibleName(/liberty/)
  await button(page, 'Show me').click()
  await expect(center).toHaveAccessibleName('C3, empty')
  await expect(page.locator('.copy p')).toContainText('came off the board')
  await button(page, 'Try it').click()
  await expect(center).toHaveAccessibleName('C3, white stone')
  await playAt(page, 'C4')
  await expect(page.locator('h1')).toHaveText('You captured it!')
  await expect(dots).toHaveCount(0)
  await expect(center).toHaveAccessibleName('C3, empty')
  await expect(page.locator('.crossing > .stone.B')).toHaveCount(4)
  await button(page, 'See before').click()
  await expect(center).toHaveAccessibleName('C3, white stone')
  await expect(point(page, 'C4')).toHaveAccessibleName(/liberty/)
  await expect(page.locator('.crossing > .stone.B')).toHaveCount(3)
  await button(page, 'See after').click()
  await expect(center).toHaveAccessibleName('C3, empty')
  await button(page, 'Continue').click()
  await expect(page.locator('h1')).toHaveText('The last liberty')
  await expect(dots).toHaveCount(0)
  await expect(page.locator('.target')).toHaveCount(0)
  await playAt(page, 'D4')
  await expect(point(page, 'D3')).toHaveAccessibleName('D3, empty')
})

test('keyboard capture, focus after continue and saved settings', async ({ page }) => {
  await open(page)
  await button(page, 'Mute sound').click()
  await button(page, 'Settings').click()
  await page.getByRole('switch', { name: 'Board coordinates' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.rank')).toHaveCount(0)
  for (const [key, move] of [
    ['ArrowLeft', 'B3'],
    ['ArrowUp', 'C4'],
    ['ArrowDown', 'C2'],
    ['ArrowRight', 'D3'],
  ]) {
    await point(page, 'C3').focus()
    await page.keyboard.press(key)
    await expect(point(page, move)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(point(page, move)).toHaveAccessibleName(/black stone/)
    if (move !== 'D3') await expect(point(page, move)).toBeEnabled()
  }
  await expect(point(page, 'C3')).toHaveAccessibleName('C3, empty')
  await button(page, 'Continue').click()
  await expect(point(page, 'C3')).toBeFocused()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('The last liberty')
  await expect(button(page, 'Enable sound')).toBeVisible()
  await expect(page.locator('.rank')).toHaveCount(0)
})

test('the opening demo waits for the learner, and review uses a fresh unmarked position', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Hint').click()
  await expect(page.locator('.copy')).toContainText('White plays next')
  await button(page, 'Hide hint').click()
  await button(page, 'Show me').click()
  await expect(page.locator('.board-status')).toContainText('Example move')
  await expect(point(page, 'B3')).toHaveAccessibleName(/black stone/)
  await button(page, 'Progress').click()
  await expect(page.locator('.score-card strong')).toHaveText('0 / 34')
  await button(page, 'Continue learning').click()
  await button(page, 'Try it').click()
  await expect(point(page, 'B3')).toHaveAccessibleName(/empty, suggested move/)
  await firstCapture(page)
  await button(page, 'Progress').click()
  await expect(page.locator('.score-card strong')).toHaveText('1 / 34')
  await button(page, 'Review 1 puzzle').click()
  await expect(page.locator('.target, .liberty')).toHaveCount(0)
  await expect(page.locator('.copy p')).toContainText('last liberty')
  await playAt(page, 'E4')
  await page.locator('.coach .primary').click()
  await expect(page.locator('.review')).toHaveCount(0)
  await button(page, 'Continue learning').click()
  await expect(page.locator('h1')).toHaveText('The last liberty')
  await button(page, 'Learn').click()
  await page.getByRole('button', { name: /Your first stone/ }).click()
  await expect(page.locator('.target')).toHaveCount(1)
  await playAt(page, 'B3')
  await expect(page.locator('.liberty')).toHaveCount(3)
  await button(page, 'Restart puzzle').click()
  await expect(page.locator('.crossing > .stone')).toHaveCount(0)
  await expect(page.locator('.target')).toHaveCount(1)
})

test('skipping ahead never awards incomplete lessons, occupied taps are harmless', async ({ page }) => {
  await open(page)
  await button(page, 'Learn').click()
  await page.getByRole('button', { name: /Spot the capture/ }).click()
  await playAt(page, 'C5')
  await expect(page.locator('.copy')).toContainText('already a stone')
  await playAt(page, 'D5')
  await expect(page.locator('h1')).toHaveText('Nicely played!')
  await button(page, 'Continue').click()
  await expect(page.locator('h1')).toHaveText('Your first stone')
  await button(page, 'Progress').click()
  await expect(page.locator('.review')).toHaveCount(0)
})

test('preserve a ladder through Progress and support both snapback paths', async ({ page }) => {
  await open(page)
  await button(page, 'Learn').click()
  await page.getByRole('button', { name: /The ladder/ }).click()
  await page.getByRole('button', { name: /Read ahead/ }).click()
  await playAt(page, 'F5')
  await playAt(page, 'E6')
  await button(page, 'Watch White').click()
  await expect(page.locator('h1')).toHaveText('Turn the corner')
  await button(page, 'Progress').click()
  await button(page, 'Continue learning').click()
  await expect(page.locator('h1')).toHaveText('Turn the corner')
  await button(page, 'Learn').click()
  await page.getByRole('button', { name: /Choosing your move/ }).click()
  await page.getByRole('button', { name: /Set a snapback/ }).click()
  for (const move of ['B1', 'A1']) {
    await playAt(page, move)
    await button(page, 'Watch White').click()
    await expect(page.locator('h1')).toHaveText('Snap back')
    await playAt(page, move)
    await expect(page.locator('.copy p')).toContainText('snapback')
    await button(page, 'Replay').click()
  }
})

async function selectPuzzle(page: Page, id: number) {
  const puzzle = course[id]
  await button(page, 'Learn').click()
  const row = page.locator('.lesson-row').nth(puzzle.chapter)
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click()
  await page.locator('.puzzle-list button').nth(puzzle.number).click()
}

async function saved(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('go-grove-v1')!))
}

const stones = (page: Page) =>
  page
    .locator('.crossing')
    .evaluateAll((cells) =>
      cells
        .map((cell) =>
          cell.querySelector(':scope > .stone.B')
            ? 'B'
            : cell.querySelector(':scope > .stone.W')
              ? 'W'
              : '.',
        )
        .join(''),
    )

async function fits(page: Page) {
  const layout = await page.evaluate(() => {
    const nav = document.querySelector('nav')!
    const limit =
      getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight
    const elements = document.querySelectorAll('.board, .board-status, .copy p, .actions button')
    return [...elements]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > limit + 0.5
      })
      .map((el) => el.className)
  })
  expect(layout).toEqual([])
}

test('later lessons teach on the position, and examples leave progress untouched', async ({ page }) => {
  await open(page)
  const title = page.locator('h1')
  const copy = page.locator('.copy p')
  for (const [n, id] of [5, 10, 15, 19, 23, 26, 30].entries()) {
    await page.setViewportSize(n % 2 ? { width: 568, height: 320 } : { width: 320, height: 568 })
    await page.emulateMedia({ colorScheme: n % 2 ? 'light' : 'dark' })
    await selectPuzzle(page, id)
    const puzzle = course[id]
    const opening = lessons[puzzle.chapter].opening!
    const base = initial(puzzle)
    const s = puzzle.steps[0]
    await expect(title).toHaveText(opening.title)
    await fits(page)
    await playAt(page, base.size === 5 ? 'E5' : 'G7')
    await expect(copy).toHaveText(opening.explain!)
    await expect(title).toHaveText(opening.title)
    await button(page, 'Hint').click()
    await expect(copy).toHaveText(opening.hint)
    await button(page, 'Show me').click()
    await expect(copy).toHaveText(opening.demo!)
    await expect(page.locator('.picked')).toHaveCount(1)
    expect(await stones(page)).toBe(base.cells)
    await fits(page)
    await button(page, 'Try it').click()
    await expect(copy).toHaveText(opening.prompt)
    const selection = answers(base, opening).at(-1)!
    await point(page, coord(base, selection)).press('Enter')
    await expect(title).toHaveText(s.title)
    expect(await stones(page)).toBe(base.cells)
    await fits(page)
    await button(page, 'Show me').click()
    await expect(copy).toHaveText(s.demo ?? puzzle.success)
    const demo = attempt(base, s, answers(base, s)[0])
    expect(await stones(page)).toBe(demo.pos.cells)
    await fits(page)
    await button(page, 'See before').click()
    await expect(copy).toHaveText(s.before!)
    expect(await stones(page)).toBe(base.cells)
    await fits(page)
    await button(page, 'See after').click()
    expect(await stones(page)).toBe(demo.pos.cells)
    await button(page, 'Try it').press('Enter')
    await expect(point(page, coord(base, selection))).toBeFocused()
    await expect(copy).toHaveText(s.prompt)
    await expect(page.locator('.picked')).toHaveCount(0)
    expect(await stones(page)).toBe(base.cells)
    await button(page, 'Restart puzzle').click()
    await expect(title).toHaveText(opening.title)
    expect(await saved(page)).toMatchObject({ current: id, solved: [], review: [] })
  }
})

test('warm-up help does not count against an independent solve', async ({ page }) => {
  await open(page)
  for (const [id, inspect, move] of [
    [5, 'D4', 'E3'],
    [10, 'D4', 'D3'],
    [15, 'B3', 'C3'],
    [19, 'F6', 'F6'],
    [23, 'F5', 'E6'],
    [26, 'C1', 'B1'],
    [30, 'B2', 'A2'],
  ] as const) {
    await selectPuzzle(page, id)
    const guides = page.locator('.target, .liberty, .highlighted, .picked')
    await expect(guides).toHaveCount(0)
    await playAt(page, id === 5 ? 'B6' : 'A5')
    if (id === 5) await expect(page.locator('.copy p')).toContainText('stands alone')
    await button(page, 'Hint').click()
    await button(page, 'Show me').click()
    await button(page, 'Try it').click()
    await expect(guides).toHaveCount(0)
    await playAt(page, inspect)
    await playAt(page, move)
    if (id === 23)
      for (const next of ['G5', 'F7', 'G7']) {
        await button(page, 'Watch White').click()
        await playAt(page, next)
      }
    if (id === 26) {
      await playAt(page, 'G7')
      await expect(page.locator('.copy p')).toContainText('two red dots')
      await playAt(page, 'C1')
    }
    if (id === 30) await button(page, '10').click()
    await expect(page.locator('.copy p')).toHaveText(course[id].success)
    expect((await saved(page)).review).toEqual([])
  }
})

test('keyboard focus follows the example, restored board, and White’s reply', async ({ page }) => {
  await open(page)
  const cursor = page.locator('.crossing[tabindex="0"]')
  const key = (name: string) => page.keyboard.press(name)
  const example = async () => {
    await button(page, 'Show me').focus()
    await key('Enter')
    await expect(button(page, 'Try it')).toBeFocused()
    await key('Space')
    await expect(cursor).toBeFocused()
  }
  await example()
  await selectPuzzle(page, 23)
  await example()
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'Enter']) await key(k)
  await expect(page.locator('h1')).toHaveText('Read ahead')
  await page.reload()
  await expect(cursor).toBeFocused()
  await example()
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'Space']) await key(k)
  await expect(point(page, 'E6')).toHaveAccessibleName(/black stone/)
  await button(page, 'Watch White').focus()
  await key('Enter')
  await expect(point(page, 'E6')).toBeFocused()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Turn the corner')
  await expect(cursor).toBeFocused()
  await example()
  await key('End')
  await key('ArrowUp')
  await expect(point(page, 'G5')).toBeFocused()
  await key('Enter')
  await expect(button(page, 'Watch White')).toBeVisible()
})

test('alternative moves teach extension, eye shape and the cost of playing in territory', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  const copy = page.locator('.copy p')
  const dots = page.locator('.liberty')
  await selectPuzzle(page, 13)
  const target = (await point(page, 'D3').boundingBox())!
  expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(32)
  await playAt(page, 'D3')
  await expect(copy).toContainText('four liberties')
  await expect(dots).toHaveCount(4)
  await expect(point(page, 'F4')).toHaveAccessibleName('F4, empty')
  await fits(page)
  await button(page, 'Try again').click()
  await playAt(page, 'F4')
  await expect(dots).toHaveCount(2)
  for (const [id, end, correct, note] of [
    [26, 'C1', 'B1', 'only one eye'],
    [27, 'G7', 'G6', 'only one eye'],
    [28, 'A1', 'B1', 'capture your stone'],
  ] as const) {
    await selectPuzzle(page, id)
    if (id === 26) await playAt(page, 'A1')
    await playAt(page, 'A7')
    await expect(dots).toHaveCount(3)
    await button(page, 'Try again').click()
    await playAt(page, end)
    await expect(copy).toContainText(note)
    await expect(dots).toHaveCount(2)
    await fits(page)
    await button(page, 'Try again').click()
    await playAt(page, correct)
    await expect(dots).toHaveCount(2)
  }
  await selectPuzzle(page, 33)
  await playAt(page, 'A3')
  await expect(copy).toContainText('still has 12')
  await button(page, 'Try again').click()
  await playAt(page, 'E3')
  await expect(copy).toContainText('Finish captures before counting')
  await expect(page.locator('.territory')).toHaveCount(0)
  await fits(page)
  await button(page, 'Try again').click()
  await playAt(page, 'C3')
  await expect(copy).toContainText('13 to 12½')
  await expect(page.locator('.territory')).toHaveCount(10)
  await fits(page)
})

test('retry keeps the actual move and liberty counts together until the player rewinds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await selectPuzzle(page, 5)
  await playAt(page, 'D4')
  await playAt(page, 'B5')
  const copy = page.locator('.copy p')
  await expect(copy).toContainText('3 liberties')
  await expect(point(page, 'E3')).toBeDisabled()
  await fits(page)
  await button(page, 'Progress').click()
  await expect(page.locator('.score-card strong')).toHaveText('0 / 34')
  await button(page, 'Continue learning').click()
  await expect(point(page, 'B5')).toHaveAccessibleName(/black stone, last move/)
  await expect(page.locator('.liberty')).toHaveCount(0)
  await expect(page.locator('.highlighted')).toHaveCount(2)
  for (const at of ['D4', 'E4']) await expect(point(page, at)).toHaveAccessibleName(/highlighted/)
  await button(page, 'Try again').press('Enter')
  await expect(point(page, 'B5')).toHaveAccessibleName('B5, empty')
  await expect(page.locator('.liberty')).toHaveCount(1)
  await expect(point(page, 'E3')).toHaveAccessibleName(/liberty/)
  await expect(copy).toHaveText(course[5].steps[0].prompt)
  await playAt(page, 'E3')
  expect((await saved(page)).review).toEqual([5])
  await button(page, 'Continue').click()
  await playAt(page, 'D3')
  await expect(copy).toContainText('atari')
  await expect(point(page, 'D5')).toHaveAccessibleName('D5, empty')
  await expect(point(page, 'C5')).toHaveAccessibleName(/highlighted/)
  await button(page, 'Hint').click()
  await expect(copy).toHaveText(course[6].steps[0].hint)
  await expect(point(page, 'D3')).toHaveAccessibleName('D3, empty')
  await button(page, 'Hide hint').click()
  await playAt(page, 'D5')
  await expect(point(page, 'C5')).toHaveAccessibleName('C5, empty')
  // A legal capture can still be the wrong trade. Undo must restore the prisoner.
  await selectPuzzle(page, 19)
  await playAt(page, 'A3')
  await playAt(page, 'A3')
  await expect(point(page, 'B3')).toHaveAccessibleName('B3, empty')
  await button(page, 'Try again').click()
  await expect(point(page, 'B3')).toHaveAccessibleName('B3, white stone')
  await expect(page.locator('.liberty')).toHaveCount(2)
  await playAt(page, 'F6')
  await expect(page.locator('.board-status')).toContainText('2 captured')
  await selectPuzzle(page, 23)
  await playAt(page, 'F5')
  await playAt(page, 'F5')
  await expect(copy).toContainText('run to E6')
  await expect(point(page, 'E6')).toHaveAccessibleName(/liberty/)
  await expect(page.locator('.liberty')).toHaveCount(1)
  await button(page, 'Try again').click()
  await expect(page.locator('.liberty')).toHaveCount(2)
  await playAt(page, 'E6')
  await button(page, 'Watch White').click()
  await playAt(page, 'F6')
  await button(page, 'Try again').click()
  await expect(point(page, 'F5')).toHaveAccessibleName(/white stone, last move/)
  await expect(point(page, 'E6')).toHaveAccessibleName(/black stone/)
  await expect(page.locator('h1')).toHaveText('Turn the corner')
})

test('fixed moves give separate feedback and hints, and comparisons mark the relevant space', async ({
  page,
}) => {
  await open(page)
  for (const [id, beforeDots] of [
    [22, 2],
    [27, 3],
    [28, 3],
    [33, 0],
  ] as const) {
    await selectPuzzle(page, id)
    const s = course[id].steps[0]
    const copy = page.locator('.copy p')
    await playAt(page, id === 33 ? 'A1' : 'A7')
    await expect(copy).toHaveText(s.explain!)
    await expect(button(page, 'Hint')).toHaveAttribute('aria-pressed', 'false')
    await button(page, 'Hint').click()
    await expect(copy).toHaveText(s.hint)
    await button(page, 'Show me').click()
    await button(page, 'See before').click()
    await expect(page.locator('.liberty')).toHaveCount(beforeDots)
    await expect(copy).toHaveText(s.before!)
    await button(page, 'Try it').click()
    await expect(copy).toHaveText(s.prompt)
  }
})

test('inspection and feedback explain the selected stone while keeping capture answers hidden', async ({
  page,
}) => {
  await open(page)
  const copy = page.locator('.copy p')
  const dots = page.locator('.liberty')
  await selectPuzzle(page, 10)
  await playAt(page, 'B2')
  await expect(copy).toContainText('4 liberties')
  await expect(point(page, 'B2')).toHaveAccessibleName(/highlighted/)
  for (const pt of ['A2', 'B3', 'B1', 'C2'])
    await expect(point(page, pt)).toHaveAccessibleName(/liberty/)
  await playAt(page, 'D4')
  await expect(dots).toHaveCount(2)
  await playAt(page, 'D3')
  expect((await saved(page)).review).toEqual([])
  await selectPuzzle(page, 26)
  await button(page, 'Show me').click()
  await expect(dots).toHaveCount(3)
  await button(page, 'Try it').click()
  await expect(dots).toHaveCount(0)
  await selectPuzzle(page, 20)
  await playAt(page, 'C5')
  await expect(copy).toContainText('double atari')
  await expect(point(page, 'E4')).toHaveAccessibleName(/highlighted/)
  await expect(dots).toHaveCount(2)
  await selectPuzzle(page, 18)
  await button(page, 'Watch capture').click()
  await playAt(page, 'G6')
  await button(page, 'Watch White').click()
  await playAt(page, 'E7')
  await expect(copy).toContainText('ko stone')
  await expect(point(page, 'C4')).toHaveAccessibleName(/white stone, highlighted/)
  await expect(dots).toHaveCount(0)
  await button(page, 'Try again').click()
  await playAt(page, 'C3')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await selectPuzzle(page, 9)
    const controls = page.locator('.coach .actions')
    const y = (await controls.boundingBox())!.y
    await playAt(page, 'C3')
    await expect(copy).toContainText('doesn’t touch')
    await expect(page.locator('.liberty,.highlighted,.target')).toHaveCount(0)
    await fits(page)
    expect((await controls.boundingBox())!.y).toBeCloseTo(y, 0)
    await button(page, 'Hint').click()
    expect((await controls.boundingBox())!.y).toBeCloseTo(y, 0)
    await button(page, 'Show me').click()
    await expect(point(page, 'E5')).toHaveAccessibleName(/black stone/)
  }
})

test('same-tab reload restores completed observations and exchanges, not trial moves', async ({
  page,
}) => {
  await open(page)
  await selectPuzzle(page, 23)
  await playAt(page, 'F5')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Read ahead')
  await playAt(page, 'E6')
  await button(page, 'Watch White').click()
  const second = await stones(page)
  await playAt(page, 'F6')
  await expect(button(page, 'Try again')).toBeVisible()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Turn the corner')
  expect(await stones(page)).toBe(second)
  await expect(point(page, 'F5')).toHaveAccessibleName(/white stone, last move/)
  for (const move of ['G5', 'F7']) {
    await playAt(page, move)
    await button(page, 'Watch White').click()
  }
  await page.reload()
  await expect(page.locator('h1')).toHaveText('End the ladder')
  await playAt(page, 'G7')
  expect(await saved(page)).toMatchObject({ solved: [23], review: [23] })
  await button(page, 'Replay').click()
  await expect(page.locator('h1')).toHaveText('Predict the reply')
  await playAt(page, 'F5')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Read ahead')
  await selectPuzzle(page, 18)
  await button(page, 'Watch capture').click()
  await playAt(page, 'G6')
  await button(page, 'Watch White').click()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Take it back')
  await playAt(page, 'C3')
  await expect(point(page, 'C4')).toHaveAccessibleName('C4, empty')
  for (const move of ['A1', 'B1']) {
    await selectPuzzle(page, 22)
    await playAt(page, move)
    await button(page, 'Watch White').click()
    await page.reload()
    await expect(page.locator('h1')).toHaveText('Snap back')
    await playAt(page, move)
    await expect(page.locator('.board-status')).toContainText('5 captured')
  }
  await selectPuzzle(page, 23)
  await playAt(page, 'F5')
  await button(page, 'Restart puzzle').click()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Predict the reply')
  await page.evaluate(() =>
    sessionStorage.setItem('go-grove-turn-v1', JSON.stringify({ id: 23, inspected: 19, moves: [0] })),
  )
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Predict the reply')
  expect((await saved(page)).solved).toEqual([23, 18, 22])
})

test('guided groups become an unmarked review after reload', async ({ page }) => {
  await open(page)
  await selectPuzzle(page, 5)
  await playAt(page, 'B6')
  await expect(page.locator('.highlighted')).toHaveCount(2)
  await playAt(page, 'E4')
  await button(page, 'Hint').click()
  await expect(point(page, 'E3')).toHaveAccessibleName(/liberty/)
  await playAt(page, 'E3')
  await expect(page.locator('.board-status')).toContainText('2 captured')
  await button(page, 'See before').click()
  await expect(point(page, 'D4')).toHaveAccessibleName(/white stone/)
  await button(page, 'See after').click()
  await expect(point(page, 'D4')).toHaveAccessibleName('D4, empty')
  expect(await saved(page)).toMatchObject({ current: 6, solved: [5], review: [5] })
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Diagonal neighbors')
  await button(page, 'Progress').click()
  await button(page, 'Review 1 puzzle').click()
  await expect(page.locator('h1')).toHaveText('Capture a pair')
  await expect(page.locator('.copy p')).toHaveText(course[5].steps[0].recall!)
  await expect(page.locator('.target, .highlighted, .liberty')).toHaveCount(0)
  await playAt(page, 'D4')
  await expect(page.locator('.target, .highlighted, .liberty')).toHaveCount(0)
  await playAt(page, 'E3')
  expect(await saved(page)).toMatchObject({ current: 6, solved: [5], review: [] })
})

test('a learner can inspect ko and step through the threat and reply', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await open(page)
  await selectPuzzle(page, 17)
  const before = await stones(page)
  await expect(point(page, 'C3')).toHaveAccessibleName(/black stone, highlighted/)
  await expect(point(page, 'C4')).toHaveAccessibleName(/suggested move/)
  await playAt(page, 'C4')
  await expect(point(page, 'C4')).toHaveAccessibleName(/white stone, last move/)
  const after = await stones(page)
  await playAt(page, 'A1')
  await expect(page.locator('.copy p')).toContainText('doesn’t recreate')
  await playAt(page, 'C3')
  expect(await stones(page)).toBe(after)
  await expect(point(page, 'C3')).toHaveAccessibleName(/empty, selected/)
  await button(page, 'See before').click()
  expect(await stones(page)).toBe(before)
  await fits(page)
  await button(page, 'See after').click()
  expect(await stones(page)).toBe(after)
  await selectPuzzle(page, 18)
  await button(page, 'Watch capture').click()
  await playAt(page, 'C3')
  await expect(page.locator('.copy p')).toContainText('Ko!')
  await playAt(page, 'G6')
  await expect(point(page, 'F7')).toHaveAccessibleName(/liberty/)
  await button(page, 'See before').click()
  await expect(point(page, 'G6')).toHaveAccessibleName(/empty/)
  await button(page, 'Watch White').click()
  await expect(point(page, 'F7')).toHaveAccessibleName(/white stone, last move/)
  await expect(point(page, 'G6')).toHaveAccessibleName(/black stone/)
  await playAt(page, 'C3')
  await expect(point(page, 'C4')).toHaveAccessibleName('C4, empty')
  await expect(point(page, 'C3')).toHaveAccessibleName(/black stone/)
})

test('test both eyes and count territory before awarding progress', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page)
  for (const eye of ['A1', 'C1']) {
    await selectPuzzle(page, 26)
    await playAt(page, 'B1')
    await playAt(page, 'B1')
    await expect(page.locator('h1')).toHaveText('Can White play?')
    await expect(page.locator('.liberty')).toHaveCount(2)
    await point(page, 'B1').hover()
    expect(await point(page, 'B1').evaluate((el) => getComputedStyle(el, '::before').content)).toBe(
      'none',
    )
    if (eye === 'A1') {
      await button(page, 'Hint').click()
      await expect(page.locator('.copy p')).toContainText('other eye')
      await button(page, 'Hide hint').click()
      await playAt(page, 'G7')
      await expect(page.locator('.copy p')).toContainText('two red dots')
      expect((await saved(page)).solved).toEqual([])
    }
    await fits(page)
    const twoEyes = await stones(page)
    await playAt(page, eye)
    await expect(page.locator('.copy p')).toContainText('self-capture')
    await expect(point(page, eye)).toHaveAccessibleName(/selected/)
    expect(await stones(page)).toBe(twoEyes)
    expect((await saved(page)).solved).toEqual([26])
    await button(page, 'See before').click()
    await expect(page.locator('.liberty')).toHaveCount(3)
  }
  await selectPuzzle(page, 30)
  await playAt(page, 'B2')
  await playAt(page, 'C1')
  await expect(page.locator('.copy p')).toContainText('neutral')
  await playAt(page, 'A2')
  await expect(page.locator('.territory.B')).toHaveCount(5)
  await expect(page.locator('.territory.W')).toHaveCount(5)
  await fits(page)
  await button(page, '15').click()
  await expect(page.locator('.copy p')).toContainText('middle column')
  await button(page, '5').click()
  await expect(page.locator('.copy p')).toContainText('five black squares')
  expect((await saved(page)).solved).toEqual([26])
  await button(page, '10').press('Enter')
  await expect(page.locator('.crossing[tabindex="0"]')).toBeFocused()
  await expect(page.locator('.copy p')).toContainText('10 points')
  expect(await saved(page)).toMatchObject({ solved: [26, 30], review: [30] })
  await button(page, 'See before').click()
  await expect(page.locator('.territory')).toHaveCount(0)
  await button(page, 'See after').click()
  await expect(page.locator('.territory')).toHaveCount(10)
  await fits(page)
  await button(page, 'Continue').click()
  await playAt(page, 'B3')
  await expect(page.locator('.territory.B')).toHaveCount(5)
  await button(page, 'See before').click()
  await expect(page.locator('.territory.B')).toHaveCount(0)
  await expect(page.locator('.territory.W')).toHaveCount(5)
  await expect(point(page, 'A3')).toHaveAccessibleName(/neutral/)
})

test('two-player practice supports undo, captures, area, and two passes', async ({ page }) => {
  await open(page)
  await button(page, 'Practice').click()
  await button(page, 'Friend').click()
  await button(page, '5 × 5').click()
  await button(page, 'Start game').click()
  await playAt(page, 'A2')
  await button(page, 'Undo move').click()
  await expect(point(page, 'A2')).toHaveAccessibleName('A2, empty')
  for (const move of ['A2', 'A1', 'B1']) await playAt(page, move)
  await expect(page.locator('h1')).toHaveText('Black wins!')
  await button(page, 'New game').click()
  await button(page, 'Area game').click()
  await button(page, 'Start over').click()
  for (const move of ['A2', 'E4', 'B1', 'D5']) await playAt(page, move)
  await button(page, 'Pass').click()
  await button(page, 'End game').click()
  await expect(page.locator('h1')).toHaveText('White wins!')
  await expect(page.locator('.copy p')).toContainText('Black 3 · White 3.5')
  await expect(page.locator('.territory')).toHaveCount(2)
  await button(page, 'Progress').click()
  await expect(page.locator('.statistics')).toContainText('games finished 2')
})

test('coach moves, undo and hints work, and entering review asks before leaving a game', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Hint').click()
  await firstCapture(page)
  await button(page, 'Practice').click()
  await button(page, '9 × 9').click()
  await button(page, 'Rules').click()
  await expect(page.getByRole('dialog', { name: 'How to play Go' })).toBeVisible()
  await button(page, 'Got it').click()
  await button(page, 'Start game').click()
  await expect(page.locator('.crossing')).toHaveCount(81)
  await playAt(page, 'E5')
  await expect(page.locator('.board-status')).toContainText('Mochi')
  await expect(page.locator('.crossing > .stone.W')).toHaveCount(1)
  await button(page, 'Undo move').click()
  await expect(page.locator('.crossing > .stone')).toHaveCount(0)
  await button(page, 'Hint').click()
  await expect(page.locator('.target')).toBeVisible()
  await button(page, 'Progress').click()
  await button(page, 'Review 1 puzzle').click()
  await expect(page.getByRole('dialog', { name: 'Leave practice?' })).toBeVisible()
  await button(page, 'Stay').click()
  await button(page, 'Resume game').click()
  await expect(page.locator('.crossing')).toHaveCount(81)
})

test('board, prompt and main controls fit phone, tablet and desktop layouts', async ({ page }) => {
  await open(page)
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [360, 740],
    [390, 844],
    [414, 896],
    [700, 700],
    [750, 768],
    [768, 1024],
    [568, 320],
    [812, 375],
    [914, 412],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    for (const sel of ['.board', '.copy p', '.coach .primary', '.coach .secondary', '.board-status']) {
      const loc = page.locator(sel)
      await expect(loc).toBeInViewport({ ratio: 0.99 })
      expect(
        await loc.evaluate((el) => {
          const rect = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.bottom - 4))
        }),
        width + 'x' + height + ' obscures ' + sel,
      ).toBe(true)
    }
  }
})

test('long feedback and area practice controls stay above the phone navigation', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await button(page, 'Learn').click()
  await page.getByRole('button', { name: /Territory and scoring/ }).click()
  await page.getByRole('button', { name: /Win by half a point/ }).click()
  await playAt(page, 'C3')
  await expect(page.locator('.copy p')).toContainText('Black wins 13 to 12½')
  const checkControls = async () => {
    await expect(page.locator('.board')).toBeInViewport({ ratio: 0.99 })
    const bottom = await page
      .locator('.coach .actions')
      .evaluate((el) => el.getBoundingClientRect().bottom)
    const limit = await page
      .locator('nav')
      .evaluate((el) =>
        getComputedStyle(el).position === 'fixed' ? el.getBoundingClientRect().top : innerHeight,
      )
    expect(bottom).toBeLessThanOrEqual(limit)
  }
  await checkControls()
  await button(page, 'Practice').first().click()
  await button(page, 'Area game').click()
  await button(page, 'Friend').click()
  await button(page, 'Start game').click()
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [375, 812],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await checkControls()
  }
})

test('system theme switches mid-game without changing moves or stone colors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page)
  const canvas = page.locator('html')
  await expect(canvas).toHaveCSS('background-color', 'rgb(25, 26, 25)')
  const darkHeader = await page.locator('header').evaluate((el) => getComputedStyle(el).backgroundColor)
  const darkBoard = await page.locator('.board').evaluate((el) => getComputedStyle(el).backgroundColor)
  await expect(page.locator('nav')).toHaveCSS('background-color', darkHeader)
  await button(page, 'Practice').click()
  await button(page, 'Friend').click()
  await button(page, 'Start game').click()
  await playAt(page, 'D4')
  await playAt(page, 'B6')
  const stones = () =>
    page
      .locator('.crossing > .stone')
      .evaluateAll((nodes) =>
        nodes.map((el) => [
          getComputedStyle(el).backgroundColor,
          el.classList.contains('marked') ? getComputedStyle(el, '::after').borderColor : null,
        ]),
      )
  const darkStones = await stones()
  expect(darkStones).toHaveLength(2)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(canvas).toHaveCSS('background-color', 'rgb(247, 246, 240)')
  await expect(page.locator('header')).not.toHaveCSS('background-color', darkHeader)
  await expect(page.locator('.board')).not.toHaveCSS('background-color', darkBoard)
  expect(await stones()).toEqual(darkStones)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('header')).toHaveCSS('background-color', darkHeader)
  await expect(point(page, 'B6')).toHaveAccessibleName('B6, white stone, last move')
  await expect(page.locator('.board-status')).toContainText('Black to play')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(
    'accessibility checks for the lesson board and menus in ' + colorScheme + ' mode',
    async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await open(page)
      for (const menu of ['', 'Learn', 'Practice', 'Settings', 'Progress']) {
        if (menu) await button(page, menu).click()
        const scan = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect
          .soft(
            scan.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
            menu || 'board',
          )
          .toEqual([])
        if (menu) await page.keyboard.press('Escape')
      }
    },
  )
}

test('finishing a gap completes the course and replay advances one puzzle at a time', async ({
  page,
}) => {
  await open(page)
  await page.evaluate(
    (count) =>
      localStorage.setItem(
        'go-grove-v1',
        JSON.stringify({
          current: 0,
          solved: Array.from({ length: count - 1 }, (_, i) => i + 1),
          review: [],
        }),
      ),
    course.length,
  )
  await page.reload()
  await firstCapture(page)
  await expect(page.locator('h1')).toHaveText('Course complete!')
  await page.locator('.coach .primary').click()
  await button(page, 'Replay lessons').click()
  await expect(page.locator('h1')).toHaveText('Your first stone')
  await firstCapture(page)
  await expect(page.locator('h1')).toHaveText('You captured it!')
  await button(page, 'Continue').click()
  await expect(page.locator('h1')).toHaveText('The last liberty')
})
