# type.e

**Ready, set, type!** Race your friends or outrun your ghost.

[Play type.e](https://type-e-krsc.onrender.com/) with up to three friends or chase your last solo run around Fox Bay. Type the passage to drive, string together five clean words for a combo, and earn 50 extra metres for a perfect sentence. After the race, turn the keys you missed into a practice drill.

![Four fox drivers racing along the beach, with the track map and typing ribbon visible](docs/screenshots/race.jpg)

[Run locally](#run-locally) · [Play](#play) · [Results and practice](#results-and-practice) · [Architecture](#architecture) · [Room protocol](#room-protocol) · [Deployment](#deployment) · [Verification](#verification)

## Run locally

Use a recent Node.js release with npm and a modern browser. A physical keyboard works best on desktops, laptops and tablets. Enable WebGL for the 3D track.

```sh
git clone https://github.com/arpbiswas04-coder/type.e.git
cd type.e
npm start
```

Open [localhost:3000](http://localhost:3000) or the URL printed in the terminal. The server tries the next port if the default is occupied. Set `PORT` to choose a different starting port. Stop the server with Ctrl+C.

The app runs directly from source. The server uses Node's built-in modules and the browser loads plain JavaScript, so there is no dependency installation or compilation step for local play. Use the Node server for room support and short page URLs.

## Play

Choose a driver name on your first visit. It appears on your number plate and in the room standings. Names can be 1–12 characters, must start with a letter or number and can include spaces, underscores and hyphens. Use the profile control to change yours.

| First visit | Race setup |
| --- | --- |
| ![Fox welcome and driver name field](docs/screenshots/welcome.jpg) | ![Home screen with race options](docs/screenshots/home.jpg) |

1. Select **Solo + ghost** to race computer drivers and replay your previous compatible solo run, or **Friends** to open the room menu.
2. Choose **Text** for an easy, medium or hard passage, **Code** for a programming exercise, or **Custom** for your own passage of at least 15 characters.
3. Select **30, 60 or 120 seconds** and a keyboard layout. QWERTY, Dvorak and Colemak are available.
4. Start the race. Wait for the three-second countdown, then type the highlighted character. Steering and jumps are automatic. The race ends when the passage is complete or time runs out.

<details>
<summary>Code, custom passages and dark theme</summary>

Code mode supports JavaScript, Python, C, C++, HTML, CSS and SQL. Choose a language or a random selection. Match punctuation, whitespace and line breaks as shown.

| Code setup | Custom passage |
| --- | --- |
| ![Language and difficulty controls](docs/screenshots/code.jpg) | ![Custom text editor](docs/screenshots/custom.jpg) |

![Home in dark mode](docs/screenshots/night.jpg)

</details>

### Race with friends

The host chooses the passage settings, selects **Friends** and creates a room. Share the six-character room ID or invitation link. Everyone must connect to the same server and use a distinct name. On a local network, guests should use the host's reachable LAN address instead of their own localhost.

| Create or join | Four drivers ready |
| --- | --- |
| ![Room ID input](docs/screenshots/join.jpg) | ![Full lobby and named cars](docs/screenshots/room.jpg) |

The host can start with **2–4 drivers**. Everyone receives the same passage and duration. The minimap shows where the other cars are. The room pictured here is an example from a local session.

| Shared countdown | Settings and scoring |
| --- | --- |
| ![Four cars waiting for the countdown](docs/screenshots/countdown.jpg) | ![In-race settings panel](docs/screenshots/settings.jpg) |

Press **Esc** or use the pause control. In solo mode you can resume, restart or leave. **Alt+R** restarts a solo race. In multiplayer the shared clock keeps running while you open the menu.

<details>
<summary>Solo pause menu</summary>

![Resume, restart and leave controls](docs/screenshots/pause.jpg)

</details>

### How scoring works

| Event | Effect |
| --- | --- |
| Correct character | +4 m |
| Five correct words in a row | +15 m |
| Perfect sentence | +50 m |
| 12 clean keys | Shield absorbs one streak-breaking mistake |
| 24 keys in the chain | Nitro adds 30 m and resets the chain |

Bonuses stack. A clean 24-character passage containing five words earns **191 m** from 96 m of typing, 15 m for the combo, 50 m for the sentence and 30 m for nitro. The end of the passage counts as a sentence boundary.

[Race scoring](frontend/js/race-engine.js) recalculates distance from the current input after edits. Deleting and retyping a word cannot collect its bonus twice. **WPM** uses correct characters remaining divided by five and by elapsed minutes. **Accuracy** counts attempts, including mistakes you later corrected. That is why a corrected passage can earn a clean sentence bonus while accuracy stays below 100%.

## Results and practice

![Post-race placement, bonuses, key heatmap, practice suggestions and standings](docs/screenshots/results.jpg)

Start with **Keys to practice**. Each suggestion identifies an expected key and how often you missed it. Expand the mistake breakdown to compare the expected character with what you actually typed. Choose a practice action to drill a weak key.

| Compare a friend's totals | Practice with the fox |
| --- | --- |
| ![Another driver's race summary](docs/screenshots/friend.jpg) | ![Guided key drill with finger hints and keyboard](docs/screenshots/practice.jpg) |

In a room, select a finished driver's result to compare speed, accuracy, distance and bonuses. Individual keystrokes and mistake pairs stay on that driver's device.

**Practice** offers key drills, combos, tricky words and rhythm exercises. The coach uses recent errors to suggest keys, shows finger guidance and tracks a daily goal of five drills. Focus mode hides distractions.

| Focus mode | Drill feedback |
| --- | --- |
| ![Focused typing exercise](docs/screenshots/focus.jpg) | ![Completed practice drill](docs/screenshots/drill.jpg) |

**Stats** compares recent runs with an earlier group of the same kind. Check personal bests by duration, accuracy, WPM spread and activity streaks. Scroll down to inspect individual runs or export history as CSV before clearing it.

| Progress and coaching | Speed chart and history |
| --- | --- |
| ![Fox coach and personal records](docs/screenshots/stats.jpg) | ![Speed trend and race history](docs/screenshots/history.jpg) |

All screenshots were captured at 1440 × 900 using sample drivers and practice history. Open any image for a larger view.

## Architecture

A single Node process serves the pages and coordinates rooms. Each browser runs its own typing engine, draws the track and stores its own training history.

```mermaid
flowchart LR
    subgraph Browser
        Home[Home and driver setup] --> Race[Race controller]
        Race <--> Engine[Typing and timing]
        Race --> Scene[3D track or Canvas fallback]
        Race --> Review[Results and heatmap]
        Review --> Practice[Guided drills]
        Practice --> Store[(Browser storage)]
        Race --> Store
        Store --> Stats[Analytics and CSV]
        Store --> Home
    end
    subgraph Node
        HTTP[HTTP server] --> Files[Frontend files]
        API[Room handler] <--> Rooms[(In-memory rooms)]
        HTTP --> API
    end
    Files --> Home
    Race <-->|JSON polling| HTTP
```

### Where to make changes

| Area | Source | Responsibility |
| --- | --- | --- |
| HTTP | [server.js](backend/server.js) | Static files, page aliases, health probe and API routing |
| Rooms | [rooms.js](backend/rooms.js) | Membership, host permissions, shared start time, scores and expiry |
| Pages | [HTML](frontend/pages) · [CSS](frontend/css) · [assets](frontend/assets) | Page structure, responsive styling, mascot and media |
| Shared UI | [app.js](frontend/js/app.js) · [arcade.js](frontend/js/arcade.js) · [settings.js](frontend/js/settings.js) | Intro, navigation, preferences and sound |
| Race | [typing-engine.js](frontend/js/typing-engine.js) · [race-engine.js](frontend/js/race-engine.js) | Passages, input, timing, distance, ghost runs and room synchronization |
| World | [coast.js](frontend/js/coast.js) · [circuit.js](frontend/js/circuit.js) · [lagoon.js](frontend/js/lagoon.js) | Rendering, course, minimap, water and terrain |
| Drivers | [rally.js](frontend/js/rally.js) · [bay.js](frontend/js/bay.js) | Cars, fox models and effects |
| Feedback | [review.js](frontend/js/review.js) · [keyboard.js](frontend/js/keyboard.js) | Results, mistakes and virtual keys |
| Training | [practice.js](frontend/js/practice.js) · [coach.js](frontend/js/coach.js) | Drills and recommendations |
| History | [storage.js](frontend/js/storage.js) · [analytics.js](frontend/js/analytics.js) | Local records, comparisons, charts and exports |

Page entry points are `/` or `/home`, `/race`, `/practice` and `/stats` (also `/analytics`). Results appear inside the race page. A link such as `/practice.html?key=f` opens a targeted drill.

## Room protocol

All room actions use `POST /api/race` with `Content-Type: application/json`. Each driver receives a private token for subsequent requests. Share only the invitation link or room ID.

```mermaid
sequenceDiagram
    participant H as Host
    participant S as Node server
    participant G as Guest
    H->>S: create (name, passage, duration, language, level)
    S-->>H: Room ID and host token
    H-->>G: Share room ID
    G->>S: join (ID, name)
    S-->>G: Guest token and host passage settings
    H->>S: start (ID, host token)
    S-->>H: Server time and scheduled start
    G->>S: sync (ID, guest token)
    S-->>G: Same start time and roster
    loop While racing
        H->>S: sync (score, WPM)
        G->>S: sync (score, WPM)
        S-->>H: Player positions
        S-->>G: Player positions
    end
    H->>S: sync (done, elapsed, summary)
    G->>S: sync (done, elapsed, summary)
    H->>S: sync
    S-->>H: Finished drivers and available summaries
```

- **Create and join.** The host sends the actual passage in `text` (up to 20,000 characters). Guests receive that string instead of generating a new passage locally.
- **Start and sync.** Polling intervals are approximately 450 ms in the lobby and 200 ms during play. The server schedules the start 3.5 seconds ahead. Clients use the returned server time to align the countdown.
- **Finish.** The server accepts numeric totals for attempts, errors, boosts, sentences, combos and shield saves. A driver can receive other drivers' summaries after finishing. Scores are client-reported, so rooms are intended for friendly competition.
- **Leave and expire.** Leaving as host closes a waiting lobby. Inactive lobby drivers time out after about 20 seconds. Waiting rooms expire after ten minutes. Started rooms expire one minute after the scheduled finish. Restarting the process clears all rooms.

### Data boundaries

Driver name, preferences, race history, ghost data and drill records live in browser storage. They do not follow you to another browser or origin. Clearing site data removes them. Room members receive the shared passage, names and race counters. **Keep private text and confidential code out of shared passages.**

## Deployment

For a Render deployment, connect this repository as a **Node web service** with these settings.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root | Repository root |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/health` |
| Instances | One, because rooms live in process memory |

The server reads `PORT` from the environment. For an external monitor, send a GET request to your service URL followed by `/health`. A healthy process responds with HTTP 200 and `{"status":"ok"}`. HEAD is also supported. This checks HTTP availability only. It does not create a room or test rendering.

The 3D scene uses a local [Three.js build](frontend/vendor/three.min.js) and has a Canvas fallback. Two optional Poly Haven Rock Face 03 maps, `diff.jpg` and `nor_gl.jpg`, can be loaded from `../venv/coast/` relative to the repository root. These local textures are excluded from Git. Fresh clones may show procedural terrain instead of the exact cliff detail in the screenshots.

## Verification

Run these checks against the port printed by the server.

```sh
curl -i http://localhost:3000/health
curl -I http://localhost:3000/health
```

| Manual check | Expected result |
| --- | --- |
| Finish a solo run, then repeat the same mode and duration | A ghost replays the previous run |
| Correct an error with Backspace | Distance updates and the original miss remains in the review |
| Create a room in one browser profile and join from three others | Four distinct drivers see the same passage and countdown |
| Try a duplicate name, fifth driver or late join | The server rejects the join with HTTP 409 |
| Finish at different speeds and inspect each result | Each finished driver has a separate summary |
| Start a suggested drill and reload Stats | Local activity persists on the same browser and origin |

If guests see **Room not found**, verify the service URL, port and room ID. A restart, expired lobby or separate server instance can also invalidate an invitation. If the track falls back to 2D, check browser hardware acceleration and WebGL support.

---

Built by **Team Zenith** for **Hack Day Haldia × GRID Community**. See the [Three.js license](frontend/vendor/three-license.txt) for the bundled renderer.
