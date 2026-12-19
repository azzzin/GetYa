import { assetUrl } from './assetUrl.js';

export function createGameAudio(config, report) {
  let bgm;
  let playingEffect;
  const effects = new Map();
  const effectFiles = { click: config.click, ...config.effects };
  let track = config.bgm;
  let bgmVolume = config.bgmVolume;
  let effectAttenuation = 1;
  let effectSequence = 0;
  const configured = Boolean(config.bgm || Object.values(effectFiles).some(Boolean));
  let enabled = configured;
  let started = false;

  function updateBgmVolume() {
    if (bgm) bgm.volume = bgmVolume * effectAttenuation;
  }

  function stopEffect() {
    effectSequence += 1;
    playingEffect?.pause();
    playingEffect = undefined;
    effectAttenuation = 1;
    updateBgmVolume();
  }

  function prepare() {
    if (track && !bgm) {
      bgm = new Audio(assetUrl(track));
      bgm.loop = true;
      updateBgmVolume();
      bgm.addEventListener('error', () => report('배경음악 파일을 불러오지 못했습니다.'));
    }
  }

  async function playBgm() {
    if (!enabled || !started || !bgm || document.hidden) return;
    try { await bgm.play(); }
    catch (error) {
      if (error.name !== 'AbortError') report('소리 켜기를 누르면 배경음악을 다시 재생합니다.');
    }
  }

  function visibilityChanged() {
    if (document.hidden) {
      bgm?.pause();
      stopEffect();
    }
    else void playBgm();
  }
  document.addEventListener('visibilitychange', visibilityChanged);

  function effect(name) {
    const file = effectFiles[name];
    if (!enabled || document.hidden || !file) return;
    if (!effects.has(name)) {
      const player = new Audio(assetUrl(file));
      player.volume = config.effectVolumes?.[name] ?? config.effectVolume ?? config.clickVolume;
      player.addEventListener('ended', () => {
        if (player === playingEffect) stopEffect();
      });
      effects.set(name, player);
    }
    stopEffect();
    const sequence = effectSequence;
    playingEffect = effects.get(name);
    effectAttenuation = config.effectDucking?.[name] ?? 1;
    updateBgmVolume();
    playingEffect.currentTime = 0;
    void playingEffect.play().catch(error => {
      if (sequence === effectSequence) stopEffect();
      if (error.name !== 'AbortError') report('효과음을 재생하지 못했습니다.');
    });
  }

  return {
    start() {
      prepare();
      started = true;
      void playBgm();
    },
    setEnding(ending) {
      const next = ending && config.endingBgm ? config.endingBgm : config.bgm;
      if (next === track) return;
      track = next;
      if (bgm) {
        bgm.pause();
        bgm.src = assetUrl(track);
        void playBgm();
      }
    },
    setBgmVolume(value) {
      bgmVolume = Math.max(0, Math.min(1, value));
      updateBgmVolume();
    },
    setEnabled(value) {
      if (!configured) {
        report('배경음악과 효과음은 준비 중입니다. 현재는 무음으로 플레이할 수 있어요.');
        return false;
      }
      prepare();
      enabled = value;
      if (enabled) void playBgm();
      else { bgm?.pause(); stopEffect(); }
      return enabled;
    },
    effect,
    click: () => effect('click'),
    dispose() {
      document.removeEventListener('visibilitychange', visibilityChanged);
      bgm?.pause(); stopEffect();
      bgm = undefined; playingEffect = undefined;
      effects.clear();
    },
    configured,
    isEnabled: () => enabled && started,
  };
}
