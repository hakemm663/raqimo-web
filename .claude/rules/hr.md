---
paths:
  - "src/os/hr/**"
  - "src/os/components/hr/**"
---

HR (sections `hr-overview`, `hr-employees`, `hr-attendance`, `hr-shifts`, `hr-leave`, `hr-approvals`, `hr-roles`, `hr-performance`, module `attendance`; approvals and roles are `managerOnly`): employees, geofenced attendance, shifts, leave, documents, goals and reviews.

- Key files: `src/os/hr/hrApi.ts` (every `/hr/...` call and the types), `src/os/hr/ui.tsx` (`useHrContext` → `{ isAr, t, role, isManager }`, `useLoad`, `Modal`, form styles; also reused by the social inbox), pages in `src/os/components/hr/` (`TeamOverviewEmployees.tsx`, `AttendanceShiftsPage.tsx`, `LocationAttendancePanel.tsx`, `LeaveRolesPerformancePage.tsx`).
- Roles: `isManager` is owner or admin, from the backend's `serverRole` (never from local state). The UI hides manager actions; the backend enforces them (`@Roles` + RLS). Access roles: owner, admin, accountant, viewer, sales, courier, staff, cashier.
- Creating an employee can also create their login: `createEmployee` returns `account.{ accountCreated, credentialsSent, message }`; `invite(id)` and `loginLink(id)` (re)send access. Show the backend's message; email delivery can be off in an environment (no Mailjet keys), so never claim "sent" unless `sent`/`credentialsSent` is true.
- First login: a user with `user_metadata.must_change_password === true` sees `FirstPasswordScreen` (gate in `src/App.tsx`) before the app.
- Attendance: `clockIn(lat, lng)` sends the browser position (`navigator.geolocation.getCurrentPosition` in `LocationAttendancePanel.tsx`); the backend decides `within_geofence` and `distance_m` against the business geofence from `/hr/attendance/today`. A denied permission must still let the person see why, not fail silently. Geolocation needs `geolocation=(self)` in the `Permissions-Policy` header (`vercel.json`).
- Documents: upload with a signed URL (`/hr/documents/upload-url` → PUT → `POST /hr/employees/:id/documents`), open with a short-lived `documentUrl(id)`; never store public URLs.
- Archive, not delete: `archive`/`restore` employees; the backend syncs their `business_members` role.
- Test: `npm run build`, `npm test`; UI `AUDIT_ONLY=hr-overview,hr-employees,hr-attendance,hr-leave npm run ui:audit`. Geofence flows need a browser with a mocked position (Playwright `geolocation` + `permissions`).
