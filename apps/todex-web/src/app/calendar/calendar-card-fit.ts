/**
 * Where a floating card goes once its content is measured: as tall as its
 * content, moved up when it would run past the grid's bottom. It only gets
 * shorter than its content (and scrolls) when the grid is shorter still.
 */
export function fitCard(
  position: { top: number; maxHeight: number },
  contentHeight: number,
  frameHeight: number,
) {
  const height = Math.min(contentHeight, frameHeight);
  const top = Math.max(0, Math.min(position.top, frameHeight - height));
  return { top, maxHeight: height };
}
