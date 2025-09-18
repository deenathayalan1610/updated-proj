import React, { useState, useEffect } from "react";
import { RoadIssue } from "@/api/entities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { format, differenceInDays, startOfWeek, endOfDay } from 'date-fns';
import { AlertTriangle, CheckCircle2, Clock, BarChart3, TrendingUp, PieChart as PieIcon, Calendar } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];

const IssueCategoryChart = ({ data }) => {
  const categoryData = data.reduce((acc, issue) => {
    const category = issue.category.replace('_', ' ');
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(categoryData).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        <XAxis type="number" />
        <YAxis type="category" dataKey="name" width={120} tick={{fontSize: 12}} />
        <Tooltip />
        <Legend />
        <Bar dataKey="value" name="Issues" fill="#3b82f6" />
      </BarChart>
    </ResponsiveContainer>
  );
};

const ResolutionTimeChart = ({ data }) => {
  const resolvedIssues = data.filter(i => i.status === 'resolved' && i.resolution_date);
  const timeData = resolvedIssues.map(i => ({
    ...i,
    resolutionDays: differenceInDays(new Date(i.resolution_date), new Date(i.created_date))
  }));

  const avgTime = timeData.reduce((acc, i) => acc + i.resolutionDays, 0) / timeData.length || 0;
  
  const categoryAvg = Object.values(timeData.reduce((acc, issue) => {
      const cat = issue.category;
      if (!acc[cat]) acc[cat] = { name: cat.replace('_', ' '), totalDays: 0, count: 0 };
      acc[cat].totalDays += issue.resolutionDays;
      acc[cat].count++;
      return acc;
  }, {})).map(d => ({...d, avg: d.totalDays/d.count}));

  return (
    <>
      <div className="text-center mb-4">
        <p className="text-slate-600">Average Resolution Time</p>
        <p className="text-3xl font-bold text-blue-600">{avgTime.toFixed(1)} days</p>
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={categoryAvg}>
          <XAxis dataKey="name" tick={{fontSize: 12}}/>
          <YAxis />
          <Tooltip />
          <Legend />
          <Bar dataKey="avg" name="Avg. Days" fill="#10b981" />
        </BarChart>
      </ResponsiveContainer>
    </>
  );
};

const IssuesTrendChart = ({ data, timeRange }) => {
    let filteredData = data;
    const now = new Date();
    if (timeRange === '7d') {
        filteredData = data.filter(d => differenceInDays(now, new Date(d.created_date)) <= 7);
    } else if (timeRange === '30d') {
        filteredData = data.filter(d => differenceInDays(now, new Date(d.created_date)) <= 30);
    }

    const trendData = filteredData.reduce((acc, issue) => {
        const date = format(new Date(issue.created_date), 'yyyy-MM-dd');
        if (!acc[date]) {
            acc[date] = { date, reported: 0, resolved: 0 };
        }
        acc[date].reported++;
        if (issue.status === 'resolved' && issue.resolution_date) {
            const resolvedDate = format(new Date(issue.resolution_date), 'yyyy-MM-dd');
             if (!acc[resolvedDate]) {
                acc[resolvedDate] = { date: resolvedDate, reported: 0, resolved: 0 };
            }
            acc[resolvedDate].resolved++;
        }
        return acc;
    }, {});
    
    const chartData = Object.values(trendData).sort((a, b) => new Date(a.date) - new Date(b.date));

    return (
        <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
                <XAxis dataKey="date" tickFormatter={(d) => format(new Date(d), 'MMM d')} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="reported" name="New Reports" stroke="#ef4444" />
                <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" />
            </LineChart>
        </ResponsiveContainer>
    );
};


export default function Analytics() {
  const [issues, setIssues] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30d');

  useEffect(() => {
    loadIssues();
  }, []);

  const loadIssues = async () => {
    setIsLoading(true);
    try {
      const data = await RoadIssue.list('-created_date');
      setIssues(data);
    } catch (error) {
      console.error("Error loading issues:", error);
    }
    setIsLoading(false);
  };
  
  if (isLoading) {
    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
            <div className="text-center">
                <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
                <p className="text-slate-600">Loading Analytics...</p>
            </div>
        </div>
    );
  }

  const activeIssues = issues.filter(i => i.status !== 'resolved');
  const stats = {
      total: issues.length,
      active: activeIssues.length,
      resolved: issues.length - activeIssues.length,
      major: activeIssues.filter(i => i.severity === 'major').length,
      moderate: activeIssues.filter(i => i.severity === 'moderate').length,
      minor: activeIssues.filter(i => i.severity === 'minor').length,
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              Infrastructure Analytics
            </h1>
            <p className="text-slate-600 mt-2">
              Insights and trends on reported road issues
            </p>
          </div>
        </div>

        {/* Key Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-slate-900">{stats.total}</div><div className="text-xs text-slate-600 mt-1">Total Issues</div></CardContent></Card>
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-orange-600">{stats.active}</div><div className="text-xs text-slate-600 mt-1">Active</div></CardContent></Card>
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-green-600">{stats.resolved}</div><div className="text-xs text-slate-600 mt-1">Resolved</div></CardContent></Card>
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-red-600">{stats.major}</div><div className="text-xs text-slate-600 mt-1">Major</div></CardContent></Card>
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-yellow-600">{stats.moderate}</div><div className="text-xs text-slate-600 mt-1">Moderate</div></CardContent></Card>
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200"><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-blue-600">{stats.minor}</div><div className="text-xs text-slate-600 mt-1">Minor</div></CardContent></Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-blue-600" />
                        Issues by Category
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <IssueCategoryChart data={issues} />
                </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-600" />
                        Average Resolution Time
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <ResolutionTimeChart data={issues} />
                </CardContent>
            </Card>
        </div>
        
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    Issue Trends
                </CardTitle>
                <Select value={timeRange} onValueChange={setTimeRange}>
                    <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select time range" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="7d">Last 7 Days</SelectItem>
                        <SelectItem value="30d">Last 30 Days</SelectItem>
                        <SelectItem value="all">All Time</SelectItem>
                    </SelectContent>
                </Select>
            </CardHeader>
            <CardContent>
                <IssuesTrendChart data={issues} timeRange={timeRange} />
            </CardContent>
        </Card>

      </div>
    </div>
  );
}