import Image from "next/image";
import type { RoomMedia } from "@/data/home";

/**
 * The media strip in section 02 on /: photos and short clips from
 * /public/room, captions from data/home.ts. Native horizontal scroll with
 * scroll-snap (cream.css), no script and no library. The caller does not
 * render it while `media` is empty.
 */
export default function RoomCarousel({ media, swipeLabel }: { media: RoomMedia[]; swipeLabel: string }) {
  return (
    <div data-carousel="" className="d-carousel">
      <ul className="d-carousel-track" tabIndex={0} aria-label="Photos and clips from the room">
        {media.map((m) => (
          <li key={m.src}>
            <figure>
              {m.kind === "video" ? (
                <video src={m.src} poster={m.poster} controls playsInline preload="none" aria-label={m.alt} />
              ) : (
                <Image
                  src={m.src}
                  alt={m.alt}
                  width={m.width}
                  height={m.height}
                  sizes="(min-width: 768px) 420px, 82vw"
                  style={m.focusY === undefined ? undefined : { objectPosition: `center ${m.focusY}%` }}
                />
              )}
              <figcaption>{m.caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      {media.length > 1 ? (
        <p className="d-carousel-hint" aria-hidden="true">
          {swipeLabel}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12h16M14 6l6 6-6 6" />
          </svg>
        </p>
      ) : null}
    </div>
  );
}
