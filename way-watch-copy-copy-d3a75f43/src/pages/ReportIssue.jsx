
import React, { useState, useEffect, useCallback } from "react";
import { RoadIssue } from "@/api/entities";
import { User } from "@/api/entities";
import { UploadFile } from "@/api/integrations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2, Send, ArrowLeft, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

import PhotoCapture from "../components/reporting/PhotoCapture";
import LocationPicker from "../components/reporting/LocationPicker";
import { AIAnalyzer } from "../components/ai/AIAnalyzer";

// Import the new backend function
import { notifyFieldOfficers } from "@/api/functions";

const ISSUE_CATEGORIES = [
  { value: "pothole", label: "Pothole", description: "Road surface holes and depressions" },
  { value: "sewer_damage", label: "Sewer Damage", description: "Manholes, drainage issues" },
  { value: "road_crack", label: "Road Crack", description: "Surface cracks and splits" },
  { value: "waterlogging", label: "Waterlogging", description: "Standing water, poor drainage" },
  { value: "construction_debris", label: "Construction Debris", description: "Building materials blocking road" },
  { value: "traffic_signal", label: "Traffic Signal", description: "Broken or malfunctioning signals" },
  { value: "street_lighting", label: "Street Lighting", description: "Broken or missing streetlights" },
  { value: "other", label: "Other", description: "Any other road-related issue" }
];

