'use client';

import * as React from 'react';
import { collection, collectionGroup, query, doc } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';

import { useCollection, useFirebase, addDocumentNonBlocking, useMemoFirebase } from '@/firebase';
import type { User, Salary, SalaryStatus } from '@/lib/types';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

const payrollFormSchema = z.object({
  employeeId: z.string({ required_error: 'Please select an employee.' }),
  amount: z.coerce.number().min(1, 'Amount must be greater than 0.'),
  payPeriodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Please use YYYY-MM-DD format." }),
  payPeriodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Please use YYYY-MM-DD format." }),
});

type PayrollFormValues = z.infer<typeof payrollFormSchema>;

const statusColors: Record<SalaryStatus, string> = {
  Paid: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
};

export default function AdminPayrollPage() {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  
  const [isFormOpen, setIsFormOpen] = React.useState(false);

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);
  const { data: employees } = useCollection<User>(employeesQuery);

  const payrollQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'salaries'));
  }, [firestore]);
  const { data: payrolls, isLoading } = useCollection<Salary>(payrollQuery);
  
  const form = useForm<PayrollFormValues>({
    resolver: zodResolver(payrollFormSchema),
    defaultValues: {
      employeeId: undefined,
      amount: 0,
      payPeriodStart: '',
      payPeriodEnd: '',
    },
  });

  async function onSubmit(data: PayrollFormValues) {
    if (!firestore) return;
    
    const selectedEmployee = employees?.find(e => e.id === data.employeeId);
    if(!selectedEmployee) {
        toast({ variant: 'destructive', title: 'Error', description: 'Selected employee not found.' });
        return;
    }

    const payrollCollectionRef = collection(firestore, 'employees', data.employeeId, 'salaries');
    
    // Create a new document reference with a unique ID
    const newDocRef = doc(payrollCollectionRef);

    const newPayrollRecord: Omit<Salary, 'id'> & {id: string} = {
      id: newDocRef.id,
      ...data,
      status: 'Pending',
      payDate: new Date().toISOString().split('T')[0],
      dateCreated: new Date().toISOString(),
    };
    
    try {
      await addDocumentNonBlocking(payrollCollectionRef, newPayrollRecord);
      toast({
        title: 'Payroll Record Created',
        description: `Payroll record for ${selectedEmployee.fullName} has been created.`,
      });
      form.reset();
      setIsFormOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Creation Failed',
        description: 'Could not create the payroll record.',
      });
    }
  }
  
  return (
    <div className="space-y-6">
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogTrigger asChild>
          <Button>Create Payroll Record</Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Payroll Record</DialogTitle>
            <DialogDescription>
              Fill out the details below to create a new salary payment record.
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
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gross Amount</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="e.g., 5000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="payPeriodStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pay Period Start</FormLabel>
                    <FormControl>
                      <Input placeholder="YYYY-MM-DD" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="payPeriodEnd"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pay Period End</FormLabel>
                    <FormControl>
                      <Input placeholder="YYYY-MM-DD" {...field} />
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
                  {form.formState.isSubmitting ? 'Creating...' : 'Create Record'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Payroll History</CardTitle>
          <CardDescription>A complete overview of all payroll records.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Pay Period</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Pay Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">Loading payroll records...</TableCell>
                </TableRow>
              ) : payrolls && payrolls.length > 0 ? (
                payrolls.map(record => {
                  const employee = employees?.find(e => e.id === record.employeeId);
                  return (
                    <TableRow key={record.id}>
                      <TableCell>{employee?.fullName || 'N/A'}</TableCell>
                      <TableCell>{format(new Date(record.payPeriodStart), 'PPP')} - {format(new Date(record.payPeriodEnd), 'PPP')}</TableCell>
                      <TableCell>${record.amount.toFixed(2)}</TableCell>
                      <TableCell>{format(new Date(record.payDate), 'PPP')}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColors[record.status]}>{record.status}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">No payroll records found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
