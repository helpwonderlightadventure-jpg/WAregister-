import type { User, Task, Document, Leave, Attendance } from './types';

export const users: User[] = [
  {
    id: '1',
    employeeId: 'EMP001',
    fullName: 'Admin User',
    email: 'admin@officezen.com',
    jobTitle: 'System Administrator',
    contact: '123-456-7890',
    avatar: 'avatar-1',
    role: 'admin',
  },
  {
    id: '2',
    employeeId: 'EMP002',
    fullName: 'Alice Johnson',
    email: 'alice.j@officezen.com',
    jobTitle: 'Software Engineer',
    contact: '234-567-8901',
    avatar: 'avatar-2',
    role: 'employee',
  },
  {
    id: '3',
    employeeId: 'EMP003',
    fullName: 'Bob Williams',
    email: 'bob.w@officezen.com',
    jobTitle: 'Project Manager',
    contact: '345-678-9012',
    avatar: 'avatar-3',
    role: 'employee',
  },
  {
    id: '4',
    employeeId: 'EMP004',
    fullName: 'Charlie Brown',
    email: 'charlie.b@officezen.com',
    jobTitle: 'UX/UI Designer',
    contact: '456-789-0123',
    avatar: 'avatar-4',
    role: 'employee',
  },
  {
    id: '5',
    employeeId: 'EMP005',
    fullName: 'Diana Prince',
    email: 'diana.p@officezen.com',
    jobTitle: 'QA Tester',
    contact: '567-890-1234',
    avatar: 'avatar-5',
    role: 'employee',
  },
];

export const tasks: Task[] = [
  {
    id: 'T01',
    title: 'Develop Authentication Module',
    description: 'Implement login and signup functionality using Next.js and secure best practices.',
    deadline: '2024-08-15',
    status: 'Completed',
    employeeId: '2',
  },
  {
    id: 'T02',
    title: 'Design Dashboard UI',
    description: 'Create mockups and high-fidelity designs for the admin and employee dashboards.',
    deadline: '2024-08-10',
    status: 'Completed',
    employeeId: '4',
  },
  {
    id: 'T03',
    title: 'Setup Project Plan',
    description: 'Outline all milestones, deliverables, and timelines for the OfficeZen project.',
    deadline: '2024-08-05',
    status: 'Completed',
    employeeId: '3',
  },
  {
    id: 'T04',
    title: 'Implement Employee Dashboard',
    description: 'Build the frontend for the employee dashboard, including profile and work details.',
    deadline: '2024-08-25',
    status: 'In Progress',
    employeeId: '2',
  },
  {
    id: 'T05',
    title: 'Test Authentication Flow',
    description: 'Perform end-to-end testing on the user authentication and authorization system.',
    deadline: '2024-08-20',
    status: 'Pending',
    employeeId: '5',
  },
  {
    id: 'T06',
    title: 'Create Reusable UI Components',
    description: 'Develop a library of reusable components using shadcn/ui for consistency.',
    deadline: '2024-09-01',
    status: 'Pending',
    employeeId: '4',
  },
  {
    id: 'T07',
    title: 'Review Sprint 1 Deliverables',
    description: 'Lead the review meeting for the first sprint and gather feedback.',
    deadline: '2024-08-30',
    status: 'In Progress',
    employeeId: '3',
  },
];

export const documents: Document[] = [
    { id: 'D01', name: 'Onboarding Checklist.pdf', uploadDate: '2024-07-01', url: '#', employeeId: '2' },
    { id: 'D02', name: 'Performance Review Q2.docx', uploadDate: '2024-07-15', url: '#', employeeId: '2' },
    { id: 'D03', name: 'Project Brief - OfficeZen.pdf', uploadDate: '2024-07-20', url: '#', employeeId: '3' },
];

export const getLeaveDetails = (employeeId: string): Leave => {
    // Mock logic
    const baseLeave = { total: 20, used: 5 };
    return { ...baseLeave, remaining: baseLeave.total - baseLeave.used };
};

export const getAttendance = (employeeId: string): Attendance[] => {
    // Mock logic
    const today = new Date();
    const attendance: Attendance[] = [];
    for(let i = 0; i < 30; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        attendance.push({
            date: date.toISOString().split('T')[0],
            status: Math.random() > 0.1 ? 'Present' : 'Absent',
        })
    }
    return attendance.reverse();
}
