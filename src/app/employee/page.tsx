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
import type { User, Task, Leave, TaskStatus } from "@/lib/types";
import { getLeaveDetails } from "@/lib/data";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Briefcase, Calendar, Mail, Phone } from "lucide-react";
import { useCollection, useDoc, useFirebase } from "@/firebase";
import { collection, doc, query, where } from "firebase/firestore";
import { useMemoFirebase } from "@/firebase/provider";


const statusColors: Record<TaskStatus, string> = {
  Completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-300 dark:border-green-600",
  "In Progress": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400 border-blue-300 dark:border-blue-600",
  Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400 border-yellow-300 dark:border-yellow-600",
  Late: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-red-300 dark:border-red-600",
};

export default function EmployeeDashboard() {
  const { user, firestore, isUserLoading } = useFirebase();
  const [leave, setLeave] = useState<Leave | null>(null);

  const userDocRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, "employees", user.uid);
  }, [firestore, user]);
  const { data: userData, isLoading: isUserDocLoading } = useDoc<User>(userDocRef);

  const tasksQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(firestore, "employees", user.uid, "workTasks"));
  }, [firestore, user]);
  const { data: tasks, isLoading: areTasksLoading } = useCollection<Task>(tasksQuery);
  
  useEffect(() => {
    if (user) {
      setLeave(getLeaveDetails(user.uid));
    }
  }, [user]);

  const userAvatar = PlaceHolderImages.find(p => p.id === userData?.avatar)?.imageUrl;

  const loading = isUserLoading || isUserDocLoading || areTasksLoading;

  if (loading || !userData) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold font-headline">Welcome, {userData.fullName.split(' ')[0]}</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-6">
          <Card>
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
                <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-muted-foreground"/><span>{userData.contact}</span></div>
                <div className="flex items-center gap-3"><Briefcase className="w-4 h-4 text-muted-foreground"/><span>Employee ID: {userData.employeeId}</span></div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
                <CardTitle>Leave Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Leave</span>
                    <span className="font-bold text-lg">{leave?.total}</span>
                </div>
                 <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Used Leave</span>
                    <span className="font-bold text-lg">{leave?.used}</span>
                </div>
                 <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Remaining Leave</span>
                    <span className="font-bold text-lg text-primary">{leave?.remaining}</span>
                </div>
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
                        <TableCell>{task.deadline}</TableCell>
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
