
import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import { divIcon } from 'leaflet';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from 'date-fns';
import { Eye, MapPin, Clock, AlertTriangle, Users, ZoomIn, Navigation } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Custom marker component
const CustomMarker = ({ issue, onClick }) => {
  const severityColors = {
    minor: '#10b981', // green
    moderate: '#f59e0b', // yellow
    major: '#ef4444' // red
  };

  const statusColors = {
    reported: '#6b7280',
    under_review: '#8b5cf6',
    under_repair: '#3b82f6',
    resolved: '#10b981'
  };

  const createCustomIcon = (severity, status) => {
    const color = severityColors[severity];
    const borderColor = statusColors[status];
    const opacity = status === 'resolved' ? 0.4 : 1;
    const size = severity === 'major' ? 24 : severity === 'moderate' ? 20 : 16;
    
    return divIcon({
      html: `
        <div style="
          width: ${size}px;
          height: ${size}px;
          background-color: ${color};
          border: 3px solid ${borderColor};
          border-radius: 50%;
          opacity: ${opacity};
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          transform: translate(-50%, -50%);
          ${status === 'under_repair' ? 'animation: pulse 2s infinite;' : ''}
        "></div>
      `,
      className: 'custom-marker',
      iconSize: [size, size],
      iconAnchor: [size/2, size/2]
    });
  };

  const handleDirections = (e) => {
    e.stopPropagation(); // Prevent popup from closing
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${issue.latitude},${issue.longitude}`;
    window.open(googleMapsUrl, '_blank');
  };

  // Don't show resolved issues on map
  if (issue.status === 'resolved') {
    return null;
  }

  return (
    <Marker
      position={[issue.latitude, issue.longitude]}
      icon={createCustomIcon(issue.severity, issue.status)}
      eventHandlers={{
        click: () => onClick && onClick(issue)
      }}
      // Pass issueId as a custom option to the underlying Leaflet marker
      // This allows ChangeView to find and open the correct popup
      issueId={issue.id} 
    >
      <Popup maxWidth={320} minWidth={280}>
        <div className="min-w-[280px] max-w-sm">
          <div className="space-y-3">
            <div>
              <h3 className="font-semibold text-base text-slate-900 mb-1">{issue.title}</h3>
              {issue.description && (
                <p className="text-xs text-slate-600 leading-relaxed mb-2">{issue.description}</p>
              )}
            </div>
            
            {issue.photo_url && (
              <div>
                <img 
                  src={issue.photo_url} 
                  alt="Issue photo" 
                  className="w-full h-32 object-cover rounded-lg border border-slate-200"
                />
              </div>
            )}
            
            <div className="flex flex-wrap gap-1.5">
              <Badge 
                variant="outline" 
                className={`text-xs ${
                  issue.severity === 'major' ? 'bg-red-50 text-red-700 border-red-200' :
                  issue.severity === 'moderate' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                  'bg-green-50 text-green-700 border-green-200'
                }`}
              >
                {issue.severity.toUpperCase()}
              </Badge>
              
              <Badge 
                variant="outline"
                className={`text-xs ${
                  issue.status === 'under_repair' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                  issue.status === 'under_review' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                  'bg-gray-50 text-gray-700 border-gray-200'
                }`}
              >
                {issue.status.replace('_', ' ').toUpperCase()}
              </Badge>

              {issue.category && (
                <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                  {issue.category.replace('_', ' ').toUpperCase()}
                </Badge>
              )}
            </div>
            
            <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2 rounded-lg">
              <div className="flex items-start gap-2">
                <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <span className="break-words">{issue.address}</span>
              </div>
              {issue.pincode && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-3 h-3 flex-shrink-0" />
                  <span>Pincode: {issue.pincode}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="w-3 h-3 flex-shrink-0" />
                <span>Reported {format(new Date(issue.created_date), 'MMM d, yyyy')}</span>
              </div>
              {issue.ai_confidence && (
                <div className="text-xs text-blue-600">
                  <strong>AI Confidence:</strong> {Math.round(issue.ai_confidence * 100)}%
                </div>
              )}
              {issue.priority_score && (
                <div className="text-xs text-slate-600">
                  <strong>Priority Score:</strong> {issue.priority_score}
                </div>
              )}
            </div>

            {issue.admin_notes && (
              <div className="p-2 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-xs text-green-800">
                  <strong>Official Update:</strong> {issue.admin_notes}
                </p>
                {issue.estimated_repair_date && (
                  <p className="text-xs text-green-600 mt-1">
                    Expected completion: {format(new Date(issue.estimated_repair_date), 'PPP')}
                  </p>
                )}
              </div>
            )}

            {/* Directions Button */}
            <div className="pt-2 border-t border-slate-200">
              <Button
                size="sm"
                onClick={handleDirections}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                <Navigation className="w-3 h-3 mr-2" />
                Get Directions
              </Button>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

// Red zone circles
const RedZoneCircle = ({ redZone, onClick }) => {
  const getZoneColor = (priority) => {
    switch (priority) {
      case 'high': return '#ef4444';
      case 'medium': return '#f59e0b';
      default: return '#f97316';
    }
  };

  return (
    <Circle
      center={[redZone.center_latitude, redZone.center_longitude]}
      radius={redZone.radius_km * 1000}
      pathOptions={{
        color: getZoneColor(redZone.priority_level),
        fillColor: getZoneColor(redZone.priority_level),
        fillOpacity: 0.1,
        weight: 2,
        dashArray: '10, 10'
      }}
      eventHandlers={{
        click: () => onClick && onClick(redZone)
      }}
    >
      <Popup>
        <div className="min-w-[200px]">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <h3 className="font-semibold text-red-800">Red Zone Alert</h3>
            </div>
            
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Issues:</span>
                <Badge variant="outline" className="bg-red-50 text-red-700">
                  {redZone.issue_count}
                </Badge>
              </div>
              
              <div className="flex justify-between">
                <span>Priority:</span>
                <Badge className={`${
                  redZone.priority_level === 'high' ? 'bg-red-500' :
                  redZone.priority_level === 'medium' ? 'bg-yellow-500' :
                  'bg-orange-500'
                }`}>
                  {redZone.priority_level.toUpperCase()}
                </Badge>
              </div>
              
              <div className="text-xs text-slate-600 mt-2">
                Major: {redZone.severity_distribution?.major || 0} • 
                Moderate: {redZone.severity_distribution?.moderate || 0} • 
                Minor: {redZone.severity_distribution?.minor || 0}
              </div>
            </div>
          </div>
        </div>
      </Popup>
    </Circle>
  );
};

// New component for dynamic map centering and zooming with popup opening
const ChangeView = ({ center, zoom, selectedIssue }) => {
    const map = useMap();
    useEffect(() => {
        // Ensure center is valid before setting view
        if (center && typeof center.lat === 'number' && typeof center.lon === 'number') {
            map.setView([center.lat, center.lon], zoom || map.getZoom());
            
            // If there's a selected issue, open its popup after a brief delay
            if (selectedIssue) {
                // Use a short timeout to ensure the map view update is complete
                // and markers are rendered before trying to open popups.
                setTimeout(() => {
                    map.eachLayer((layer) => {
                        // Check if the layer is a Marker and if it has our custom issueId prop
                        // Leaflet Marker layers have an 'options' object where custom props are stored
                        if (layer.options && layer.options.issueId === selectedIssue.id) {
                            layer.openPopup();
                            return; // Found the marker, no need to continue iterating
                        }
                    });
                }, 500); // Adjust delay as needed
            }
        }
    }, [center, zoom, selectedIssue, map]);
    return null;
};


// Component to fit map bounds
const FitBounds = ({ issues, redZones }) => {
  const map = useMap();
  
  useEffect(() => {
    const bounds = [];
    
    // Add issue coordinates
    issues.forEach(issue => {
      if (issue.status !== 'resolved') {
        bounds.push([issue.latitude, issue.longitude]);
      }
    });
    
    // Add red zone coordinates
    redZones.forEach(zone => {
      bounds.push([zone.center_latitude, zone.center_longitude]);
    });
    
    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [20, 20] });
    }
  }, [issues, redZones, map]);
  
  return null;
};

export default function InteractiveMap({ 
  issues = [], 
  redZones = [],
  initialCenter = [28.6139, 77.2090], 
  initialZoom = 12, 
  center, // new prop for dynamic centering {lat, lon}
  zoom, // new prop for dynamic zoom
  selectedIssue, // new prop for selected issue, to open its popup
  height = "400px",
  onMarkerClick,
  onRedZoneClick,
  showControls = true,
  showRedZones = true
}) {
  const [filteredIssues, setFilteredIssues] = useState(issues);
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => {
    setFilteredIssues(issues);
  }, [issues]);

  const handleFilterChange = (filter) => {
    setActiveFilter(filter);
    if (filter === 'all') {
      setFilteredIssues(issues);
    } else if (filter === 'active') {
      setFilteredIssues(issues.filter(issue => issue.status !== 'resolved'));
    } else {
      setFilteredIssues(issues.filter(issue => issue.severity === filter));
    }
  };

  const activeIssues = issues.filter(i => i.status !== 'resolved');
  const filterOptions = [
    { label: 'All Active', value: 'active', count: activeIssues.length },
    { label: 'Major', value: 'major', count: activeIssues.filter(i => i.severity === 'major').length },
    { label: 'Moderate', value: 'moderate', count: activeIssues.filter(i => i.severity === 'moderate').length },
    { label: 'Minor', value: 'minor', count: activeIssues.filter(i => i.severity === 'minor').length },
  ];

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm">
      <style>
        {`
          @keyframes pulse {
            0%, 100% { transform: translate(-50%, -50%) scale(1); }
            50% { transform: translate(-50%, -50%) scale(1.1); }
          }
        `}
      </style>
      
      {showControls && (
        <div className="absolute top-4 left-4 z-[1000] bg-white/95 backdrop-blur-sm rounded-xl p-3 shadow-lg border border-slate-200">
          <div className="flex flex-wrap gap-2">
            {filterOptions.map((option) => (
              <Button
                key={option.value}
                variant={activeFilter === option.value ? "default" : "outline"}
                size="sm"
                onClick={() => handleFilterChange(option.value)}
                className="text-xs h-7"
              >
                {option.label} ({option.count})
              </Button>
            ))}
            
            {showRedZones && redZones.length > 0 && (
              <div className="border-l border-slate-200 pl-2 ml-2">
                <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {redZones.length} Red Zones
                </Badge>
              </div>
            )}
          </div>
        </div>
      )}
      
      <div style={{ height }} className="w-full">
        <MapContainer
          center={initialCenter}
          zoom={initialZoom}
          style={{ height: '100%', width: '100%' }}
          className="rounded-xl"
        >
          <ChangeView center={center} zoom={zoom} selectedIssue={selectedIssue} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          {/* FitBounds only if no specific center is provided AND there are items to fit */}
          {(!center && (filteredIssues.length > 0 || redZones.length > 0)) && (
            <FitBounds issues={filteredIssues} redZones={redZones} />
          )}
          
          {/* Render red zones */}
          {showRedZones && redZones.map((zone, index) => (
            <RedZoneCircle
              key={`redzone-${index}`}
              redZone={zone}
              onClick={onRedZoneClick}
            />
          ))}
          
          {/* Render issue markers */}
          {filteredIssues.map((issue) => (
            <CustomMarker
              key={issue.id}
              issue={issue}
              onClick={onMarkerClick}
            />
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
