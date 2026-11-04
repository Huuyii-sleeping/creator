import { director, Director, game } from "cc";

export function captureGameView(): Promise<string | null> {
  return new Promise(resolve => {
    let finished = false;
    const finish = (image: string | null): void => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      director.off(Director.EVENT_AFTER_DRAW, capture);
      resolve(image);
    };
    const capture = (): void => {
      try {
        const source = game.canvas;
        if (!source || source.width < 1 || source.height < 1) {finish(null); return;}
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 768 / source.width, 576 / source.height);
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {finish(null); return;}
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL("image/jpeg", 0.78));
      } catch {
        finish(null);
      }
    };
    // WebGL's back buffer may be cleared between frames. Capture in the
    // actual draw-completion callback instead of after a DOM button click.
    const timeout = setTimeout(() => finish(null), 1500);
    director.once(Director.EVENT_AFTER_DRAW, capture);
  });
}
