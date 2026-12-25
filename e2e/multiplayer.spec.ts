import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

interface PlayerClient {
  name: string;
  context: BrowserContext;
  page: Page;
}

async function createHostSession(
  browser: Browser,
  nickname: string,
  options?: { maxPlayers?: number; rounds?: number }
): Promise<{ client: PlayerClient; roomCode: string }> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByTestId('landing-create-btn').click();
  await page.getByTestId('create-nickname-input').fill(nickname);

  if (options?.maxPlayers) {
    await page.getByTestId('create-max-players-input').fill(String(options.maxPlayers));
  }
  if (options?.rounds) {
    await page.getByTestId(`rounds-option-${options.rounds}`).click();
  }

  await page.getByTestId('turn-duration-15').click();
  await page.getByTestId('voting-duration-15').click();
  await page.getByTestId('submit-create-room-btn').click();

  const codeLocator = page.getByTestId('lobby-room-code');
  await expect(codeLocator).toBeVisible();
  const roomCode = (await codeLocator.textContent())!.trim();

  return {
    client: { name: nickname, context, page },
    roomCode,
  };
}

async function joinPlayerSession(
  browser: Browser,
  roomCode: string,
  nickname: string,
  viewport = { width: 1280, height: 800 }
): Promise<PlayerClient> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto(`/?room=${roomCode}`);
  await expect(page.getByTestId('join-code-input')).toHaveValue(roomCode);
  await page.getByTestId('join-nickname-input').fill(nickname);
  await page.getByTestId('submit-join-room-btn').click();
  await expect(page.getByTestId('lobby-room-code')).toHaveText(roomCode);
  return { name: nickname, context, page };
}

