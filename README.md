# Timetable Quest

Five fictional scheduling puzzles and an evolving black cat. The finale is unlocked after server-validated completion of all five levels.

## Hosting

- GitHub Pages serves index.html and puzzles.js.
- Supabase Edge Function `timetable-quest` verifies each private link and validates solutions.
- `public.timetable_quest_progress` stores only a SHA-256 access hash, completed level and last update timestamp. Anonymous/authenticated roles have no direct table access; the function uses a server-only service role credential.
- The private gift link contains a 64-character random access token in the URL fragment. It is not committed to this repository. On a supported browser it is retained locally so the same device can resume.
- The prior Secret Santa app is preserved on branch `archive-secret-santa-2026`. Its Google Sheet and Apps Script deployment were not changed.

No real names, rooms, institutional data, accounts, analytics, timers or leaderboards. All game data is fictional. The link is a bearer credential; share it privately.
