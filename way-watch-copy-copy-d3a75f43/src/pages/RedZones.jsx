import React, { useState, useEffect } from "react";
import { RedZone } from "@/api/entities";
import { RoadIssue } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, RefreshCw, BarChartHorizontal, CheckCircle2 } from "lucide-react";
import { AIAnalyzer } from "../components/ai/AIAnalyzer";
import InteractiveMap from "../components/map/InteractiveMap";

export default function RedZones() {
  const [redZones, setRedZones] = useState([]);
  const [issues, setIssues] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [selectedZone, setSelectedZone] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [zones, issuesData] = await Promise.all([
        RedZone.filter({ is_active: true }, '-issue_count'),
        RoadIssue.list()
      ]);
      setRedZones(zones);
      setIssues(issuesData);
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setIsLoading(false);
  };

  const updateRedZones = async () => {
    setIsUpdating(true);
    try {
      const activeIssues = issues.filter(issue => issue.status !== 'resolved');
      const detectedZones = await AIAnalyzer.detectRedZones(activeIssues);
      
      const existingZones = await RedZone.list();
      for (const zone of existingZones) {
        if(zone.is_active) {
            await RedZone.update(zone.id, { is_active: false });
        }
      }
      
      if (detectedZones.length > 0) {
        await RedZone.bulkCreate(detectedZones);
      }
      
      await loadData();
    } catch (error) {
      console.error("Error updating red zones:", error);
    }
    setIsUpdating(false);
  };
  
  const handleZoneClick = (zone) => {
    setSelectedZone(zone);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading Red Zones...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              Red Zones Monitoring
            </h1>
            <p className="text-slate-600 mt-2">
              High-density problem areas requiring priority attention
            </p>
          </div>
          <Button
            variant="outline"
            onClick={updateRedZones}
            disabled={isUpdating}
          >
            {isUpdating ? (
              <>
                <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-slate-400 border-t-slate-800" />
                Analyzing...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Recalculate Zones
              </>
            )}
          </Button>
        </div>

        {/* Map View */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
            <CardHeader>
                <CardTitle>Red Zones Map</CardTitle>
            </CardHeader>
            <CardContent>
                <InteractiveMap 
                    issues={[]} 
                    redZones={redZones} 
                    height="500px"
                    onRedZoneClick={handleZoneClick}
                />
            </CardContent>
        </Card>

        {/* Red Zones Grid */}
        <div>
            <h2 className="text-2xl font-bold text-slate-800 mb-4">Active Red Zones ({redZones.length})</h2>
            {redZones.length > 0 ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {redZones.map(zone => (
                    <Card key={zone.id} className={`bg-white/80 backdrop-blur-sm shadow-md hover:shadow-xl transition-shadow duration-300 ${selectedZone?.id === zone.id ? 'border-2 border-blue-500' : 'border-slate-200'}`}>
                        <CardHeader>
                        <CardTitle className="flex justify-between items-center">
                            <span className="truncate pr-2">{zone.zone_name || `Zone near ${zone.center_latitude.toFixed(3)}, ${zone.center_longitude.toFixed(3)}`}</span>
                            <Badge className={`${
                                zone.priority_level === 'high' ? 'bg-red-500' :
                                zone.priority_level === 'medium' ? 'bg-yellow-500' :
                                'bg-orange-500'
                            }`}>
                                {zone.priority_level} Priority
                            </Badge>
                        </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                                <span className="font-medium text-slate-700">Total Issues</span>
                                <span className="text-2xl font-bold text-slate-800">{zone.issue_count}</span>
                            </div>

                            <div>
                                <h4 className="text-sm font-semibold text-slate-600 mb-2">Severity Distribution</h4>
                                <div className="space-y-2">
                                <div className="flex items-center">
                                    <div className="w-20 text-xs text-slate-500">Major</div>
                                    <div className="flex-1 bg-slate-200 rounded-full h-2.5">
                                    <div className="bg-red-500 h-2.5 rounded-full" style={{width: `${(zone.severity_distribution.major / zone.issue_count) * 100}%`}}></div>
                                    </div>
                                    <div className="w-8 text-right text-xs font-medium text-slate-600">{zone.severity_distribution.major}</div>
                                </div>
                                <div className="flex items-center">
                                    <div className="w-20 text-xs text-slate-500">Moderate</div>
                                    <div className="flex-1 bg-slate-200 rounded-full h-2.5">
                                    <div className="bg-yellow-500 h-2.5 rounded-full" style={{width: `${(zone.severity_distribution.moderate / zone.issue_count) * 100}%`}}></div>
                                    </div>
                                    <div className="w-8 text-right text-xs font-medium text-slate-600">{zone.severity_distribution.moderate}</div>
                                </div>
                                <div className="flex items-center">
                                    <div className="w-20 text-xs text-slate-500">Minor</div>
                                    <div className="flex-1 bg-slate-200 rounded-full h-2.5">
                                    <div className="bg-green-500 h-2.5 rounded-full" style={{width: `${(zone.severity_distribution.minor / zone.issue_count) * 100}%`}}></div>
                                    </div>
                                    <div className="w-8 text-right text-xs font-medium text-slate-600">{zone.severity_distribution.minor}</div>
                                </div>
                                </div>
                            </div>
                             <Button size="sm" className="w-full" variant="outline" onClick={() => handleZoneClick(zone)}>
                                <AlertTriangle className="w-4 h-4 mr-2"/>
                                Focus on Map
                            </Button>
                        </CardContent>
                    </Card>
                    ))}
              </div>
            ) : (
                <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
                    <CardContent className="p-12 text-center">
                        <CheckCircle2 className="w-12 h-12 mx-auto text-green-500 mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No Active Red Zones</h3>
                        <p className="text-slate-600">
                        The system has not detected any high-density problem areas.
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
      </div>
    </div>
  );
}