import { createSignal, onCleanup, onMount, type Component } from "solid-js";

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

const Bar: Component<{ label: string; value: number; color: string }>= (props) => {
  return (
    <div class="space-y-1">
      <div class="text-xs text-white/80 select-none">{props.label}</div>
      <div class="h-3 w-56 rounded bg-white/15 overflow-hidden">
        <div
          class={`h-full ${props.color}`}
          style={{ width: `${clamp(props.value)}%` }}
        />
      </div>
    </div>
  );
};

const HUD: Component = () => {
  const [oxygen, setOxygen] = createSignal(100);
  const [foodWater, setFoodWater] = createSignal(100);
  const [life, setLife] = createSignal(100);

  onMount(() => {
    let last = performance.now();
    const oxygenDrainPerSec = 0.2; // slower
    const foodDrainPerSec = 0.4;   // faster
    const lifeFastPerSec = 5;      // when oxygen is 0
    const lifeSlowPerSec = 1;      // when food/water is 0

    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;

      setOxygen(v => clamp(v - oxygenDrainPerSec * dt));
      setFoodWater(v => clamp(v - foodDrainPerSec * dt));

      let lifeDrain = 0;
      if (oxygen() <= 0) lifeDrain += lifeFastPerSec * dt;
      if (foodWater() <= 0) lifeDrain += lifeSlowPerSec * dt;
      if (lifeDrain > 0) setLife(v => clamp(v - lifeDrain));
    }, 1000 / 20); // 20 Hz

    onCleanup(() => clearInterval(id));
  });

  return (
    <div class="pointer-events-none fixed right-4 top-4 z-[100] select-none">
      <div class="rounded-lg bg-black/40 backdrop-blur px-4 py-3 space-y-2 border border-white/10">
        <Bar label="Life" value={life()} color="bg-emerald-500" />
        <Bar label="Oxygen" value={oxygen()} color="bg-sky-500" />
        <Bar label="Food/Water" value={foodWater()} color="bg-amber-500" />
      </div>
    </div>
  );
};

export default HUD;
