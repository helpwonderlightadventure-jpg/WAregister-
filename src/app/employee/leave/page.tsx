'use client';

import * as React from 'react';
import { collection, doc, query } from 'firebase/firestore';
import { format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CalendarIcon, Plane } from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { useCollection, useFirebase, setDocumentNonBlocking, useMemoFirebase } from '@/firebase';
import type { LeaveRequest, LeaveRequestStatus } from '@/lib/types';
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
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';


const leaveRequestFormSchema = z.object({
  leaveType: z.string().min(1, 'Please specify the type of leave.'),
  dates: z.object({
    from: z.date({ required_error: 'A start date is required.' }),
    to: z.date({ required_error: 'An end date is required.' }),
  }, { required_error: 'Please select a date range.' }),
  reason: z.string().min(1, 'Please provide a reason for your leave.'),
});


type LeaveRequestFormValues = z.infer<typeof leaveRequestFormSchema>;

const statusColors: Record<LeaveRequestStatus, string> = {
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
  Approved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  Rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
  Cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-400 border-gray-300 dark:border-gray-600",
};


export default function EmployeeLeavePage() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = React.useState(false);

  const leaveRequestsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(firestore, 'employees', user.uid, 'leaveRequests'));
  }, [firestore, user]);

  const { data: leaveRequests, isLoading } = useCollection<LeaveRequest>(leaveRequestsQuery);

  const form = useForm<LeaveRequestFormValues>({
    resolver: zodResolver(leaveRequestFormSchema),
    defaultValues: {
      leaveType: '',
      reason: '',
    },
  });

  async function onSubmit(data: LeaveRequestFormValues) {
    if (!firestore || !user || !data.dates?.from || !data.dates?.to) return;
    
    const leaveRequestsCollectionRef = collection(firestore, 'employees', user.uid, 'leaveRequests');
    const newDocRef = doc(leaveRequestsCollectionRef);

    const newLeaveRequest: Omit<LeaveRequest, 'id'> = {
      employeeId: user.uid,
      requestDate: new Date().toISOString(),
      startDate: data.dates.from.toISOString(),
      endDate: data.dates.to.toISOString(),
      leaveType: data.leaveType,
      reason: data.reason,
      status: 'Pending',
    };

    try {
      await setDocumentNonBlocking(newDocRef, {id: newDocRef.id, ...newLeaveRequest}, {merge: false});
      toast({
        title: 'Request Submitted',
        description: `Your leave request has been submitted for approval.`,
      });
      form.reset();
      setIsFormOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Submission Failed',
        description: 'Could not submit your leave request.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold font-headline">My Leave Requests</h1>
         <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plane className="mr-2 h-4 w-4" />
                New Leave Request
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Submit a Leave Request</DialogTitle>
                <DialogDescription>
                  Fill out the form below. Your request will be sent to an administrator for approval.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                  <FormField
                    control={form.control}
                    name="leaveType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Leave Type</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Annual, Sick, Personal" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dates"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Leave Dates</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                id="date"
                                variant={"outline"}
                                className={cn(
                                  "w-full justify-start text-left font-normal",
                                  !field.value?.from && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {field.value?.from ? (
                                  field.value.to ? (
                                    <>
                                      {format(field.value.from, "LLL dd, y")} -{" "}
                                      {format(field.value.to, "LLL dd, y")}
                                    </>
                                  ) : (
                                    format(field.value.from, "LLL dd, y")
                                  )
                                ) : (
                                  <span>Pick a date range</span>
                                )}
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              initialFocus
                              mode="range"
                              defaultMonth={field.value?.from}
                              selected={field.value as DateRange}
                              onSelect={field.onChange}
                              numberOfMonths={2}
                              disabled={(date) => date < new Date(new Date().setHours(0,0,0,0))}
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reason"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reason</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Please provide a brief reason for your leave." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                      {form.formState.isSubmitting ? 'Submitting...' : 'Submit Request'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Request History</CardTitle>
          <CardDescription>
            A log of your past and current leave requests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dates</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">Loading your requests...</TableCell>
                </TableRow>
              ) : leaveRequests && leaveRequests.length > 0 ? (
                leaveRequests.map(request => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">{format(new Date(request.startDate), 'PPP')} - {format(new Date(request.endDate), 'PPP')}</TableCell>
                    <TableCell>{request.leaveType}</TableCell>
                    <TableCell className="max-w-xs truncate">{request.reason}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusColors[request.status]}>{request.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">You haven't made any leave requests yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
