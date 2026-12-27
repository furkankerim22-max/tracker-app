# Fitness

A small personal tracker app for the phone. The data stays in a private Google Sheet; none of it is stored here, and neither is the link or the passcode.

- `index.html`, `app.css`, `js/`: the app
- `script/Code.gs`: goes inside the Google Sheet and links it to the app
- `sw.js`: keeps the app on the phone so it opens without a signal. Change `VERSION` there and in `js/ui.js` with every release
