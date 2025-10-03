import { type Component } from "solid-js";
import ThreeScene from "~/components/ThreeScene";
import HUD from "~/components/HUD";

const App: Component = () => {
  return (
    <main class="fixed inset-0">
      <ThreeScene />
      <HUD />
    </main>
  );
};

export default App;

