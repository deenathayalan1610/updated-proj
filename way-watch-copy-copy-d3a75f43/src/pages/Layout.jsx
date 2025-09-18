

import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Map, Plus, Settings, BarChart3, User, Shield, Home, Eye, AlertTriangle, LogOut, Users, Trophy } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { User as UserEntity } from "@/api/entities";
import { RoadIssue } from "@/api/entities";
import { RedZone } from "@/api/entities";

const publicNavigation = [
  {
    title: "Map View",
    url: createPageUrl("MapView"),
    icon: Map,
    description: "View all road issues"
  },
  {
    title: "Report Issue",
    url: createPageUrl("ReportIssue"),
    icon: Plus,
    description: "Report a new problem"
  },
  {
    title: "My Reports",
    url: createPageUrl("MyReports"),
    icon: Eye,
    description: "Track your reports"
  },
  {
    title: "Leaderboard",
    url: createPageUrl("Leaderboard"),
    icon: Trophy,
    description: "Top civic contributors"
  }
];

const govNavigation = [
  {
    title: "Dashboard",
    url: createPageUrl("GovDashboard"),
    icon: Home,
    description: "Overview & analytics"
  },
  {
    title: "Issue Management",
    url: createPageUrl("IssueManagement"),
    icon: Settings,
    description: "Manage reported issues"
  },
  {
    title: "Red Zones",
    url: createPageUrl("RedZones"),
    icon: AlertTriangle,
    description: "High-density problem areas"
  },
  {
    title: "Analytics",
    url: createPageUrl("Analytics"),
    icon: BarChart3,
    description: "Insights & trends"
  },
  {
    title: "Leaderboard",
    url: createPageUrl("Leaderboard"),
    icon: Trophy,
    description: "Top civic contributors"
  },
  {
    title: "User Management",
    url: createPageUrl("UserManagement"),
    icon: Users,
    description: "Assign roles and permissions",
    adminOnly: true // Custom flag for admin-only access
  }
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [user, setUser] = React.useState(null);
  const [stats, setStats] = React.useState({ total: 0, pending: 0, redZones: 0 });
  const [isAuthenticating, setIsAuthenticating] = React.useState(true);

  React.useEffect(() => {
    loadUserData();
    loadStats();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await UserEntity.me();
      setUser(userData);
      // Update last active
      await UserEntity.updateMyUserData({
        last_active: new Date().toISOString()
      });
    } catch (error) {
      // User not logged in
      setUser(null);
    }
    setIsAuthenticating(false);
  };

  const loadStats = async () => {
    try {
      const [issues, redZones] = await Promise.all([
        RoadIssue.list(),
        RedZone.filter({ is_active: true })
      ]);
      const pending = issues.filter(issue => issue.status !== 'resolved').length;
      setStats({ total: issues.length, pending, redZones: redZones.length });
    } catch (error) {
      console.error("Error loading stats:", error);
    }
  };

  const handleLogin = async () => {
    try {
      await UserEntity.loginWithRedirect(window.location.href);
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await UserEntity.logout();
      setUser(null);
      window.location.reload();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  // Show login prompt for unauthenticated users
  if (!isAuthenticating && !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl p-8 text-center">
          <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-slate-700 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Eye className="w-8 h-8 text-white" />
          </div>
          
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent mb-2">
            WayWatch
          </h1>
          <p className="text-slate-600 mb-8">
            Citizen-powered road infrastructure monitoring system
          </p>

          <div className="space-y-4 mb-8">
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              Report road issues with photos and location
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              AI-powered issue classification and analysis
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              Real-time tracking and government updates
            </div>
          </div>

          <Button 
            onClick={handleLogin}
            className="w-full bg-gradient-to-r from-blue-600 to-slate-700 hover:from-blue-700 hover:to-slate-800 h-12 text-lg font-medium"
          >
            Sign In to Continue
          </Button>

          <p className="text-xs text-slate-500 mt-4">
            Secure login with Google • Join thousands of citizens making roads safer
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading WayWatch...</p>
        </div>
      </div>
    );
  }

  const isGovUser = user?.is_government;
  
  let displayNavigation;
  if (isGovUser) {
    // If it's a government user, filter govNavigation based on adminOnly flag and user's role
    displayNavigation = govNavigation.filter(item => 
      !item.adminOnly || (item.adminOnly && user?.government_role === 'admin')
    );
  } else {
    // If not a government user, use public navigation
    displayNavigation = publicNavigation;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <style>
        {`
          :root {
            --primary: 216 87% 55%;
            --primary-foreground: 210 40% 98%;
            --secondary: 214 32% 91%;
            --secondary-foreground: 222.2 84% 4.9%;
            --accent: 214 32% 91%;
            --accent-foreground: 222.2 84% 4.9%;
            --destructive: 0 84.2% 60.2%;
            --destructive-foreground: 210 40% 98%;
            --muted: 214 32% 91%;
            --muted-foreground: 215.4 16.3% 46.9%;
            --card: 0 0% 100%;
            --card-foreground: 222.2 84% 4.9%;
            --popover: 0 0% 100%;
            --popover-foreground: 222.2 84% 4.9%;
            --border: 214 32% 91%;
            --input: 214 32% 91%;
            --ring: 216 87% 55%;
            --radius: 0.75rem;
          }
        `}
      </style>
      
      <SidebarProvider>
        <div className="flex w-full min-h-screen">
          <Sidebar className="border-r border-slate-200/60 bg-white/80 backdrop-blur-md">
            <SidebarHeader className="border-b border-slate-200/60 p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-slate-700 rounded-xl flex items-center justify-center shadow-lg">
                  <Eye className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
                    WayWatch
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {isGovUser ? "Government Portal" : "Civic Monitoring"}
                  </p>
                </div>
              </div>
            </SidebarHeader>
            
            <SidebarContent className="p-3">
              <SidebarGroup>
                <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                  {isGovUser ? "Administration" : "Navigation"}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {displayNavigation.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton 
                          asChild 
                          className={`hover:bg-blue-50/80 hover:text-blue-700 transition-all duration-200 rounded-xl mb-1 ${
                            location.pathname === item.url ? 'bg-blue-100/80 text-blue-800 shadow-sm' : ''
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-3 px-4 py-3">
                            <item.icon className="w-5 h-5" />
                            <div className="flex-1">
                              <span className="font-medium">{item.title}</span>
                              <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                            </div>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarGroup className="mt-6">
                <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                  Live Statistics
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="px-4 py-3 space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">Active Issues</span>
                      <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 font-semibold">
                        {stats.pending}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">Total Reports</span>
                      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 font-semibold">
                        {stats.total}
                      </Badge>
                    </div>
                    {isGovUser && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-600">Red Zones</span>
                        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 font-semibold">
                          {stats.redZones}
                        </Badge>
                      </div>
                    )}
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="border-t border-slate-200/60 p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-slate-200 to-slate-300 rounded-full flex items-center justify-center">
                    {isGovUser ? (
                      <Shield className="w-5 h-5 text-slate-600" />
                    ) : (
                      <User className="w-5 h-5 text-slate-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 text-sm truncate">
                      {user?.full_name || "User"}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {isGovUser ? `${user?.department || "Government"} • ${user?.designation || "Official"}` : `${user?.total_reports || 0} reports • Score: ${user?.citizen_score || 0}`}
                    </p>
                  </div>
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full text-slate-600 hover:text-red-600 hover:border-red-200"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </SidebarFooter>
          </Sidebar>

          <main className="flex-1 flex flex-col">
            <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200/60 px-6 py-4 md:hidden">
              <div className="flex items-center gap-4">
                <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-xl transition-colors duration-200" />
                <h1 className="text-xl font-bold text-slate-900">WayWatch</h1>
              </div>
            </header>

            <div className="flex-1 overflow-auto">
              {children}
            </div>
          </main>
        </div>
      </SidebarProvider>
    </div>
  );
}

