import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { assetUrl } from '../assetUrl.js';
import { createGameAudio } from '../audio.js';
import { alignedDoorImage } from '../data/doorStates.js';
import { settings } from '../data/settings.js';
import {
  START, TOPICS, SUMMARY, choiceTypes, endingStart, endingTier,
  reviewRoute, scenes, summarize, topics,
} from './story.js';
import './dayOne.css';

const ReviewGame = lazy(() => import('../final/FinalGame.jsx'));
const MAX_BGM_VOLUME = 0.35;
const VOLUME_KEY = 'get-ya-bgm-volume';
const music = {
  ...settings.audio,
  bgm: '/audio/pudding-pogo.mp3',
  endingBgm: '/audio/berry-bounce.mp3',
  effectVolume: 0.24,
  effectVolumes: { nya: 0.9, delighted: 0.85, sarcastic: 0.85, shock: 0.7 },
  effectDucking: { nya: 0.5, delighted: 0.5, sarcastic: 0.6 },
  effects: Object.fromEntries(['start', 'advance', 'choice', 'nya', 'delighted', 'sarcastic', 'ending', 'shock']
    .map(name => [name, `/audio/sfx/${name}.wav`])),
};
const WIDTH = 1920;
const HEIGHT = 1080;
const assets = {
  logo: '/assets/05182575-0f12-41fb-959d-3483894a0c15.svg',
  logoDetail: '/assets/0a8a2850-38a7-455c-9013-652359d94eb9.svg',
  home: '/assets/026c17df-08c4-432e-819e-9fdb8a1dff81.png',
  sound: '/assets/049c7d4d-c5bc-4ed1-93b7-ebdfedbf8b90.png',
  mute: '/assets/0712b2fd-a86a-425b-a686-9a37726dfeac.png',
  clock: '99375dd204c0cbeb.svg',
  pictureFrame: '209afc7a94740746.svg',
  resultTitle: '43165e35b6edf675.svg',
  resultPanel: 'dc33dc6affcffa0d.svg',
  resultButton: 'fde51fc9d7d9c172.svg',
  doorLabel: '/assets/d81fcd2c-f860-4d53-b59c-f8d26a963dfd.png',
  doorClosed: '/assets/33dea9ce-f866-42c5-a391-67e14772f796.png',
  doorOpen: '/assets/987c9697-34df-47b7-868f-5643ee0dc192.png',
  introBubble: '/assets/1ac86989-b685-4797-9ff0-bfe870aa1b59.png',
};
const stageScale = () => Math.min(innerWidth / WIDTH, innerHeight / HEIGHT);
const position = ([left, top, width, height]) => ({ left, top, width, height });
const url = file => assetUrl(file.startsWith('/') ? file : `/assets/day-one/${file}`);

function initialVolume() {
  try {
    const saved = localStorage.getItem(VOLUME_KEY);
    if (saved !== null && Number.isFinite(Number(saved))) return Math.max(0, Math.min(100, Number(saved)));
  } catch {}
  return 35;
}

function interactiveMascot(scene) {
  return scene.mascot && scene.kind !== 'ending' &&
    !['7efc6ac25cce914d.svg', '052aa63a043d6ee3.svg'].includes(scene.mascot.file);
}

function useEndingReveal(id, scene) {
  const [progress, setProgress] = useState({ id, count: 0 });
  const enabled = new URLSearchParams(location.search).get('typing') !== 'off'
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const total = enabled && scene.kind === 'ending' ? Array.from(scene.line?.text ?? '').length : 0;
  const count = progress.id === id ? progress.count : 0;
  const typing = count < total;

  useEffect(() => setProgress({ id, count: 0 }), [id]);
  useEffect(() => {
    if (!typing) return;
    const timer = setInterval(() => setProgress(previous => ({
      id,
      count: Math.min(total, previous.id === id ? previous.count + 1 : 1),
    })), 45);
    return () => clearInterval(timer);
  }, [id, total, typing]);

  return { typing, visible: typing ? count : undefined, finish: () => setProgress({ id, count: total }) };
}

function Art({ file, box, className = '', id, style }) {
  return <img src={url(file)} alt="" draggable={false} className={`day-art ${className}`}
    style={style ?? (box && position(box))} data-node-id={id} />;
}

