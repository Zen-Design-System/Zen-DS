import { onMounted, shallowRef, toRaw, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from "vue";
import { voiceLevelOf, type VoiceLevelsOptions } from "@zen-ds/core";

export type { VoiceLevelsOptions } from "@zen-ds/core";

/**
 * React: useVoiceLevels. The recent sound levels of a microphone stream (0–1 each, oldest first) for a Voice component's
 * `levels`: start from silence, then one level every 1/`rate` s while `paused` is false, the oldest dropped past `bars`.
 * Undefined without a stream (or without Web Audio), so the component keeps its sample or its flat Ready line. The audio
 * is only read, never played or recorded; the stream stays yours to stop. Nothing runs on the server: the audio graph
 * starts once the component is mounted, and stops when the stream, `bars` or `rate` change or the component unmounts.
 *
 * `stream` and `options` take a value, a ref or a getter; pass a getter for options that change (`paused`).
 *
 * ```ts
 * const levels = useVoiceLevels(stream, () => ({ paused: state.value === "paused" }));
 * // <VoiceRecorder :state="state" :levels="levels" … />
 * ```
 */
export function useVoiceLevels(
  stream: MaybeRefOrGetter<MediaStream | null | undefined>,
  options: MaybeRefOrGetter<VoiceLevelsOptions> = {},
): ShallowRef<number[] | undefined> {
  const levels = shallowRef<number[] | undefined>(undefined);
  const settings = () => ({ bars: 56, rate: 7, paused: false, ...toValue(options) });
  // As React's effect: in the browser, after mount. Created in a lifecycle hook, the watcher stops with the component.
  onMounted(() => {
    // Each source on its own, so a change of `paused` alone (read by the getters too) does not restart the graph.
    watch([() => toValue(stream), () => settings().bars, () => settings().rate], ([current, bars, rate], _previous, onCleanup) => {
      // A stream kept in a ref is a reactive proxy; Web Audio takes only the MediaStream itself.
      const source = current ? toRaw(current) : undefined;
      if (!source || typeof window === "undefined" || typeof window.AudioContext === "undefined") {
        levels.value = undefined;
        return;
      }
      const context = new window.AudioContext();
      const input = context.createMediaStreamSource(source);
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      input.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      if (levels.value?.length !== bars) levels.value = Array.from({ length: bars }, () => 0);
      const timer = window.setInterval(() => {
        // Read on each tick, so pausing holds the take without starting the audio graph again.
        if (settings().paused) return;
        analyser.getFloatTimeDomainData(samples);
        levels.value = [...(levels.value ?? []).slice(-(bars - 1)), voiceLevelOf(samples)];
      }, 1000 / Math.max(1, rate));
      onCleanup(() => {
        window.clearInterval(timer);
        input.disconnect();
        void context.close();
      });
    }, { immediate: true });
  });
  return levels;
}
