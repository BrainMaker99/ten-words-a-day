# Ten words a day

A small website that teaches ten English words a day, with Traditional Chinese meanings. Learners listen, read each word and sentence aloud, then take a short quiz.

- `index.html`, `app.js`, `words.js`: the app. Never rename set ids or words, because saved progress is stored under them.
- `src/sync.js`: optional progress sync, built into `sync.js` with `npm install && npm run build`.
- `config.js`: the public Firebase settings. `firestore.rules`: who may read and write.

Progress is kept in the browser. With Firebase set up, a linked device also sends it to a database that only the parent can read. No names or progress are kept in this repository.
