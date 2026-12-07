import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { FormatterService, FormatStats } from '../formatter/formatter.service.js';
import { CreateNoteDto, UpdateNoteDto } from './dto/note.dto.js';

interface NoteRow {
  id: string;
  user_id: string;
  title: string;
  raw_content: string;
  formatted_content: string;
  summary: string;
  tags: string;
  format_stats: string;
  auto_format: number;
  created_at: string;
  updated_at: string;
}

export interface NoteResponse {
  id: string;
  title: string;
  rawContent: string;
  formattedContent: string;
  summary: string;
  tags: string[];
  formatStats: FormatStats;
  autoFormat: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class NotesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly formatter: FormatterService,
  ) {}

  findAll(userId: string, query?: string, tag?: string): NoteResponse[] {
    let sql = 'SELECT * FROM notes WHERE user_id = ?';
    const params: string[] = [userId];

    if (query?.trim()) {
      const like = `%${query.trim()}%`;
      sql +=
        ' AND (title LIKE ? OR raw_content LIKE ? OR formatted_content LIKE ?)';
      params.push(like, like, like);
    }

    if (tag?.trim()) {
      sql += ' AND tags LIKE ?';
      params.push(`%"${tag.trim().toLowerCase()}"%`);
    }

    sql += ' ORDER BY updated_at DESC';

    const rows = this.db.connection
      .prepare(sql)
      .all(...params) as unknown as NoteRow[];
    return rows.map((row) => this.toResponse(row));
  }

  findOne(userId: string, id: string): NoteResponse {
    const row = this.db.connection
      .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
      .get(id, userId) as unknown as NoteRow | undefined;

    if (!row) {
      throw new NotFoundException('Note not found');
    }

    return this.toResponse(row);
  }

  create(userId: string, dto: CreateNoteDto): NoteResponse {
    const id = randomUUID();
    const now = new Date().toISOString();
    const autoFormat = dto.autoFormat !== false;

    const formatted = this.formatter.format({
      title: dto.title,
      rawContent: dto.rawContent,
      autoFormat,
    });

    this.db.connection
      .prepare(
        `INSERT INTO notes (
          id, user_id, title, raw_content, formatted_content,
          summary, tags, format_stats, auto_format, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        userId,
        formatted.title,
        dto.rawContent,
        formatted.formattedContent,
        formatted.summary,
        JSON.stringify(formatted.tags),
        JSON.stringify(formatted.stats),
        autoFormat ? 1 : 0,
        now,
        now,
      );

    return this.findOne(userId, id);
  }

  update(userId: string, id: string, dto: UpdateNoteDto): NoteResponse {
    const existing = this.findOne(userId, id);
    const rawContent = dto.rawContent ?? existing.rawContent;
    const autoFormat =
      dto.autoFormat !== undefined ? dto.autoFormat : existing.autoFormat;
    const titleInput = dto.title !== undefined ? dto.title : existing.title;

    const formatted = this.formatter.format({
      title: titleInput,
      rawContent,
      autoFormat,
    });

    const now = new Date().toISOString();

    this.db.connection
      .prepare(
        `UPDATE notes SET
          title = ?,
          raw_content = ?,
          formatted_content = ?,
          summary = ?,
          tags = ?,
          format_stats = ?,
          auto_format = ?,
          updated_at = ?
        WHERE id = ? AND user_id = ?`,
      )
      .run(
        formatted.title,
        rawContent,
        formatted.formattedContent,
        formatted.summary,
        JSON.stringify(formatted.tags),
        JSON.stringify(formatted.stats),
        autoFormat ? 1 : 0,
        now,
        id,
        userId,
      );

    return this.findOne(userId, id);
  }

  remove(userId: string, id: string): { deleted: boolean; id: string } {
    const result = this.db.connection
      .prepare('DELETE FROM notes WHERE id = ? AND user_id = ?')
      .run(id, userId);

    if (result.changes === 0) {
      throw new NotFoundException('Note not found');
    }

    return { deleted: true, id };
  }

  private toResponse(row: NoteRow): NoteResponse {
    return {
      id: row.id,
      title: row.title,
      rawContent: row.raw_content,
      formattedContent: row.formatted_content,
      summary: row.summary,
      tags: JSON.parse(row.tags) as string[],
      formatStats: JSON.parse(row.format_stats) as FormatStats,
      autoFormat: Boolean(row.auto_format),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