function InteractiveNya({ art, playEffect, emotion = 'neutral' }) {
  const sprite = useRef(null);
  const clicks = useRef(0);
  const reset = useRef(null);
  const [delighted, setDelighted] = useState(false);

  useEffect(() => () => clearTimeout(reset.current), []);

  const react = () => {
    if (reset.current !== null) return;
    clicks.current += 1;
    const bounce = sprite.current.getAnimations().find(animation => animation.animationName?.startsWith('nya-'));
    if (bounce) {
      bounce.currentTime = 0;
      bounce.play();
    }
    playEffect(clicks.current === 5 ? 'delighted' : emotion === 'sarcastic' ? 'sarcastic' : 'nya');
    if (clicks.current < 5) return;
    setDelighted(true);
    reset.current = setTimeout(() => {
      clicks.current = 0;
      reset.current = null;
      setDelighted(false);
    }, 2000);
  };

  return <button type="button" className="day-nya" style={position(art.box)}
    aria-label="냐냐" onClick={react}>
    <span ref={sprite} className="day-nya-sprite nya-entrance" data-emotion={emotion}>
      <Art file={art.file} id={art.id} className={delighted ? 'day-nya-hidden' : ''} />
      <Art file="nya-delighted.png" className={`day-nya-delighted${delighted ? '' : ' day-nya-hidden'}`} />
    </span>
  </button>;
}

function VolumeControl({ volume, changeVolume }) {
  return <label className="day-volume-control">
    <span>배경음악</span>
    <input type="range" aria-label="배경음악 볼륨" min="0" max="100" step="1" value={volume}
      onChange={event => changeVolume(Number(event.target.value))} style={{ '--volume': `${volume}%` }} />
    <span className="day-volume-value">{volume}%</span>
  </label>;
}

function Header({ home, sound, volume, changeVolume }) {
  return <header className="day-header">
    <Art file={assets.logo} box={[40, 23, 234, 42.385]} />
    <Art file={assets.logoDetail} box={[52, 31, 211, 34]} />
    <VolumeControl volume={volume} changeVolume={changeVolume} />
    {[['처음으로', assets.home, 1679, home], ['소리 켜기', assets.sound, 1751, () => sound(true)],
      ['소리 끄기', assets.mute, 1824, () => sound(false)]].map(([label, file, left, action]) =>
      <button key={label} type="button" className="day-control image-button" style={{ left }}
        aria-label={label} onClick={action}><Art file={file} /></button>)}
  </header>;
}

function FittedText({ children, size, className, style, id, visible }) {
  const frame = useRef(null);
  const text = useRef(null);
  useLayoutEffect(() => {
    let active = true;
    const fit = () => {
      if (!active) return;
      const element = text.current;
      const bounds = frame.current;
      element.style.fontSize = `${size}px`;
      for (let fitted = size; fitted > 16 &&
        (element.scrollHeight > bounds.clientHeight || element.scrollWidth > bounds.clientWidth); fitted--) {
        element.style.fontSize = `${fitted - 1}px`;
      }
    };
    fit();
    document.fonts.ready.then(fit);
    return () => { active = false; };
  }, [children, size]);

  return <span ref={frame} className={className} style={style} data-node-id={id}>
    {visible != null && <span className="sr-only">{children}</span>}
    <span ref={text} className="day-fitted-content" style={{ fontSize: size }}
      aria-hidden={visible != null || undefined}>
      {visible == null ? children : <>
        {Array.from(children).slice(0, visible).join('')}
        <span className="day-unrevealed">{Array.from(children).slice(visible).join('')}</span>
      </>}
    </span>
  </span>;
}

function Text({ line, grouped = false, visible }) {
  const { id, text, box, size, align, bold } = line;
  return <FittedText className={grouped ? 'day-text day-monologue-text' : 'day-text'} style={{ ...(grouped ? {} : position(box)),
    textAlign: align, fontWeight: bold ? 700 : 400 }} id={id} size={size} visible={visible}>{text}</FittedText>;
}

function usesMonologuePanel(scene) {
  return scene.bubble?.file === '3ea94bdce83ccedc.svg';
}

function Monologue({ scene, canAdvance, visible }) {
  return <div className="day-monologue" style={position(scene.bubble.box)}>
    <Text line={scene.line} grouped visible={visible} />
    {canAdvance && <span aria-hidden="true" className="pixel-next-arrow day-next-arrow day-monologue-arrow" />}
  </div>;
}

