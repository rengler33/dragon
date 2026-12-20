/**
 * How many pixels to draw for each CSS pixel of the canvas.
 *
 * Drawing every pixel of a high-density screen is the largest single cost of
 * the game on a tablet, and most of it cannot be seen: edges are smoothed
 * anyway, and the picture is soft, distant scenery. So a large screen is drawn
 * at one and a half pixels to the CSS pixel and scaled up by the browser. A
 * phone is held closer, and has far fewer CSS pixels to fill, so it gets a
 * little more.
 *
 * @param width canvas width in CSS pixels
 * @param height canvas height in CSS pixels
 * @param device the screen's own pixels per CSS pixel
 */
export function pixelRatio(width: number, height: number, device: number): number {
  const wanted = Math.sqrt(PIXELS / Math.max(1, width * height));
  return Math.min(device, Math.max(LARGE_SCREEN, Math.min(SMALL_SCREEN, wanted)));
}

/** Pixels drawn on a screen between the two limits: an 11 inch iPad at 1.5. */
const PIXELS = 2_200_000;
const LARGE_SCREEN = 1.5;
const SMALL_SCREEN = 1.75;
