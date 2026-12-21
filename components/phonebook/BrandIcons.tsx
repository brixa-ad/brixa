/** The networks' and the chats' marks as simple line icons (Lucide has none of the brands). */
export type BrandKey = "viber" | "whatsapp" | "messenger" | "facebook" | "instagram" | "tiktok" | "linkedin";

/** Colours that read on both the light and the dark theme. */
const COLOR: Record<BrandKey, string | undefined> = {
  viber: "#8274f0",
  whatsapp: "#1fa855",
  messenger: "#1c86f7",
  facebook: "#1c86f7",
  instagram: "#e1306c",
  tiktok: undefined,
  linkedin: "#2f80d0",
};

const HANDSET = "M9.2 7.6c.5-.3 1 0 1.3.5l.6 1.1c.2.4.1.8-.2 1.1l-.4.4c.5 1 1.3 1.8 2.3 2.3l.4-.4c.3-.3.7-.4 1.1-.2l1.1.6c.5.3.8.8.5 1.3-.5.9-1.4 1.3-2.4 1-2.8-.8-4.8-2.8-5.4-5.4-.2-1 .2-1.8 1.1-2.3z";

const SHAPE: Record<BrandKey, React.ReactNode> = {
  viber: (
    <>
      <path d="M12 2.8c5.8 0 8.6 2.2 8.6 8.2s-2.8 8.1-8.6 8.1c-.6 0-1.200 0-1.700-.1L7.400 21.600v-3.200C4.500 17.400 3.400 15 3.400 11c0-6 2.800-8.200 8.600-8.200z" />
      <path d={HANDSET} fill="currentColor" stroke="none" />
    </>
  ),
  whatsapp: (
    <>
      <path d="m3 21 1.700-4.100a9 9 0 1 1 3.300 3z" />
      <path d={HANDSET} fill="currentColor" stroke="none" />
    </>
  ),
  messenger: (
    <>
      <path d="M12 2.800c5.400 0 9.200 3.800 9.200 8.700s-3.800 8.700-9.200 8.700c-1 0-1.900-.1-2.800-.4L6.200 21.200v-2.800c-2.100-1.500-3.400-4-3.400-6.900 0-4.900 3.800-8.700 9.200-8.700z" />
      <path d="m7.200 13.600 3.200-3.400 2.500 2 3.600-2.600" />
    </>
  ),
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.500 6.500h.01" />
    </>
  ),
  tiktok: <path d="M13.500 3v12.700a3.800 3.800 0 1 1-3.800-3.800M13.500 3c.3 3 2.200 4.900 5.300 5.200" />,
  linkedin: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
};

export function BrandIcon({ brand, className = "size-4", plain = false }: { brand: BrandKey; className?: string; plain?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      style={plain ? undefined : { color: COLOR[brand] }}
      aria-hidden
    >
      {SHAPE[brand]}
    </svg>
  );
}
