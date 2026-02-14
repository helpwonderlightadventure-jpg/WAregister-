
'use client';

import * as React from 'react';
import {
  collection,
  doc,
  query,
  deleteDoc,
  setDoc,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { MoreHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { useCollection, useFirebase, updateDocumentNonBlocking, useMemoFirebase, setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import type { User } from '@/lib/types';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';

const employeeFormSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  employeeId: z.string().min(1, 'Employee ID is required'),
  jobTitle: z.string().min(1, 'Job title is required'),
  role: z.enum(['admin', 'employee']),
});

const addEmployeeFormSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  employeeId: z.string().min(1, 'Employee ID is required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  jobTitle: z.string().min(1, 'Job title is required'),
  role: z.enum(['admin', 'employee']),
});

type EmployeeFormValues = z.infer<typeof employeeFormSchema>;
type AddEmployeeFormValues = z.infer<typeof addEmployeeFormSchema>;

export default function AdminEmployeesPage() {
  const { firestore, auth, user: currentUser } = useFirebase();
  const { toast } = useToast();

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'employees'));
  }, [firestore]);

  const { data: employees, isLoading } = useCollection<User>(employeesQuery);

  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [selectedEmployee, setSelectedEmployee] = React.useState<User | null>(null);

  const editForm = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: {
      fullName: '',
      employeeId: '',
      jobTitle: '',
      role: 'employee',
    },
  });
  
  const addForm = useForm<AddEmployeeFormValues>({
    resolver: zodResolver(addEmployeeFormSchema),
    defaultValues: {
      fullName: '',
      employeeId: '',
      email: '',
      password: '',
      jobTitle: '',
      role: 'employee',
    }
  });

  React.useEffect(() => {
    if (selectedEmployee) {
      editForm.reset({
        fullName: selectedEmployee.fullName,
        employeeId: selectedEmployee.employeeId,
        jobTitle: selectedEmployee.jobTitle,
        role: selectedEmployee.role,
      });
    }
  }, [selectedEmployee, editForm]);
  
  const handleEdit = (employee: User) => {
    setSelectedEmployee(employee);
    setIsEditDialogOpen(true);
  };
  
  const handleDelete = async (employeeId: string) => {
    if (!firestore) return;
    try {
      await deleteDoc(doc(firestore, 'employees', employeeId));
      toast({
        title: 'Employee Deleted',
        description: 'The employee has been successfully removed.',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not delete the employee.',
      });
    }
  };

  async function onEditSubmit(data: EmployeeFormValues) {
    if (!firestore || !selectedEmployee || !currentUser) return;

    if (selectedEmployee.id === currentUser.uid && data.role !== 'admin') {
      toast({
        variant: 'destructive',
        title: 'Action Forbidden',
        description: 'You cannot remove your own administrator privileges.',
      });
      setIsEditDialogOpen(false);
      return;
    }

    const employeeRef = doc(firestore, 'employees', selectedEmployee.id);
    try {
      // Handle role change side-effects for permissions
      if (data.role !== selectedEmployee.role) {
        const adminRoleRef = doc(firestore, "roles_admin", selectedEmployee.id);
        if (data.role === 'admin') {
          // Grant admin privileges
          await setDocumentNonBlocking(adminRoleRef, { isAdmin: true }, { merge: false });
        } else {
          // Revoke admin privileges
          await deleteDocumentNonBlocking(adminRoleRef);
        }
      }

      await updateDocumentNonBlocking(employeeRef, {
        ...data,
        lastUpdated: new Date().toISOString(),
      });
      toast({
        title: 'Employee Updated',
        description: 'Employee details have been saved.',
      });
      setIsEditDialogOpen(false);
      setSelectedEmployee(null);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'Could not update employee details. Please check permissions.',
      });
    }
  }

  async function onAddSubmit(data: AddEmployeeFormValues) {
    if (!firestore || !auth) return;
    addForm.formState.isSubmitting = true;

    try {
      // Since we are using the client-side SDK, this will temporarily sign out the admin
      // and sign in the new user. We must sign out the new user immediately after.
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const user = userCredential.user;

      const userDocRef = doc(firestore, "employees", user.uid);
      
      const newUserData: User = {
          uid: user.uid,
          id: user.uid,
          employeeId: data.employeeId,
          fullName: data.fullName,
          email: data.email,
          role: data.role,
          jobTitle: data.jobTitle,
          contact: '',
          avatar: `avatar-${Math.floor(Math.random() * 7) + 1}`,
          hireDate: new Date().toISOString(),
          dateCreated: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
      };

      await setDoc(userDocRef, newUserData, { merge: false });

      if (data.role === 'admin') {
        const adminRoleRef = doc(firestore, "roles_admin", user.uid);
        await setDoc(adminRoleRef, { isAdmin: true }, { merge: false });
      }

      toast({
        title: "Employee Created",
        description: `Account for ${data.fullName} created. You will now be logged out.`,
      });

      // Sign out the newly created user. This will cause the admin to be redirected
      // to the login page, where they must sign in again.
      await signOut(auth);

    } catch (error: any) {
      let errorMessage = "An unexpected error occurred.";
      if (error.code === 'auth/email-already-in-use') {
          errorMessage = "This email is already registered.";
      }
      toast({
        variant: "destructive",
        title: "Creation Failed",
        description: errorMessage,
      });
    } finally {
       addForm.formState.isSubmitting = false;
       setIsAddDialogOpen(false);
    }
  }

  return (
    <div className="space-y-6">
       <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Employee Management</CardTitle>
              <CardDescription>
                View, edit, and manage all employees in the system.
              </CardDescription>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>Add Employee</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add New Employee</DialogTitle>
                  <DialogDescription>
                    Create a new employee account and profile.
                  </DialogDescription>
                </DialogHeader>
                <Form {...addForm}>
                  <form
                    onSubmit={addForm.handleSubmit(onAddSubmit)}
                    className="space-y-4"
                  >
                    <FormField
                      control={addForm.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl><Input {...field} placeholder="John Doe" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={addForm.control}
                      name="employeeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Employee ID</FormLabel>
                          <FormControl><Input {...field} placeholder="EMP12345" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={addForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl><Input {...field} type="email" placeholder="name@company.com" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={addForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Temporary Password</FormLabel>
                          <FormControl><Input {...field} type="password" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={addForm.control}
                      name="jobTitle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Job Title</FormLabel>
                          <FormControl><Input {...field} placeholder="e.g. Software Engineer" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={addForm.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Role</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select a role" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="employee">Employee</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <DialogFooter>
                      <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                      <Button type="submit" disabled={addForm.formState.isSubmitting}>
                        {addForm.formState.isSubmitting ? 'Creating...' : 'Create Employee'}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Job Title</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    Loading employees...
                  </TableCell>
                </TableRow>
              ) : employees && employees.length > 0 ? (
                employees.map((employee) => {
                  const avatarUrl = employee.avatar.startsWith('http') 
                    ? employee.avatar 
                    : PlaceHolderImages.find(p => p.id === employee.avatar)?.imageUrl;

                  return (
                    <TableRow key={employee.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                              <AvatarImage src={avatarUrl} alt={employee.fullName} />
                              <AvatarFallback>
                                {employee.fullName.split(" ").map((n) => n[0]).join("")}
                              </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                              <span className="font-semibold">{employee.fullName}</span>
                              <span className="text-xs text-muted-foreground">{employee.employeeId}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{employee.email}</TableCell>
                      <TableCell>{employee.jobTitle}</TableCell>
                      <TableCell>{employee.role}</TableCell>
                      <TableCell className="text-right">
                        <AlertDialog>
                          <Dialog open={isEditDialogOpen && selectedEmployee?.id === employee.id} onOpenChange={(isOpen) => { if (!isOpen) setSelectedEmployee(null); setIsEditDialogOpen(isOpen);}}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <span className="sr-only">Open menu</span>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => handleEdit(employee)}>
                                  Edit
                                </DropdownMenuItem>
                                <AlertDialogTrigger asChild>
                                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Delete</DropdownMenuItem>
                                </AlertDialogTrigger>
                              </DropdownMenuContent>
                            </DropdownMenu>

                            <DialogContent className="sm:max-w-md">
                              <DialogHeader>
                                <DialogTitle>Edit Employee</DialogTitle>
                                <DialogDescription>
                                  Update the details for {selectedEmployee?.fullName}.
                                </DialogDescription>
                              </DialogHeader>
                              <Form {...editForm}>
                                <form
                                  onSubmit={editForm.handleSubmit(onEditSubmit)}
                                  className="space-y-4"
                                >
                                  <FormField
                                    control={editForm.control}
                                    name="fullName"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Full Name</FormLabel>
                                        <FormControl>
                                          <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={editForm.control}
                                    name="employeeId"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Employee ID</FormLabel>
                                        <FormControl>
                                          <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={editForm.control}
                                    name="jobTitle"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Job Title</FormLabel>
                                        <FormControl>
                                          <Input {...field} />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={editForm.control}
                                    name="role"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Role</FormLabel>
                                        <Select
                                          onValueChange={field.onChange}
                                          defaultValue={field.value}
                                        >
                                          <FormControl>
                                            <SelectTrigger>
                                              <SelectValue placeholder="Select a role" />
                                            </SelectTrigger>
                                          </FormControl>
                                          <SelectContent>
                                            <SelectItem value="employee">
                                              Employee
                                            </SelectItem>
                                            <SelectItem value="admin">
                                              Admin
                                            </SelectItem>
                                          </SelectContent>
                                        </Select>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <DialogFooter>
                                    <DialogClose asChild>
                                       <Button variant="outline">Cancel</Button>
                                    </DialogClose>
                                    <Button type="submit">Save Changes</Button>
                                  </DialogFooter>
                                </form>
                              </Form>
                            </DialogContent>
                          </Dialog>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This action cannot be undone. This will permanently
                                delete the employee's data from the server.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(employee.id)}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No employees found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
