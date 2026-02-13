import type { User, Task, Document, Leave, Attendance } from './types';

// Mock data is no longer used, but the functions can be kept for now
// if they are used for generating placeholder content on pages that
// are not yet connected to Firestore.

export const users: User[] = [];

export const tasks: Task[] = [];

export const documents: Document[] = [];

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
