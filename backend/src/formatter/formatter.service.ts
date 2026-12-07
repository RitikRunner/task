import { Injectable } from '@nestjs/common';

export interface FormatInput {
  title?: string;
  rawContent: string;
  autoFormat?: boolean;
}

export interface FormatStats {
  rulesApplied: string[];
  wordCount: number;
  lineCount: number;
  headingCount: number;
  taskCount: number;
  completedTaskCount: number;
  bulletCount: number;
  readingTimeMinutes: number;
}

export interface FormatResult {
  title: string;
  formattedContent: string;
  summary: string;
  tags: string[];
  stats: FormatStats;
}

const SECTION_KEYWORDS = new Set([
  'agenda',
  'summary',
  'overview',
  'notes',
  'meeting notes',
  'action items',
  'next steps',
  'takeaways',
  'key takeaways',
  'decisions',
  'questions',
  'open questions',
  'blockers',
  'goals',
  'objectives',
  'ideas',
  'bugs',
  'issues',
  'references',
  'links',
  'context',
  'background',
  'timeline',
  'follow up',
  'follow-up',
]);

const TOPIC_RULES: Array<{ tag: string; pattern: RegExp }> = [
  { tag: 'meeting', pattern: /\b(meeting|agenda|standup|sync|attendees|minutes)\b/i },
  { tag: 'tasks', pattern: /\b(todo|action item|next step|deadline|due)\b|- \[[ x]\]/i },
  { tag: 'engineering', pattern: /\b(api|bug|deploy|database|backend|frontend|nestjs|nextjs|sql|code|pr)\b/i },
  { tag: 'design', pattern: /\b(ui|ux|figma|layout|wireframe|typography|color)\b/i },
  { tag: 'planning', pattern: /\b(roadmap|milestone|sprint|q[1-4]|quarter|timeline|launch)\b/i },
  { tag: 'ideas', pattern: /\b(idea|brainstorm|concept|experiment|prototype)\b/i },
];

@Injectable()
export class FormatterService {
  format(input: FormatInput): FormatResult {
    const raw = (input.rawContent ?? '').replace(/\r\n/g, '\n');
    const shouldFormat = input.autoFormat !== false;

    if (!shouldFormat) {
      const title = this.deriveTitle(input.title, raw);
      const tags = this.extractTags(raw);
      const stats = this.computeStats(raw, ['Raw mode preserved']);
      return {
        title,
        formattedContent: raw.trim(),
        summary: this.buildSummary(raw),
        tags,
        stats,
      };
    }

    const rulesApplied = new Set<string>();

    // 1. Protect fenced code blocks
    const codeBlocks: string[] = [];
    const withPlaceholders = raw.replace(/```[\s\S]*?```/g, (match) => {
      const idx = codeBlocks.length;
      codeBlocks.push(match);
      return `__CODE_BLOCK_${idx}__`;
    });

    const lines = withPlaceholders.split('\n');
    const outLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const originalLine = lines[i];
      const trimmedRight = originalLine.replace(/[ \t]+$/g, '');
      const trimmed = trimmedRight.trim();

      if (!trimmed) {
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('');
        }
        continue;
      }

