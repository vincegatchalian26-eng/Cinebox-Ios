# Conventions

## Guards (added after a mistake repeated)
- Always run the QA pass on every change before calling it done: website `npx tsc --noEmit` and `npm run build:pages`, mobile `npx tsc --noEmit` and `npx expo export --platform web`, probe the changed `/api/cinebox/*` endpoints on the local dev server, and run the browser check (Home -> "Browse the gallery" -> "Just updated") at 390 and 1280 widths.
- Report a test, build or fix as passing only after running it in the same task; quote the command and its result, and write "Not verified:" otherwise.
- Fix overflow, clipped text, overlap and low contrast that the browser check reports before calling UI work done.
- Before calling UI work done, render it in the browser at 390px and 1280px and check overflow, clipped text, overlap and contrast.
- Before finishing, stop the servers and background commands you started; long-lived work goes in a job or the preview.
- Never report success while a current check fails; name the failing check in the final message.
