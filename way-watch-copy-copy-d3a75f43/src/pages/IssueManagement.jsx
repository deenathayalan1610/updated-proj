
import React, { useState, useEffect, useCallback } from "react";
import { RoadIssue } from "@/api/entities";
import { User } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Filter,
  Search,
  Eye,
  Edit,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Calendar,
  User as UserIcon,
  Navigation // Added for directions button
} from "lucide-react";
import { format } from "date-fns";

export default function IssueManagement() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [issues, setIssues] = useState([]);
  const [filteredIssues, setFilteredIssues] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: '',
    admin_notes: '',
    estimated_repair_date: '',
    repair_cost_estimate: ''
  });

  const loadIssues = useCallback(async () => {
    try {
      let data = await RoadIssue.list('-created_date');
      const userData = await User.me();

      // Filter for field officers using pincodes instead of city
      if (userData?.is_government && userData?.government_role === 'field_officer') {
        data = data.filter(issue =>
          issue.pincode &&
          userData.assigned_pincodes?.includes(issue.pincode) &&
          userData.assigned_categories?.includes(issue.category)
        );
      }

      setIssues(data);
    } catch (error) {
      console.error("Error loading issues:", error);
    }
  }, []);

  const checkGovAccess = useCallback(async () => {
    try {
      const userData = await User.me();
      if (!userData.is_government) {
        window.location.href = '/';
        return;
      }
      setUser(userData);
    } catch (error) {
      window.location.href = '/';
    }
  }, []);

  useEffect(() => {
    checkGovAccess();
    loadIssues();
  }, [checkGovAccess, loadIssues]);

  const filterIssues = useCallback(() => {
    let filtered = [...issues];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(issue =>
        issue.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (issue.description && issue.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
        issue.address?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(issue => issue.status === statusFilter);
    }

    // Severity filter
    if (severityFilter !== 'all') {
      filtered = filtered.filter(issue => issue.severity === severityFilter);
    }

    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(issue => issue.category === categoryFilter);
    }

    setFilteredIssues(filtered);
  }, [issues, searchTerm, statusFilter, severityFilter, categoryFilter]);

  useEffect(() => {
    filterIssues();
  }, [filterIssues]);

  const handleShowOnMap = (issue) => {
    // Navigate to MapView with issue location and selection
    const mapUrl = `${createPageUrl('MapView')}?lat=${issue.latitude}&lon=${issue.longitude}&zoom=17&issueId=${issue.id}`;
    navigate(mapUrl.replace('/pages/', '/'));
  };

  const handleGetDirections = (issue) => {
    if (issue.latitude && issue.longitude) {
      const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${issue.latitude},${issue.longitude}`;
      window.open(googleMapsUrl, '_blank');
    } else {
      alert('Location coordinates not available for this issue.');
    }
  };

  const openEditDialog = (issue) => {
    setSelectedIssue(issue);
    setUpdateForm({
      status: issue.status,
      admin_notes: issue.admin_notes || '',
      estimated_repair_date: issue.estimated_repair_date ? format(new Date(issue.estimated_repair_date), 'yyyy-MM-dd') : '',
      repair_cost_estimate: issue.repair_cost_estimate || ''
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = async () => {
    if (!selectedIssue) return;

    setIsUpdating(true);
    try {
      const updateData = {
        ...updateForm,
        assigned_to: user.email,
        repair_cost_estimate: updateForm.repair_cost_estimate ?
          parseFloat(updateForm.repair_cost_estimate) : undefined,
        estimated_repair_date: updateForm.estimated_repair_date || null
      };

      // If marking as resolved, set resolution date
      if (updateForm.status === 'resolved' && selectedIssue.status !== 'resolved') {
        updateData.resolution_date = new Date().toISOString();

        // Update user stats if not already resolved
        if (user && user.resolved_issues !== undefined) {
           await User.updateMyUserData({
              resolved_issues: (user.resolved_issues || 0) + 1
           });
        }
      }

      await RoadIssue.update(selectedIssue.id, updateData);
      await loadIssues();
      setIsEditDialogOpen(false);
      setSelectedIssue(null);
    } catch (error) {
      console.error("Error updating issue:", error);
      alert("Error updating issue. Please try again.");
    }
    setIsUpdating(false);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'reported': return <AlertTriangle className="w-4 h-4 text-gray-500" />;
      case 'under_review': return <Eye className="w-4 h-4 text-purple-500" />;
      case 'under_repair': return <Clock className="w-4 h-4 text-blue-500" />;
      case 'resolved': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      default: return <AlertTriangle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      reported: 'bg-gray-100 text-gray-800 border-gray-200',
      under_review: 'bg-purple-100 text-purple-800 border-purple-200',
      under_repair: 'bg-blue-100 text-blue-800 border-blue-200',
      resolved: 'bg-green-100 text-green-800 border-green-200'
    };

    return (
      <Badge variant="outline" className={statusConfig[status]}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const getSeverityBadge = (severity) => {
    const severityConfig = {
      minor: 'bg-green-100 text-green-800 border-green-200',
      moderate: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      major: 'bg-red-100 text-red-800 border-red-200'
    };

    return (
      <Badge variant="outline" className={severityConfig[severity]}>
        {severity.toUpperCase()}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-2 md:p-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              Issue Management
            </h1>
            <p className="text-slate-600 mt-2">
              Review, assign, and track road infrastructure issues
            </p>
          </div>
        </div>

        {/* Filters */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
          <CardContent className="p-4 md:p-6">
            <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="relative md:col-span-2 lg:col-span-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search issues..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="reported">New Reports</SelectItem>
                  <SelectItem value="under_review">Under Review</SelectItem>
                  <SelectItem value="under_repair">Under Repair</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>

              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severity</SelectItem>
                  <SelectItem value="major">Major Issues</SelectItem>
                  <SelectItem value="moderate">Moderate Issues</SelectItem>
                  <SelectItem value="minor">Minor Issues</SelectItem>
                </SelectContent>
              </Select>

              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="pothole">Pothole</SelectItem>
                  <SelectItem value="sewer_damage">Sewer Damage</SelectItem>
                  <SelectItem value="road_crack">Road Crack</SelectItem>
                  <SelectItem value="waterlogging">Waterlogging</SelectItem>
                  <SelectItem value="construction_debris">Construction Debris</SelectItem>
                  <SelectItem value="traffic_signal">Traffic Signal</SelectItem>
                  <SelectItem value="street_lighting">Street Lighting</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>

              <div className="flex items-center gap-2 text-sm text-slate-600 lg:col-span-2">
                <Filter className="w-4 h-4" />
                Showing {filteredIssues.length} of {issues.length} issues
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Issues List */}
        <div className="grid gap-4">
          {filteredIssues.map((issue) => (
            <Card key={issue.id} className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
              <CardContent className="p-4 md:p-6">
                <div className="grid md:grid-cols-12 gap-4 items-start">
                  {/* Issue Info */}
                  <div className="md:col-span-6">
                    <div className="flex items-start gap-3 mb-3">
                      {getStatusIcon(issue.status)}
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 mb-1">{issue.title}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                          {issue.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate">{issue.address}</span>
                      {issue.pincode && (
                        <span className="ml-1 text-slate-400">({issue.pincode})</span>
                      )}
                    </div>
                  </div>

                  {/* Photo */}
                  <div className="md:col-span-2">
                    {issue.photo_url ? (
                      <img
                        src={issue.photo_url}
                        alt="Issue"
                        className="w-full h-20 object-cover rounded-lg"
                      />
                    ) : (
                      <div className="w-full h-20 bg-slate-100 rounded-lg flex items-center justify-center">
                        <span className="text-xs text-slate-400">No Photo</span>
                      </div>
                    )}
                  </div>

                  {/* Status & Severity */}
                  <div className="md:col-span-2 space-y-2 flex flex-col items-start">
                      {getStatusBadge(issue.status)}
                      {getSeverityBadge(issue.severity)}

                      {issue.ai_confidence && (
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 text-xs">
                          AI: {Math.round(issue.ai_confidence * 100)}%
                        </Badge>
                      )}
                  </div>

                  {/* Metadata & Actions */}
                  <div className="md:col-span-2">
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(issue.created_date), 'MMM d, yyyy')}
                      </div>

                      {issue.assigned_to && (
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <UserIcon className="w-3 h-3" />
                          {issue.assigned_to}
                        </div>
                      )}

                      {issue.priority_score && (
                        <div className="text-xs">
                          <span className="text-slate-500">Priority: </span>
                          <span className="font-medium text-slate-700">{issue.priority_score}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleShowOnMap(issue)}
                        className="w-full"
                      >
                        <Eye className="w-3 h-3 mr-2" />
                        Show on Map
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleGetDirections(issue)}
                        className="w-full"
                      >
                        <Navigation className="w-3 h-3 mr-2" />
                        Directions
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(issue)}
                        className="w-full"
                      >
                        <Edit className="w-3 h-3 mr-2" />
                        Update
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Admin Notes Preview */}
                {issue.admin_notes && (
                  <div className="mt-4 p-3 bg-slate-50 rounded-lg border-l-4 border-blue-500">
                    <p className="text-sm text-slate-700">
                      <strong>Admin Notes:</strong> {issue.admin_notes}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {filteredIssues.length === 0 && (
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-12 text-center">
                <Filter className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">No Issues Found</h3>
                <p className="text-slate-600">
                  Try adjusting your search criteria or filters
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Edit Issue Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Update Issue</DialogTitle>
              <DialogDescription>
                Update the status and details of this infrastructure issue
              </DialogDescription>
            </DialogHeader>

            {selectedIssue && (
              <div className="space-y-6">
                {/* Issue Summary */}
                <div className="p-4 bg-slate-50 rounded-lg">
                  <h4 className="font-semibold text-slate-900 mb-1">{selectedIssue.title}</h4>
                  <p className="text-sm text-slate-600 mb-2">{selectedIssue.description}</p>
                  <div className="flex gap-2">
                    {getSeverityBadge(selectedIssue.severity)}
                    <Badge variant="outline" className="bg-blue-50 text-blue-700">
                      {selectedIssue.category?.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>

                {/* Update Form */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="status">Status</Label>
                    <Select value={updateForm.status} onValueChange={(value) => setUpdateForm(prev => ({ ...prev, status: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="reported">Reported</SelectItem>
                        <SelectItem value="under_review">Under Review</SelectItem>
                        <SelectItem value="under_repair">Under Repair</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="estimated_repair_date">Estimated Completion</Label>
                    <Input
                      id="estimated_repair_date"
                      type="date"
                      value={updateForm.estimated_repair_date}
                      onChange={(e) => setUpdateForm(prev => ({ ...prev, estimated_repair_date: e.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="repair_cost_estimate">Estimated Cost (₹)</Label>
                  <Input
                    id="repair_cost_estimate"
                    type="number"
                    placeholder="Enter estimated repair cost"
                    value={updateForm.repair_cost_estimate}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, repair_cost_estimate: e.target.value }))}
                  />
                </div>

                <div>
                  <Label htmlFor="admin_notes">Administrative Notes</Label>
                  <Textarea
                    id="admin_notes"
                    placeholder="Add notes about progress, actions taken, etc."
                    value={updateForm.admin_notes}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, admin_notes: e.target.value }))}
                    rows={4}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdate} disabled={isUpdating}>
                {isUpdating ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Updating...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Update Issue
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
