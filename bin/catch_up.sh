#!/bin/bash
# Bring meetings that finished transcribing after the last rebuild into the
# derived layers. Same order refresh.sh documents, for the same reasons.
# A NEW file rather than an edit to a running one: bash reads a script by byte
# offset, so editing one mid-run skips or repeats whatever the edit shifted.
set -euo pipefail
cd "$(dirname "$0")/.."
source bin/_env.sh

# Attach each new recording to its meeting FIRST. Only land_agenda sets
# videos.meeting_id, and it ran only in the portal sweep: a recording
# catalogued after that sweep folded in fully - transcribed, named, indexed -
# and was on no meeting page at all (8 of them, 2026-12-11). The roster then
# follows, because speaker_id draws its per-meeting candidates from it, and a
# recording with no meeting has no candidates.
echo "=== land meetings ==="; date "+    started %H:%M:%S"
$PY bin/land_agenda.py --no-spans

echo; echo "=== roster ==="; date "+    started %H:%M:%S"
$PY bin/roster.py --write
$PY bin/roster.py --write --body "Planning Commission"

echo; echo "=== speaker_id ==="; date "+    started %H:%M:%S"
$PY bin/speaker_id.py --write

echo; echo "=== name_speakers ==="; date "+    started %H:%M:%S"
$PY bin/name_speakers.py --write --limit 150

# Before anything reads a name. Turns the evidence speaker_id and
# name_speakers just wrote into the resolved speaker that redact's context,
# every page and the index all read. rebuild.sh always had it; this did not.
echo; echo "=== speaker_claims ==="; date "+    started %H:%M:%S"
$PY bin/speaker_claims.py --backfill --extract --link --resolve

# A home address said out loud is published the moment the fold finishes.
# redact.py was in no chain at all, so 34 residences shipped in the clear on
# 25 August. It PROPOSES only - a person accepts, which is redact.py's rule.
# Before segmentation, so a fold that fails later still leaves them queued.
echo; echo "=== redact --propose ==="; date "+    started %H:%M:%S"
$PY bin/redact.py --propose --write

# The same, across the seam between two lines: an address a pause split in
# two is in neither line and whole again in the passage (STATE.md gotcha 103).
echo; echo "=== redact --seams ==="; date "+    started %H:%M:%S"
$PY bin/redact.py --seams --write

echo; echo "=== segment (incremental) ==="; date "+    started %H:%M:%S"
$PY bin/segment.py --write --jobs 12

# redo: boundaries are rebuilt wholesale, and ON CONFLICT (video_id, start_idx)
# will not collide with one that moved.
echo; echo "=== rebuild spans ==="; date "+    started %H:%M:%S"
$PY -c "
import db, land_agenda
con = db.connect(autocommit=False)
print('spans ... %d bound, %d transcript-only, %d unmatched'
      % land_agenda.bind_spans(con, redo=True))
"

echo; echo "=== index_passages ==="; date "+    started %H:%M:%S"
$PY bin/index_passages.py

# subjects --rollup: the front page reads `subject_year` rather than computing
# it, because the live join costs 163 seconds, and only this stage writes it.
# Unconditional because 12 seconds against hour-long stages is not worth
# remembering, and it is one transaction, so readers never see a gap.
echo; echo "=== subjects --rollup ==="; date "+    started %H:%M:%S"
$PY bin/subjects.py --rollup

echo; echo "=== audit ==="; date "+    started %H:%M:%S"
$PY bin/audit.py || true

echo; echo "=== eval_agent ==="; date "+    started %H:%M:%S"
$PY bin/eval_agent.py --agent || true

echo; echo "=== CATCH UP DONE ==="; date
