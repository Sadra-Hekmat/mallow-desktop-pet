import "pixi.js/unsafe-eval";
import { Application } from "pixi.js";
import "./pet.css";

async function mountPet() {
  const app = new Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundAlpha: 0,
    antialias: false,
    preference: "webgl",
    autoStart: false,
  });
  document.getElementById("root")!.append(app.canvas);
  app.render();
}
void mountPet();
