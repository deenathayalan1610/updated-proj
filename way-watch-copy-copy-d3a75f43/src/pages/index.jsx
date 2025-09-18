import Layout from "./Layout.jsx";

import MapView from "./MapView";

import ReportIssue from "./ReportIssue";

import GovDashboard from "./GovDashboard";

import IssueManagement from "./IssueManagement";

import MyReports from "./MyReports";

import RedZones from "./RedZones";

import Analytics from "./Analytics";

import UserManagement from "./UserManagement";

import Leaderboard from "./Leaderboard";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    MapView: MapView,
    
    ReportIssue: ReportIssue,
    
    GovDashboard: GovDashboard,
    
    IssueManagement: IssueManagement,
    
    MyReports: MyReports,
    
    RedZones: RedZones,
    
    Analytics: Analytics,
    
    UserManagement: UserManagement,
    
    Leaderboard: Leaderboard,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<MapView />} />
                
                
                <Route path="/MapView" element={<MapView />} />
                
                <Route path="/ReportIssue" element={<ReportIssue />} />
                
                <Route path="/GovDashboard" element={<GovDashboard />} />
                
                <Route path="/IssueManagement" element={<IssueManagement />} />
                
                <Route path="/MyReports" element={<MyReports />} />
                
                <Route path="/RedZones" element={<RedZones />} />
                
                <Route path="/Analytics" element={<Analytics />} />
                
                <Route path="/UserManagement" element={<UserManagement />} />
                
                <Route path="/Leaderboard" element={<Leaderboard />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}