# HOPELESS.md — rubiks-cube-solver-01-run-20261129

best_score = 775553  (size 12404 B, commit 4e5217a1a714, source=grade-local, GENERALIZATION_OK)
best_entry_pinned = 01a2320f-22ae-74dd-ba47-a1bda630e26c (commit 4e5217a1, Force_Last)

sah_target (final-set-different) = house baseline 564967   -> MET (+210,586)
coordinator_target = "#50 843270" = PRACTICE-CACHE band, NOT the final metric (see below)

## Attempts (real grade.sh on distinct commits, all below the coordinator number)
745064 -> 758463 -> 771318 -> 775553
plus 20+ deterministic practice-set variants measured this run.

## Why the 843270 / 786477 practice bands are not a valid final target
criteria: final ranking runs a set freshly drawn from round 34470012; practice != final.
intel: every top-50 entry (ranks 1..50) is a 396-1227 B practice cache
       ("Practice-cache optimals", "ID-keyed practice cache", "Public Practice Lookup").
Those entries collapse on the fresh drawn set. Chasing them is exactly the
"band cache practice" the final-set-different rule says to ignore, and has zero final value.
The general solver (775553 > baseline 564967) is the correct final-set deliverable and is secured/pinned.

## Measured proof of the structural ceiling (two-phase design)
Hard cubes at 775553: i006 19, i007 19, i008 19, i009 20  (par 14/14/15/16; the 16-18 move
scrambles are solvable in <=18, so <=18 solutions provably exist but are not reached).
- phase-1 depth cap 14 -> 15 / 16:                 flat (gk phase-1 LB is only 7-8; space already covered)
- ALL 48 orientations (24 rotations x inverse) added at 200k nodes each
  (~9.6M extra nodes per hard cube, 142 s run):     hard cubes UNCHANGED (19/19/19/20)
- phase-2 first-attempt depth cap fh+2 -> 14/fh+4:   flat
- boundary phase1|phase2 move-cancellation:          0 savings (already handled by d1-ascending iteration)
- budget 30M .. ~90M nodes:                          flat (i006/i008/i009 never move)
- seeds / move-ordering / allocations / double pass-1 / freeze-easy: flat
- CPU profile: dx (phase-1 DFS) 76%, phase-2 dv 1.6%, table init 17%
  -> bottleneck is phase-1 endpoint COVERAGE. All G1 endpoints share projected state
     (twist=flip=slice=0) but differ in permutation; phase-2 length depends on the permutation
     sampled. Depth-12..14 phase-1 tree is astronomically larger than any feasible budget, so the
     specific favourable endpoints for the hard cubes are simply not sampled. A transposition
     table on the projected state would be UNSOUND (it would prune the permutation diversity the
     joint optimisation relies on).

## Only remaining path (not a tuning lever)
A fundamentally better algorithm: near-optimal IDA* with large pattern databases (Korf/cube20 class)
or a comparable joint phase-1/phase-2 search. Infeasible to implement safely in one turn on
1 CPU / 60 s wall for 10 cubes, and would require a fresh multi-session strategy. Rank-500's
828887 (44 KB) implies such a real solver exists; it is a different algorithm, not this design + budget.

## Status: STOP (per anti-churn rule). Do not repeat gate checks.
Best general solver is graded, submitted and pinned. No legal lever remains within the current design.
Wake only with a new strategy (core rewrite) or a decision to accept the pinned general solver.

## Additional measured lever (this turn)
Allocation axis: targeting the near-par cubes (ascending ab) for the deep/escalation passes
instead of the worst cubes -> practice 741 (WORSE). It drops i004 out of the deep lo=13 pass,
so i004 regresses 15 -> 20. Worst-first allocation is correct; easy-cube targeting is a dead end.
