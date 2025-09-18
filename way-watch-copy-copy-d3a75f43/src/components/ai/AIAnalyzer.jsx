
import { InvokeLLM } from "@/api/integrations";

export class AIAnalyzer {
  static async analyzeIssueImage(imageUrl, description = "") {
    try {
      const analysis = await InvokeLLM({
        prompt: `Analyze this road infrastructure issue image and provide detailed classification:

        Image Context: ${description}

        Please analyze and provide:
        1. Issue category: pothole, sewer_damage, road_crack, waterlogging, construction_debris, traffic_signal, street_lighting, or other
        2. Severity level: minor, moderate, major (consider safety risk, size, traffic impact)
        3. Confidence score (0.0 to 1.0)
        4. Detailed reasoning for severity classification
        5. Estimated impact on traffic flow (1-10 scale)
        6. Safety risk level (1-10 scale)
        7. Suggested repair priority (1-10 scale)

        Severity Guidelines:
        - MINOR: Cosmetic damage, no safety risk, minimal traffic impact
        - MODERATE: Some safety concern, affects vehicle comfort, moderate traffic impact  
        - MAJOR: High safety risk, potential vehicle damage, significant traffic disruption

        Be thorough in your analysis and provide specific reasoning.`,
        
        file_urls: [imageUrl],
        response_json_schema: {
          type: "object",
          properties: {
            category: { type: "string" },
            severity: { type: "string" },
            confidence: { type: "number" },
            reasoning: { type: "string" },
            traffic_impact: { type: "number" },
            safety_risk: { type: "number" },
            repair_priority: { type: "number" },
            suggested_title: { type: "string" },
            estimated_repair_cost: { type: "number" }
          }
        }
      });

      return {
        success: true,
        data: analysis
      };
    } catch (error) {
      console.error("AI Analysis Error:", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  static async detectDuplicateIssue(newIssue, existingIssues) {
    try {
      // Filter issues within 500m radius
      const nearbyIssues = existingIssues.filter(issue => {
        const distance = this.calculateDistance(
          newIssue.latitude, newIssue.longitude,
          issue.latitude, issue.longitude
        );
        return distance <= 0.5; // 500 meters
      });

      if (nearbyIssues.length === 0) {
        return { isDuplicate: false, confidence: 0 };
      }

      const comparison = await InvokeLLM({
        prompt: `Analyze if this new road issue report is a duplicate of existing nearby reports:

        NEW REPORT:
        Title: ${newIssue.title}
        Description: ${newIssue.description}
        Category: ${newIssue.category}
        Location: ${newIssue.address}

        EXISTING NEARBY REPORTS:
        ${nearbyIssues.map(issue => `
        - Title: ${issue.title}
        - Description: ${issue.description} 
        - Category: ${issue.category}
        - Status: ${issue.status}
        - Distance: ${this.calculateDistance(newIssue.latitude, newIssue.longitude, issue.latitude, issue.longitude).toFixed(0)}m away
        `).join('\n')}

        Determine if the new report is likely a duplicate of any existing report based on:
        1. Location proximity (within 500m)
        2. Issue type similarity
        3. Description similarity
        4. Time relevance (resolved issues are less likely to be duplicates)

        Provide a confidence score (0.0 to 1.0) and the ID of the most likely original report if duplicate.`,
        
        response_json_schema: {
          type: "object",
          properties: {
            is_duplicate: { type: "boolean" },
            confidence: { type: "number" },
            original_issue_id: { type: "string" },
            reasoning: { type: "string" }
          }
        }
      });

      return {
        isDuplicate: comparison.is_duplicate,
        confidence: comparison.confidence,
        originalId: comparison.original_issue_id,
        reasoning: comparison.reasoning
      };
    } catch (error) {
      console.error("Duplicate Detection Error:", error);
      return { isDuplicate: false, confidence: 0 };
    }
  }

  static async detectRedZones(issues) {
    try {
      // Group issues by 250m grid (increased precision for smaller zones)
      const grid = {};
      
      issues.forEach(issue => {
        if (issue.status === 'resolved') return;
        
        // Create 250m grid coordinates (using higher precision)
        // 1 degree latitude is approx 111km. 250m is approx 0.00225 degrees.
        // 1 / 0.00225 = ~444. Using 400 for simplicity and to align with prompt.
        const gridLat = Math.floor(issue.latitude * 400) / 400; 
        const gridLng = Math.floor(issue.longitude * 400) / 400;
        const key = `${gridLat},${gridLng}`;
        
        if (!grid[key]) {
          grid[key] = {
            center: { lat: gridLat + (1 / 400 / 2), lng: gridLng + (1 / 400 / 2) }, // Center of 250m grid (1/400 is grid size, /2 for center)
            issues: []
          };
        }
        grid[key].issues.push(issue);
      });

      // Find high-density areas (5+ issues within 250m)
      const redZones = [];
      
      Object.values(grid).forEach(cell => {
        if (cell.issues.length >= 5) {
          const severityDistribution = {
            major: cell.issues.filter(i => i.severity === 'major').length,
            moderate: cell.issues.filter(i => i.severity === 'moderate').length,
            minor: cell.issues.filter(i => i.severity === 'minor').length
          };

          const priorityLevel = severityDistribution.major >= 3 ? 'high' :
                               severityDistribution.major >= 1 || severityDistribution.moderate >= 3 ? 'medium' : 'low';

          redZones.push({
            center_latitude: cell.center.lat,
            center_longitude: cell.center.lng,
            radius_km: 0.25, // 250 meters
            issue_count: cell.issues.length,
            severity_distribution: severityDistribution,
            priority_level: priorityLevel,
            is_active: true,
            first_detected: new Date().toISOString(),
            last_updated: new Date().toISOString()
          });
        }
      });

      return redZones;
    } catch (error) {
      console.error("Red Zone Detection Error:", error);
      return [];
    }
  }

  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  static calculatePriorityScore(issue) {
    const severityWeight = { minor: 1, moderate: 2, major: 3 }[issue.severity] || 2;
    const trafficImpact = issue.traffic_impact || 5;
    const safetyRisk = issue.safety_risk || 5;
    
    return (severityWeight * 10) + (trafficImpact * 2) + (safetyRisk * 3);
  }
}
