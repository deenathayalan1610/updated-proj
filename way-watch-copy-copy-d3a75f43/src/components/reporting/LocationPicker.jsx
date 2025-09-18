import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Navigation, Check, Loader2 } from "lucide-react";

export default function LocationPicker({ onLocationSelect, currentLocation }) {
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this browser');
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          // Try to get address and pincode from coordinates using reverse geocoding
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          
          const address = data.display_name || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
          const city = data.address?.city || data.address?.town || data.address?.village || '';
          const pincode = data.address?.postcode || ''; // Extract pincode from address
          
          onLocationSelect({
            latitude,
            longitude,
            address,
            city,
            pincode // Pass pincode to onLocationSelect
          });
        } catch (error) {
          // If reverse geocoding fails, just use coordinates
          onLocationSelect({
            latitude,
            longitude,
            address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
            city: '',
            pincode: '' // Provide empty string for pincode if reverse geocoding fails
          });
        }
        
        setIsLocating(false);
      },
      (error) => {
        setLocationError(`Location access denied: ${error.message}`);
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <MapPin className="w-5 h-5 text-blue-500" />
          Location Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentLocation ? (
          <div className="space-y-3">
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-start gap-3">
                <Badge className="bg-green-500 mt-1">
                  <Check className="w-3 h-3 mr-1" />
                  Located
                </Badge>
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-800">Location Confirmed</p>
                  <p className="text-xs text-green-600 mt-1 leading-relaxed">
                    {currentLocation.address}
                  </p>
                  {currentLocation.city && (
                    <p className="text-xs text-green-500 mt-1">
                      City: {currentLocation.city}
                    </p>
                  )}
                  {currentLocation.pincode && (
                    <p className="text-xs text-green-500 mt-1">
                      Pincode: {currentLocation.pincode}
                    </p>
                  )}
                  <p className="text-xs text-green-500 mt-1">
                    {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center space-y-3">
              <Navigation className="w-12 h-12 mx-auto text-blue-500" />
              <h3 className="font-semibold text-slate-900">Get Current Location *</h3>
              <p className="text-sm text-slate-600">
                We need your precise GPS location to report the issue accurately.
              </p>
            </div>

            <Button 
              onClick={getCurrentLocation}
              disabled={isLocating}
              className="w-full bg-blue-600 hover:bg-blue-700 h-12"
            >
              {isLocating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Getting Location...
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4 mr-2" />
                  Use My Current Location
                </>
              )}
            </Button>

            {locationError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800 mb-2">{locationError}</p>
                <p className="text-xs text-red-600">
                  Please enable location access in your browser settings and try again.
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}