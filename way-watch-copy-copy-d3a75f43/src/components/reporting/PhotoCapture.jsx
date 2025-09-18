import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Camera, Upload, X, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function PhotoCapture({ onPhotoCapture, currentPhoto }) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [stream, setStream] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const startCamera = async () => {
    try {
      setIsCapturing(true);
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      setIsCapturing(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `road-issue-${Date.now()}.jpg`, { 
            type: 'image/jpeg' 
          });
          console.log("Created file from camera:", file.name, file.type, file.size);
          onPhotoCapture(file);
          stopCamera();
        }
      }, 'image/jpeg', 0.8);
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      console.log("Selected file:", file.name, file.type, file.size);
      onPhotoCapture(file);
    }
    // Reset input value to allow selecting the same file again if needed
    event.target.value = '';
  };

  const removePhoto = () => {
    onPhotoCapture(null);
  };

  return (
    <div className="space-y-4">
      {currentPhoto ? (
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <img 
                src={URL.createObjectURL(currentPhoto)} 
                alt="Captured issue" 
                className="w-full h-48 object-cover rounded-lg"
              />
              <Button
                size="sm"
                variant="destructive"
                onClick={removePhoto}
                className="absolute top-2 right-2"
              >
                <X className="w-4 h-4" />
              </Button>
              <Badge className="absolute bottom-2 left-2 bg-green-500">
                <Check className="w-3 h-3 mr-1" />
                Photo Ready
              </Badge>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              File: {currentPhoto.name} ({(currentPhoto.size / 1024 / 1024).toFixed(2)} MB)
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4 md:p-6">
            {!isCapturing ? (
              <div className="space-y-4">
                <div className="text-center space-y-3">
                  <Camera className="w-12 h-12 mx-auto text-blue-500" />
                  <h3 className="font-semibold text-slate-900">Add Photo Evidence *</h3>
                  <p className="text-sm text-slate-600">
                    A clear photo is required to submit a report.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Button 
                    onClick={startCamera}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    Take Photo
                  </Button>
                  
                  <Button 
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Photo
                  </Button>
                </div>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative bg-black rounded-lg overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-48 object-cover"
                  />
                </div>
                
                <div className="flex gap-3">
                  <Button 
                    onClick={capturePhoto}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    Capture
                  </Button>
                  
                  <Button 
                    variant="outline"
                    onClick={stopCamera}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}