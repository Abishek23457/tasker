# Orbit

Plan your day, assign work and track expenses together. One internal server serves the website, stores records in SQLite and sends live updates to browsers and connected desktop windows. There are no subscriptions or public signups.

![Orbit desktop planner with example tasks](docs/images/Orbit.png)

## Deploy the team server

Use a single Linux server with Docker Compose and a persistent disk. From the checkout, substitute your real HTTPS origin in the first command. Omit that command for a local trial on http://localhost:3000.

```sh
printf '%s\n' 'PUBLIC_URL=https://orbit.example.org' > .env
docker compose up -d --build
docker compose exec orbit cat /data/first-invite
```

The service listens on the host loopback port 3000. Point your domain to the host and put a TLS reverse proxy in front of it. For example, a host Caddyfile can use the following site block.

```caddy
orbit.example.org {
    reverse_proxy 127.0.0.1:3000 {
        flush_interval -1
    }
}
```

Use the same origin as PUBLIC_URL. Keep the site at the domain root. Allow long-lived connections on /api/events and disable proxy buffering there. Use HTTPS outside localhost. A static host such as GitHub Pages cannot run this backend.

1. On the site choose **Use an invitation**. Enter your display name, a unique password and the first code from the server. This creates the administrator and removes the code file. Keep the code private. Restart the service to regenerate an expired first code before setup.
2. In **Settings**, choose Company, Home or both and create a single-use invitation for each friend. Send the URL and their code privately. They have 24 hours to create an account in a browser.
3. Assign tasks by member name. Team activity on Today shows recent changes. The Live indicator shows when updates are connected. Reopen a record after a conflict to see the latest version. Online saves require connectivity.
4. Change access or disable a teammate in Settings. This signs them out on all devices. Sessions also expire after seven days. Members can edit any record in a space they belong to. Shared task notes and tracked minutes are visible there. Personal records stay separate per account. Server operators can access the database.
5. In the updated desktop app choose **Settings → Connect to server** and enter the trusted root URL. It opens a separate team window. Existing local records and examples are never automatically uploaded.

### Operations

Keep one running server instance. Do not use an ephemeral disk or share the database between replicas. Back up the orbit-data volume regularly using a SQLite online backup or stop the service before copying the complete volume. Avoid deleting the volume during upgrades. Protect backups and encrypt the server disk. The app stores password hashes, hashed session keys and hashed invitation codes. Account recovery and email delivery are not included. The activity log retains titles of changed and removed shared items.

For Node.js 24 without Docker, run `npm ci`, `npm run build`, then `npm run serve`. The default address is http://127.0.0.1:3000 and the initial invitation is in `data/first-invite`. Set PUBLIC_URL, HOST, PORT and DATA_DIR as appropriate. The health check is `GET /health`.

## Standalone desktop mode

Extract the complete archive to a permanent directory and launch Orbit.exe on Windows or Orbit on Linux. Both packages target x64. They are unsigned. Linux needs a desktop with GTK 3, NSS and Chromium sandbox support. Keep the extracted app in the same location to retain access to local browser storage.

## First use

Open Settings to replace Alex with your name and clear the local examples. Edited examples are also removed. Use a unique, consistent name for each person. A later profile rename does not reassign shared work.

Create projects and members in Company or Home. Choose New task to assign a project, person, date and duration. A daily repeat creates individual tasks up to 365 days ahead. Today combines your assignments. Tasks includes everyone's assignments. Click a title to edit it or find another free time. A timer records whole minutes on the scheduled date. Use Insights to log distractions manually. Enable reminders in Settings and leave Orbit running.

## Sharing

Use separate trusted shared directories for Home and Company, for example folders synced by an existing file service. Everyone should clear examples and set a unique profile first. Create member names on one computer. Each member uses Sync folder in the appropriate workspace and selects the same shared parent folder on their own computer. Orbit creates Orbit-Home or Orbit-Company inside it. Sync before and after editing and let the file service finish transferring changes. This is manual exchange with last edit winning per record. Avoid simultaneous edits. Folder access is the only access control. Files are unencrypted, including notes, tracked minutes, and deletion records. Deleting an entry hides it and syncs a deletion marker retaining the record. Removing a member from the list does not revoke directory access. Personal data stays in the local app profile. Use separate OS accounts on shared computers.

## Money

Finance uses INR. Import CSV with Date,Description,Amount,Category headers. Use YYYY-MM-DD dates and signed numbers, negative for expenses. Category is optional. The import skips matches by date, description and amount against existing entries. Export the personal ledger periodically. Monthly budgets are separate. Home splits costs equally across selected members and tracks repayments separately. There is no bank connection or payment processing.

## Project structure

```text
apps/
  web/
    index.html                Browser and Electron page
    public/hills.svg          Dashboard artwork
    src/
      main.jsx                Planner, finances and navigation
      team.jsx                Sign-in, invitations and live updates
      style.css               Shared interface styles
  desktop/
    src/
      main.cjs                Electron windows and folder sync
      preload.cjs             Bridge between the UI and Electron
  server/
    src/server.mjs            HTTP API, sessions, SQLite and live events
tests/
  web/planner.mjs             Standalone planner workflows
  desktop/folder-sync.cjs     Electron paths and folder exchange
  server/team.mjs             Two-account collaboration and access checks
scripts/
  package-desktop.sh          Linux and Windows packaging
  generate-landscape.py       Dashboard artwork generator
docs/images/                  Screenshots
```

The root package.json and lockfile manage dependencies for all three apps. Vite builds apps/web into the root dist directory. Electron loads that bundle locally, and the Node server serves it over HTTP. The database stays in data by default or in the Docker volume. Both data and dist are excluded from Git.

## Development

Run these commands from the repository root with Node.js 24.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install locked dependencies |
| `npm run dev` | Develop the standalone interface with local sample data |
| `npm run build` | Compile the shared interface before running the server, desktop or tests |
| `npm run serve` | Start the team server |
| `npm start` | Launch Electron |
| `npm test` | Run the desktop, standalone and team tests |
| `npm run package:desktop` | Build the Windows and Linux archives |

Tests use a simulated Electron folder picker, a temporary SQLite database and headless Chromium. Set CHROME if Chromium is outside /usr/bin/chromium. Desktop packaging runs on Linux with curl, zip, unzip and GNU tar. The original `bash package.sh` command still works.
