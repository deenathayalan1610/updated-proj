
import React, { useState, useEffect, useCallback } from "react";
import { RoadIssue } from "@/api/entities";
import { RedZone } from "@/api/entities";
import { User } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  Users,
  MapPin,
  RefreshCw,
  BarChart3,
  Eye,
  Plus
} from "lucide-react";
import { format } from "date-fns";
import InteractiveMap from "../components/map/InteractiveMap";
import { AIAnalyzer } from "../components/ai/AIAnalyzer";
import { Link } from 'react-router-dom';
import { createPageUrl } from "@/utils";

export default function GovDashboard() {
  const [user, setUser] = useState(null);
  const [issues, setIssues] = useState([]);
  const [redZones, setRedZones] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    reported: 0,
    under_review: 0,
    under_repair: 0,
    resolved: 0,
    major: 0,
    moderate: 0,
    minor: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingRedZones, setIsUpdatingRedZones] = useState(false);
  const [mapCenter, setMapCenter] = useState(null);
  const [mapZoom, setMapZoom] = useState(15);
  const [selectedIssue, setSelectedIssue] = useState(null);

  const checkGovAccess = useCallback(async () => {
    try {
      const userData = await User.me();
      if (!userData.is_government) {
        window.location.href = '/';
        return;
      }
      setUser(userData);
    } catch (error) {
      console.error("Access check failed:", error);
      window.location.href = '/';
    }
  }, []); // No external dependencies

  const calculateStats = useCallback((issuesData) => {
    const activeIssues = issuesData.filter(i => i.status !== 'resolved');
    const stats = {
      total: issuesData.length,
      reported: issuesData.filter(i => i.status === 'reported').length,
      under_review: issuesData.filter(i => i.status === 'under_review').length,
      under_repair: issuesData.filter(i => i.status === 'under_repair').length,
      resolved: issuesData.filter(i => i.status === 'resolved').length,
      major: activeIssues.filter(i => i.severity === 'major').length,
      moderate: activeIssues.filter(i => i.severity === 'moderate').length,
      minor: activeIssues.filter(i => i.severity === 'minor').length
    };
    setStats(stats);
  }, []); // setStats is a stable setter function

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch user data here to ensure the latest assignments are used for filtering
      const currentUser = await User.me();
      setUser(currentUser); // Update component's user state as well

      let issuesData = await RoadIssue.list('-created_date');

      // Filter for field officers using both pincodes AND categories
      if (currentUser?.is_government && currentUser?.government_role === 'field_officer') {
        issuesData = issuesData.filter(issue =>
          issue.pincode &&
          currentUser.assigned_pincodes?.includes(issue.pincode) &&
          issue.category &&
          currentUser.assigned_categories?.includes(issue.category)
        );
      }

      const redZonesData = await RedZone.filter({ is_active: true });

      setIssues(issuesData);
      setRedZones(redZonesData);
      calculateStats(issuesData);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    }
    setIsLoading(false);
  }, [calculateStats, setIssues, setRedZones, setIsLoading, setUser]); // Include setUser as it's called inside

  useEffect(() => {
    checkGovAccess();
    loadDashboardData();
  }, [checkGovAccess, loadDashboardData]); // Dependencies for useEffect

  const updateRedZones = async () => {
    setIsUpdatingRedZones(true);
    try {
      const activeIssues = issues.filter(issue => issue.status !== 'resolved');
      const detectedZones = await AIAnalyzer.detectRedZones(activeIssues);

      const existingZones = await RedZone.filter({ is_active: true });
      for (const zone of existingZones) {
        await RedZone.update(zone.id, { is_active: false });
      }

      if (detectedZones.length > 0) {
        await RedZone.bulkCreate(detectedZones);
      }

      await loadDashboardData();
    } catch (error) {
      console.error("Error updating red zones:", error);
    }
    setIsUpdatingRedZones(false);
  };

  const handleShowOnMap = (issue) => {
    setMapCenter({ lat: issue.latitude, lon: issue.longitude });
    setMapZoom(17);
    setSelectedIssue(issue);
    const mapElement = document.getElementById('dashboard-map');
    if (mapElement) {
        mapElement.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const urgentIssues = issues
    .filter(issue => issue.status !== 'resolved' && (issue.severity === 'major' || issue.priority_score > 25))
    .sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0))
    .slice(0, 7); // Limited to 7 items

  const recentIssues = issues
    .filter(issue => issue.status !== 'resolved')
    .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
    .slice(0, 7); // Limited to 7 items

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading Government Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-2 md:p-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              Government Dashboard
            </h1>
            <p className="text-slate-600 mt-2">
              Infrastructure monitoring and management system
            </p>
            <div className="flex items-center gap-2 mt-1">
              <Badge className="bg-blue-100 text-blue-800">
                <Users className="w-3 h-3 mr-1" />
                {user?.department || 'Government Official'}
              </Badge>
              <Badge variant="outline" className="bg-green-50 text-green-700">
                {user?.designation || 'Administrator'}
              </Badge>
            </div>
          </div>

          <div className="flex gap-3">
            <Link to={createPageUrl("ReportIssue")}>
              <Button variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Report Issue
              </Button>
            </Link>

            <Button
              variant="outline"
              onClick={updateRedZones}
              disabled={isUpdatingRedZones}
            >
              {isUpdatingRedZones ? (
                <>
                  <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-slate-400 border-t-slate-800" />
                  Analyzing...
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Update Red Zones
                </>
              )}
            </Button>

            <Button onClick={loadDashboardData} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh Data
            </Button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 md:gap-4">
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-slate-900">{stats.total}</div>
              <div className="text-xs text-slate-600">Total Reports</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-gray-600">{stats.reported}</div>
              <div className="text-xs text-slate-600">New Reports</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-purple-600">{stats.under_review}</div>
              <div className="text-xs text-slate-600">Under Review</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-blue-600">{stats.under_repair}</div>
              <div className="text-xs text-slate-600">Under Repair</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-green-600">{stats.resolved}</div>
              <div className="text-xs text-slate-600">Resolved</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-red-600">{stats.major}</div>
              <div className="text-xs text-slate-600">Major Issues</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-yellow-600">{stats.moderate}</div>
              <div className="text-xs text-slate-600">Moderate</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-blue-600">{redZones.length}</div>
              <div className="text-xs text-slate-600">Red Zones</div>
            </CardContent>
          </Card>
        </div>

        {/* Map and Priority Issues */}
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2" id="dashboard-map">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-blue-600" />
                  Live Infrastructure Map
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <InteractiveMap
                  issues={issues}
                  redZones={redZones}
                  height="500px"
                  showControls={true}
                  showRedZones={true}
                  center={mapCenter}
                  zoom={mapZoom}
                  selectedIssue={selectedIssue}
                  onMarkerClick={handleShowOnMap}
                />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {/* Urgent Issues - Limited to 7 with scrollable container */}
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="w-5 h-5" />
                  Urgent Issues ({urgentIssues.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-80 overflow-y-auto">
                  <div className="space-y-3 p-6">
                    {urgentIssues.length === 0 ? (
                      <div className="text-center py-4 text-slate-500">
                        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-green-500" />
                        <p className="text-sm">No urgent issues</p>
                      </div>
                    ) : (
                      urgentIssues.map((issue) => (
                        <div key={issue.id} className="p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                          <div className="flex justify-between items-start gap-2 mb-2">
                            <h4 className="font-medium text-sm text-slate-900 pr-2 break-words">
                              {issue.title}
                            </h4>
                            <div className="flex-shrink-0">
                              <Badge
                                className={`text-xs ${
                                  issue.severity === 'major' ? 'bg-red-500' : 'bg-yellow-500'
                                }`}
                              >
                                {issue.severity}
                              </Badge>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 mb-2 line-clamp-2">
                            {issue.description}
                          </p>

                          <div className="text-xs text-slate-500 mb-2 flex items-start gap-1.5">
                            <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" />
                            <span className="break-words">{issue.address}</span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-400">
                              {format(new Date(issue.created_date), 'MMM d')}
                            </span>
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-blue-600" onClick={() => handleShowOnMap(issue)}>
                              <Eye className="w-3 h-3 mr-1" />
                              Show
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Reports - Limited to 7 with scrollable container */}
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-blue-600" />
                  Recent Reports ({recentIssues.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-80 overflow-y-auto">
                  <div className="space-y-3 p-6">
                    {recentIssues.map((issue) => (
                      <div key={issue.id} className="p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <h4 className="font-medium text-sm text-slate-900 truncate pr-2 break-words">
                            {issue.title}
                          </h4>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              issue.status === 'under_repair' ? 'bg-blue-50 text-blue-700' :
                              issue.status === 'under_review' ? 'bg-purple-50 text-purple-700' :
                              'bg-gray-50 text-gray-700'
                            }`}
                          >
                            {issue.status.replace('_', ' ')}
                          </Badge>
                        </div>

                        <div className="text-xs text-slate-500 mb-2 flex items-start gap-1.5">
                          <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" />
                          <span className="break-words">{issue.address}</span>
                        </div>

                        <div className="flex justify-between items-center text-xs">
                          <div>
                            <Badge
                              variant="outline"
                              className={`${
                                issue.severity === 'major' ? 'bg-red-50 text-red-700 border-red-200' :
                                issue.severity === 'moderate' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                'bg-green-50 text-green-700 border-green-200'
                              }`}
                            >
                              {issue.severity}
                            </Badge>
                          </div>
                          <span className="text-slate-400">
                            {format(new Date(issue.created_date), 'MMM d')}
                          </span>
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-blue-600" onClick={() => handleShowOnMap(issue)}>
                            <Eye className="w-3 h-3 mr-1" />
                            Show
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
