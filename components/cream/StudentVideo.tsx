"use client";

// One student testimonial video on /: the poster with the gold play button,
// and the native <video> (from /public/students) once it is pressed. Nothing
// is fetched before the press.

import { useState } from "react";

export default function StudentVideo({ src, poster, name }: { src: string; poster: string | null; name: string }) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return <video className="d-student-video" src={src} poster={poster ?? undefined} controls autoPlay playsInline />;
  }

  return (
    <button
      type="button"
      className="d-student-video d-student-poster"
      style={poster ? { backgroundImage: `url(${poster})` } : undefined}
      onClick={() => setPlaying(true)}
      aria-label={`Play ${name}'s video`}
    >
      <span className="d-student-play" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
    </button>
  );
}
