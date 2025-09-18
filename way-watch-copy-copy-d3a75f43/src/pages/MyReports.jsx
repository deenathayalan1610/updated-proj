import React, { useState, useEffect } from "react";
import { RoadIssue } from "@/api/entities";
import { User } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Eye, 
  MapPin, 
  Clock, 
  Search, 
  Filter,
  Calendar,
  TrendingUp,
  Award
} from "lucide-react";
import { format } from "date-fns";

export default function MyReports() {
  const [user, setUser] = useState(null);
  const [myReports, setMyReports] = useState([]);
  const [filteredReports, setFilteredReports] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadUserData();
    loadMyReports();
  }, []);

  useEffect(() => {
    filterReports();
  }, [myReports, searchTerm, statusFilter]);

  const loadUserData = async () => {
    try {
      const userData = await User.me();
      setUser(userData);
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const loadMyReports = async () => {
    setIsLoading(true);
    try {
      const user = await User.me();
      const allReports = await RoadIssue.list('-created_date');
      const userReports = allReports.filter(report => report.created_by === user.email);
      setMyReports(userReports);
    } catch (error) {
      console.error("Error loading reports:", error);
    }
    setIsLoading(false);
  };

  const filterReports = () => {
    let filtered = [...myReports];

    if (searchTerm) {
      filtered = filtered.filter(report => 
        report.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(report => report.status === statusFilter);
    }

    setFilteredReports(filtered);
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

  const stats = {
    total: myReports.length,
    resolved: myReports.filter(r => r.status === 'resolved').length,
    pending: myReports.filter(r => r.status !== 'resolved').length,
    verified: myReports.filter(r => r.verified).length
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading your reports...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header & User Stats */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              My Reports
            </h1>
            <p className="text-slate-600 mt-2">
              Track your contributions to road infrastructure improvement
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                <div className="text-xs text-slate-600">Total Reports</div>
              </CardContent>
            </Card>
            
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-green-600">{stats.resolved}</div>
                <div className="text-xs text-slate-600">Resolved</div>
              </CardContent>
            </Card>
            
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
                <div className="text-xs text-slate-600">Pending</div>
              </CardContent>
            </Card>
            
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-purple-600">{user?.citizen_score || 0}</div>
                <div className="text-xs text-slate-600">Citizen Score</div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* User Achievement */}
        {user && (
          <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <Award className="w-12 h-12 text-blue-600" />
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Civic Contributor</h3>
                  <p className="text-slate-600">
                    Thank you for your {user.total_reports || 0} reports! 
                    {user.verified_reports > 0 && ` ${user.verified_reports} have been AI-verified.`}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className="bg-blue-500">
                      <TrendingUp className="w-3 h-3 mr-1" />
                      Level {Math.floor((user.citizen_score || 0) / 50) + 1}
                    </Badge>
                    {user.verified_reports >= 5 && (
                      <Badge className="bg-purple-500">
                        <Award className="w-3 h-3 mr-1" />
                        Verified Contributor
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
          <CardContent className="p-6">
            <div className="grid md:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search your reports..."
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
                  <SelectItem value="reported">Reported</SelectItem>
                  <SelectItem value="under_review">Under Review</SelectItem>
                  <SelectItem value="under_repair">Under Repair</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>

              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Filter className="w-4 h-4" />
                Showing {filteredReports.length} of {myReports.length} reports
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reports List */}
        <div className="grid gap-4">
          {filteredReports.map((report) => (
            <Card key={report.id} className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-all duration-200">
              <CardContent className="p-6">
                <div className="grid md:grid-cols-12 gap-4 items-start">
                  {/* Report Info */}
                  <div className="md:col-span-6">
                    <h3 className="font-semibold text-slate-900 mb-2">{report.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 mb-3">
                      {report.description}
                    </p>
                    
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate">{report.address}</span>
                    </div>
                  </div>

                  {/* Photo */}
                  <div className="md:col-span-2">
                    {report.photo_url ? (
                      <img 
                        src={report.photo_url} 
                        alt="Issue"
                        className="w-full h-20 object-cover rounded-lg"
                      />
                    ) : (
                      <div className="w-full h-20 bg-slate-100 rounded-lg flex items-center justify-center">
                        <span className="text-xs text-slate-400">No Photo</span>
                      </div>
                    )}
                  </div>

                  {/* Status & Badges */}
                  <div className="md:col-span-2">
                    <div className="space-y-2">
                      {getStatusBadge(report.status)}
                      {getSeverityBadge(report.severity)}
                      
                      {report.verified && (
                        <Badge className="bg-blue-500">
                          <Eye className="w-3 h-3 mr-1" />
                          AI Verified
                        </Badge>
                      )}

                      {report.is_duplicate && (
                        <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                          Duplicate
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="md:col-span-2">
                    <div className="space-y-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(report.created_date), 'MMM d, yyyy')}
                      </div>
                      
                      {report.resolution_date && (
                        <div className="flex items-center gap-1 text-green-600">
                          <Clock className="w-3 h-3" />
                          Resolved {format(new Date(report.resolution_date), 'MMM d')}
                        </div>
                      )}

                      {report.ai_confidence && (
                        <div className="text-blue-600">
                          AI Confidence: {Math.round(report.ai_confidence * 100)}%
                        </div>
                      )}

                      {report.priority_score && (
                        <div>
                          Priority: <span className="font-medium">{report.priority_score}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Admin Feedback */}
                {report.admin_notes && (
                  <div className="mt-4 p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                    <p className="text-sm text-green-800">
                      <strong>Official Update:</strong> {report.admin_notes}
                    </p>
                    {report.estimated_repair_date && (
                      <p className="text-xs text-green-600 mt-1">
                        Expected completion: {format(new Date(report.estimated_repair_date), 'PPP')}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {filteredReports.length === 0 && (
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-12 text-center">
                <Eye className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">No Reports Found</h3>
                <p className="text-slate-600 mb-4">
                  {myReports.length === 0 
                    ? "You haven't submitted any reports yet. Help improve road safety by reporting issues in your area!"
                    : "Try adjusting your search or filters to find specific reports."
                  }
                </p>
                {myReports.length === 0 && (
                  <Button onClick={() => window.location.href = '/report-issue'} className="bg-blue-600 hover:bg-blue-700">
                    Report Your First Issue
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}