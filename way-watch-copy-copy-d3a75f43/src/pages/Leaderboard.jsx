import React, { useState, useEffect, useCallback } from "react";
import { getLeaderboardData } from "@/api/functions"; // Import the new backend function
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Trophy, 
  Medal, 
  Award, 
  TrendingUp, 
  Users, 
  Star,
  Crown,
  Target,
  CheckCircle2,
  RefreshCw
} from "lucide-react";
import { format, startOfWeek, endOfWeek } from "date-fns";

export default function Leaderboard() {
  const [totalReports, setTotalReports] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState('total'); // 'total' or 'weekly'
  const [topContributors, setTopContributors] = useState([]);
  const [weeklyContributors, setWeeklyContributors] = useState([]);

  const loadLeaderboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Call the backend function to get pre-calculated leaderboard data
      const response = await getLeaderboardData();
      const { data } = response;
      
      if (data) {
        setTopContributors(data.topContributors || []);
        setWeeklyContributors(data.weeklyContributors || []);
        setTotalReports(data.totalReports || 0);
      } else {
        console.error("No data received from getLeaderboardData function");
        setTopContributors([]);
        setWeeklyContributors([]);
        setTotalReports(0);
      }
      
    } catch (error) {
      console.error("Error loading leaderboard data:", error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadLeaderboardData();
  }, [loadLeaderboardData]);

  const getRankIcon = (position) => {
    switch (position) {
      case 1: return <Crown className="w-5 h-5 text-yellow-500" />;
      case 2: return <Medal className="w-5 h-5 text-gray-400" />;
      case 3: return <Award className="w-5 h-5 text-amber-600" />;
      default: return <Target className="w-4 h-4 text-slate-400" />;
    }
  };

  const getRankColor = (position) => {
    switch (position) {
      case 1: return "bg-gradient-to-r from-yellow-100 to-yellow-50 border-yellow-300";
      case 2: return "bg-gradient-to-r from-gray-100 to-gray-50 border-gray-300";
      case 3: return "bg-gradient-to-r from-amber-100 to-amber-50 border-amber-300";
      default: return "bg-white/80 border-slate-200";
    }
  };

  const currentData = viewMode === 'total' ? topContributors : weeklyContributors;
  const currentStats = viewMode === 'total' 
    ? {
        totalUsers: topContributors.length,
        totalReports: totalReports,
        avgScore: topContributors.length > 0 ? Math.round(topContributors.reduce((sum, user) => sum + user.calculated_citizen_score, 0) / topContributors.length) : 0
      }
    : {
        totalUsers: weeklyContributors.length,
        totalReports: weeklyContributors.reduce((sum, user) => sum + user.weekly_reports, 0),
        avgScore: weeklyContributors.length > 0 ? Math.round(weeklyContributors.reduce((sum, user) => sum + user.weekly_reports, 0) / weeklyContributors.length) : 0
      };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading Leaderboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent flex items-center gap-3">
              <Trophy className="w-8 h-8 text-yellow-500" />
              WayWatch Leaderboard
            </h1>
            <p className="text-slate-600 mt-2">
              Celebrating our top civic contributors making roads safer
            </p>
          </div>
          
          <div className="flex gap-3 items-center">
            <Select value={viewMode} onValueChange={setViewMode}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="total">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4" />
                    All-Time Leaders
                  </div>
                </SelectItem>
                <SelectItem value="weekly">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    This Week's Top
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
            
            <Button variant="outline" onClick={loadLeaderboardData}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-6 text-center">
              <Users className="w-8 h-8 mx-auto text-blue-500 mb-2" />
              <div className="text-2xl font-bold text-slate-900">{currentStats.totalUsers}</div>
              <div className="text-sm text-slate-600">Active Contributors</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="w-8 h-8 mx-auto text-green-500 mb-2" />
              <div className="text-2xl font-bold text-slate-900">{currentStats.totalReports}</div>
              <div className="text-sm text-slate-600">
                {viewMode === 'total' ? 'Total Reports' : 'Reports This Week'}
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-6 text-center">
              <Award className="w-8 h-8 mx-auto text-purple-500 mb-2" />
              <div className="text-2xl font-bold text-slate-900">{currentStats.avgScore}</div>
              <div className="text-sm text-slate-600">
                {viewMode === 'total' ? 'Average Score' : 'Average Weekly Reports'}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top 3 Podium */}
        {currentData.length > 0 && (
          <div className="grid md:grid-cols-3 gap-6">
            {currentData.slice(0, 3).map((user, index) => {
              const position = index + 1;
              return (
                <Card key={user.id} className={`${getRankColor(position)} backdrop-blur-sm shadow-lg`}>
                  <CardContent className="p-6 text-center">
                    <div className="flex justify-center items-center gap-2 mb-3">
                      {getRankIcon(position)}
                      <Badge className={`${
                        position === 1 ? 'bg-yellow-500' :
                        position === 2 ? 'bg-gray-500' : 'bg-amber-600'
                      } text-white`}>
                        #{position}
                      </Badge>
                    </div>
                    
                    <h3 className="font-bold text-lg text-slate-900 mb-2">
                      {user.full_name || 'Anonymous User'}
                    </h3>
                    
                    <div className="space-y-2">
                      <div className="text-2xl font-bold text-blue-600">
                        {viewMode === 'total' ? user.calculated_citizen_score : user.weekly_reports}
                      </div>
                      <div className="text-sm text-slate-600">
                        {viewMode === 'total' ? 'Citizen Score' : 'Reports This Week'}
                      </div>
                      
                      {viewMode === 'total' && (
                        <div className="grid grid-cols-3 gap-2 text-xs text-slate-500 mt-3">
                          <div>
                            <div className="font-medium">{user.calculated_total_reports}</div>
                            <div>Reports</div>
                          </div>
                          <div>
                            <div className="font-medium">{user.calculated_verified_reports}</div>
                            <div>Verified</div>
                          </div>
                          <div>
                            <div className="font-medium">{user.calculated_resolved_reports}</div>
                            <div>Resolved</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Full Leaderboard */}
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              {viewMode === 'total' ? 'All-Time Leaderboard' : 'Weekly Leaderboard'}
            </CardTitle>
            {viewMode === 'weekly' && (
              <p className="text-sm text-slate-600">
                Week of {format(startOfWeek(new Date()), 'MMM d')} - {format(endOfWeek(new Date()), 'MMM d, yyyy')}
              </p>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-96 overflow-y-auto">
              {currentData.length === 0 ? (
                <div className="p-12 text-center">
                  <Users className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">No Contributors Yet</h3>
                  <p className="text-slate-600">
                    {viewMode === 'total' 
                      ? "Be the first to report an issue and climb the leaderboard!"
                      : "No reports this week. Be the first to contribute!"
                    }
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {currentData.map((user, index) => {
                    const position = index + 1;
                    return (
                      <div key={user.id} className="p-4 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center justify-center w-8 h-8">
                            {position <= 3 ? getRankIcon(position) : (
                              <span className="text-slate-500 font-medium">#{position}</span>
                            )}
                          </div>
                          
                          <div className="flex-1">
                            <h4 className="font-semibold text-slate-900">
                              {user.full_name || 'Anonymous User'}
                            </h4>
                            <div className="text-xs text-slate-500">
                              {user.email}
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="text-lg font-bold text-blue-600">
                              {viewMode === 'total' ? user.calculated_citizen_score : user.weekly_reports}
                            </div>
                            <div className="text-xs text-slate-500">
                              {viewMode === 'total' ? 'Total Score' : 'This Week'}
                            </div>
                          </div>
                          
                          {viewMode === 'total' && (
                            <div className="grid grid-cols-3 gap-3 text-xs text-center min-w-[120px]">
                              <div>
                                <div className="font-medium text-slate-700">{user.calculated_total_reports}</div>
                                <div className="text-slate-500">Reports</div>
                              </div>
                              <div>
                                <div className="font-medium text-green-600">{user.calculated_verified_reports}</div>
                                <div className="text-slate-500">Verified</div>
                              </div>
                              <div>
                                <div className="font-medium text-blue-600">{user.calculated_resolved_reports}</div>
                                <div className="text-slate-500">Resolved</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}