'use client';

import * as React from 'react';
import { collection, collectionGroup, query } from 'firebase/firestore';
import { format } from 'date-fns';

import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import type { User, AttendanceRecord, AttendanceStatus } from '@/lib/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const statusColors: Record<AttendanceStatus, string> = {
  Present: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  Absent: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
  "On Leave": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
};

export default function AdminAttendancePage() {
  const { firestore } = useFirebase();

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);
  const { data: employees } = useCollection<User>(employeesQuery);
  
  const attendanceQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'attendanceRecords'));
  }, [firestore]);
  const { data: attendanceRecords, isLoading } = useCollection<AttendanceRecord>(attendanceQuery);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Employee Attendance</CardTitle>
          <CardDescription>
            A complete log of employee attendance records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">Loading attendance records...</TableCell>
                </TableRow>
              ) : attendanceRecords && attendanceRecords.length > 0 ? (
                attendanceRecords.map(record => {
                  const employee = employees?.find(e => e.id === record.employeeId);
                  return (
                    <TableRow key={record.id}>
                      <TableCell>{employee?.fullName || record.employeeId}</TableCell>
                      <TableCell>{format(new Date(record.recordDate), 'PPP')}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColors[record.status]}>{record.status}</Badge>
                      </TableCell>
                      <TableCell>{record.checkInTime ? format(new Date(record.checkInTime), 'p') : 'N/A'}</TableCell>
                      <TableCell>{record.checkOutTime ? format(new Date(record.checkOutTime), 'p') : 'N/A'}</TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">No attendance records found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