test.describe('FAKE ARTIST — Full Multiplayer Gameplay, Security & Responsive E2E', () => {
  test('1–5 & 16: Rejects invalid room codes, enforces max player limit, and renders mobile layouts with zero horizontal overflow', async ({
    browser,
  }) => {
    // Mobile viewport check (iPhone 13 dimensions: 390x844 & compact 360x740)
    const mobileCtx = await browser.newContext({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto('/');
    await expect(mobilePage.getByTestId('landing-create-btn')).toBeVisible();

    const hasHorizontalOverflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Invalid room code rejection
    await mobilePage.getByTestId('landing-join-btn').click();
    await mobilePage.getByTestId('join-code-input').fill('BAD999');
    await mobilePage.getByTestId('join-nickname-input').fill('MobileTester');
    await mobilePage.getByTestId('submit-join-room-btn').click();
    await expect(mobilePage.getByTestId('join-room-error')).toContainText('No room exists');

    // Enforce 3-player limit
    const { client: host, roomCode } = await createHostSession(browser, 'HostAva', {
      maxPlayers: 3,
    });
    const p2 = await joinPlayerSession(browser, roomCode, 'GuestBen');
    const p3 = await joinPlayerSession(browser, roomCode, 'GuestCal');

    // 4th player rejected when room maxPlayers = 3
    await mobilePage.getByTestId('join-code-input').fill(roomCode);
    await mobilePage.getByTestId('submit-join-room-btn').click();
    await expect(mobilePage.getByTestId('join-room-error')).toContainText('full');

    await Promise.all([
      mobileCtx.close(),
      host.context.close(),
      p2.context.close(),
      p3.context.close(),
    ]);
  });

  test('6–13: Multi-round game across 3 isolated browser sessions — role privacy, live drawing sync, turn locking, secret voting, final guess & scoring', async ({
    browser,
  }) => {
    const { client: alice, roomCode } = await createHostSession(browser, 'Alice', {
      rounds: 2,
    });
    const bob = await joinPlayerSession(browser, roomCode, 'Bob');
    const charlie = await joinPlayerSession(browser, roomCode, 'Charlie', {
      width: 390,
      height: 844,
    });
    const clients = [alice, bob, charlie];

    // Capture get_my_role HTTP responses per client to prove Fake Artist NEVER receives secret word over the wire
    const wireRolePayloads = new Map<string, Record<string, unknown>>();
    for (const c of clients) {
      c.page.on('response', async (res) => {
        if (res.url().includes('/__fa_api/rpc/get_my_role')) {
          try {
            wireRolePayloads.set(c.name, (await res.json()) as Record<string, unknown>);
          } catch {
            // ignore
          }
        }
      });
    }

    // Bob & Charlie toggle Ready in lobby
    await bob.page.getByTestId('toggle-ready-btn').click();
    await charlie.page.getByTestId('toggle-ready-btn').click();
    await expect(alice.page.getByTestId('lobby-player-count')).toContainText('3 / 6');

    // Host starts Round 1
    await alice.page.getByTestId('start-game-btn').click();

    // --- ROUND 1: Role Reveal & Secret Word Privacy Verification ---
    let fakeClient: PlayerClient | null = null;
    const realClients: PlayerClient[] = [];
    let secretWord = '';

    for (const c of clients) {
      const card = c.page.getByTestId('secret-role-card');
      await expect(card).toBeVisible();
      // Wait for role decryption to finish
      await expect(c.page.getByTestId('role-heading')).toBeVisible();

      const isFake = (await card.getAttribute('data-is-fake')) === 'true';
      if (isFake) {
        fakeClient = c;
        await expect(c.page.getByTestId('secret-word-display')).toHaveCount(0);
      } else {
        realClients.push(c);
        const wordText = (await c.page.getByTestId('secret-word-display').textContent())!.trim();
        expect(wordText.length).toBeGreaterThan(1);
        secretWord = wordText;
      }
    }

    expect(fakeClient).not.toBeNull();
    expect(realClients).toHaveLength(2);

    // Verify wire response for Fake Artist had secretWord: null and no storage leakage
    expect(wireRolePayloads.get(fakeClient!.name)?.secretWord).toBeNull();
    const fakeStorageDump = await fakeClient!.page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
      })
    );
    expect(fakeStorageDump.toLowerCase()).not.toContain(secretWord.toLowerCase());

    // All 3 players acknowledge role -> enters Drawing Phase
    for (const c of clients) {
      await c.page.getByTestId('ack-role-btn').click();
    }

    // --- ROUND 1: Shared Drawing Sync & Turn Enforcement ---
    for (const c of clients) {
      await expect(c.page.getByTestId('drawing-canvas')).toBeVisible();
    }

    for (let turn = 0; turn < 3; turn++) {
      for (const c of clients) {
        await expect(c.page.getByTestId('drawing-canvas')).toHaveAttribute(
          'data-turn-index',
          String(turn)
        );
      }

      let activeDrawer: PlayerClient | null = null;
      const spectators: PlayerClient[] = [];

      for (const c of clients) {
        const canDraw = await c.page.getByTestId('drawing-canvas').getAttribute('data-can-draw');
        if (canDraw === 'true') {
          activeDrawer = c;
        } else {
          spectators.push(c);
        }
      }

      expect(activeDrawer).not.toBeNull();
      expect(spectators).toHaveLength(2);

      // Spectator attempts to draw out of turn -> stroke count must NOT increase!
      const prevCount = Number(
        await activeDrawer!.page.getByTestId('drawing-canvas').getAttribute('data-stroke-count')
      );
      const specBox = await spectators[0].page.getByTestId('drawing-canvas').boundingBox();
      if (specBox) {
        await spectators[0].page.mouse.move(specBox.x + 40, specBox.y + 40);
        await spectators[0].page.mouse.down();
        await spectators[0].page.mouse.move(specBox.x + 120, specBox.y + 90);
        await spectators[0].page.mouse.up();
      }
      await expect(activeDrawer!.page.getByTestId('drawing-canvas')).toHaveAttribute(
        'data-stroke-count',
        String(prevCount)
      );

      // Active drawer sketches a stroke -> synchronizes across all 3 connected browser sessions!
      const activeBox = await activeDrawer!.page.getByTestId('drawing-canvas').boundingBox();
      expect(activeBox).not.toBeNull();
      await activeDrawer!.page.mouse.move(activeBox!.x + 60, activeBox!.y + 60);
      await activeDrawer!.page.mouse.down();
      await activeDrawer!.page.mouse.move(activeBox!.x + 180, activeBox!.y + 140, { steps: 5 });
      await activeDrawer!.page.mouse.up();

      for (const c of clients) {
        await expect(c.page.getByTestId('drawing-canvas')).toHaveAttribute(
          'data-stroke-count',
          String(turn + 1)
        );
      }

      await activeDrawer!.page.getByTestId('finish-turn-btn').click();
    }

    // --- ROUND 1: Discussion, Secret Voting & Duplicate Vote Prevention ---
    for (const c of clients) {
      await expect(c.page.getByTestId('vote-progress-pill')).toBeVisible();
      // Self vote card is disabled
      await expect(c.page.getByTestId(`vote-card-${c.name}`)).toBeDisabled();
    }

    // Send a live discussion message
    await alice.page.getByTestId('discussion-chat-input').fill('That last line looked suspicious!');
    await alice.page.getByTestId('discussion-chat-send').click();
    await expect(bob.page.getByTestId('discussion-messages')).toContainText('suspicious');

    // Both Real Artists vote for Fake Artist; verify vote button locks immediately (no duplicate vote)
    await realClients[0].page.getByTestId(`vote-card-${fakeClient!.name}`).click();
    await realClients[0].page.getByTestId('confirm-vote-btn').click();
    await expect(realClients[0].page.getByTestId('vote-locked-badge')).toBeVisible();
    await expect(realClients[0].page.getByTestId('confirm-vote-btn')).toHaveCount(0);

    await realClients[1].page.getByTestId(`vote-card-${fakeClient!.name}`).click();
    await realClients[1].page.getByTestId('confirm-vote-btn').click();

    await fakeClient!.page.getByTestId(`vote-card-${realClients[0].name}`).click();
    await fakeClient!.page.getByTestId('confirm-vote-btn').click();

    // --- ROUND 1: Fake Artist Caught -> Final Guess -> Round Results ---
    await expect(fakeClient!.page.getByTestId('fake-guess-input')).toBeVisible();
    await expect(realClients[0].page.getByTestId('waiting-fake-guess-msg')).toBeVisible();

    // Fake Artist submits wrong guess -> Real Artists earn +2 each, Fake Artist +0
    await fakeClient!.page.getByTestId('fake-guess-input').fill('DefinitelyWrongWord');
    await fakeClient!.page.getByTestId('submit-fake-guess-btn').click();

    for (const c of clients) {
      await expect(c.page.getByTestId('results-headline')).toContainText('Real Artists Win');
      await expect(c.page.getByTestId('revealed-secret-word')).toHaveText(secretWord);
    }
    await expect(
      alice.page.getByTestId(`player-score-${realClients[0].name}`)
    ).toHaveText('2');
    await expect(
      alice.page.getByTestId(`player-score-${fakeClient!.name}`)
    ).toHaveText('0');

    // --- ROUND 2: Complete Multi-Round Match to Final Scoreboard ---
    await alice.page.getByTestId('next-round-btn').click();

    let round2Fake: PlayerClient | null = null;
    for (const c of clients) {
      await expect(c.page.getByTestId('role-heading')).toBeVisible();
      const isFake =
        (await c.page.getByTestId('secret-role-card').getAttribute('data-is-fake')) === 'true';
      if (isFake) round2Fake = c;
      await c.page.getByTestId('ack-role-btn').click();
    }
    expect(round2Fake).not.toBeNull();

    // Finish drawing turns in Round 2
    for (let turn = 0; turn < 3; turn++) {
      for (const c of clients) {
        await expect(c.page.getByTestId('drawing-canvas')).toHaveAttribute(
          'data-turn-index',
          String(turn)
        );
      }
      for (const c of clients) {
        const canDraw = await c.page.getByTestId('drawing-canvas').getAttribute('data-can-draw');
        if (canDraw === 'true') {
          await c.page.getByTestId('finish-turn-btn').click();
          break;
        }
      }
    }

    // Round 2 voting: let Fake Artist escape with 0 votes!
    const r2Reals = clients.filter((c) => c.name !== round2Fake!.name);
    await r2Reals[0].page.getByTestId(`vote-card-${r2Reals[1].name}`).click();
    await r2Reals[0].page.getByTestId('confirm-vote-btn').click();
    await r2Reals[1].page.getByTestId(`vote-card-${r2Reals[0].name}`).click();
    await r2Reals[1].page.getByTestId('confirm-vote-btn').click();
    await round2Fake!.page.getByTestId(`vote-card-${r2Reals[0].name}`).click();
    await round2Fake!.page.getByTestId('confirm-vote-btn').click();

    await expect(alice.page.getByTestId('results-headline')).toContainText('Escaped');

    // Host opens Final Scoreboard
    await alice.page.getByTestId('next-round-btn').click();
    for (const c of clients) {
      await expect(c.page.getByTestId('final-winner-name')).toBeVisible();
    }

    await Promise.all(clients.map((c) => c.context.close()));
  });

  test('14 & 15: Handles host disconnection (automatic host migration) and player reconnection / disconnection', async ({
    browser,
  }) => {
    const { client: hostAlice, roomCode } = await createHostSession(browser, 'HostAlice');
    const bob = await joinPlayerSession(browser, roomCode, 'BobNextHost');
    const charlie = await joinPlayerSession(browser, roomCode, 'CharlieStay');

    await expect(bob.page.getByTestId('host-badge-HostAlice')).toBeVisible();

    // Charlie refreshes browser mid-lobby -> reconnects automatically via sessionStorage!
    await charlie.page.reload();
    await expect(charlie.page.getByTestId('lobby-room-code')).toHaveText(roomCode);

    // HostAlice disconnects abruptly (closes browser session!)
    await hostAlice.context.close();

    // BobNextHost automatically becomes the new Host!
    await expect(bob.page.getByTestId('host-badge-BobNextHost')).toBeVisible({
      timeout: 6000,
    });
    await expect(bob.page.getByTestId('start-game-btn')).toBeVisible();

    await Promise.all([bob.context.close(), charlie.context.close()]);
  });
});
