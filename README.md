# Orbit

Extract the complete archive to a permanent directory and launch Orbit.exe on Windows or Orbit on Linux. Both packages target x64. They are unsigned. Linux needs a desktop with GTK 3, NSS and Chromium sandbox support. Keep the extracted app in the same location to retain access to local browser storage.

## First use

Open Settings to replace Alex with your name and clear the local examples. Edited examples are also removed. Use a unique, consistent name for each person. A later profile rename does not reassign shared work.

Create projects and members in Company or Home. Choose New task to assign a project, person, date and duration. A daily repeat creates individual tasks up to 365 days ahead. Today combines your assignments. Tasks includes everyone's assignments. Click a title to edit it or find another free time. A timer records whole minutes on the scheduled date. Use Insights to log distractions manually. Enable reminders in Settings and leave Orbit running.

## Sharing

Use separate trusted shared directories for Home and Company, for example folders synced by an existing file service. Everyone should clear examples and set a unique profile first. Create member names on one computer. Each member uses Sync folder in the appropriate workspace and selects the same shared parent folder on their own computer. Orbit creates Orbit-Home or Orbit-Company inside it. Sync before and after editing and let the file service finish transferring changes. This is manual exchange with last edit winning per record. Avoid simultaneous edits. Folder access is the only access control. Files are unencrypted, including notes, tracked minutes, and deletion records. Deleting an entry hides it and syncs a deletion marker retaining the record. Removing a member from the list does not revoke directory access. Personal data stays in the local app profile. Use separate OS accounts on shared computers.

## Money

Finance uses INR. Import CSV with Date,Description,Amount,Category headers. Use YYYY-MM-DD dates and signed numbers, negative for expenses. Category is optional. The import skips matches by date, description and amount against existing entries. Export the personal ledger periodically. Monthly budgets are separate. Home splits costs equally across selected members and tracks repayments separately. There is no bank connection or payment processing.

## Development

Use Node 24 and npm ci. Run npm run dev for web development, npm run build then npm start for Electron. npm test after building runs the sync handler with a simulated folder picker and UI tests in headless Chromium. Set CHROME if Chromium is outside /usr/bin/chromium. Run bash package.sh on Linux with curl, zip, unzip and GNU tar for both releases.
