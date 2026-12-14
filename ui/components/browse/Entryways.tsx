import Link from "next/link";

import { OutcomeBadge } from "@/components/OutcomeBadge";
import { SpeakerChip } from "@/components/SpeakerChip";
import { clock, duration, meetingDate, shortBody, shortTitle } from "@/lib/format";
import type { DecidedDay, Divided, Highlights } from "@/lib/types";
import s from "./Entryways.module.css";

/**
 * curated entry points, so arriving does not require already having a
 * question. A search box alone assumes the reader knows what to ask, and most
 * of them do not; the design notes found Councilmatic's "Divided Votes" to be the
 * strongest story surface in any of the archives reviewed.
*/
export function Entryways({ h }: { h: Highlights }) {
  return (
    <>
      <DividedSection d={h.divided} />
      <MoreWays h={h} />
    </>
  );
}

/** The two that are assembled from counts. Apart from the disagreements so
 *  the page can open on those and keep these for a reader who scrolls. */
export function MoreWays({ h }: { h: Highlights }) {
  return (
    <>
      <section className={s.wrap} aria-label="More ways in">
        <div className={s.card}>
          <header className={s.head}>
            <h2 className={s.title}>Cases the board continued again and again</h2>
            <p className={s.why}>
              Projects the board put off three or more times. One rezoning came back
              twelve times in ten months.
            </p>
          </header>
          <ul className={s.list}>
            {h.continued.map((c) => (
              <li key={c.case_id}>
                <Link href={`/case/${encodeURIComponent(c.case_id)}`} className={s.row}>
                  <span className={s.caseId}>{c.case_id}</span>
                  <span className={s.what}>{shortTitle(c.title, 58)}</span>
                  <span className={s.tally} title={`${c.appearances} appearances in total`}>
                    {c.continuances}&times; continued
                  </span>
                </Link>
              </li>
            ))}
            {!h.continued.length ? <li className={s.none}>Nothing found.</li> : null}
          </ul>
        </div>

        <DecidedCard days={h.decided} />
      </section>
    </>
  );
}

/* ------------------------------------------------------------ disagreement */

/**
 * The two sources, side by side and never blurred. The lanes are
 * headed the way every other surface heads them - "What the minutes recorded"
 * against "What was said" - because a reader who learns the pair on an item
 * page should not have to learn it again here. Each lane is blind where the
 * other sees: the minutes name dissent formally but are
 * published weeks late, and a debate that produced no motion leaves no
 * outcome to name at all. Reading only the minutes is how the August 2026
 * argument over licence-plate cameras came to be missing from this page.
 */