      if (/^__CODE_BLOCK_\d+__$/.test(trimmed)) {
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('');
        }
        outLines.push(trimmed);
        outLines.push('');
        continue;
      }

      // Existing Markdown heading
      const headingMatch = trimmed.match(/^(#{1,6})\s*(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1];
        const text = this.toTitleCaseIfLower(headingMatch[2].trim());
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('');
        }
        outLines.push(`${level} ${text}`);
        outLines.push('');
        if (`${level} ${text}` !== trimmed) {
          rulesApplied.add('Normalized headings');
        }
        continue;
      }

      // Implicit section header ending with ":" or ALL CAPS
      const colonHeaderMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9 \-/]{1,42}):$/);
      const isAllCapsHeader =
        trimmed.length >= 3 &&
        trimmed.length <= 45 &&
        /^[A-Z0-9][A-Z0-9 \-/&]+$/.test(trimmed) &&
        /[A-Z]{2,}/.test(trimmed);

      if (
        (colonHeaderMatch &&
          SECTION_KEYWORDS.has(colonHeaderMatch[1].toLowerCase())) ||
        isAllCapsHeader
      ) {
        const headerText = colonHeaderMatch
          ? this.toTitleCase(colonHeaderMatch[1])
          : this.toTitleCase(trimmed);
        if (outLines.length > 0 && outLines[outLines.length - 1] !== '') {
          outLines.push('');
        }
        outLines.push(`## ${headerText}`);
        outLines.push('');
        rulesApplied.add('Promoted section headers');
        continue;
      }

      // Task items: [ ], [], - [ ], * [ ], todo:, TODO:, [x], done:
      const taskMatch = trimmed.match(
        /^(?:[-*•]\s*)?\[(x|X| )?\]\s*(.+)$|^(?:todo|task)\s*:\s*(.+)$/i,
      );
      if (taskMatch) {
        const isDone = (taskMatch[1] ?? '').toLowerCase() === 'x';
        const body = (taskMatch[2] ?? taskMatch[3] ?? '').trim();
        const formattedBody = this.polishInlineProse(this.capitalizeFirst(body));
        const mark = isDone ? 'x' : ' ';
        outLines.push(`- [${mark}] ${formattedBody}`);
        rulesApplied.add('Formatted task checkboxes');
        continue;
      }

      const doneMatch = trimmed.match(/^done\s*:\s*(.+)$/i);
      if (doneMatch) {
        const formattedBody = this.polishInlineProse(
          this.capitalizeFirst(doneMatch[1].trim()),
        );
        outLines.push(`- [x] ${formattedBody}`);
        rulesApplied.add('Formatted task checkboxes');
        continue;
      }

      // Bullet list items: -, *, •, ·, --
      const leadingSpaces = originalLine.match(/^(\s*)/)?.[1] ?? '';
      const indent = leadingSpaces.length >= 2 ? '  ' : '';
      const bulletMatch = trimmed.match(/^(?:[-*•·]+)\s*(.+)$/);
      if (bulletMatch) {
        const body = bulletMatch[1].trim();
        const kvInsideBullet = this.tryFormatKeyValue(body);
        if (kvInsideBullet) {
          outLines.push(`${indent}- ${kvInsideBullet}`);
          rulesApplied.add('Highlighted key-value pairs');
        } else {
          outLines.push(
            `${indent}- ${this.polishInlineProse(this.capitalizeFirst(body))}`,
          );
        }
        rulesApplied.add('Standardized bullet lists');
        continue;
      }

      // Numbered list items: 1) foo, 1.foo, 1- foo
      const numberedMatch = trimmed.match(/^(\d+)[.)-]\s*(.+)$/);
      if (numberedMatch) {
        const num = numberedMatch[1];
        const body = this.polishInlineProse(
          this.capitalizeFirst(numberedMatch[2].trim()),
        );
        outLines.push(`${indent}${num}. ${body}`);
        rulesApplied.add('Standardized numbered lists');
        continue;
      }

      // Blockquote
      const quoteMatch = trimmed.match(/^>\s*(.+)$/);
      if (quoteMatch) {
        outLines.push(
          `> ${this.polishInlineProse(this.capitalizeFirst(quoteMatch[1].trim()))}`,
        );
        rulesApplied.add('Normalized blockquotes');
        continue;
      }

      // Key-Value line (e.g. "Owner: Alice", "Due Date: Friday")
      const kvFormatted = this.tryFormatKeyValue(trimmed);
      if (kvFormatted) {
        outLines.push(`- ${kvFormatted}`);
        rulesApplied.add('Highlighted key-value pairs');
        continue;
      }

      // Regular prose line
      let prose = this.polishInlineProse(this.capitalizeFirst(trimmed));
      const wordCount = prose.split(/\s+/).length;
      if (
        wordCount >= 4 &&
        !/[.!?:,`)"'\]>]$/.test(prose) &&
        !/https?:\/\/\S+$/.test(prose)
      ) {
        prose = `${prose}.`;
        rulesApplied.add('Polished punctuation');
      }
      if (prose !== trimmed) {
        rulesApplied.add('Cleaned spacing & capitalization');
      }
      outLines.push(prose);
    }

    // Trim trailing blank lines
    while (outLines.length > 0 && outLines[outLines.length - 1] === '') {
      outLines.pop();
    }

    let formattedContent = outLines.join('\n');

    // Restore code blocks
    formattedContent = formattedContent.replace(
      /__CODE_BLOCK_(\d+)__/g,
      (_, idxStr) => codeBlocks[Number(idxStr)] ?? '',
    );

    const title = this.deriveTitle(input.title, formattedContent);
    const tags = this.extractTags(formattedContent);
    const stats = this.computeStats(formattedContent, Array.from(rulesApplied));
    const summary = this.buildSummary(formattedContent);

    return {
      title,
      formattedContent,
      summary,
      tags,
      stats,
    };
  }

  private tryFormatKeyValue(line: string): string | null {
    // Skip URLs or time expressions
    if (/^https?:\/\//i.test(line)) return null;
    const match = line.match(/^([A-Za-z][A-Za-z0-9 _-]{1,22}):\s+(.+)$/);
    if (!match) return null;
    const key = this.toTitleCase(match[1].trim());
    const val = this.polishInlineProse(match[2].trim());
    return `**${key}:** ${val}`;
  }

  private polishInlineProse(text: string): string {
    // Protect inline code spans
    const spans: string[] = [];
    let result = text.replace(/`[^`]+`/g, (m) => {
      const idx = spans.length;
      spans.push(m);
      return `__INLINE_CODE_${idx}__`;
    });

    // Collapse multiple spaces
    result = result.replace(/[ \t]{2,}/g, ' ');

    // Add missing space after comma/semicolon when followed by a letter (not numbers like 1,000)
    result = result.replace(/([,;])([A-Za-z])/g, '$1 $2');

    // Restore inline code spans
    result = result.replace(
      /__INLINE_CODE_(\d+)__/g,
      (_, idxStr) => spans[Number(idxStr)] ?? '',
    );

    return result.trim();
  }

  private capitalizeFirst(text: string): string {
    if (!text) return text;
    // Don't touch URLs, @mentions, #tags, inline code, or markdown links
    if (/^(https?:\/\/|[@#`\[])/.test(text)) return text;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private toTitleCase(text: string): string {
    const minor = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
    return text
      .toLowerCase()
      .split(/\s+/)
      .map((word, index) => {
        if (index > 0 && minor.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  private toTitleCaseIfLower(text: string): string {
    if (text === text.toLowerCase()) {
      return this.toTitleCase(text);
    }
    return text;
  }

  private deriveTitle(explicitTitle: string | undefined, content: string): string {
    const cleaned = (explicitTitle ?? '').trim();
    if (cleaned && !/^untitled(\s+note)?$/i.test(cleaned)) {
      return this.capitalizeFirst(cleaned.replace(/\s+/g, ' '));
    }

    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return 'Untitled Note';

    const first = lines[0]
      .replace(/^#{1,6}\s*/, '')
      .replace(/^[-*]\s*(\[[ x]\]\s*)?/, '')
      .replace(/\*\*/g, '')
      .trim();

    if (!first) return 'Untitled Note';
    const truncated = first.length > 72 ? `${first.slice(0, 69).trim()}...` : first;
    return this.capitalizeFirst(truncated);
  }

  private extractTags(content: string): string[] {
    const tags = new Set<string>();
    const hashtagMatches = content.match(/(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{1,24})/g) ?? [];
    for (const rawTag of hashtagMatches) {
      tags.add(rawTag.trim().slice(1).toLowerCase());
    }

    if (tags.size < 2) {
      for (const rule of TOPIC_RULES) {
        if (rule.pattern.test(content)) {
          tags.add(rule.tag);
        }
        if (tags.size >= 4) break;
      }
    }

    return Array.from(tags).slice(0, 6);
  }

  private buildSummary(content: string): string {
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('```'));

    if (lines.length === 0) return '';
    const first = lines[0]
      .replace(/^[-*]\s*(\[[ x]\]\s*)?/, '')
      .replace(/\*\*/g, '')
      .trim();

    return first.length > 140 ? `${first.slice(0, 137).trim()}...` : first;
  }

  private computeStats(content: string, rulesApplied: string[]): FormatStats {
    const lines = content ? content.split('\n') : [];
    const words = content
      .replace(/```[\s\S]*?```/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    let headingCount = 0;
    let taskCount = 0;
    let completedTaskCount = 0;
    let bulletCount = 0;

    for (const line of lines) {
      const t = line.trim();
      if (/^#{1,6}\s+/.test(t)) headingCount++;
      else if (/^[-*]\s+\[[xX]\]\s+/.test(t)) {
        taskCount++;
        completedTaskCount++;
      } else if (/^[-*]\s+\[\s\]\s+/.test(t)) {
        taskCount++;
      } else if (/^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t)) {
        bulletCount++;
      }
    }

    return {
      rulesApplied:
        rulesApplied.length > 0 ? rulesApplied : ['Clean structure verified'],
      wordCount: words.length,
      lineCount: lines.length,
      headingCount,
      taskCount,
      completedTaskCount,
      bulletCount,
      readingTimeMinutes: Math.max(1, Math.ceil(words.length / 200)),
    };
  }
}

