import type { BrowserWindow } from "electron";
import {
  cellPoint,
  isOpaque,
  shapeRects,
  type HitMasks,
  type HitMode,
} from "../core/interaction/hit-regions.js";

type Point = { x: number; y: number };
type Window = Pick<
  BrowserWindow,
  "getBounds" | "setIgnoreMouseEvents" | "setShape" | "isDestroyed"
>;

export class NativeHitGate {
  private mask: string | undefined;
  private mode: HitMode = "none";
  private forward = false;
  private shaped = false;
  private shapeKey = "";
  private shapeFailed = false;
  private capturing = false;
  private watchdog: ReturnType<typeof setInterval> | undefined;
  private lastFrame = 0;

  constructor(
    private readonly win: Window,
    private readonly masks: HitMasks,
    private readonly enabled: () => boolean,
    private readonly getCursor: () => Point,
    private readonly platform = process.platform,
    private readonly shapeEnabled = () => true,
  ) {}

  update(frameId: string, mode: HitMode, forward: boolean): void {
    if (this.win.isDestroyed() || !this.enabled()) {
      this.release();
      return;
    }
    this.mask = Object.hasOwn(this.masks.masks, frameId)
      ? this.masks.masks[frameId]
      : undefined;
    this.lastFrame = Date.now();
    this.mode = mode;
    this.forward = forward;
    if (!this.mask || !/^[0-9a-f]{1024}$/i.test(this.mask)) {
      this.release();
      return;
    }
    if (
      mode === "body" &&
      this.platform === "win32" &&
      !this.shapeFailed &&
      this.shapeEnabled()
    ) {
      const bounds = this.win.getBounds();
      const key = `${frameId}:${bounds.width}:${bounds.height}`;
      try {
        if (key !== this.shapeKey) {
          const rects = shapeRects(this.mask, bounds);
          if (!rects.length) {
            this.release();
            return;
          }
          this.win.setShape(rects);
          this.shaped = true;
          this.shapeKey = key;
        }
        this.capturing = false;
        this.win.setIgnoreMouseEvents(false);
        this.startWatchdog();
        return;
      } catch {
        this.shapeFailed = true;
        this.ignore();
        this.restoreShape();
      }
    }
    if (this.shaped) {
      this.ignore();
      this.restoreShape();
    }
    if (mode === "body" && this.capturing) this.checkCursor();
    else this.ignore();
  }

  pointer(local: Point | null): void {
    if (this.win.isDestroyed() || !this.enabled()) {
      this.release();
      return;
    }
    if (this.shaped) return;
    if (
      this.mode !== "body" ||
      !isOpaque(this.mask, local && cellPoint(local, this.win.getBounds()))
    ) {
      this.ignore();
      return;
    }
    if (Date.now() - this.lastFrame > 2000) {
      this.release();
      return;
    }
    if (!this.capturing) {
      this.win.setIgnoreMouseEvents(false);
      this.capturing = true;
      this.startWatchdog();
    }
  }

  release(): void {
    this.mode = "none";
    this.mask = undefined;
    this.forward = false;
    this.ignore();
    this.restoreShape();
  }

  private checkCursor(): void {
    if (
      this.win.isDestroyed() ||
      !this.enabled() ||
      Date.now() - this.lastFrame > 2000
    ) {
      this.release();
      return;
    }
    if (!this.capturing) return;
    try {
      const bounds = this.win.getBounds();
      const cursor = this.getCursor();
      if (
        !isOpaque(
          this.mask,
          cellPoint({ x: cursor.x - bounds.x, y: cursor.y - bounds.y }, bounds),
        )
      )
        this.ignore();
    } catch {
      this.release();
    }
  }

  private startWatchdog(): void {
    if (this.watchdog) return;
    this.watchdog = setInterval(() => this.checkCursor(), 50);
    this.watchdog.unref();
  }

  private stopWatchdog(): void {
    clearInterval(this.watchdog);
    this.watchdog = undefined;
    this.capturing = false;
  }

  private ignore(): void {
    this.stopWatchdog();
    if (!this.win.isDestroyed())
      this.win.setIgnoreMouseEvents(
        true,
        this.forward && this.enabled() ? { forward: true } : undefined,
      );
  }

  private restoreShape(): void {
    if (!this.shaped) return;
    this.shaped = false;
    this.shapeKey = "";
    if (!this.win.isDestroyed()) {
      try {
        this.win.setShape([]);
      } catch {
        this.shapeFailed = true;
      }
    }
  }
}
