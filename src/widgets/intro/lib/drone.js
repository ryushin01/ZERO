/**
 * 인트로의 낮은 울림. 음원 파일 없이 Web Audio로 만듭니다(낮은 사인파 셋과 천천히 숨 쉬는 소리 크기).
 * 사용자가 소리를 켜기 전에는 AudioContext를 만들지 않습니다(브라우저는 사용자의 동작 없이 나는 소리를 막습니다).
 *
 * Web Audio는 "노드"를 줄로 잇는 방식입니다: 소리 내는 노드(oscillator) → 크기 조절(gain) → 거르기(filter) → 스피커(destination)
 */
/** @returns {{ start: () => void, stop: (fade?: number) => void }} */
export function createDrone() {
  // 소리 엔진과 전체 크기 조절 노드. 처음 켤 때 만듭니다.
  /** @type {AudioContext | null} */
  let audio = null;
  /** @type {GainNode | null} */
  let master = null;

  return {
    start() {
      const Context = window.AudioContext;
      if (!Context) return;
      // 처음 켤 때 한 번만 소리 줄을 만듭니다.
      if (!audio) {
        audio = new Context();
        master = audio.createGain();
        // 소리 없이 시작해 아래에서 천천히 키웁니다(갑자기 켜지면 딱 소리가 남).
        master.gain.value = 0;
        // 저역 통과 필터: 220Hz 위의 날카로운 소리를 깎아 웅웅거리는 낮은 소리만 남깁니다.
        const filter = audio.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 220;
        filter.connect(master);
        master.connect(audio.destination);
        // 세 음(낮은 미, 라, 한 옥타브 위 미)을 저마다 다른 크기로 겹칩니다.
        for (const [frequency, level] of [
          [41.2, 0.55],
          [55, 0.35],
          [82.4, 0.12],
        ]) {
          const tone = audio.createOscillator();
          tone.frequency.value = frequency;
          const gain = audio.createGain();
          gain.gain.value = level;

          // 음마다 다른 빠르기로 소리 크기가 천천히 오르내립니다(LFO: 아주 느린 진동으로 다른 값을 흔드는 기법).
          const lfo = audio.createOscillator();
          lfo.frequency.value = 0.05 + frequency / 2000;
          const depth = audio.createGain();
          depth.gain.value = level * 0.4;
          lfo.connect(depth).connect(gain.gain);
          tone.connect(gain).connect(filter);
          tone.start();
          lfo.start();
        }
      }
      // 멈춰 있던 엔진을 깨우고, 0.8초쯤에 걸쳐 목표 크기까지 부드럽게 키웁니다.
      void audio.resume();
      const now = audio.currentTime;
      master?.gain.cancelScheduledValues(now);
      master?.gain.setTargetAtTime(0.22, now, 0.8);
    },
    // 끄기: 정해 준 시간에 걸쳐 소리를 줄입니다(엔진은 다시 켤 때를 위해 남겨 둠).
    stop(fade = 0.4) {
      if (!audio || !master) return;
      const now = audio.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, fade / 3);
    },
  };
}
