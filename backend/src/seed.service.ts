import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { AuthService } from './auth/auth.service.js';
import { DatabaseService } from './database/database.service.js';
import { NotesService } from './notes/notes.service.js';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  constructor(
    private readonly db: DatabaseService,
    private readonly authService: AuthService,
    private readonly notesService: NotesService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;

    const existing = this.db.connection
      .prepare('SELECT COUNT(*) as count FROM users')
      .get() as { count: number };

    if (existing.count > 0) return;

    const demo = await this.authService.register({
      name: 'Alex Rivera',
      email: 'demo@noteforge.dev',
      password: 'demo1234',
    });

    this.notesService.create(demo.user.id, {
      title: 'Q4 Product Sync',
      autoFormat: true,
      rawContent: `MEETING NOTES:
owner: Alex Rivera
date: Dec 7, 2026
summary:
we aligned on the v2 launch scope,api latency targets,and onboarding flow #planning #product

action items:
[] finalize database schema migration by friday
todo: benchmark formatter pipeline under 10ms
[x] set up local sqlite persistence and jwt auth

key takeaways:
* keep raw note text untouched so users can always compare before and after
• auto-extract hashtags and action items on every save
1) ship mvp to staging
2) run end-to-end verification`,
    });

    this.notesService.create(demo.user.id, {
      title: 'API Architecture Ideas',
      autoFormat: true,
      rawContent: `overview:
building a clean separation between raw user input and formatted markdown output #engineering #api

notes:
* nestjs handles auth,sqlite storage,and deterministic formatting on save
* nextjs renders live split diff,formatted preview,and tag filtering
todo: add keyboard shortcut cmd+s to save and auto-format immediately`,
    });
  }
}

