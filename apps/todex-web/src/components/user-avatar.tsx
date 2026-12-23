import type { CSSProperties } from "react";

/** The profile photo, or the first letter of the name. */
export function UserAvatar({ name, image, size }: UserAvatarProps) {
  return (
    <span
      aria-hidden
      className="grid size-[var(--avatar-size)] shrink-0 place-items-center overflow-hidden rounded-full bg-[#f0b9a5] text-[length:calc(var(--avatar-size)*0.42)] font-semibold leading-none text-[#080808]"
      style={{ "--avatar-size": `${size}px` } as CSSProperties}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data URL or a Google photo
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : (
        name.charAt(0).toUpperCase() || "T"
      )}
    </span>
  );
}

interface UserAvatarProps {
  name: string;
  image: string | null | undefined;
  size: number;
}
