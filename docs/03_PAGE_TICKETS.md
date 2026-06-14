# Page: Tickets

## Purpose
Human quality inspector reviews auto-raised FAIL tickets; approve or reject decisions.

## Features
- List all tickets with filter: open / approved / rejected / all
- Show annotated thumbnail, algorithm, verdict, timestamp
- Approve / Reject buttons on open tickets
- Review updates precision/recall metrics on Dashboard

## Auto-creation rule
Every detection with `verdict=FAIL` creates a ticket with `status=open`.

## API
- `GET /api/tickets`
- `PATCH /api/tickets/{id}` — body: `{ status, inspector_notes }`

## File
`frontend/src/pages/Tickets.tsx`, `frontend/src/components/TicketCard.tsx`
