# CareDesk · Hospital Front Office

Interactive reception prototype for a small hospital. The application uses fictional patients and a fictional Meadow Hospital with four departments. India-oriented examples use INR and 15-minute appointments.

## Included

- Overview with derived visit, queue and collection metrics.
- Patient search, registration, duplicate suggestions, patient history.
- Provider management: add/edit doctors, specialty, room, consultation fee, optional contacts, active status and date-specific availability.
- Appointment scheduling, rescheduling, cancellation and no-show tracking.
- Same-day walk-in registration and daily tokens.
- Queue progression: waiting → called → in consultation → completed, with a short undo window.
- Invoice creation, partial/full payments, payment history and printable receipts.
- Daily operational summary and CSV export.
- Responsive layouts, keyboard-accessible dialogs, browser-local persistence and demo reset.

## Running

Serve the dist directory using a static HTTP server. No build or dependencies are required. The hosting manifest points to dist.

## Prototype boundaries

Records persist in this browser's local storage. No server database, shared sessions, EHR, insurance verification, messaging, card processing or clinical decision support is connected. Payment actions record demo amounts only. Use fictional information. Source repository access and private hosting are managed by Sites.

Providers are managed from the Providers navigation item or Overview → Provider availability → Manage. Inactive providers cannot receive new bookings. Away today blocks that day's new bookings/check-in while permitting future dates. Existing queued visits can be completed, and provider records remain linked to history. Fees are saved on booked visits so provider fee edits affect future bookings, not existing appointments or invoices. The provider update adds defaults to existing saved demo data without clearing it.

## Data

dist/data.js creates a fresh sample day with 24 fictional patients, four doctors and 24 visits. Reset demo restores the initial records with dates relative to the current browser date. dist/app.js keeps visits and invoices linked by stable IDs; consultation completion and invoice settlement are independent.
