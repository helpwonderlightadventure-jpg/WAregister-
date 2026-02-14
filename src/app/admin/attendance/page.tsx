
'use client';

import * as React from 'react';
import { collection, collectionGroup, query, doc } from 'firebase/firestore';
import { format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { useCollection, useFirebase, useMemoFirebase, setDocumentNonBlocking } from '@/firebase';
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
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const attendanceFormSchema = z.object({
  employeeId: z.string({ required_error: 'Please select an employee.' }),
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Please use YYYY-MM-DD format." }),
  status: z.enum(['Present', 'Absent', 'On Leave']),
  checkInTime: z.string().regex(/^\d{2}:\d{2}$/, { message: "Please use HH:MM format." }).optional().or(z.literal('')),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}$/, { message: "Please use HH:MM format." }).optional().or(z.literal('')),
});

type AttendanceFormValues = z.infer<typeof attendanceFormSchema>;

const statusColors: Record<AttendanceStatus, string> = {
  Present: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  Absent: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
  "On Leave": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
};

export default function AdminAttendancePage() {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = React.useState(false);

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

  const form = useForm<AttendanceFormValues>({
    resolver: zodResolver(attendanceFormSchema),
    defaultValues: {
      employeeId: undefined,
      recordDate: '',
      status: 'Present',
      checkInTime: '',
      checkOutTime: '',
    },
  });

  async function onSubmit(data: AttendanceFormValues) {
    if (!firestore) return;
    
    const attendanceCollectionRef = collection(firestore, 'employees', data.employeeId, 'attendanceRecords');
    const newDocRef = doc(attendanceCollectionRef);

    const checkInISO = data.checkInTime ? new Date(`${data.recordDate}T${data.checkInTime}`).toISOString() : undefined;
    const checkOutISO = data.checkOutTime ? new Date(`${data.recordDate}T${data.checkOutTime}`).toISOString() : undefined;

    const newAttendanceRecord: Omit<AttendanceRecord, 'id'> & {id: string} = {
      id: newDocRef.id,
      employeeId: data.employeeId,
      recordDate: new Date(data.recordDate).toISOString(),
      status: data.status,
      checkInTime: checkInISO,
      checkOutTime: checkOutISO,
    };
    
    try {
      await setDocumentNonBlocking(newDocRef, newAttendanceRecord, { merge: false });
      toast({
        title: 'Attendance Record Added',
        description: `Record for ${data.recordDate} has been created.`,
      });
      form.reset();
      setIsFormOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Creation Failed',
        description: 'Could not create the attendance record.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold font-headline">Employee Attendance</h1>
         <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button>Add Record</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Add Attendance Record</DialogTitle>
                <DialogDescription>
                  Fill out the form to add a new attendance log for an employee.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="employeeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employee</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select an employee" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {employees?.map(employee => (
                              <SelectItem key={employee.id} value={employee.id}>
                                {employee.fullName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="recordDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date</FormLabel>
                        <FormControl>
                          <Input placeholder="YYYY-MM-DD" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                <SelectValue placeholder="Select status" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="Present">Present</SelectItem>
                                <SelectItem value="Absent">Absent</SelectItem>
                                <SelectItem value="On Leave">On Leave</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="checkInTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Check-in Time (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="HH:MM" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="checkOutTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Check-out Time (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="HH:MM" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                      {form.formState.isSubmitting ? 'Adding...' : 'Add Record'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Attendance Log</CardTitle>
          <CardDescription>
            A complete log of all employee attendance records.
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

    