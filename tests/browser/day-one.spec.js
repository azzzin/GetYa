import { test, expect } from '@playwright/test';
import { scenes, topics } from '../../src/dayOne/story.js';

for (const { route, label } of topics) {
  for (const [tier, count] of [['low', 0], ['middle', route === 'career' ? 2 : 3], ['high', route === 'career' ? 4 : 6]]) {
    test(`${label} story counts ${count} delegations and reaches the ${tier} ending`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const stage = page.locator('.game-stage');
      await page.goto('/?typing=off');
      await expect(stage).toHaveAttribute('data-scene-id', '70:549');
      await page.getByRole('button', { name: '게임 시작' }).click();
      for (let step = 0; step < 5; step++) await page.getByRole('button', { name: '다음 장면' }).click();
      await page.getByRole('button', { name: label, exact: true }).click();

      let delegated = 0;
      const totals = { info: 0, support: 0, delegate: 0 };
      for (let step = 0; step < 65; step++) {
        const frame = await stage.getAttribute('data-scene-id');
        const scene = scenes[Number(frame.split(':')[1])];
        if (scene.kind === 'summary') break;
        if (scene.choices) {
          const desired = scene.choices.find(option => option.type === 'delegate');
          const choice = delegated < count && desired ? desired
            : scene.choices.find(option => option.type === 'info' || option.type === 'support')
              ?? scene.choices.find(option => option.type === 'self') ?? scene.choices[0];
          if (choice.type in totals) totals[choice.type] += 1;
          delegated = totals.delegate;
          await page.getByRole('button', { name: choice.text, exact: true }).click();
        } else if (!scene.delay) {
          await page.getByRole('button', { name: '다음 장면' }).click();
        }
        await expect(stage).not.toHaveAttribute('data-scene-id', frame);
      }

      expect(delegated).toBe(count);
      for (const [type, total] of Object.entries(totals)) {
        await expect(page.locator(`[data-choice-total="${type}"] dd`)).toHaveText(`${total}회`);
      }
      await page.getByRole('button', { name: '엔딩 보기' }).click();
      await expect(stage).toHaveAttribute('data-ending', tier);
      const replay = page.getByRole('button', { name: '다시 하기' });
      for (let step = 0; step < 3 && !(await replay.isVisible()); step++) {
        await page.getByRole('button', { name: '다음 장면' }).click();
      }
      await expect(page.getByRole('button', { name: '후기 남기기' })).toBeVisible();
      await replay.click();
      await expect(stage).toHaveAttribute('data-scene-id', '70:7288');
      expect(errors).toEqual([]);
    });
  }
}

test('ending text reveals in order and the first advance completes the current line', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?scene=70:7523');
  const stage = page.locator('.game-stage');
  const hidden = stage.locator('.day-unrevealed');
  await expect(stage).toHaveAttribute('data-typing', 'true');
  await page.clock.pauseAt(new Date(Date.now() + 100));
  const before = (await hidden.textContent()).length;
  await page.clock.runFor(45);
  expect((await hidden.textContent()).length).toBe(before - 1);
  await page.getByRole('button', { name: '대사 전체 보기' }).click();
  await expect(stage).toHaveAttribute('data-scene-id', '70:7523');
  await expect(stage).toHaveAttribute('data-typing', 'false');
  await page.getByRole('button', { name: '다음 장면' }).click();
  await expect(stage).toHaveAttribute('data-scene-id', '70:7757');
  await expect(stage).toHaveAttribute('data-typing', 'true');
});

