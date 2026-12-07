import { describe, expect, it } from 'vitest';
import { FormatterService } from './formatter.service.js';

describe('FormatterService', () => {
  const formatter = new FormatterService();

  it('promotes section headers, tasks, bullets, and key-value pairs on messy notes', () => {
    const raw = `meeting notes:
owner: Alice
[] send proposal
* review budget,timeline,and scope
1) finalize slides
we need to ship this by friday #planning`;

    const result = formatter.format({ title: '', rawContent: raw });

    expect(result.title).toBe('Meeting Notes');
    expect(result.formattedContent).toContain('## Meeting Notes');
    expect(result.formattedContent).toContain('- **Owner:** Alice');
    expect(result.formattedContent).toContain('- [ ] Send proposal');
    expect(result.formattedContent).toContain('- Review budget, timeline, and scope');
    expect(result.formattedContent).toContain('1. Finalize slides');
    expect(result.formattedContent).toContain('We need to ship this by friday #planning.');
    expect(result.tags).toContain('planning');
    expect(result.stats.taskCount).toBe(1);
    expect(result.stats.headingCount).toBe(1);
  });

  it('preserves fenced code blocks untouched', () => {
    const raw = `notes:
\`\`\`ts
const x=1; //  keep   exact spacing
\`\`\``;

    const result = formatter.format({ title: 'Code Note', rawContent: raw });
    expect(result.formattedContent).toContain('const x=1; //  keep   exact spacing');
  });

  it('preserves raw content when autoFormat is false', () => {
    const raw = 'raw   text\nwithout   formatting';
    const result = formatter.format({
      title: 'Raw Note',
      rawContent: raw,
      autoFormat: false,
    });
    expect(result.formattedContent).toBe(raw);
    expect(result.stats.rulesApplied).toEqual(['Raw mode preserved']);
  });
});

