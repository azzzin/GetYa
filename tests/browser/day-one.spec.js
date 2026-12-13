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
