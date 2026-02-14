
'use client';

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
} from '@/components/ui/sidebar';
import { LayoutDashboard, Users, FolderKanban, CalendarDays, Plane, Banknote, Scale } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Logo } from '@/components/logo';
import { UserNav } from '@/components/user-nav';
import { useFirebase, useCollection, useMemoFirebase, useDoc, setDocumentNonBlocking } from '@/firebase';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc, collectionGroup, query, where } from 'firebase/firestore';
import type { User, LeaveRequest } from '@/lib/types';
import { getAuth } from 'firebase/auth';


const navItems = [
  { href: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/admin/employees', icon: Users, label: 'Employees' },
  { href: '/admin/tasks', icon: FolderKanban, label: 'Tasks' },
  { href: '/admin/attendance', icon: CalendarDays, label: 'Attendance' },
  { href: '/admin/leave', icon: Plane, label: 'Leave Requests' },
  { href: '/admin/leave-balances', icon: Scale, label: 'Leave Balances' },
  { href: '/admin/payroll', icon: Banknote, label: 'Payroll' },
];

function AdminPages({ children }: { children: React.ReactNode }) {
  const { firestore } = useFirebase();

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore]);

  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;
  const pathname = usePathname();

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
                    item.href === '/admin'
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
  )
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading, firestore } = useFirebase();
  
  console.log(getAuth().currentUser);

  const userDocRef = useMemoFirebase(() => (user ? doc(firestore, 'employees', user.uid) : null), [firestore, user]);
  const { data: userData, isLoading: isUserDataLoading } = useDoc<User>(userDocRef);

  const adminRoleDocRef = useMemoFirebase(() => (user ? doc(firestore, 'roles_admin', user.uid) : null), [firestore, user]);
  const { data: adminRole, isLoading: isAdminRoleLoading } = useDoc<{ isAdmin: boolean }>(adminRoleDocRef);

  const isDataLoading = isUserLoading || isUserDataLoading || isAdminRoleLoading;

  useEffect(() => {
    if (isDataLoading) return;

    if (!user) {
      if (pathname !== '/admin/login') {
        router.replace('/admin/login');
      }
      return;
    }

    if (!userData) {
      router.replace('/login');
      return;
    }

    if (userData.role !== 'admin') {
      router.replace('/employee');
      return;
    }

    if (userData.role === 'admin' && !adminRole && adminRoleDocRef) {
      setDocumentNonBlocking(adminRoleDocRef, { isAdmin: true }, { merge: false });
    }
    
    if (userData.role === 'admin' && adminRole?.isAdmin && pathname === '/admin/login') {
        router.replace('/admin');
    }

  }, [isDataLoading, user, userData, adminRole, pathname, router, adminRoleDocRef]);

  if (isDataLoading || !user || !userData || userData.role !== 'admin') {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Loading your workspace...</p>
        </div>
      </div>
    );
  }
  
  if (pathname === '/admin/login') {
      return <>{children}</>;
  }

  return <AdminPages>{children}</AdminPages>;
}