function Start({ scene, nickname, setNickname, begin, playEffect }) {
  return <>
    {scene.decorations.map(art => art.id === '70:569'
      ? <InteractiveNya key={art.id} art={art} playEffect={playEffect} emotion="playful" />
      : <Art key={art.id} {...art} />)}
    <Art file={assets.introBubble} box={[1511, 508, 239, 139]} className="day-start-hi" />
    <span className="day-start-greeting">Hi!</span>
    <form onSubmit={event => {
      event.preventDefault();
      event.currentTarget.elements.password.value = '';
      begin();
    }}>
      <PlayerField label="Username" autoComplete="off" value={nickname}
        maxLength={20} placeholder="이름" onChange={event => setNickname(event.target.value)} />
      <PlayerField label="Pw" name="password" type="password" maxLength={64}
        autoComplete="off" placeholder="패스워드" />
      <p className="day-login-note">유저네임은 후기 작성자 이름으로 쓰입니다. 실제 비밀번호는 입력하지 마세요.</p>
      <button className="day-start-button image-button" type="submit" aria-label="게임 시작">
        <Art file="/assets/683db1b4-6389-4bdc-a13f-86f465e2dc27.png" />
      </button>
    </form>
  </>;
}

function PlayerField({ label, ...input }) {
  return <label className="day-login-field">
    <Art file="/assets/2e9d3033-31e8-4dff-a684-6f8ee827caf8.png" className="day-login-label-art" />
    <span className="day-login-label">{label}</span>
    <span className="day-login-input-art">
      <Art file="/assets/e7b34e69-8d74-4ca5-8592-79600e0e8063.png" />
    </span>
    <input {...input} />
  </label>;
}

function Tutorial({ scene, choose, playEffect }) {
  const [greeting, ...lines] = scene.line.text.split('\n');
  const emphasized = '외계인 냐냐';
  const [before, after] = greeting.split(emphasized);
  return <>
    <Art {...scene.bubble} />
    <div className="day-tutorial-lines" style={position(scene.line.box)} data-node-id={scene.line.id}>
      <p>{before}<strong>{emphasized}</strong>{after}</p>
      {lines.map(line => <p key={line}>{line}</p>)}
    </div>
    <InteractiveNya art={scene.mascot} playEffect={playEffect} emotion="playful" />
    {topics.map((topic, i) => {
      const door = scene.doors[i];
      return <button key={topic.route} type="button" className="day-door image-button"
        style={position(door.box)} onClick={() => choose(topic)}>
        <Art file={door.file} box={door.artBox} className="day-door-closed" />
        <Art file={assets.doorOpen} style={alignedDoorImage({
          closed: assets.doorClosed, open: assets.doorOpen, rect: door.artBox,
        }, true)} className="day-door-open" />
        <span className="day-door-caption" style={position(door.labelBox)}>
          <Art file={assets.doorLabel} />
          <span>{topic.label}</span>
        </span>
      </button>;
    })}
  </>;
}

function StoryScene({ scene, onChoice, canAdvance, visible, playEffect }) {
  const picture = scene.picture;
  const strokeStyle = picture?.stroke ? {
    ...position(picture.box),
    outline: `${picture.stroke}px solid #000`,
    outlineOffset: picture.strokeAlignment === 'INSIDE' ? -picture.stroke : 0,
    objectFit: 'cover',
  } : undefined;
  return <>
    {picture && <>
      {picture.box[2] < WIDTH && <Art file={assets.pictureFrame} box={[506, 154, 908, 510]} />}
      <Art {...picture} style={strokeStyle} />
    </>}
    {scene.time && <div className="day-clock"><Art file={assets.clock} /><span>{scene.time}</span></div>}
    {scene.mascot && (interactiveMascot(scene)
      ? <InteractiveNya art={scene.mascot} playEffect={playEffect} emotion={scene.emotion} />
      : <Art {...scene.mascot} className={scene.endingShock ? 'day-ending-shock'
        : scene.emotion === 'sarcastic' ? 'day-nya-sarcastic' : ''} />)}
    {scene.bubble && <Art {...scene.bubble} />}
    {scene.line && (usesMonologuePanel(scene)
      ? <Monologue scene={scene} canAdvance={canAdvance} visible={visible} />
      : <Text line={scene.line} visible={visible} />)}
    {scene.choices && <div className="day-choices" role="group" aria-label="선택지">
      {scene.choices.map(choice => <button key={choice.id} type="button" className="day-choice"
        style={position(choice.box)} data-choice-type={choice.type}
        onClick={() => onChoice(choice, scene.next)}>
        <Art file={choice.file} />
        <span aria-hidden="true" className="pixel-next-arrow day-choice-arrow" />
        <FittedText className="day-choice-text" size={choice.size}>{choice.text}</FittedText>
      </button>)}
    </div>}
  </>;
}

