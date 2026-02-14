"use client";

import {
  Sidebar,
  SidebarProvider,
  SidebarInset,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarMenuBadge,
} from "@/components/ui/sidebar";
import { LayoutDashboard, Users, FolderKanban, CalendarDays, Plane, Banknote, Scale } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/logo";
import { UserNav } from "@/components/user-nav";
import { useFirebase, useCollection, useMemoFirebase, useDoc } from "@/firebase";
import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, collectionGroup, query, where, setDoc } from "firebase/firestore";
import type { User, LeaveRequest } from "@/lib/types";


const navItems = [
  { href: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/employees", icon: Users, label: "Employees" },
  { href: "/admin/tasks", icon: FolderKanban, label: "Tasks" },
  { href: "/admin/attendance", icon: CalendarDays, label: "Attendance" },
  { href: "/admin/leave", icon: Plane, label: "Leave Requests" },
  { href: "/admin/leave-balances", icon: Scale, label: "Leave Balances" },
  { href: "/admin/payroll", icon: Banknote, label: "Payroll" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading, firestore } = useFirebase();
  const [isHealing, setIsHealing] = useState(false);

  // Get employee profile data
  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(firestore, "employees", user.uid);
  }, [firestore, user]);
  const { data: userData, isLoading: isUserDataLoading } = useDoc<User>(userDocRef);

  // Get admin role data from the sentinel collection
  const adminRoleDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(firestore, "roles_admin", user.uid);
  }, [firestore, user]);
  const { data: adminRole, isLoading: isAdminRoleLoading } = useDoc<{ isAdmin: boolean }>(adminRoleDocRef);

  // Combine loading states and derive admin status
  const isLoading = isUserLoading || isUserDataLoading || isAdminRoleLoading || isHealing;
  const isRoleVerifiedAdmin = userData?.role === 'admin';
  const hasAdminDoc = adminRole?.isAdmin === true;
  const isAdminVerified = isRoleVerifiedAdmin && hasAdminDoc;
  
  // Self-healing and redirection logic
  useEffect(() => {
    // Don't do anything until all initial data has been loaded.
    if (isUserLoading || isUserDataLoading || isAdminRoleLoading) {
      return;
    }

    // 1. Redirect unauthenticated users to the login page.
    if (!user) {
      if (pathname !== "/admin/login") {
        router.replace("/admin/login");
      }
      return;
    }

    // 2. Handle cases where user data is missing or role is incorrect.
    if (!userData) {
      // User is authenticated but has no profile; this is an inconsistent state.
      router.replace("/login");
      return;
    }
    if (userData.role !== 'admin') {
      // User is not an admin, redirect to the employee dashboard.
      router.replace("/employee");
      return;
    }

    // 3. Self-healing: If the user is an admin but lacks the roles_admin doc, create it.
    if (isRoleVerifiedAdmin && !hasAdminDoc && adminRoleDocRef && !isHealing) {
      const healPermissions = async () => {
        setIsHealing(true); // Prevent re-renders and queries during the write.
        try {
          // Await the write to ensure it completes on the backend before proceeding.
          await setDoc(adminRoleDocRef, { isAdmin: true });
        } catch (error) {
          console.error("Failed to self-heal admin permissions:", error);
        } finally {
          setIsHealing(false);
        }
      };
      healPermissions();
    }
    
    // 4. If the user is a verified admin and on the login page, redirect them to the dashboard.
    if (isAdminVerified && pathname === "/admin/login") {
      router.replace("/admin");
    }

  }, [
    user, 
    userData, 
    isUserLoading, 
    isUserDataLoading, 
    isAdminRoleLoading, 
    isRoleVerifiedAdmin, 
    hasAdminDoc, 
    adminRoleDocRef, 
    pathname, 
    router, 
    isHealing,
    isAdminVerified
  ]);

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    // Crucially, this query is only created when the user is fully verified as an admin.
    if (!firestore || !isAdminVerified) return null;
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore, isAdminVerified]);
  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }
  
  // Keep showing the loading spinner until all permissions are fully verified.
  if (isLoading || !isAdminVerified) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Verifying permissions...</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Logo />
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={
                    item.href === "/admin"
                      ? pathname === item.href
                      : pathname.startsWith(item.href)
                  }
                  tooltip={{ children: item.label }}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
                {item.href === '/admin/leave' && pendingRequestsCount > 0 && (
                  <SidebarMenuBadge>{pendingRequestsCount}</SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 lg:px-6">
          <SidebarTrigger />
          <div className="flex items-center gap-4">
            <UserNav />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
