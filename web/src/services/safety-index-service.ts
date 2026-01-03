/**
 * Safety Index Service
 * Calculates regional safety scores and trends
 */

import type { Incident, IncidentLocation } from '../types/incidents';

export interface SafetyScore {
    region: string;
    score: number; // 0-100, higher is safer
    trend: 'improving' | 'stable' | 'declining';
    trendPercentage: number;
    incidentCount: number;
    riskLevel: 'low' | 'moderate' | 'elevated' | 'high' | 'critical';
}

export interface TrendDataPoint {
    date: Date;
    score: number;
    incidents: number;
}

export interface Hotspot {
    location: IncidentLocation;
    intensity: number; // 0-1
    incidentCount: number;
    primaryCategory: string;
}

export interface SafetyIndexStats {
    overallScore: number;
    totalIncidents: number;
    regionsMonitored: number;
    criticalAlerts: number;
}

// Nigerian regions with base risk factors
const REGION_DATA: Record<string, { baseRisk: number; name: string }> = {
    'Kano State': { baseRisk: 0.4, name: 'Kano' },
    'Lagos State': { baseRisk: 0.3, name: 'Lagos' },
    'FCT': { baseRisk: 0.25, name: 'Abuja' },
    'Plateau State': { baseRisk: 0.5, name: 'Jos' },
    'Kaduna State': { baseRisk: 0.6, name: 'Kaduna' },
    'Borno State': { baseRisk: 0.8, name: 'Maiduguri' },
    'Sokoto State': { baseRisk: 0.45, name: 'Sokoto' },
    'Rivers State': { baseRisk: 0.35, name: 'Port Harcourt' },
    'Enugu State': { baseRisk: 0.3, name: 'Enugu' },
    'Oyo State': { baseRisk: 0.35, name: 'Ibadan' },
    'Edo State': { baseRisk: 0.4, name: 'Benin' },
    'Zamfara State': { baseRisk: 0.75, name: 'Zamfara' },
    'Niger State': { baseRisk: 0.55, name: 'Niger' },
    'Taraba State': { baseRisk: 0.5, name: 'Taraba' },
    'Adamawa State': { baseRisk: 0.55, name: 'Adamawa' },
    'Bauchi State': { baseRisk: 0.45, name: 'Bauchi' },
    'Yobe State': { baseRisk: 0.65, name: 'Yobe' },
    'Kwara State': { baseRisk: 0.3, name: 'Kwara' },
    'Nasarawa State': { baseRisk: 0.45, name: 'Nasarawa' },
    'Benue State': { baseRisk: 0.5, name: 'Benue' },
    'Kogi State': { baseRisk: 0.4, name: 'Kogi' },
};

export class SafetyIndexService {
    private incidents: Incident[] = [];
    private regionScores: Map<string, SafetyScore> = new Map();
    private listeners: (() => void)[] = [];

    /**
     * Update incidents data
     */
    setIncidents(incidents: Incident[]): void {
        this.incidents = incidents;
        this.calculateAllScores();
        this.notifyListeners();
    }

    /**
     * Calculate safety score for a region
     */
    private calculateRegionScore(region: string): SafetyScore {
        const regionConfig = REGION_DATA[region] || { baseRisk: 0.5, name: region };

        // Count incidents in this region
        const regionIncidents = this.incidents.filter(i =>
            i.location.region === region
        );

        // Weight by severity and recency
        let riskScore = 0;
        const now = Date.now();
        const weekMs = 7 * 24 * 60 * 60 * 1000;

        for (const incident of regionIncidents) {
            const ageMs = now - incident.timestamp.getTime();
            const recencyFactor = Math.max(0, 1 - (ageMs / (4 * weekMs))); // Decays over 4 weeks

            const severityWeight = {
                high: 3,
                medium: 2,
                low: 1
            }[incident.severity];

            riskScore += severityWeight * recencyFactor;
        }

        // Normalize and combine with base risk
        const incidentRisk = Math.min(1, riskScore / 10);
        const combinedRisk = (regionConfig.baseRisk * 0.4) + (incidentRisk * 0.6);

        // Convert to safety score (inverse of risk)
        const safetyScore = Math.round((1 - combinedRisk) * 100);

        // Determine trend (simulated for now)
        const trendOptions: ('improving' | 'stable' | 'declining')[] =
            ['improving', 'stable', 'declining'];
        const trend = trendOptions[Math.floor(Math.random() * 3)];
        const trendPercentage = Math.round((Math.random() * 10) - 3);

        // Determine risk level
        let riskLevel: SafetyScore['riskLevel'];
        if (safetyScore >= 80) riskLevel = 'low';
        else if (safetyScore >= 60) riskLevel = 'moderate';
        else if (safetyScore >= 40) riskLevel = 'elevated';
        else if (safetyScore >= 20) riskLevel = 'high';
        else riskLevel = 'critical';

        return {
            region,
            score: safetyScore,
            trend,
            trendPercentage,
            incidentCount: regionIncidents.length,
            riskLevel
        };
    }

