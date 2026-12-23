import { describe, it, expect, vi, beforeEach } from 'vitest';

let answers: Record<string, unknown> = {};
const asked: string[] = [];
vi.mock('../../src/lib/api', () => ({
  apiRequest: vi.fn(async (endpoint: string) => {
    const path = endpoint.split('?')[0];
    asked.push(path);
    return path in answers ? { success: true, data: answers[path] } : { success: false, status: 403, error: 'Not allowed' };
  }),
}));

import { activityLinks, leaveLinks, loadLinkedRecords } from '../../src/features/work/linkedRecords';
import { findTaskAssignmentLeaveConflicts } from '../../src/os/utils/hrMetrics';

const page = (data: unknown[]) => ({ data, pagination: { total: data.length, limit: 100, offset: 0 } });
beforeEach(() => { answers = {}; asked.length = 0; });

describe('linked records on the task screens', () => {
  it('come from the CRM and HR endpoints, with the signed-in user mapped to "me"', async () => {
    answers = {
      '/customers': page([{ id: 'c1', name: 'Salma' }]),
      '/crm/companies': page([{ id: 'co1', name: 'Lotus' }]),
      '/crm/deals': page([{ id: 'd1', title: 'Website' }]),
      '/crm/activities': page([]),
      '/hr/employees': [{ id: 'e1', userId: 'u1', fullName: 'Nour' }, { id: 'e2', userId: 'u2', fullName: 'Omar' }],
      '/hr/leave': [{ id: 'l1', user_id: 'u2', status: 'approved', start_date: '2026-12-20', end_date: '2026-12-24', employee: null }],
    };
    const links = await loadLinkedRecords('u1', { crm: true, hr: true });
    expect(links.contacts).toEqual([{ id: 'c1', name: 'Salma' }]);
    expect(links.deals).toEqual([{ id: 'd1', title: 'Website' }]);
    expect(links.employees.map((e) => e.teamMemberId)).toEqual(['me', 'u2']);
    expect(links.leaveRequests).toEqual([{ employeeId: 'e2', status: 'approved', startDate: '2026-12-20', endDate: '2026-12-24' }]);
  });

  it('a role that may not read a module sees no links from it, not an error', async () => {
    answers = { '/customers': page([{ id: 'c1', name: 'Salma' }]) };
    const links = await loadLinkedRecords('u1', { crm: true, hr: true });
    expect(links.contacts).toHaveLength(1);
    expect(links.deals).toEqual([]);
    expect(links.employees).toEqual([]);
  });

  it('asks nothing of modules the business has switched off', async () => {
    await loadLinkedRecords('u1', { crm: false, hr: false });
    expect(asked).toEqual([]);
  });

  it('a task due during approved leave is flagged', () => {
    const employees = [{ id: 'e2', teamMemberId: 'u2', name: 'Omar', nameAr: 'Omar' }];
    const leave = leaveLinks([{ user_id: 'u2', status: 'approved', start_date: '2026-12-20', end_date: '2026-12-24', employee: null }], [{ id: 'e2', userId: 'u2' }]);
    const task = { id: 't1', title: 'Fit-out', status: 'To Do', assigneeId: 'u2', dueDate: '2026-12-22' } as any;
    expect(findTaskAssignmentLeaveConflicts([task], employees, leave, '2026-12-01').map((c) => c.taskId)).toEqual(['t1']);
    expect(findTaskAssignmentLeaveConflicts([{ ...task, dueDate: '2026-12-25' }], employees, leave, '2026-12-01')).toEqual([]);
  });

  it('puts dated activities on the calendar and leaves notes out', () => {
    const row = { title: 'Call', done_at: null, assignee_user_id: 'u1', deal_id: null, customer_id: 'c1' };
    const out = activityLinks([{ ...row, id: 'a1', kind: 'meeting', due_at: '2026-12-22T10:00:00Z' }, { ...row, id: 'a2', kind: 'note', due_at: '2026-12-22' }, { ...row, id: 'a3', kind: 'call', due_at: null }] as any, 'u1');
    expect(out.map((a) => [a.id, a.type, a.ownerId])).toEqual([['a1', 'Meeting', 'me']]);
  });
});
