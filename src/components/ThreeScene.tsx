import { onCleanup, onMount, type Component, createSignal, Show } from "solid-js";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import Stats from "three/examples/jsm/libs/stats.module.js";

type ShapeType = "box" | "sphere" | "cylinder";

const ThreeScene: Component = () => {
  let container!: HTMLDivElement;
  // Builder UI state
  const [buildMode, setBuildMode] = createSignal(false);
  const [shapeType, setShapeType] = createSignal<ShapeType>("box");
  const [colorHex, setColorHex] = createSignal("#a3e635");
  const [boxW, setBoxW] = createSignal(2);
  const [boxH, setBoxH] = createSignal(2);
  const [boxD, setBoxD] = createSignal(2);
  const [sphereR, setSphereR] = createSignal(1);
  const [cylR, setCylR] = createSignal(1);
  const [cylH, setCylH] = createSignal(2);
  const [selectedInfo, setSelectedInfo] = createSignal<{ mesh: THREE.Mesh; type: ShapeType } | null>(null);

  onMount(() => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // sky

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    camera.position.set(6, 4, 8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const stats = new Stats();
    stats.showPanel(0);
    stats.dom.style.position = "fixed";
    stats.dom.style.top = "8px";
    stats.dom.style.right = "8px";
    stats.dom.style.zIndex = "1000";
    stats.dom.style.opacity = "0.9";
    container.appendChild(stats.dom);

    const hemi = new THREE.HemisphereLight(0x87ceeb, 0x2e2e2e, 0.6);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(8, 12, 8);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(1000, 200, 0xffffff, 0xffffff);
    (grid.material as THREE.LineBasicMaterial).opacity = 0.15;
    (grid.material as THREE.LineBasicMaterial).transparent = true;
    scene.add(grid);

    const gridStep = 1000 / 200; // match GridHelper
    const snap = (v: number) => Math.round(v / gridStep) * gridStep;

    const radius = 1;
    const geometry = new THREE.SphereGeometry(radius, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.4,
      metalness: 0.2,
    });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(0, radius, 0);
    sphere.castShadow = true;
    scene.add(sphere);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.copy(sphere.position);
    orbit.update();

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // y=0
    const planeHit = new THREE.Vector3();
    const dragOffset = new THREE.Vector2();
    let dragging = false;
    const placedMeshes: THREE.Mesh[] = [];

    const buildCreateMesh = (t: ShapeType): THREE.Mesh => {
      let geo: THREE.BufferGeometry;
      if (t === "box") {
        geo = new THREE.BoxGeometry(boxW(), boxH(), boxD());
      } else if (t === "sphere") {
        geo = new THREE.SphereGeometry(sphereR(), 32, 24);
      } else {
        geo = new THREE.CylinderGeometry(cylR(), cylR(), cylH(), 24);
      }
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex()), roughness: 0.8, metalness: 0.1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.userData.shape = {
        type: t,
        box: { w: boxW(), h: boxH(), d: boxD() },
        sphere: { r: sphereR() },
        cylinder: { r: cylR(), h: cylH() },
        color: colorHex(),
      };
      return mesh;
    };

    const updateSelectedGeometryFromUI = () => {
      const sel = selectedInfo();
      if (!sel) return;
      const mesh = sel.mesh;
      const old = mesh.geometry;
      let newGeo: THREE.BufferGeometry | null = null;
      if (sel.type === "box") {
        newGeo = new THREE.BoxGeometry(boxW(), boxH(), boxD());
        mesh.position.y = boxH() / 2;
        mesh.userData.shape.box = { w: boxW(), h: boxH(), d: boxD() };
      } else if (sel.type === "sphere") {
        newGeo = new THREE.SphereGeometry(sphereR(), 32, 24);
        mesh.position.y = sphereR();
        mesh.userData.shape.sphere = { r: sphereR() };
      } else if (sel.type === "cylinder") {
        newGeo = new THREE.CylinderGeometry(cylR(), cylR(), cylH(), 24);
        mesh.position.y = cylH() / 2;
        mesh.userData.shape.cylinder = { r: cylR(), h: cylH() };
      }
      if (newGeo) {
        mesh.geometry = newGeo;
        old.dispose();
      }
      const m = mesh.material as THREE.MeshStandardMaterial;
      m.color = new THREE.Color(colorHex());
      mesh.userData.shape.color = colorHex();
    };

    // WASD keyboard movement (camera-relative on XZ plane)
    const keys = { w: false, a: false, s: false, d: false };
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/i.test(tag)) return;
      switch (e.key.toLowerCase()) {
        case "w":
          keys.w = true;
          e.preventDefault();
          break;
        case "a":
          keys.a = true;
          e.preventDefault();
          break;
        case "s":
          keys.s = true;
          e.preventDefault();
          break;
        case "d":
          keys.d = true;
          e.preventDefault();
          break;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case "w":
          keys.w = false;
          break;
        case "a":
          keys.a = false;
          break;
        case "s":
          keys.s = false;
          break;
        case "d":
          keys.d = false;
          break;
      }
    };

    const toNDC = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      toNDC(e);
      raycaster.setFromCamera(ndc, camera);
      if (buildMode()) {
        const shapeHits = raycaster.intersectObjects(placedMeshes, false);
        if (shapeHits.length > 0) {
          const mesh = shapeHits[0].object as THREE.Mesh;
          const t: ShapeType = mesh.userData.shape?.type ?? "box";
          setSelectedInfo({ mesh, type: t });
          const col = (mesh.material as THREE.MeshStandardMaterial).color.getHexString();
          setColorHex(`#${col}`);
          if (t === "box") {
            const b = mesh.userData.shape.box; setBoxW(b.w); setBoxH(b.h); setBoxD(b.d);
          } else if (t === "sphere") {
            const s = mesh.userData.shape.sphere; setSphereR(s.r);
          } else {
            const c = mesh.userData.shape.cylinder; setCylR(c.r); setCylH(c.h);
          }
          return;
        }
        if (raycaster.ray.intersectPlane(plane, planeHit)) {
          const x = snap(planeHit.x);
          const z = snap(planeHit.z);
          const t = shapeType();
          const mesh = buildCreateMesh(t);
          if (t === "box") mesh.position.set(x, boxH() / 2, z);
          else if (t === "sphere") mesh.position.set(x, sphereR(), z);
          else mesh.position.set(x, cylH() / 2, z);
          scene.add(mesh);
          placedMeshes.push(mesh);
          setSelectedInfo({ mesh, type: t });
        }
        return;
      }
      const hits = raycaster.intersectObject(sphere, false);
      if (hits.length > 0) {
        orbit.enabled = false;
        dragging = true;
        raycaster.ray.intersectPlane(plane, planeHit);
        dragOffset.set(
          sphere.position.x - planeHit.x,
          sphere.position.z - planeHit.z,
        );
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || buildMode()) return;
      toNDC(e);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(plane, planeHit)) {
        const x = planeHit.x + dragOffset.x;
        const z = planeHit.z + dragOffset.y;
        sphere.position.set(x, radius, z);
        orbit.target.copy(sphere.position);
      }
    };

    const onPointerUp = () => {
      dragging = false;
      orbit.enabled = true;
    };

    renderer.domElement.style.touchAction = "none";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let rafId = 0;
    let last = performance.now();
    const moveSpeed = 6; // units/sec
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      // keyboard movement unless dragging
      if (!dragging) {
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        right.crossVectors(forward, up).normalize();
        dir.set(0, 0, 0);
        if (keys.w) dir.add(forward);
        if (keys.s) dir.addScaledVector(forward, -1);
        if (keys.d) dir.add(right);
        if (keys.a) dir.addScaledVector(right, -1);
        if (dir.lengthSq() > 0) {
          dir.normalize().multiplyScalar(moveSpeed * dt);
          sphere.position.x += dir.x;
          sphere.position.z += dir.z;
          sphere.position.y = radius;
          orbit.target.copy(sphere.position);
        }
      }
      stats.begin();
      orbit.update();
      renderer.render(scene, camera);
      stats.end();
      rafId = requestAnimationFrame(loop);
    };
    loop();

    onCleanup(() => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUp);
      orbit.dispose();
      geometry.dispose();
      material.dispose();
      floor.geometry.dispose();
      floorMat.dispose();
      renderer.dispose();
      scene.clear();
      container.removeChild(renderer.domElement);
      if (stats.dom.parentNode === container) container.removeChild(stats.dom);
    });
  });

  const onColorInput = (e: Event) => {
    const hex = (e.currentTarget as HTMLInputElement).value;
    setColorHex(hex);
    const sel = selectedInfo();
    if (sel) {
      (sel.mesh.material as THREE.MeshStandardMaterial).color.set(hex);
      sel.mesh.userData.shape.color = hex;
    }
  };

  const onDimsInput = () => {
    const sel = selectedInfo();
    if (sel) updateSelectedGeometryFromUI();
  };

  return (
    <div ref={(el) => (container = el)} class="w-full h-full relative">
      <div class="fixed left-4 top-4 z-[120] pointer-events-auto select-none">
        <div class="bg-black/50 text-white backdrop-blur rounded-lg border border-white/10 p-3 w-64 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm">Build mode</span>
            <button
              class="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500"
              onClick={() => setBuildMode(!buildMode())}
            >
              {buildMode() ? "On" : "Off"}
            </button>
          </div>

          <Show when={buildMode()}>
            <div class="space-y-2">
              <div class="text-xs opacity-80">Click floor to place; click a shape to edit</div>
              <div class="flex items-center gap-2">
                <label class="text-sm w-16">Shape</label>
                <select
                  class="bg-white/10 border border-white/20 rounded px-2 py-1 flex-1"
                  value={shapeType()}
                  onInput={(e) => setShapeType((e.currentTarget as HTMLSelectElement).value as ShapeType)}
                >
                  <option value="box">Box</option>
                  <option value="sphere">Sphere</option>
                  <option value="cylinder">Cylinder</option>
                </select>
              </div>
              <div class="flex items-center gap-2">
                <label class="text-sm w-16">Color</label>
                <input type="color" value={colorHex()} onInput={onColorInput} class="h-8 w-8 p-0 border-0 bg-transparent" />
              </div>

              <Show when={shapeType() === "box" || (selectedInfo() && selectedInfo()!.type === "box") }>
                <div class="grid grid-cols-3 gap-2">
                  <label class="text-xs col-span-1 self-center">W</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={boxW()} onInput={(e) => { setBoxW(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                  <label class="text-xs col-span-1 self-center">H</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={boxH()} onInput={(e) => { setBoxH(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                  <label class="text-xs col-span-1 self-center">D</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={boxD()} onInput={(e) => { setBoxD(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                </div>
              </Show>

              <Show when={shapeType() === "sphere" || (selectedInfo() && selectedInfo()!.type === "sphere") }>
                <div class="grid grid-cols-3 gap-2">
                  <label class="text-xs col-span-1 self-center">R</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={sphereR()} onInput={(e) => { setSphereR(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                </div>
              </Show>

              <Show when={shapeType() === "cylinder" || (selectedInfo() && selectedInfo()!.type === "cylinder") }>
                <div class="grid grid-cols-3 gap-2">
                  <label class="text-xs col-span-1 self-center">R</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={cylR()} onInput={(e) => { setCylR(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                  <label class="text-xs col-span-1 self-center">H</label>
                  <input type="number" step="0.5" class="col-span-2 bg-white/10 rounded px-2 py-1"
                    value={cylH()} onInput={(e) => { setCylH(parseFloat((e.currentTarget as HTMLInputElement).value || "0")); onDimsInput(); }} />
                </div>
              </Show>

              <Show when={selectedInfo()}>
                <button class="w-full mt-1 px-2 py-1 rounded bg-slate-600 hover:bg-slate-500" onClick={() => setSelectedInfo(null)}>Clear selection</button>
              </Show>
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
};

export default ThreeScene;
