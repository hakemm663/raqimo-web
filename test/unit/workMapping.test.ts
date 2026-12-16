/**
 * Task/project mapping between the backend work tables and the task screens
 * (src/features/work/workMapping.ts). Enum literals mirror raqimo-backend
 * src/modules/work/work.dto.ts.
 */
import { describe, it, expect } from 'vitest';
import { ME, isServerId, projectIn, projectOut, taskIn, taskOut, taskStatusIn, taskStatusOut, userOut } from '../../src/features/work/workMapping';

const BACKEND_TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'review', 'blocked', 'done', 'cancelled'];
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const proj = '33333333-3333-4333-8333-333333333333';

describe('work mapping', () => {
  it('round-trips every backend task status', () => {
    for (const s of BACKEND_TASK_STATUSES) expect(taskStatusOut(taskStatusIn(s))).toBe(s);
  });

  it('maps a backend task row for the screens, with the caller as "me"', () => {
    const t = taskIn({ id: 'x', title: 'Logo', status: 'in_progress', priority: 'high', project_id: proj, assignee_user_id: me,
      due_date: '2026-12-20', estimate_minutes: 90, tags: ['design'], created_at: '2026-12-15T10:00:00Z' }, me);
    expect(t).toMatchObject({ status: 'In Progress', priority: 'High', projectId: proj, assigneeId: ME, dueDate: '2026-12-20', estimatedMinutes: 90, labels: ['design'] });
    expect(taskIn({ id: 'y', assignee_user_id: other }, me).assigneeId).toBe(other);
  });

  it('sends only the changed fields, with backend names and values', () => {
    expect(taskOut({ status: 'Done' }, me)).toEqual({ status: 'done' });
    expect(taskOut({ assigneeId: ME, dueDate: '' }, me)).toEqual({ assigneeUserId: me, dueDate: null });
    expect(taskOut({ projectId: 'pj_local' }, me)).toEqual({ projectId: null });
    expect(taskOut({ priority: 'No Priority', labels: ['a'] }, me)).toEqual({ priority: 'none', tags: ['a'] });
  });

  it('drops people who are not real members', () => {
    expect(userOut('emp_local_1', me)).toBeNull();
    expect(userOut(ME, me)).toBe(me);
    expect(userOut(other, me)).toBe(other);
    expect(isServerId('tk_123')).toBe(false);
  });

  it('maps projects both ways', () => {
    const p = projectIn({ id: proj, name: 'Rebrand', status: 'on_hold', board_template: 'client', budget: '5000', owner_user_id: me, members: [{ user_id: other }] }, me);
    expect(p).toMatchObject({ status: 'On Hold', templateId: 'client', budget: 5000, ownerId: ME, memberIds: [other] });
    expect(projectOut({ status: 'Completed', templateId: 'software', budget: 0 }, me)).toEqual({ status: 'done', boardTemplate: 'software', budget: null });
  });
});
