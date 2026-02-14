
'use client';

import * as React from 'react';
import { collection, collectionGroup, doc, query } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { useCollection, useFirebase, setDocumentNonBlocking, useMemoFirebase } from '@/firebase';
import type { User, LeaveBalance } from '@/lib/types';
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
import { Pen } from 'lucide-react';

const balanceFormSchema = z.object({
  employeeId: z.string({ required_error: 'Please select an employee.' }),
  leaveType: z.string().min(1, 'Leave type is required.'),
  total: z.coerce.number().min(0, 'Total must be a positive number.'),
  used: z.coerce.number().min(0, 'Used must be a positive number.'),
});

type BalanceFormValues = z.infer<typeof balanceFormSchema>;

export default function AdminLeaveBalancesPage() {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [selectedBalance, setSelectedBalance] = React.useState<LeaveBalance | null>(null);

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);
  const { data: employees } = useCollection<User>(employeesQuery);

  const leaveBalancesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'leaveBalances'));
  }, [firestore]);
  const { data: leaveBalances, isLoading } = useCollection<LeaveBalance>(leaveBalancesQuery);
  
  const balancesByEmployee = React.useMemo(() => {
    if (!leaveBalances) return {};
    return leaveBalances.reduce((acc, balance) => {
        if (!acc[balance.employeeId]) {
            acc[balance.employeeId] = [];
        }
        acc[balance.employeeId].push(balance);
        return acc;
    }, {} as Record<string, LeaveBalance[]>);
  }, [leaveBalances]);

  const form = useForm<BalanceFormValues>({
    resolver: zodResolver(balanceFormSchema),
    defaultValues: {
      employeeId: '',
      leaveType: 'Annual',
      total: 0,
      used: 0,
    },
  });
  
  React.useEffect(() => {
    if (selectedBalance) {
      form.reset({
        employeeId: selectedBalance.employeeId,
        leaveType: selectedBalance.leaveType,
        total: selectedBalance.total,
        used: selectedBalance.used,
      });
    } else {
        form.reset({
            employeeId: '',
            leaveType: 'Annual',
            total: 0,
            used: 0,
        });
    }
  }, [selectedBalance, form, isFormOpen]);

  const handleEdit = (balance: LeaveBalance) => {
    setSelectedBalance(balance);
    setIsFormOpen(true);
  };
  
  const handleAddNew = () => {
    setSelectedBalance(null);
    setIsFormOpen(true);
  }

  async function onSubmit(data: BalanceFormValues) {
    if (!firestore) return;

    const remaining = data.total - data.used;
    if (remaining < 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid Balance',
        description: 'Used days cannot be greater than total days.',
      });
      return;
    }
    
    let docRef;
    if (selectedBalance) {
        // Editing existing balance
        docRef = doc(firestore, 'employees', selectedBalance.employeeId, 'leaveBalances', selectedBalance.id);
    } else {
        // Creating new balance
        const balanceCollectionRef = collection(firestore, 'employees', data.employeeId, 'leaveBalances');
        docRef = doc(balanceCollectionRef); // Create a new doc with a generated ID
    }

    const newBalanceData: LeaveBalance = {
      id: docRef.id,
      employeeId: data.employeeId,
      leaveType: data.leaveType,
      total: data.total,
      used: data.used,
      remaining: remaining,
    };
    
    try {
      await setDocumentNonBlocking(docRef, newBalanceData, { merge: !selectedBalance });
      toast({
        title: selectedBalance ? 'Balance Updated' : 'Balance Created',
        description: `Leave balance for ${data.leaveType} leave has been saved.`,
      });
      setIsFormOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not save the leave balance.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold font-headline">Leave Balances</h1>
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
                <Button onClick={handleAddNew}>Add/Edit Balance</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{selectedBalance ? 'Edit' : 'Add'} Leave Balance</DialogTitle>
                <DialogDescription>
                  Set the leave details for an employee.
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
                        <Select onValueChange={field.onChange} defaultValue={field.value} disabled={!!selectedBalance}>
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
                    name="leaveType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Leave Type</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Annual, Sick" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="total"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Total Days</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="used"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Used Days</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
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
                      {form.formState.isSubmitting ? 'Saving...' : 'Save Balance'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Employee Leave Overview</CardTitle>
          <CardDescription>
            A summary of leave balances for all employees.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Leave Type</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Used</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">Loading leave balances...</TableCell>
                </TableRow>
              ) : employees && employees.length > 0 ? (
                employees.map(employee => {
                  const employeeBalances = balancesByEmployee[employee.id] || [];
                  if (employeeBalances.length === 0) {
                    return (
                        <TableRow key={employee.id}>
                            <TableCell>{employee.fullName}</TableCell>
                            <TableCell colSpan={4} className="text-muted-foreground">No balances found</TableCell>
                            <TableCell className="text-right">
                                {/* The main button can also be used to add a first balance */}
                            </TableCell>
                        </TableRow>
                    )
                  }
                  return employeeBalances.map((balance, index) => (
                    <TableRow key={balance.id}>
                      {index === 0 && <TableCell rowSpan={employeeBalances.length} className="align-top font-medium">{employee.fullName}</TableCell>}
                      <TableCell>{balance.leaveType}</TableCell>
                      <TableCell>{balance.total}</TableCell>
                      <TableCell>{balance.used}</TableCell>
                      <TableCell className="font-semibold">{balance.remaining}</TableCell>
                       <TableCell className="text-right">
                         <Button variant="ghost" size="icon" onClick={() => handleEdit(balance)}>
                            <Pen className="h-4 w-4" />
                            <span className="sr-only">Edit</span>
                         </Button>
                      </TableCell>
                    </TableRow>
                  ))
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">No employees found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
