
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { User, Task, LeaveBalance, TaskStatus } from "@/lib/types";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Briefcase, Mail, Pen, Phone } from "lucide-react";
import { useCollection, useDoc, useFirebase, setDocumentNonBlocking } from "@/firebase";
import { collection, doc, query, where } from "firebase/firestore";
import { useMemoFirebase } from "@/firebase/provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import CountUp from "@/components/ui/count-up";


const statusColors: Record<TaskStatus, string> = {
  Completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  "In Progress": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400 border-blue-300 dark:border-blue-600",
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
  Late: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
  Submitted: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-400 border-purple-300 dark:border-purple-600",
};

const profileFormSchema = z.object({
  fullName: z.string().min(1, "Full name is required."),
  jobTitle: z.string().min(1, "Job title is required."),
  contact: z.string().optional(),
  avatar: z.string().url({ message: "Please enter a valid URL." }).optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function EmployeeDashboard() {
  const { user, firestore, isUserLoading } = useFirebase();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const { toast } = useToast();

  const userDocRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, "employees", user.uid);
  }, [firestore, user]);
  const { data: userData, isLoading: isUserDocLoading } = useDoc<User>(userDocRef);

  const tasksQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(firestore, "tasks"), where("employeeId", "==", user.uid));
  }, [firestore, user]);
  const { data: tasks, isLoading: areTasksLoading } = useCollection<Task>(tasksQuery);
  
  const leaveBalancesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(firestore, 'employees', user.uid, 'leaveBalances'));
  }, [firestore, user]);
  const { data: leaveBalances, isLoading: areLeaveBalancesLoading } = useCollection<LeaveBalance>(leaveBalancesQuery);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: "",
      jobTitle: "",
      contact: "",
      avatar: "",
    },
  });

  useEffect(() => {
    if (userData) {
      form.reset({
        fullName: userData.fullName,
        jobTitle: userData.jobTitle,
        contact: userData.contact || "",
        avatar: userData.avatar.startsWith('http') ? userData.avatar : '',
      });
    }
  }, [userData, form, isEditDialogOpen]);

  async function onProfileSubmit(data: ProfileFormValues) {
    if (!userDocRef || !user || !userData) return;
    
    try {
      const updateData: Partial<User> = {
        fullName: data.fullName,
        jobTitle: data.jobTitle,
        contact: data.contact,
        lastUpdated: new Date().toISOString(),
      };

      if (data.avatar && data.avatar.startsWith('http')) {
        updateData.avatar = data.avatar;
      }
      
      await setDocumentNonBlocking(userDocRef, updateData, { merge: true });
      
      setIsEditDialogOpen(false);
      
      toast({
        title: "Profile Updated",
        description: "Your profile information has been successfully saved.",
      });

    } catch (error) {
       toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Could not update your profile.",
      });
    }
  }
  
  const watchedAvatarUrl = form.watch('avatar');
  
  const userAvatar =
    watchedAvatarUrl ||
    (userData?.avatar && userData.avatar.startsWith("http")
      ? userData.avatar
      : PlaceHolderImages.find((p) => p.id === userData?.avatar)?.imageUrl);

  const loading = isUserLoading || isUserDocLoading || areTasksLoading || areLeaveBalancesLoading;

  if (loading || !userData) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold font-headline">Welcome, {userData.fullName.split(' ')[0]}</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-6">
          <Card className="relative">
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="absolute top-2 right-2 z-10">
                        <Pen className="h-4 w-4" />
                        <span className="sr-only">Edit Profile</span>
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Profile</DialogTitle>
                        <DialogDescription>
                            Make changes to your profile here. Click save when you're done.
                        </DialogDescription>
                    </DialogHeader>
                     <Form {...form}>
                        <form onSubmit={form.handleSubmit(onProfileSubmit)} className="space-y-4">
                            <div className="space-y-2 text-center">
                                <Avatar className="h-24 w-24 mb-2 mx-auto">
                                    <AvatarImage src={userAvatar} alt={userData.fullName} />
                                    <AvatarFallback>{userData.fullName.split(" ").map((n) => n[0]).join("")}</AvatarFallback>
                                </Avatar>
                            </div>
                            <FormField
                                control={form.control}
                                name="avatar"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Avatar URL</FormLabel>
                                        <FormControl>
                                            <Input placeholder="https://example.com/image.png" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="fullName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Full Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Your full name" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="jobTitle"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Job Title</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Your job title" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="contact"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Contact Number</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Your contact number" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button type="button" variant="outline">Cancel</Button>
                                </DialogClose>
                                <Button type="submit" disabled={form.formState.isSubmitting}>
                                    {form.formState.isSubmitting ? "Saving..." : "Save changes"}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>

            <CardHeader className="items-center text-center">
              <Avatar className="h-24 w-24 mb-4">
                <AvatarImage src={userAvatar} alt={userData.fullName} />
                <AvatarFallback className="text-3xl">
                  {userData.fullName.split(" ").map((n) => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              <CardTitle className="text-2xl">{userData.fullName}</CardTitle>
              <CardDescription>{userData.jobTitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-muted-foreground"/><span>{userData.email}</span></div>
                <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-muted-foreground"/><span>{userData.contact || 'N/A'}</span></div>
                <div className="flex items-center gap-3"><Briefcase className="w-4 h-4 text-muted-foreground"/><span>Employee ID: {userData.employeeId}</span></div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
                <CardTitle>Leave Balances</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {leaveBalances && leaveBalances.length > 0 ? (
                leaveBalances.map((balance) => (
                  <div key={balance.id} className="p-4 rounded-lg border bg-background/50">
                    <h4 className="font-semibold mb-2">{balance.leaveType}</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Total:</span>
                        <span><CountUp to={balance.total} duration={1} /> days</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Used:</span>
                        <span><CountUp to={balance.used} duration={1} /> days</span>
                      </div>
                      <div className="flex justify-between font-medium text-base mt-2 pt-2 border-t">
                        <span className="text-muted-foreground">Remaining:</span>
                        <span className="text-primary"><CountUp to={balance.remaining} duration={1} /> days</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No leave balances assigned.</p>
              )}
            </CardContent>
          </Card>

        </div>
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>My Work Details</CardTitle>
              <CardDescription>
                All tasks assigned to you are listed here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks && tasks.length > 0 ? (
                    tasks.map((task) => (
                      <TableRow key={task.id}>
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className="font-semibold">{task.title}</span>
                            <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                          </div>
                        </TableCell>
                        <TableCell>{task.deadline ? format(new Date(task.deadline), 'PPP') : 'N/A'}</TableCell>
                        <TableCell>
                           <Badge variant="outline" className={statusColors[task.status]}>
                            {task.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center">
                        No tasks assigned yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader className="items-center text-center">
              <Skeleton className="h-24 w-24 rounded-full mb-4" />
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-4/5" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-4">
               <Skeleton className="h-6 w-full" />
               <Skeleton className="h-6 w-full" />
               <Skeleton className="h-6 w-full" />
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-5 w-full" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
