"use client";

import { useRef } from "react";

/**
 * For menu items that open a dialog: a closing menu still takes the focus, so the
 * dialog opens once the menu is gone.
 */
export function useAfterMenuClose() {
  const actionRef = useRef<(() => void) | null>(null);

  return {
    /** Wraps an item's `onSelect`. */
    afterClose: (action: () => void) => () => {
      actionRef.current = action;
    },
    /** Goes on the menu content. */
    onCloseAutoFocus: (event: Event) => {
      const action = actionRef.current;
      if (!action) return;
      actionRef.current = null;
      event.preventDefault();
      action();
    },
  };
}
