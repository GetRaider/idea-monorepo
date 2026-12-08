"use client";

import { useEffect, useRef } from "react";

import {
  ConfirmActions,
  ConfirmBody,
  ConfirmCancelBtn,
  ConfirmDangerBtn,
  Dialog,
  useDialogClose,
} from "./dialog";

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  maxWidth,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={onClose} showCloseButton maxWidth={maxWidth}>
      <ConfirmDialogBody
        description={description}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onConfirm={onConfirm}
      />
    </Dialog>
  );
}

function ConfirmDialogBody({
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
}: ConfirmDialogBodyProps) {
  const requestClose = useDialogClose();
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleConfirm = async () => {
    try {
      await onConfirm();
    } finally {
      if (mountedRef.current) requestClose();
    }
  };

  return (
    <>
      <ConfirmBody>{description}</ConfirmBody>
      <ConfirmActions>
        <ConfirmCancelBtn type="button" onClick={requestClose}>
          {cancelLabel}
        </ConfirmCancelBtn>
        <ConfirmDangerBtn type="button" onClick={handleConfirm}>
          {confirmLabel}
        </ConfirmDangerBtn>
      </ConfirmActions>
    </>
  );
}

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  maxWidth?: number;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

interface ConfirmDialogBodyProps {
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void>;
}
