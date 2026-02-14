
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

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Late' | 'Submitted';

export type Task = {
  id: string;
  title: string;
  description: string;
  deadline?: string; // YYYY-MM-DD
  status: TaskStatus;
  employeeId: string;
  employeeEmail: string;
  assignedBy: string;
  assignedDate: string;
  completionDate?: string;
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

export type AttendanceStatus = 'Present' | 'Absent' | 'On Leave';

export type AttendanceRecord = {
  id: string;
  employeeId: string;
  recordDate: string; // date
  status: AttendanceStatus;
  checkInTime?: string; // date-time
  checkOutTime?: string; // date-time
};

export type LeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export type LeaveRequest = {
  id: string;
  employeeId: string;
  requestDate: string; // date-time
  startDate: string; // date
  endDate: string; // date
  leaveType: string;
  reason: string;
  status: LeaveRequestStatus;
  approvedById?: string;
};

export type SalaryStatus = 'Paid' | 'Pending';

export type Salary = {
  id: string;
  employeeId: string;
  amount: number;
  payDate: string; // date
  payPeriodStart: string; // date
  payPeriodEnd: string; // date
  status: SalaryStatus;
  dateCreated: string; // date-time
};

export type LeaveBalance = {
  id: string;
  employeeId: string;
  leaveType: string;
  total: number;
  used: number;
  remaining: number;
};
