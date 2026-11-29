import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import { HOME, type StudentCard, type TeamMember } from "@/data/home";
import StudentVideo from "./StudentVideo";

// The blocks / and /confirmed both print, from data/home.ts, so the two pages
// cannot drift: the mentor block, the team grid, the student cards and the
// FAQ list. Each page writes its own section wrapper, label and number around
// them. Server components (the mentor photo is checked on disk).

export function Arrow() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  );
}

export const filled = (items: (string | null)[]): string[] => items.filter((i): i is string => i !== null);

/** The student cards that are complete: quote, name, started, now AND video. */
export const completeStudentCards = (): StudentCard[] =>
  HOME.students.cards.filter(
    (c) => c.quote !== null && c.name !== null && c.started !== null && c.now !== null && c.video !== null
  );

/** The team members that render: name AND photo. */
export const shownTeamMembers = (): TeamMember[] =>
  HOME.team.members.filter((m) => m.name !== null && m.photo !== null);

/** The FAQ items that have an answer, each as the text the page prints. */
export const answeredFaq = (): { q: string; a: string }[] =>
  HOME.faq.items
    .filter((i) => i.a !== null)
    .map((i) => ({ q: i.q, a: i.lead ? `${i.lead} ${i.a}` : i.a! }));

/** Photo + quote block beside the story, the bold line and the signature. */
export function MentorBlock() {
  const { mentor } = HOME;
  // The photo slot stays empty until the file is actually in /public.
  const hasPhoto = existsSync(join(process.cwd(), "public", mentor.photo));
  return (
    <div className="d-mentor">
      <div className="d-mentor-aside">
        {hasPhoto ? (
          <Image src={mentor.photo} alt={mentor.photoAlt} width={mentor.photoWidth} height={mentor.photoHeight} sizes="(min-width: 1024px) 420px, (min-width: 768px) 40vw, (min-width: 640px) 420px, calc(100vw - 48px)" />
        ) : null}
        <figure className="d-quote">
          <blockquote>{mentor.quote}</blockquote>
          <figcaption>{mentor.quoteBy}</figcaption>
        </figure>
      </div>
      <div className="d-mentor-story">
        <h2 className="d-h2">
          {`${mentor.heading} `}
          <em>{mentor.headingEm}</em>
        </h2>
        {mentor.paragraphs?.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {mentor.strong ? (
          <p>
            <strong>{mentor.strong}</strong>
          </p>
        ) : null}
        <p className="d-signature">
          <b>{mentor.name}</b>
          <span>{mentor.role}</span>
        </p>
      </div>
    </div>
  );
}

export function TeamGrid({ members }: { members: TeamMember[] }) {
  return (
    <ul className="d-cards d-cards--4 d-team">
      {members.map((m) => (
        <li key={m.role + m.name} className="d-card">
          <Image src={m.photo!} alt={m.name!} width={440} height={517} sizes="(min-width: 768px) 260px, 45vw" />
          <h3>{m.name}</h3>
          <p className="d-team-role">{m.role}</p>
          {m.bio ? <p>{m.bio}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/** The cards and the disclaimer under them. */
export function StudentCards({ cards }: { cards: StudentCard[] }) {
  return (
    <>
      <ul className="d-cards d-cards--3 d-students">
        {cards.map((c) => (
          <li key={c.name} className="d-card d-student">
            <StudentVideo src={c.video!} poster={c.poster} name={c.name!} />
            <blockquote>{c.quote}</blockquote>
            <p className="d-student-who">
              <b>{c.name}</b>
              {` · Started: ${c.started} `}
              <Arrow />
              {` Now: ${c.now}`}
            </p>
          </li>
        ))}
      </ul>
      <p data-disclaimer="" className="d-fine">
        {HOME.students.disclaimer}
      </p>
    </>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <dl className="d-faq">
      {items.map((item) => (
        <div key={item.q}>
          <dt>{item.q}</dt>
          <dd>{item.a}</dd>
        </div>
      ))}
    </dl>
  );
}
