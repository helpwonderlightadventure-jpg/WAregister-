export type User = {
  id: string;
  uid: string;
  employeeId: string;
  fullName: string;
  email: string;
  jobTitle: string;
  contact: string;
  avatar: string;
  role: 'admin' | 'employee';
  hireDate: string;
  dateCreated: string;
  lastUpdated: string;
};

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Late';

export type Task = {
  id: string;
  title: string;
  description: string;
  deadline: string; // YYYY-MM-DD
  status: TaskStatus;
  employeeId: string;
};

export type Document = {
  id: string;
  fileName: string;
  uploadDate: string; // YYYY-MM-DD
  fileUrl: string;
  employeeId: string;
  fileType: string;
  description?: string;
};

export type Attendance = {
  date: string; // YYYY-MM-DD
  status: 'Present' | 'Absent';
};

export type Leave = {
  total: number;
  used: number;
  remaining: number;
};
