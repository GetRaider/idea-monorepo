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

/** Keeps a card that got wider inside the grid's right edge. */
export function fitCardLeft(
  left: number,
  cardWidth: number,
  frameWidth: number,
) {
  return Math.max(0, Math.min(left, frameWidth - cardWidth - BESIDE_GAP));
}

const BESIDE_GAP = 8;

/**
 * Popover placement for a control inside a floating card: beside the card, on
 * the side with more room, so it never covers the card itself.
 */
export function besideCard(
  card: { left: number; right: number },
  trigger: { left: number; right: number },
  viewportWidth: number,
) {
  if (viewportWidth - card.right >= card.left) {
    return {
      side: "right" as const,
      align: "start" as const,
      sideOffset: card.right - trigger.right + BESIDE_GAP,
    };
  }
  return {
    side: "left" as const,
    align: "start" as const,
    sideOffset: trigger.left - card.left + BESIDE_GAP,
  };
}