function ArtButton({ children, box, onClick }) {
  return <button type="button" className="day-art-button image-button" style={position(box)} onClick={onClick}>
    <Art file={assets.resultButton} /><span>{children}</span>
  </button>;
}

function Summary({ totals, replay, showEnding }) {
  return <>
    <div className="day-result-title">
      <Art file={assets.resultTitle} />
      <h1>오늘의 선택 기록</h1>
    </div>
    <Art file={assets.resultPanel} box={[349, 366, 1220, 348]} />
    <Art file="31894dbb1602525c.svg" box={[743, 538, 94, 5]} className="day-result-divider" />
    <Art file="31894dbb1602525c.svg" box={[1083, 538, 94, 5]} className="day-result-divider" />
    <dl className="day-totals">
      {Object.entries(choiceTypes).map(([type, label]) =>
        <div key={type} data-choice-total={type}><dt>{label}</dt><dd>{totals[type]}회</dd></div>)}
    </dl>
    <ArtButton box={[705, 894, 240, 95]} onClick={replay}>다시 하기</ArtButton>
    <ArtButton box={[972, 894, 240, 95]} onClick={showEnding}>엔딩 보기</ArtButton>
  </>;
}

function initialFrame() {
  const raw = new URLSearchParams(location.search).get('scene') ?? '';
  const id = Number(raw.replace(/^70:/, ''));
  return scenes[id] ? id : START;
}