export default function ReportIssue() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    severity: 'moderate'
  });
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [duplicateAlert, setDuplicateAlert] = useState(null);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const analyzeWithAI = useCallback(async () => {
    if (!photo) return;

    setIsAnalyzing(true);
    setAiAnalysis(null);
    
    try {
      // Validate file before upload
      if (!photo || typeof photo !== 'object' || !photo.name) {
        console.error("Invalid photo object for AI analysis");
        setIsAnalyzing(false);
        return;
      }

      console.log("Uploading file for AI analysis:", photo.name, photo.type, photo.size);
      const uploadResult = await UploadFile({ file: photo });
      
      if (!uploadResult || !uploadResult.file_url) {
        throw new Error("File upload failed - no URL returned");
      }

      console.log("File uploaded successfully:", uploadResult.file_url);
      
      const result = await AIAnalyzer.analyzeIssueImage(uploadResult.file_url, formData.description);
      
      if (result.success) {
        setAiAnalysis(result.data);
        
        // Auto-fill form with AI suggestions if confidence is high
        if (result.data.confidence > 0.7) {
          setFormData(prev => ({
            ...prev,
            title: result.data.suggested_title || prev.title,
            category: result.data.category || prev.category,
            severity: result.data.severity || prev.severity
          }));
        }
      } else {
        console.error("AI Analysis failed:", result.error);
      }
    } catch (error) {
      console.error("Error in AI analysis process:", error);
      // Don't show error to user for AI analysis failure, just continue without it
    }
    setIsAnalyzing(false);
  }, [photo, formData.description]);

  useEffect(() => {
    if (photo && !aiAnalysis && !isAnalyzing) {
      analyzeWithAI();
    }
  }, [photo, aiAnalysis, isAnalyzing, analyzeWithAI]);

  const checkForDuplicates = async (issueData) => {
    try {
      const existingIssues = await RoadIssue.list();
      const duplicateResult = await AIAnalyzer.detectDuplicateIssue(issueData, existingIssues);
      
      if (duplicateResult.isDuplicate && duplicateResult.confidence > 0.7) {
        setDuplicateAlert({
          confidence: duplicateResult.confidence,
          originalId: duplicateResult.originalId,
          reasoning: duplicateResult.reasoning
        });
        return true;
      }
    } catch (error) {
      console.error("Error checking for duplicates:", error);
    }
    return false;
  };

  const _submitReport = async ({ isDuplicate = false, duplicateId = null } = {}) => {
    try {
      let photoUrl = null;
      if (photo) {
        // Validate file before upload
        if (!photo || typeof photo !== 'object' || !photo.name) {
          throw new Error("Invalid photo file for submission");
        }

        console.log("Uploading file for submission:", photo.name, photo.type, photo.size);
        const uploadResult = await UploadFile({ file: photo });
        
        if (!uploadResult || !uploadResult.file_url) {
          throw new Error("File upload failed - no URL returned");
        }
        
        photoUrl = uploadResult.file_url;
        console.log("File uploaded successfully:", photoUrl);
      }

      const issueData = {
        title: formData.title,
        description: formData.description || '',
        category: formData.category,
        severity: formData.severity,
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address,
        city: location.city,
        pincode: location.pincode, // Include pincode in issue data
        photo_url: photoUrl,
        ai_confidence: aiAnalysis?.confidence || 0,
        ai_severity_reason: aiAnalysis?.reasoning || '',
        verified: !isDuplicate && (aiAnalysis?.confidence > 0.8 || false),
        priority_score: AIAnalyzer.calculatePriorityScore({
          severity: formData.severity,
          traffic_impact: aiAnalysis?.traffic_impact || 5,
          safety_risk: aiAnalysis?.safety_risk || 5
        }),
        citizen_impact_score: aiAnalysis?.traffic_impact || 5,
        is_duplicate: isDuplicate,
        duplicate_of: duplicateId
      };
      
      const createdIssue = await RoadIssue.create(issueData);

      // This is the new, secure way to send notifications.
      // We will now call the backend function instead of trying to do it from the frontend.
      try {
        const submittingUser = await User.me();
        // Only send notifications if a citizen (non-gov user) reports an issue.
        if (createdIssue && submittingUser && !submittingUser.is_government) {
          // Construct the full URL to the issue
          const issueUrl = `${window.location.origin}${createPageUrl('MapView')}?issueId=${createdIssue.id}&lat=${createdIssue.latitude}&lon=${createdIssue.longitude}&zoom=17`;

          // Call the backend function with the necessary data
          await notifyFieldOfficers({
            createdIssue: createdIssue,
            issueUrl: issueUrl
          });
        }
      } catch(notificationError) {
        // This will now catch errors from our backend function if they occur.
        console.error("Failed to trigger notification function:", notificationError);
      }

      // Update user stats
      try {
        const user = await User.me();
        await User.updateMyUserData({
          total_reports: (user.total_reports || 0) + 1,
          verified_reports: (user.verified_reports || 0) + (issueData.verified ? 1 : 0),
          citizen_score: (user.citizen_score || 0) + (issueData.verified ? 10 : 5)
        });
      } catch (error) {
        console.warn("Could not update user stats:", error);
      }

      setSubmitSuccess(true);
      setTimeout(() => {
        navigate(createPageUrl("MapView"));
      }, 2000);

    } catch (error) {
      console.error("Error submitting issue:", error);
      alert("Error submitting report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.title || !location || !photo) {
      alert("Please fill in title, set location, and upload a photo.");
      return;
    }

    setIsSubmitting(true);
    setDuplicateAlert(null);

    const tempIssueData = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address
    };

    const isDuplicate = await checkForDuplicates(tempIssueData);
    if (isDuplicate) {
      setIsSubmitting(false);
      return;
    }

    await _submitReport();
  };

  const submitAnyway = async () => {
    setDuplicateAlert(null);
    setIsSubmitting(true);
    await _submitReport({ isDuplicate: true, duplicateId: duplicateAlert.originalId });
  };

  if (submitSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
          <CardContent className="p-8 text-center">
            <CheckCircle2 className="w-16 h-16 mx-auto text-green-500 mb-4" />
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Report Submitted!</h2>
            <p className="text-slate-600 mb-4">
              Thank you for helping improve our roads. Your report has been submitted and will be reviewed by authorities.
            </p>
            {aiAnalysis && (
              <div className="text-sm text-blue-600 mb-4">
                <Sparkles className="w-4 h-4 inline mr-1" />
                AI confidence: {Math.round(aiAnalysis.confidence * 100)}%
              </div>
            )}
            <p className="text-sm text-slate-500">
              Redirecting to map view...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("MapView"))}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              Report Road Issue
            </h1>
            <p className="text-slate-600 mt-2">
              Help improve road safety by reporting problems in your area
            </p>
          </div>
        </div>

        {/* Duplicate Alert */}
        {duplicateAlert && (
          <Alert className="mb-6 border-yellow-200 bg-yellow-50">
            <AlertCircle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              <div className="space-y-2">
                <p><strong>Possible Duplicate Report</strong></p>
                <p className="text-sm">
                  Our AI detected a similar issue may already be reported in this area 
                  (confidence: {Math.round(duplicateAlert.confidence * 100)}%).
                </p>
                <p className="text-sm">{duplicateAlert.reasoning}</p>
                <div className="flex gap-2 mt-3">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => setDuplicateAlert(null)}
                  >
                    Cancel Report
                  </Button>
                  <Button 
                    size="sm"
                    onClick={submitAnyway}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Submitting..." : "Submit Anyway"}
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex flex-col space-y-6">
            {/* Photo and Location Section */}
            <div className="grid lg:grid-cols-2 gap-6">
              <PhotoCapture 
                onPhotoCapture={setPhoto}
                currentPhoto={photo}
              />

              <LocationPicker
                onLocationSelect={setLocation}
                currentLocation={location}
              />
            </div>

            {/* AI Analysis Results */}
            {aiAnalysis && (
              <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-600" />
                    AI Analysis Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {Math.round(aiAnalysis.confidence * 100)}%
                      </div>
                      <div className="text-sm text-slate-600">Confidence</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">
                        {aiAnalysis.repair_priority || 'N/A'}
                      </div>
                      <div className="text-sm text-slate-600">Priority Score</div>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="bg-blue-100 text-blue-800">
                      {aiAnalysis.category?.replace('_', ' ')}
                    </Badge>
                    <Badge variant="outline" className={`${
                      aiAnalysis.severity === 'major' ? 'bg-red-100 text-red-800' :
                      aiAnalysis.severity === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {aiAnalysis.severity}
                    </Badge>
                  </div>

                  {aiAnalysis.reasoning && (
                    <div className="text-sm text-slate-600 bg-white/50 p-3 rounded-lg">
                      <strong>AI Analysis:</strong> {aiAnalysis.reasoning}
                    </div>
                  )}

                  <p className="text-sm text-slate-600">
                    AI has analyzed your image and pre-filled the form. Please review and adjust as needed.
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Issue Details Form */}
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  Issue Details
                  {isAnalyzing && (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                      <span className="text-sm text-blue-600">Analyzing...</span>
                    </div>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="title">Issue Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="e.g., Large pothole on Main Street"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Describe the issue, its size, and impact... (optional)"
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="category">Issue Category</Label>
                  <Select value={formData.category} onValueChange={(value) => handleInputChange('category', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select issue type" />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_CATEGORIES.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          <div>
                            <div className="font-medium">{category.label}</div>
                            <div className="text-xs text-slate-500">{category.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="severity">Severity Level</Label>
                  <Select value={formData.severity} onValueChange={(value) => handleInputChange('severity', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select severity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="minor">
                        <div>
                          <div className="font-medium text-green-700">Minor</div>
                          <div className="text-xs text-slate-500">Low safety risk, cosmetic damage</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="moderate">
                        <div>
                          <div className="font-medium text-yellow-700">Moderate</div>
                          <div className="text-xs text-slate-500">Some safety concern, affects comfort</div>
                        </div>
                      </SelectItem>
                      <SelectItem value="major">
                        <div>
                          <div className="font-medium text-red-700">Major</div>
                          <div className="text-xs text-slate-500">High safety risk, immediate attention needed</div>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isSubmitting || !location || !formData.title || !photo || isAnalyzing}
              className="w-full bg-gradient-to-r from-blue-600 to-slate-700 hover:from-blue-700 hover:to-slate-800 h-12 text-lg"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Submitting Report...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5 mr-2" />
                  Submit Report
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
