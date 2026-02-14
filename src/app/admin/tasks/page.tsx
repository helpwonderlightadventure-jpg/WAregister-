'use client';

import * as React from 'react';
import {
  collection,
  query,
  doc,
} from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { CheckCircle, Clock, Users, FileText, CalendarIcon } from 'lucide-react';

import { useCollection, useFirebase, addDocumentNonBlocking, useMemoFirebase, useDoc } from '@/firebase';
import type { User, Task, TaskStatus } from '@/lib/types';
import { generateAssignmentEmail } from '@/ai/flows/generate-assignment-email-flow';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

const taskFormSchema = z.object({
  employeeId: z.string({ required_error: 'Please select an employee.' }),
  title: z.string().min(1, 'Task title is required.'),
  description: z.string().min(1, 'Task description is required.'),
  deadline: z.date({
    required_error: "A deadline is required.",
  }),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

const statusColors: Record<TaskStatus, string> = {
  Completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  "In Progress": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400 border-blue-300 dark:border-blue-600",
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
  Late: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
};

export default function AdminTasksPage() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  
  const [isAssignDialogOpen, setIsAssignDialogOpen] = React.useState(false);

  const adminUserDocRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, 'employees', user.uid);
  }, [user, firestore]);
  const { data: adminUser } = useDoc<User>(adminUserDocRef);

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);
  const { data: employees } = useCollection<User>(employeesQuery);

  const tasksQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'tasks'));
  }, [firestore]);
  const { data: tasks, isLoading } = useCollection<Task>(tasksQuery);
  
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
  });

  async function onAssignSubmit(data: TaskFormValues) {
    if (!firestore || !adminUser) return;
    
    const selectedEmployee = employees?.find(e => e.id === data.employeeId);
    if(!selectedEmployee) {
        toast({ variant: 'destructive', title: 'Error', description: 'Selected employee not found.' });
        return;
    }

    const tasksCollectionRef = collection(firestore, 'tasks');
    const newTask: Omit<Task, 'id' | 'completionDate'> = {
      title: data.title,
      description: data.description,
      deadline: format(data.deadline, 'yyyy-MM-dd'),
      employeeId: data.employeeId,
      status: 'Pending',
      employeeEmail: selectedEmployee.email,
      assignedBy: adminUser.fullName,
      assignedDate: new Date().toISOString(),
    };
    
    try {
      await addDocumentNonBlocking(tasksCollectionRef, newTask);
      toast({
        title: 'Task Assigned',
        description: `${data.title} has been assigned to ${selectedEmployee.fullName}.`,
      });

      // Trigger Genkit flow to send email
      try {
        await generateAssignmentEmail({
          workTitle: data.title,
          workDescription: data.description,
          deadlineDate: format(data.deadline, 'PPP'), // Format for human readability in email
          employeeEmail: selectedEmployee.email,
          employeeId: selectedEmployee.employeeId,
        });
        toast({
            title: 'Email Sent',
            description: `Notification email sent to ${selectedEmployee.fullName}.`,
        });
      } catch (emailError) {
          toast({
            variant: 'destructive',
            title: 'Email Failed',
            description: 'The task was assigned, but the notification email could not be sent.',
          });
      }

      form.reset();
      setIsAssignDialogOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Assignment Failed',
        description: 'Could not assign the task.',
      });
    }
  }
  
  return (
    <div className="space-y-6">
       <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
          <DialogTrigger asChild>
            <Button>Assign New Task</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Assign New Work Task</DialogTitle>
              <DialogDescription>
                Fill out the details below to assign a new task to an employee.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onAssignSubmit)} className="space-y-4">
                 <FormField
                  control={form.control}
                  name="employeeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assign To</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select an employee" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {employees?.map(employee => (
                            <SelectItem key={employee.id} value={employee.id}>
                              {employee.fullName} ({employee.email})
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
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Task Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Prepare quarterly report" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Task Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Provide a detailed description of the task..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Deadline</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date < new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                   <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                   </DialogClose>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting ? 'Assigning...' : 'Assign Task'}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        <Card>
            <CardHeader>
                <CardTitle>All Work Tasks</CardTitle>
                <CardDescription>A complete overview of all tasks assigned across the organization.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Task</TableHead>
                            <TableHead>Assigned To</TableHead>
                            <TableHead>Deadline</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">Loading tasks...</TableCell>
                            </TableRow>
                        ) : tasks && tasks.length > 0 ? (
                            tasks.map(task => {
                                const employee = employees?.find(e => e.id === task.employeeId);
                                return (
                                    <TableRow key={task.id}>
                                        <TableCell className="font-medium">{task.title}</TableCell>
                                        <TableCell>{employee?.fullName || 'N/A'}</TableCell>
                                        <TableCell>{format(new Date(task.deadline), 'PPP')}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className={statusColors[task.status]}>{task.status}</Badge>
                                        </TableCell>
                                    </TableRow>
                                )
                            })
                        ) : (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">No tasks found.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
  );
}
