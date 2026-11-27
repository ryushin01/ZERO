/**
 * 인트로의 낮은 울림. 음원 파일 없이 Web Audio로 만듭니다(낮은 사인파 둘과 천천히 숨 쉬는 소리 크기).
 * 사용자가 소리를 켜기 전에는 AudioContext를 만들지 않습니다.
 */

/** @returns {{ start: () => void, stop: (fade?: number) => void }} */
export function createDrone() {
  /** @type {AudioContext | null} */
  let audio = null;
  /** @type {GainNode | null} */
  let master = null;

  return {
    start() {
      const Context = window.AudioContext;
      if (!Context) return;
      if (!audio) {
        audio = new Context();
        master = audio.createGain();
        master.gain.value = 0;
        const filter = audio.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 220;
        filter.connect(master);
        master.connect(audio.destination);
        for (const [frequency, level] of [
          [41.2, 0.55],
          [55, 0.35],
          [82.4, 0.12],
        ]) {
          const tone = audio.createOscillator();
          tone.frequency.value = frequency;
          const gain = audio.createGain();
          gain.gain.value = level;
          // 음마다 다른 빠르기로 소리 크기가 천천히 오르내립니다.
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
      void audio.resume();
      const now = audio.currentTime;
      master?.gain.cancelScheduledValues(now);
      master?.gain.setTargetAtTime(0.22, now, 0.8);
    },
    stop(fade = 0.4) {
      if (!audio || !master) return;
      const now = audio.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, fade / 3);
    },
  };
}
