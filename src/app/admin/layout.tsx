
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
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc, collectionGroup, query, where, setDoc } from "firebase/firestore";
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
  const [isAdminVerified, setIsAdminVerified] = useState(false);

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    if (!firestore || !isAdminVerified) return null;
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore, isAdminVerified]);
  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;

  useEffect(() => {
    if (isUserLoading) return; 

    if (!user) {
      if (pathname !== "/admin/login") {
        router.replace("/admin/login");
      }
      return;
    }
    
    setIsAdminVerified(false);
    const userDocRef = doc(firestore, "employees", user.uid);
    getDoc(userDocRef).then((docSnap) => {
      if (docSnap.exists()) {
        const userData = docSnap.data() as User;
        if (userData.role !== "admin") {
          router.replace("/employee");
        } else {
          // Self-healing: Ensure roles_admin document exists for admins
          const adminRoleRef = doc(firestore, "roles_admin", user.uid);
          getDoc(adminRoleRef).then(adminDocSnap => {
            if (!adminDocSnap.exists()) {
              // The roles are out of sync. Fix it by creating the admin role document.
              // This is safe because we already confirmed userData.role is 'admin'.
              // The security rules allow a user to create their own admin role doc.
              setDoc(adminRoleRef, { isAdmin: true }).then(() => {
                setIsAdminVerified(true);
              }).catch(err => console.error("Failed to self-heal admin role:", err));
            } else {
              setIsAdminVerified(true);
            }
          });
          
          if (pathname === "/admin/login") {
            router.replace("/admin");
          }
        }
      } else {
        router.replace("/login");
      }
    });

  }, [user, isUserLoading, router, pathname, firestore]);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }
  
  if (isUserLoading || !user || !isAdminVerified) {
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
