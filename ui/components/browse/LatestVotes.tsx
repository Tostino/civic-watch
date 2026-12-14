import Link from "next/link";

import { clock, duration, meetingDate } from "@/lib/format";
import type { LatestMeeting } from "@/lib/types";
import s from "./LatestVotes.module.css";

/**
 * What the newest meeting decided that was not unanimous, as the page's lead.
 *
 * The page used to have no place for news at all: the first version of this
 * was a tinted box inside the disagreements card, three levels down, under a
 * title in the county's own jargon with the sum in grey quote text. A split
 * vote on $9 million is the one thing on this page a resident would repeat to
 * a neighbour, so it is said first, at full width, figure before title.
 *
 * It is here only while the minutes are not: once the county publishes them
 * the vote is in the record and this band is gone.
 */
export function LatestVotes({ m }: { m: LatestMeeting }) {
  const n = m.votes.length;
  const day = meetingDate(m.date, "long").replace(/^\w+, /, "").replace(/, \d{4}$/, "");
  const board = m.body === "Board of County Commissioners" ? "the board" : `the ${m.body}`;
  return (
    <section className={s.band} aria-labelledby="latest-votes">
      <header className={s.head}>
        <p className={s.eyebrow}>From the latest meeting</p>
        <div className={s.headRow}>
          <h2 id="latest-votes" className={s.title}>
            {COUNT[n] ?? n} {n === 1 ? "vote" : "votes"} split {board} on {day}
          </h2>
          <Link href={`/meeting/${m.meeting_id}`} className={s.open}>
            {m.body}
            {m.seconds ? `, ${duration(m.seconds)} recorded` : ""} &rarr;
          </Link>
        </div>
      </header>

      <ul className={s.votes}>
        {m.votes.map((v) => (
          <li key={v.id} className={s.vote}>
            {v.amount ? <span className={s.figure}>{money(v.amount)}</span> : null}
            <Link href={`/item/${v.id}`} className={s.what}>
              {v.title || "(no title published)"}
            </Link>
            <span className={s.result}>
              <span className={s.pips} aria-hidden>
                {pips(v.tally.ayes, s.aye)}
                {pips(v.tally.nays, s.nay)}
              </span>
              <span className={s.tally}>
                {v.tally.passed ? "Passed" : "Failed"} {v.tally.ayes} to {v.tally.nays}
              </span>
              <Link
                href={`/meeting/${m.meeting_id}?v=${v.video_id}&t=${Math.floor(v.seconds)}`}
                className={s.watch}
              >
                Watch the vote at {clock(v.seconds)}
              </Link>
            </span>
          </li>
        ))}
      </ul>

      <p className={s.basis}>
        From the recording, typed up by a computer. The county has not published the minutes
        of this meeting yet.
      </p>
    </section>
  );
}

const COUNT: Record<number, string> = { 1: "One", 2: "Two", 3: "Three" };

const pips = (n: number, cls: string) =>
  Array.from({ length: n }, (_, i) => <span key={`${cls}${i}`} className={cls} />);

/** "$9 million", "$2.4 million", "$315,000": the way it would be said aloud. */
function money(n: number): string {
  const big = (v: number, word: string) =>
    `$${Number(v.toFixed(v < 10 ? 1 : 0)).toLocaleString("en-US")} ${word}`;
  if (n >= 1e9) return big(n / 1e9, "billion");
  if (n >= 1e6) return big(n / 1e6, "million");
  return `$${Math.round(n).toLocaleString("en-US")}`;
}
