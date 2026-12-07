# NoteForge — Auto-Formatting Note-Taking App

Built with **NestJS** (backend + SQLite + JWT Auth + Auto-Formatting Engine) and **Next.js** (App Router + TypeScript + Tailwind CSS).

## Features

- **Automatic Formatting on Save**: Whenever you create or update a note (`POST /api/notes`, `PATCH /api/notes/:id`), the NestJS `FormatterService` automatically transforms messy drafts into structured Markdown while preserving your original `rawContent`:
  - Infers a clean title if left blank
  - Promotes implicit section headers (`meeting notes:`, `action items:`, `ALL CAPS`) to `## Headings`
  - Normalizes tasks (`[]`, `[ ]`, `todo:`, `[x]`, `done:`) to Markdown checkboxes (`- [ ]`, `- [x]`)
  - Standardizes bullets (`*`, `•`, `·`) and numbered lists (`1)`)
  - Highlights key-value metadata (`Owner: Alice` → `- **Owner:** Alice`)
  - Polishes spacing, punctuation, and capitalization while preserving fenced code blocks
  - Extracts `#hashtags` and infers topic tags, summary, and reading stats
- **Simple Login System + Local SQLite DB**:
  - Uses Node's built-in `node:sqlite` (`DatabaseSync`) stored locally at `backend/data/notes.db`
  - `scrypt` password hashing with random salts + `timingSafeEqual` verification and JWT auth
  - Pre-seeded demo account: `demo@noteforge.dev` / `demo1234`
- **Split-View Workspace**:
  - Side-by-side Raw Input & Auto-Formatted Output, Markdown source toggle, search, tag filtering, and `⌘S` / `Ctrl+S` save shortcut.

## Running Locally

### 1. Start the NestJS Backend (port 3001)
```bash
cd backend
npm run start:dev
```

### 2. Start the Next.js Frontend (port 3000)
```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and either register a new account or click **Quick Sign In with Demo Account**.