test('background volume persists, character cues duck the music, and shock keeps the ending music at normal volume', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.gameAudio = [];
    window.Audio = function (src) {
      const player = new NativeAudio(src);
      player.play = async () => {};
      player.pause = () => {};
      window.gameAudio.push(player);
      return player;
    };
  });
  await page.goto('/?scene=70:7288');
  const slider = page.getByRole('slider', { name: '배경음악 볼륨' });
  await expect(slider).toHaveValue('35');
  await page.getByRole('button', { name: '소리 켜기' }).click();
  await slider.fill('80');
  const levels = () => page.evaluate(() => Object.fromEntries(window.gameAudio.map(player => [player.src.split('/').pop(), player.volume])));
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.28);
  await page.getByRole('button', { name: '냐냐', exact: true }).click();
  const cue = await levels();
  expect(cue['nya.wav']).toBeGreaterThan(cue['pudding-pogo.mp3']);
  expect(cue['pudding-pogo.mp3']).toBeCloseTo(.14);
  await page.evaluate(() => window.gameAudio.find(player => player.src.endsWith('nya.wav')).dispatchEvent(new Event('ended')));
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.28);

  await page.goto('/?scene=70:892');
  await page.getByRole('button', { name: '소리 켜기' }).click();
  await page.getByRole('button', { name: '다음 장면' }).click();
  await expect(page.locator('.day-nya-sprite')).toHaveAttribute('data-emotion', 'sarcastic');
  expect((await levels())['sarcastic.wav']).toBeGreaterThan(.28);
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.168);
  await page.evaluate(() => window.gameAudio.find(player => player.src.endsWith('sarcastic.wav')).dispatchEvent(new Event('ended')));
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.28);
  await page.getByRole('button', { name: '냐냐', exact: true }).click();
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.168);

  await page.goto('/?scene=70:7445&typing=off');
  await page.getByRole('button', { name: '다음 장면' }).click();
  await expect(page.locator('.day-nya-sarcastic')).toBeVisible();
  expect((await levels())['sarcastic.wav']).toBeGreaterThan(.28);
  expect((await levels())['berry-bounce.mp3']).toBeCloseTo(.168);
  await page.evaluate(() => window.gameAudio.find(player => player.src.endsWith('sarcastic.wav')).dispatchEvent(new Event('ended')));
  expect((await levels())['berry-bounce.mp3']).toBeCloseTo(.28);

  await page.goto('/?scene=70:7835&typing=off');
  await expect(slider).toHaveValue('80');
  await page.getByRole('button', { name: '다음 장면' }).click();
  await expect(page.locator('.day-ending-shock')).toBeVisible();
  expect((await levels())['berry-bounce.mp3']).toBeCloseTo(.28);
  expect((await levels())['shock.wav']).toBeGreaterThan(.28);
  await page.getByRole('button', { name: '다시 하기' }).click();
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.14);
  await page.evaluate(() => window.gameAudio.find(player => player.src.endsWith('nya.wav')).dispatchEvent(new Event('ended')));
  expect((await levels())['pudding-pogo.mp3']).toBeCloseTo(.28);
  await expect(slider).toHaveValue('80');
});

test('ending panels are centered, shock is reserved for two frames, and reduced motion stays readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [id, scene] of Object.entries(scenes).filter(([, scene]) => scene.kind === 'ending')) {
    await page.goto(`/?scene=70:${id}`);
    await page.evaluate(() => document.fonts.ready);
    const panel = page.locator('.day-monologue');
    await expect(panel).toHaveCSS('top', '410px');
    expect(await panel.locator('.day-fitted-content').evaluate(text => text.scrollHeight <= text.parentElement.clientHeight)).toBe(true);
    const shock = page.locator('.day-ending-shock');
    if (scene.endingShock) {
      await expect(shock).toHaveCSS('animation-name', 'none');
      expect(await shock.evaluate(image => image.offsetWidth)).toBe(1216);
    } else await expect(shock).toHaveCount(0);
  }
});

test('dialogue emotions have distinct replayable animations and the review retains the volume slider', async ({ page }) => {
  for (const [id, emotion] of [[389, 'playful'], [469, 'confident'], [3188, 'thoughtful'], [4619, 'surprised'],
    ...[3302, 3733, 3790, 3894, 4449].map(id => [id, 'sarcastic'])]) {
    await page.goto(`/?scene=70:${id}`);
    const sprite = page.locator('.day-nya-sprite');
    await expect(sprite).toHaveCSS('animation-name', `nya-${emotion}`);
    await page.getByRole('button', { name: '냐냐', exact: true }).click();
    expect(await sprite.evaluate(element => element.getAnimations()[0].playState)).toBe('running');
  }
  for (const id of [7679, 7718, 7913, 7952]) {
    await page.goto(`/?scene=70:${id}`);
    await expect(page.locator('.day-nya-sarcastic')).toHaveCSS('animation-name', 'nya-sarcastic');
  }
  await page.goto('/?scene=70:8069&typing=off');
  await expect(page.locator('.day-ending-shock')).toHaveCSS('animation-name', 'nya-ending-shock');
  await page.getByRole('button', { name: '후기 남기기' }).click();
  await expect(page.getByRole('slider', { name: '배경음악 볼륨' })).toBeVisible();
});
