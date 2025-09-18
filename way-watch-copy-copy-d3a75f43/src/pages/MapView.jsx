
import React, { useState, useEffect, useCallback } from "react";
import { RoadIssue } from "@/api/entities";
import { RedZone } from "@/api/entities";
import { User } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Plus, RefreshCw, Filter, Eye, MapPin } from "lucide-react";
import { format } from "date-fns";

import InteractiveMap from "../components/map/InteractiveMap";

export default function MapView() {
  const [issues, setIssues] = useState([]);
  const [redZones, setRedZones] = useState([]);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    resolved: 0,
    major: 0,
    moderate: 0,
    minor: 0,
    redZones: 0
  });
  const [mapCenter, setMapCenter] = useState(null); // New state for map center
  const [mapZoom, setMapZoom] = useState(12); // New state for map zoom

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const user = await User.me();
      let issuesData = await RoadIssue.list('-created_date');

      // Filter for field officers using both pincodes AND categories
      if (user?.is_government && user?.government_role === 'field_officer') {
        issuesData = issuesData.filter(issue => 
          issue.pincode && 
          user.assigned_pincodes?.includes(issue.pincode) &&
          issue.category && // Ensure issue.category exists
          user.assigned_categories?.includes(issue.category) // Check against assigned categories
        );
      }

      const redZonesData = await RedZone.filter({ is_active: true });
      
      setIssues(issuesData);
      setRedZones(redZonesData);
      calculateStats(issuesData, redZonesData);
      return issuesData; // Return issuesData for immediate use in useEffect
    } catch (error) {
      console.error("Error loading data:", error);
      return []; // Return empty array on error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Check URL parameters for specific issue navigation or map center/zoom
    const urlParams = new URLSearchParams(window.location.search);
    const lat = urlParams.get('lat');
    const lon = urlParams.get('lon');
    const zoom = urlParams.get('zoom');
    const issueId = urlParams.get('issueId');
    
    if (lat && lon) {
      setMapCenter({ lat: parseFloat(lat), lon: parseFloat(lon) });
      if (zoom) setMapZoom(parseInt(zoom));
    }
    
    // Load data and then handle issue selection if issueId is present
    loadData().then(loadedIssues => {
      if (issueId && loadedIssues && loadedIssues.length > 0) {
        const issue = loadedIssues.find(i => i.id === issueId);
        if (issue) {
          setSelectedIssue(issue);
          // If a specific issue is selected, center the map on it
          if (issue.latitude && issue.longitude) {
            setMapCenter({ lat: issue.latitude, lon: issue.longitude });
            setMapZoom(16); // Zoom in closer for a specific issue
          }
        }
      }
    });
  }, [loadData]); // Added loadData to dependency array

  const calculateStats = (issuesData, redZonesData) => {
    const activeIssues = issuesData.filter(i => i.status !== 'resolved');
    const stats = {
      total: issuesData.length,
      active: activeIssues.length,
      resolved: issuesData.length - activeIssues.length,
      major: activeIssues.filter(i => i.severity === 'major').length,
      moderate: activeIssues.filter(i => i.severity === 'moderate').length,
      minor: activeIssues.filter(i => i.severity === 'minor').length,
      redZones: redZonesData.length
    };
    setStats(stats);
  };

  const handleMarkerClick = (issue) => {
    setSelectedIssue(issue);
    // Center map on clicked marker
    if (issue.latitude && issue.longitude) {
      setMapCenter({ lat: issue.latitude, lon: issue.longitude });
      setMapZoom(16); // Zoom in closer when an issue is selected
    }
  };

  const handleRedZoneClick = (redZone) => {
    console.log('Red zone clicked:', redZone);
  };

  const handleGetDirections = () => {
    if (selectedIssue && selectedIssue.latitude && selectedIssue.longitude) {
      const { latitude, longitude } = selectedIssue;
      // Open Google Maps with directions from current location to issue location
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`, '_blank');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-2 md:p-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              WayWatch Live Map
            </h1>
            <p className="text-slate-600 mt-2">
              Real-time view of road issues and problem zones across the city
            </p>
          </div>
          
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => loadData()} // Call loadData without arguments
              disabled={isLoading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            
            <Link to={createPageUrl("ReportIssue")}>
              <Button className="bg-gradient-to-r from-blue-600 to-slate-700 hover:from-blue-700 hover:to-slate-800">
                <Plus className="w-4 h-4 mr-2" />
                Report Issue
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 md:gap-4">
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-slate-900">{stats.total}</div>
              <div className="text-xs text-slate-600 mt-1">Total Issues</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-orange-600">{stats.active}</div>
              <div className="text-xs text-slate-600 mt-1">Active</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-green-600">{stats.resolved}</div>
              <div className="text-xs text-slate-600 mt-1">Resolved</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-red-600">{stats.major}</div>
              <div className="text-xs text-slate-600 mt-1">Major</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-yellow-600">{stats.moderate}</div>
              <div className="text-xs text-slate-600 mt-1">Moderate</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-blue-600">{stats.minor}</div>
              <div className="text-xs text-slate-600 mt-1">Minor</div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-3 md:p-4 text-center">
              <div className="text-xl md:text-2xl font-bold text-purple-600">{stats.redZones}</div>
              <div className="text-xs text-slate-600 mt-1">Red Zones</div>
            </CardContent>
          </Card>
        </div>

        {/* Map and Issue Details */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
              <CardContent className="p-0">
                <InteractiveMap
                  issues={issues}
                  redZones={redZones}
                  height="600px"
                  center={mapCenter} // Pass new mapCenter state
                  zoom={mapZoom}     // Pass new mapZoom state
                  selectedIssue={selectedIssue} // Pass selectedIssue
                  onMarkerClick={handleMarkerClick}
                  onRedZoneClick={handleRedZoneClick}
                  showControls={true}
                  showRedZones={true}
                />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {selectedIssue ? (
              <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-bold text-lg text-slate-900 mb-2">
                        {selectedIssue.title}
                      </h3>
                      <p className="text-slate-600 text-sm leading-relaxed">
                        {selectedIssue.description}
                      </p>
                    </div>

                    {selectedIssue.photo_url && (
                      <div>
                        <img 
                          src={selectedIssue.photo_url} 
                          alt="Issue photo" 
                          className="w-full h-40 object-cover rounded-lg"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Badge 
                        variant="outline"
                        className={`${
                          selectedIssue.severity === 'major' ? 'bg-red-50 text-red-700 border-red-200' :
                          selectedIssue.severity === 'moderate' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                          'bg-green-50 text-green-700 border-green-200'
                        }`}
                      >
                        {selectedIssue.severity.toUpperCase()}
                      </Badge>
                      
                      <Badge 
                        variant="outline"
                        className={`${
                          selectedIssue.status === 'resolved' ? 'bg-green-50 text-green-700 border-green-200' :
                          selectedIssue.status === 'under_repair' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          selectedIssue.status === 'under_review' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                          'bg-gray-50 text-gray-700 border-gray-200'
                        }`}
                      >
                        {selectedIssue.status.replace('_', ' ').toUpperCase()}
                      </Badge>

                      {selectedIssue.ai_confidence > 0 && (
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                          AI: {Math.round(selectedIssue.ai_confidence * 100)}%
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-2 text-sm text-slate-600">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        <span className="truncate">{selectedIssue.address}</span>
                      </div>
                      <div>
                        <strong>Reported:</strong> {format(new Date(selectedIssue.created_date), 'PPpp')}
                      </div>
                      {selectedIssue.resolution_date && (
                        <div>
                          <strong>Resolved:</strong> {format(new Date(selectedIssue.resolution_date), 'PPpp')}
                        </div>
                      )}
                      {selectedIssue.priority_score && (
                        <div>
                          <strong>Priority Score:</strong> {selectedIssue.priority_score}
                        </div>
                      )}
                    </div>

                    {selectedIssue.admin_notes && (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <p className="text-sm text-blue-800">
                          <strong>Admin Notes:</strong> {selectedIssue.admin_notes}
                        </p>
                      </div>
                    )}

                    <Button 
                      onClick={handleGetDirections} 
                      className="w-full bg-gradient-to-r from-green-600 to-teal-700 hover:from-green-700 hover:to-teal-800"
                    >
                      <MapPin className="w-4 h-4 mr-2" />
                      Get Directions
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
                <CardContent className="p-6 text-center">
                  <Eye className="w-12 h-12 mx-auto text-slate-400 mb-3" />
                  <h3 className="font-semibold text-slate-900 mb-2">Select an Issue</h3>
                  <p className="text-sm text-slate-600">
                    Click on any marker on the map to view issue details
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Enhanced Legend */}
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-6">
                <h3 className="font-semibold text-slate-900 mb-4">Map Legend</h3>
                
                <div className="space-y-3 mb-4">
                  <h4 className="text-sm font-medium text-slate-700">Issue Severity</h4>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-red-600"></div>
                      <span className="text-sm text-slate-600">Major Issues</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-yellow-500 rounded-full border-2 border-yellow-600"></div>
                      <span className="text-sm text-slate-600">Moderate Issues</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-green-500 rounded-full border-2 border-green-600"></div>
                      <span className="text-sm text-slate-600">Minor Issues</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 mb-4">
                  <h4 className="text-sm font-medium text-slate-700">Status Indicators</h4>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-blue-500 rounded-full border-2 border-blue-600 animate-pulse"></div>
                      <span className="text-sm text-slate-600">Under Repair</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-purple-500 rounded-full border-2 border-purple-600"></div>
                      <span className="text-sm text-slate-600">Under Review</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-gray-400 rounded-full border-2 border-gray-500 opacity-40"></div>
                      <span className="text-sm text-slate-600">Resolved (Hidden)</span>
                    </div>
                  </div>
                </div>

                {redZones.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium text-slate-700">Red Zones</h4>
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-2 bg-red-500 opacity-30 border border-red-500 rounded-full"></div>
                        <span className="text-sm text-slate-600">High-density problem areas</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