export function DividedSection({ d, fill }: { d: Divided; /** Take the height it is given. */ fill?: boolean }) {
  const lead = d.lead ?? [];
  const empty = !lead.length && !d.record.length && !d.room.length;
  return (
    <section className={`${s.divided} ${fill ? s.fill : ""}`} aria-labelledby="divided-head">
      <header className={s.dividedHead}>
        <h2 id="divided-head" className={s.dividedTitle}>
          Where the board disagreed
        </h2>
        {/* The third sentence explained why there are two lanes. The two lane
            headings say it where a reader is actually looking. */}
        <p className={s.why}>
          Almost everything passes without an argument. These are the times it did not.
        </p>
      </header>

      {/* Ahead of both lanes, because for the latest meeting there are no
          minutes yet and the recording is the only place the vote exists. */}
      {lead.length ? (
        <div className={s.lead}>
          <h3 className={s.laneHead}>
            <span className={s.laneWhat}>
              Newest split {lead.length > 1 ? "votes" : "vote"}
            </span>
            <span className={`${s.laneWhy} ${s.inferred}`}>
              from the recording; the minutes are not published yet
            </span>
          </h3>
          <ul className={s.leadList}>
            {lead.map((r) => (
              <li key={r.id}>
                <Link href={`/item/${r.id}`} className={s.leadRow}>
                  <span className={s.dTop}>
                    <span className={s.when}>{meetingDate(r.date, "short")}</span>
                    {r.tally ? (
                      <span className={s.kindVote}>
                        {r.tally.passed ? "passed" : "failed"} {r.tally.ayes} to {r.tally.nays}
                      </span>
                    ) : null}
                  </span>
                  <span className={s.leadTitle}>
                    {shortTitle(r.title, 96) || "(no title published)"}
                  </span>
                  {r.money ? (
                    <span className={s.quote}>
                      <q>{r.money.quote}</q>
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {empty ? (
        <p className={s.none}>Nothing found.</p>
      ) : (
        <div className={s.lanes}>
          <div className={s.lane}>
            <h3 className={s.laneHead}>
              <span className={s.laneWhat}>What the minutes recorded</span>
              <span className={s.laneWhy}>the published record, posted weeks later</span>
            </h3>
            <ul className={s.list}>
              {d.record.map((r) => (
                <li key={r.id}>
                  <Link href={`/item/${r.id}`} className={s.dRow}>
                    <span className={s.dTop}>
                      <span className={s.when}>{meetingDate(r.date, "short")}</span>
                      {r.code ? <span className={s.code}>{r.code}</span> : null}
                      <OutcomeBadge outcome={r.outcome} size="sm" />
                    </span>
                    <span className={s.dTitle}>
                      {shortTitle(r.title, 96) || "(no title published)"}
                    </span>
                    <span className={s.dWhy}>
                      {r.dissent.length ? (
                        <>
                          <b className={s.nay}>{list(r.dissent)}</b> voted nay
                        </>
                      ) : (
                        "the minutes call this a divided vote"
                      )}
                      {r.items > 1 ? ` · one motion carrying ${r.items} items` : ""}
                    </span>
                  </Link>
                </li>
              ))}
              {!d.record.length ? <li className={s.none}>Nothing found.</li> : null}
            </ul>
          </div>

          <div className={s.lane}>
            <h3 className={s.laneHead}>
              <span className={s.laneWhat}>What was said</span>
              {/* the transcript is machine-made and this lane is a
                  reading of it, so it says so where the claim is made rather
                  than in a footnote nobody reaches. */}
              <span className={`${s.laneWhy} ${s.inferred}`}>
                from the recording, typed up by a computer
              </span>
            </h3>
            <ul className={s.list}>
              {d.room.map((r) => (
                <li key={r.id}>
                  <Link href={`/item/${r.id}`} className={s.dRow}>
                    <span className={s.dTop}>
                      <span className={s.when}>{meetingDate(r.date, "short")}</span>
                      {r.code ? <span className={s.code}>{r.code}</span> : null}
                      <span className={r.kind === "vote" ? s.kindVote : s.kindObj}>
                        {r.kind === "vote" ? "split vote" : "objected"}
                      </span>
                    </span>
                    <span className={s.dTitle}>
                      {shortTitle(r.title, 96) || "(no title published)"}
                    </span>
                    <span className={s.quote}>
                      {/* A named member, against a split vote or an objection.
                          Drawn with the certainty behind the name, because
                          this is the claim a person is least willing to have
                          wrong about them. */}
                      <span className={s.who}>
                        <SpeakerChip who={r.who} size="sm" />
                      </span>
                      <q>{r.quote}</q>
                    </span>
                    <span className={s.dWhy}>{clock(r.seconds)} into the recording</span>
                  </Link>
                </li>
              ))}
              {!d.room.length ? <li className={s.none}>Nothing found.</li> : null}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

/* --------------------------------------------------------- what was decided */

/**
 * The meeting-day is the unit, not the item. 113 things were decided on 14
 * July 2026; listing eight of them showed an arbitrary sample, chosen by
 * sequence number, under a heading that implied a summary - and eight rows
 * repeating one date and one body said nothing eight times.
*/
function DecidedCard({ days }: { days: DecidedDay[] }) {
  const peak = Math.max(1, ...days.map((d) => d.decided));
  return (
    <div className={s.card}>
      <header className={s.head}>
        <h2 className={s.title}>What the board has been deciding</h2>
        <p className={s.why}>
          What the board settled at each meeting, newest first. The bar shows how much.
          Most of it passes in a single vote, with no discussion.
        </p>
      </header>
      <ul className={s.list}>
        {days.map((d) => (
          <li key={d.meeting_id}>
            <Link href={`/meeting/${d.meeting_id}`} className={s.dayRow}>
              <span className={s.dTop}>
                <span className={s.when}>{meetingDate(d.date, "short")}</span>
                <span className={s.bodyTag}>{shortBody(d.body)}</span>
                <span className={s.dayN}>
                  {d.decided.toLocaleString()} decided
                  {d.heard ? <span className={s.dayHeard}>{d.heard} heard</span> : null}
                </span>
              </span>

              <span
                aria-hidden
                className={s.bar}
                style={{ "--of-peak": (d.decided / peak).toFixed(3) } as React.CSSProperties}
              >
                {seg(s.segOk, d.passed, d.decided)}
                {seg(s.segWait, d.continued, d.decided)}
                {seg(s.segNo, d.refused + d.withdrawn, d.decided)}
              </span>

              <span className={s.dWhy}>
                {parts(d).join(" · ")}
                {d.seconds ? ` · ${duration(d.seconds)} recorded` : ""}
              </span>

              {d.notable.map((n) => (
                <span key={n.id} className={s.notable}>
                  <OutcomeBadge outcome={n.outcome} size="sm" />
                  {n.code ? <span className={s.code}>{n.code}</span> : null}
                  {shortTitle(n.title, 54) || "(no title published)"}
                </span>
              ))}
            </Link>
          </li>
        ))}
        {!days.length ? <li className={s.none}>Nothing found.</li> : null}
      </ul>
    </div>
  );
}

const seg = (cls: string, n: number, total: number) =>
  n > 0 ? (
    <span className={cls} style={{ "--share": (n / total).toFixed(4) } as React.CSSProperties} />
  ) : null;

/** Only the counts that are not zero — a row of zeroes is noise, not honesty. */
function parts(d: DecidedDay): string[] {
  const out: string[] = [];
  if (d.passed) out.push(`${d.passed} passed`);
  if (d.continued) out.push(`${d.continued} continued`);
  if (d.refused) out.push(`${d.refused} denied`);
  if (d.withdrawn) out.push(`${d.withdrawn} withdrawn`);
  if (d.divided) out.push(`${d.divided} on a divided vote`);
  return out;
}

/** "Oakley and Starkey", "Weightman, Yeager and Mariano". */
function list(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
