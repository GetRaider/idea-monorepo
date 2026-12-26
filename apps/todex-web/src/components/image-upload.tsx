"use client";

import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@components/ui";
import { squareImageDataUrl } from "@lib/image-data-url";
import { toast } from "@lib/toast";

/** Uploads a small square picture, or takes the current one away. */
export function ImageUpload({ noun, hasImage, onSave }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const save = useMutation({
    mutationFn: async (file: File | null) =>
      onSave(file ? await squareImageDataUrl(file) : null),
    onSuccess: (_result, file) =>
      toast.success(`${noun} ${file ? "saved" : "removed"}`),
    onError: (error) => toast.error(error.message),
  });

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        aria-label={noun}
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) save.mutate(file);
        }}
      />
      {hasImage ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={save.isPending}
          onClick={() => save.mutate(null)}
        >
          Remove
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        loading={save.isPending}
        onClick={() => inputRef.current?.click()}
      >
        Upload
      </Button>
    </>
  );
}

interface ImageUploadProps {
  /** "Photo" or "Logo". */
  noun: string;
  hasImage: boolean;
  onSave: (image: string | null) => Promise<unknown>;
}
