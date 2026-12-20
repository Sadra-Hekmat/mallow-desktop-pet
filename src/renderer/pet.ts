import "pixi.js/unsafe-eval";
import { Application, Texture, Rectangle, Sprite, Graphics } from "pixi.js";
import atlasImage from "../../assets/atlases/master.png?inline";
import manifest from "../../assets/atlases/master.json";
import "./pet.css";

async function mountPet() {
  const root = document.getElementById("root")!;
  const app = new Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundAlpha: 0,
    antialias: false,
    preference: "webgl",
    resolution: window.devicePixelRatio,
    autoDensity: true,
    autoStart: false,
  });
  // Load a bundled data URL through Image instead of fetching a file URL
  // so the local-page content policy can keep connect-src disabled.
  const image = new Image();
  image.src = atlasImage;
  await image.decode();
  const atlas = Texture.from(image);
  atlas.source.scaleMode = "nearest";
  const frame = manifest.frames.find(
    (entry) => entry.id === "idle_stand_front",
  );
  if (!frame) throw new Error("Missing front pose");
  const texture = new Texture({
    source: atlas.source,
    frame: new Rectangle(frame.x, frame.y, manifest.cell, manifest.cell),
  });
  const pet = new Sprite(texture);
  pet.anchor.set(
    frame.pivot[0] / manifest.cell,
    frame.pivot[1] / manifest.cell,
  );
  const debug = new Graphics();
  app.stage.addChild(pet, debug);
  root.append(app.canvas);

  function draw() {
    const scale = Math.max(
      1,
      Math.min(
        3,
        Math.floor(
          Math.min(app.screen.width, app.screen.height) / manifest.cell,
        ),
      ),
    );
    const x = Math.floor((app.screen.width - manifest.cell * scale) / 2);
    const y = Math.floor((app.screen.height - manifest.cell * scale) / 2);
    const pivotX = x + frame!.pivot[0] * scale;
    const pivotY = y + frame!.pivot[1] * scale;
    pet.scale.set(scale);
    pet.position.set(pivotX, pivotY);
    debug.clear();
    if (root.classList.contains("outlined")) {
      debug
        .rect(x + 6 * scale, y + 10 * scale, 40 * scale, 49 * scale)
        .stroke({ color: 0xb85c58, width: 1 });
      debug
        .moveTo(pivotX - 6, pivotY)
        .lineTo(pivotX + 6, pivotY)
        .moveTo(pivotX, pivotY - 6)
        .lineTo(pivotX, pivotY + 6)
        .stroke({ color: 0x447242, width: 2 });
    }
    app.render();
  }
  new MutationObserver(draw).observe(root, {
    attributes: true,
    attributeFilter: ["class"],
  });
  window.addEventListener("resize", () => {
    app.renderer.resize(
      window.innerWidth,
      window.innerHeight,
      window.devicePixelRatio,
    );
    draw();
  });
  draw();
  app.canvas.dataset.pose = frame.id;
}
mountPet().catch((error) => {
  console.error("Could not draw the companion", error);
});