export default function DayOne() {
  const [id, setId] = useState(initialFrame);
  const [route, setRoute] = useState(() => reviewRoute(id).route ?? 'career');
  const [tier, setTier] = useState(() => reviewRoute(id).tier ?? 'low');
  const [scale, setScale] = useState(stageScale);
  const [nickname, setNickname] = useState('');
  const [review, setReview] = useState(false);
  const [choices, setChoices] = useState([]);
  const [notice, setNotice] = useState('');
  const [volume, setVolume] = useState(initialVolume);
  const stage = useRef(null);
  const audio = useRef(null);
  const scene = scenes[id];
  const totals = summarize(choices);
  const automatic = scene.delay;

  useEffect(() => {
    const resize = () => setScale(stageScale());
    addEventListener('resize', resize);
    return () => removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const player = createGameAudio({ ...music, bgmVolume: volume / 100 * MAX_BGM_VOLUME }, setNotice);
    audio.current = player;
    return () => player.dispose();
  }, []);
  useEffect(() => {
    audio.current?.setBgmVolume(volume / 100 * MAX_BGM_VOLUME);
    try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch {}
  }, [volume]);
  useEffect(() => {
    audio.current?.setEnding(scene.kind === 'ending');
  }, [scene]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
    document.title = `Get-Ya! · ${scene.time ?? scene.title}`;
    const following = scenes[scene.next];
    const ending = id === SUMMARY ? scenes[endingStart(route, endingTier(route, totals.delegate))] : null;
    const upcoming = ending ?? following;
    for (const art of [upcoming?.background, upcoming?.picture, upcoming?.mascot, upcoming?.bubble]) {
      if (art) new Image().src = url(art.file);
    }
  }, [id, route, scene, totals.delegate]);
  useEffect(() => {
    if (!automatic) return;
    const timer = setTimeout(() => setId(scene.next), automatic);
    return () => clearTimeout(timer);
  }, [scene, automatic]);

  const playEffect = name => audio.current?.effect(name);
  const move = (target, effect = 'advance') => {
    if (!target) return;
    const next = scenes[target];
    audio.current?.setEnding(next.kind === 'ending');
    if (next.kind === 'ending' && !audio.current?.isEnabled()) audio.current?.start();
    if (next.endingShock) playEffect('shock');
    else if (next.emotion === 'sarcastic') playEffect('sarcastic');
    else if (effect === 'advance' && interactiveMascot(next) && next.kind !== 'choice') playEffect('nya');
    else playEffect(effect);
    setId(target);
  };
  const replay = () => { setReview(false); setChoices([]); move(TOPICS); };
  const home = () => { setReview(false); setNickname(''); setChoices([]); move(START); };
  const chooseTopic = topic => { setRoute(topic.route); setChoices([]); move(topic.next, 'choice'); };
  const choose = (choice, next) => {
    if (choice.type) setChoices(current => [...current, choice.type]);
    move(choice.next ?? next, 'choice');
  };
  const showEnding = () => {
    const result = endingTier(route, totals.delegate);
    setTier(result);
    move(endingStart(route, result), 'ending');
  };
  const reveal = useEndingReveal(id, scene);
  const canAdvance = scene.next != null && !scene.choices && !['start', 'topics'].includes(scene.kind);
  const advance = () => {
    if (reveal.typing) {
      if (!audio.current?.isEnabled()) audio.current?.start();
      playEffect('advance');
      reveal.finish();
    }
    else move(scene.next);
  };
  const isLast = scene.kind === 'ending' && !scene.next;
  const marker = scene.arrowBox ?? [1498, 955, 36, 31];
  const sound = enabled => {
    audio.current?.setEnding(scene.kind === 'ending');
    audio.current?.setEnabled(enabled);
    if (enabled) audio.current?.start();
  };
  const handleKey = event => {
    if (event.target !== stage.current || event.repeat || !['Enter', ' '].includes(event.key) || !(canAdvance || reveal.typing)) return;
    event.preventDefault();
    advance();
  };

  if (review) return <Suspense fallback={null}>
    <ReviewGame entry="32:905" playerName={nickname} exitReview={toStart => toStart ? home() : replay()}
      soundControl={sound} audioControl={<VolumeControl volume={volume} changeVolume={setVolume} />} />
  </Suspense>;

  return <main className="game-shell final-game day-game">
    <div className="stage-wrapper" style={{ width: WIDTH * scale, height: HEIGHT * scale }}>
      <section ref={stage} className="game-stage" tabIndex={-1} style={{ transform: `scale(${scale})` }}
        data-scene-id={`70:${id}`} data-route={route} data-ending={scene.kind === 'ending' ? tier : undefined}
        data-typing={reveal.typing} aria-label={scene.title} onKeyDown={handleKey}>
        <div className="visual-layers" key={id}>
          <Art {...scene.background} />
          {scene.kind === 'start' && <Start scene={scene} nickname={nickname} setNickname={setNickname} playEffect={playEffect}
            begin={() => { audio.current?.start(); move(scene.next, 'start'); }} />}
          {scene.kind === 'topics' && <Tutorial scene={scene} choose={chooseTopic} playEffect={playEffect} />}
          {scene.kind === 'summary' && <Summary totals={totals} replay={replay} showEnding={showEnding} />}
          {['opening', 'dialogue', 'choice', 'ending'].includes(scene.kind) &&
            <StoryScene scene={scene} onChoice={choose} canAdvance={canAdvance} visible={reveal.visible} playEffect={playEffect} />}
          {isLast && !reveal.typing && <>
            <ArtButton box={[687, 970, 260, 90]} onClick={replay}>다시 하기</ArtButton>
            <ArtButton box={[973, 970, 260, 90]} onClick={() => setReview(true)}>후기 남기기</ArtButton>
          </>}
          {(canAdvance || reveal.typing) && <button type="button" className="day-advance"
            aria-label={reveal.typing ? '대사 전체 보기' : '다음 장면'} onClick={advance}>
            {scene.line && !usesMonologuePanel(scene) &&
              <span aria-hidden="true" className="pixel-next-arrow day-next-arrow" style={position(marker)} />}
          </button>}
        </div>
        {scene.header !== false
          ? <Header home={home} sound={sound} volume={volume} changeVolume={setVolume} />
          : <div className="day-opening-volume"><VolumeControl volume={volume} changeVolume={setVolume} /></div>}
      </section>
    </div>
    {notice && <div className="notice" role="status">{notice}</div>}
  </main>;
}
