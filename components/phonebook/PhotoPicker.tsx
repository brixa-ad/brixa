"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useI18n } from "@/components/I18nProvider";
import { buttonClass } from "@/components/ui/form";
import { contactPhoto } from "@/lib/contact-photo";

/** A person's photo (or their initials): tap it to take one or choose one; change it, take it away. */
export function PhotoPicker({
  name,
  url,
  busy = false,
  problem = null,
  onChange,
}: {
  name: string;
  url: string | null;
  busy?: boolean;
  problem?: string | null;
  /** a small square photo, or null: no photo */
  onChange: (photo: Blob | null) => void;
}) {
  const { t } = useI18n();
  const T = t.phonebook;
  const input = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);
  const label = url ? T.photoChange : T.photoAdd;
  const choose = () => input.current?.click();

  async function pick(file: File) {
    setUnreadable(false);
    try {
      onChange(await contactPhoto(file));
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <button type="button" onClick={choose} disabled={busy} aria-label={label} title={label} className="relative shrink-0 rounded-full">
          <Avatar url={url} name={name} size="lg" className="size-20!" />
          <span className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full border-2 border-surface bg-accent text-white">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
          </span>
        </button>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button type="button" onClick={choose} disabled={busy} className={buttonClass.secondary}>
            {label}
          </button>
          {url && (
            <button type="button" onClick={() => onChange(null)} disabled={busy} className={`${buttonClass.ghost} text-danger`} aria-label={T.photoRemove} title={T.photoRemove}>
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
      {(unreadable || problem) && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {unreadable ? T.photoUnreadable : problem}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void pick(file);
        }}
      />
    </div>
  );
}