    /**
     * Calculate scores for all regions
     */
    private calculateAllScores(): void {
        this.regionScores.clear();

        // Get unique regions from incidents
        const regions = new Set<string>();
        for (const incident of this.incidents) {
            if (incident.location.region) {
                regions.add(incident.location.region);
            }
        }

        // Add all known regions
        for (const region of Object.keys(REGION_DATA)) {
            regions.add(region);
        }

        // Calculate score for each region
        for (const region of regions) {
            const score = this.calculateRegionScore(region);
            this.regionScores.set(region, score);
        }
    }

    /**
     * Get all regional scores sorted by safety
     */
    getAllScores(): SafetyScore[] {
        return Array.from(this.regionScores.values())
            .sort((a, b) => a.score - b.score); // Least safe first
    }

    /**
     * Get scores for specific regions
     */
    getRegionScore(region: string): SafetyScore | undefined {
        return this.regionScores.get(region);
    }

    /**
     * Get safest regions
     */
    getSafestRegions(count: number = 5): SafetyScore[] {
        return this.getAllScores()
            .sort((a, b) => b.score - a.score)
            .slice(0, count);
    }

    /**
     * Get most dangerous regions
     */
    getRiskiestRegions(count: number = 5): SafetyScore[] {
        return this.getAllScores()
            .sort((a, b) => a.score - b.score)
            .slice(0, count);
    }

    /**
     * Get trend data for a region
     */
    getTrendData(region: string, days: number = 30): TrendDataPoint[] {
        const data: TrendDataPoint[] = [];
        const now = new Date();

        // Generate synthetic trend data
        for (let i = days; i >= 0; i--) {
            const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
            const baseScore = this.regionScores.get(region)?.score || 50;
            const variation = Math.sin(i / 7) * 10 + (Math.random() - 0.5) * 5;

            data.push({
                date,
                score: Math.max(0, Math.min(100, baseScore + variation)),
                incidents: Math.floor(Math.random() * 5)
            });
        }

        return data;
    }

    /**
     * Get incident hotspots
     */
    getHotspots(): Hotspot[] {
        const locationCounts = new Map<string, {
            location: IncidentLocation;
            count: number;
            categories: Map<string, number>;
        }>();

        // Group incidents by approximate location
        for (const incident of this.incidents) {
            const key = `${incident.location.lat.toFixed(1)},${incident.location.lng.toFixed(1)}`;

            if (!locationCounts.has(key)) {
                locationCounts.set(key, {
                    location: incident.location,
                    count: 0,
                    categories: new Map()
                });
            }

            const data = locationCounts.get(key)!;
            data.count++;
            data.categories.set(
                incident.category,
                (data.categories.get(incident.category) || 0) + 1
            );
        }

        // Convert to hotspots
        const maxCount = Math.max(...Array.from(locationCounts.values()).map(d => d.count), 1);

        return Array.from(locationCounts.values())
            .filter(d => d.count >= 2)
            .map(d => {
                // Find primary category
                let primaryCategory = 'other';
                let maxCatCount = 0;
                for (const [cat, count] of d.categories) {
                    if (count > maxCatCount) {
                        maxCatCount = count;
                        primaryCategory = cat;
                    }
                }

                return {
                    location: d.location,
                    intensity: d.count / maxCount,
                    incidentCount: d.count,
                    primaryCategory
                };
            })
            .sort((a, b) => b.intensity - a.intensity);
    }

    /**
     * Get overall statistics
     */
    getOverallStats(): SafetyIndexStats {
        const scores = this.getAllScores();
        const avgScore = scores.length > 0
            ? Math.round(scores.reduce((sum, s) => sum + s.score, 0) / scores.length)
            : 50;

        const criticalCount = scores.filter(s => s.riskLevel === 'critical').length;
        const highCount = scores.filter(s => s.riskLevel === 'high').length;

        return {
            overallScore: avgScore,
            totalIncidents: this.incidents.length,
            regionsMonitored: scores.length,
            criticalAlerts: criticalCount + highCount
        };
    }

    /**
     * Subscribe to updates
     */
    subscribe(callback: () => void): () => void {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(l => l !== callback);
        };
    }

    /**
     * Notify listeners
     */
    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener();
        }
    }
}

// Singleton instance
export const safetyIndexService = new SafetyIndexService();
