'use client';

import * as React from 'react';
import { collection, collectionGroup, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { format, differenceInCalendarDays } from 'date-fns';

import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import type { User, LeaveRequest, LeaveRequestStatus, LeaveBalance } from '@/lib/types';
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
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';

const statusColors: Record<LeaveRequestStatus, string> = {
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
  Approved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  Rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
  Cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-400 border-gray-300 dark:border-gray-600",
};

export default function AdminLeavePage() {
  const { firestore } = useFirebase();
  const { toast } = useToast();

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);
  const { data: employees, isLoading: isEmployeesLoading } = useCollection<User>(employeesQuery);
  
  const leaveRequestsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'leaveRequests'));
  }, [firestore]);
  const { data: leaveRequests, isLoading: isLeaveRequestsLoading } = useCollection<LeaveRequest>(leaveRequestsQuery);

  const leaveBalancesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'leaveBalances'));
  }, [firestore]);
  const { data: leaveBalances, isLoading: isLeaveBalancesLoading } = useCollection<LeaveBalance>(leaveBalancesQuery);

  const isLoading = isEmployeesLoading || isLeaveRequestsLoading || isLeaveBalancesLoading;

  const handleStatusUpdate = async (request: LeaveRequest, newStatus: LeaveRequestStatus) => {
    if (!firestore || request.status === newStatus) return;

    const requestRef = doc(firestore, 'employees', request.employeeId, 'leaveRequests', request.id);
    const originalStatus = request.status;

    try {
        const batch = writeBatch(firestore);
        
        // Update the leave request status
        batch.update(requestRef, { status: newStatus });

        // Adjust leave balance if status is changing to or from 'Approved'
        const leaveDuration = differenceInCalendarDays(new Date(request.endDate), new Date(request.startDate)) + 1;

        if (leaveDuration > 0) {
            const balanceQuery = query(
                collection(firestore, 'employees', request.employeeId, 'leaveBalances'),
                where('leaveType', '==', request.leaveType)
            );
            const balanceSnapshot = await getDocs(balanceQuery);

            if (!balanceSnapshot.empty) {
                const balanceDoc = balanceSnapshot.docs[0];
                const balanceData = balanceDoc.data() as LeaveBalance;
                let used = balanceData.used;

                if (originalStatus !== 'Approved' && newStatus === 'Approved') {
                    // Newly Approved: decrease remaining days
                    used += leaveDuration;
                } else if (originalStatus === 'Approved' && newStatus !== 'Approved') {
                    // No longer Approved: increase remaining days
                    used -= leaveDuration;
                }
                
                if (used !== balanceData.used) {
                    const remaining = balanceData.total - used;
                    batch.update(balanceDoc.ref, { used, remaining });
                }
            }
        }

        await batch.commit();
      
        toast({
            title: `Request Status Updated`,
            description: `Leave request has been set to ${newStatus.toLowerCase()}.`,
        });

    } catch (error) {
        console.error("Error updating status and balance:", error);
        toast({
            variant: 'destructive',
            title: 'Update Failed',
            description: 'Could not update the leave request and/or balance.',
        });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Leave Requests</CardTitle>
          <CardDescription>
            Review and manage all employee leave requests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Remaining Balance</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">Loading leave requests...</TableCell>
                </TableRow>
              ) : leaveRequests && leaveRequests.length > 0 ? (
                leaveRequests.map(request => {
                  const employee = employees?.find(e => e.id === request.employeeId);
                  const balance = leaveBalances?.find(b => b.employeeId === request.employeeId && b.leaveType === request.leaveType);
                  return (
                    <TableRow key={request.id}>
                      <TableCell>{employee?.fullName || request.employeeId}</TableCell>
                      <TableCell>{format(new Date(request.startDate), 'PPP')} - {format(new Date(request.endDate), 'PPP')}</TableCell>
                      <TableCell>{request.leaveType}</TableCell>
                      <TableCell>
                        {balance !== undefined ? `${balance.remaining} days` : <span className="text-muted-foreground">N/A</span>}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{request.reason}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColors[request.status]}>{request.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Change Status</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => handleStatusUpdate(request, 'Approved')}>
                              Approve
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusUpdate(request, 'Rejected')}>
                              Reject
                            </DropdownMenuItem>
                             <DropdownMenuItem onClick={() => handleStatusUpdate(request, 'Pending')}>
                              Set to Pending
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusUpdate(request, 'Cancelled')}>
                              Cancel
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">No leave requests found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
