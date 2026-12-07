import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from './../src/app.module.js';

describe('NoteForge API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.DATABASE_PATH = ':memory:';
    process.env.NODE_ENV = 'test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('registers, logs in, and auto-formats notes on create and update', async () => {
    // Rejects unauthenticated note access
    await request(app.getHttpServer()).get('/api/notes').expect(401);

    // Register user
    const regRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'test@noteforge.dev',
        password: 'password123',
      })
      .expect(201);

    expect(regRes.body.accessToken).toBeTruthy();
    expect(regRes.body.user.email).toBe('test@noteforge.dev');

    // Login user
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'test@noteforge.dev',
        password: 'password123',
      })
      .expect(200);

    const token = loginRes.body.accessToken as string;

    // Create messy note -> auto-formatted on save
    const createRes = await request(app.getHttpServer())
      .post('/api/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rawContent: `meeting notes:
owner: Jordan
[] ship api docs
* review latency,throughput,and errors #engineering`,
      })
      .expect(201);

    const noteId = createRes.body.id as string;
    expect(createRes.body.title).toBe('Meeting Notes');
    expect(createRes.body.formattedContent).toContain('## Meeting Notes');
    expect(createRes.body.formattedContent).toContain('- **Owner:** Jordan');
    expect(createRes.body.formattedContent).toContain('- [ ] Ship api docs');
    expect(createRes.body.formattedContent).toContain(
      '- Review latency, throughput, and errors #engineering',
    );
    expect(createRes.body.tags).toContain('engineering');

    // Update note -> re-formatted on save
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Updated Sync',
        rawContent: '[x] ship api docs',
      })
      .expect(200);

    expect(patchRes.body.title).toBe('Updated Sync');
    expect(patchRes.body.formattedContent).toBe('- [x] Ship api docs');

    // Delete note
    await request(app.getHttpServer())
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });
});
