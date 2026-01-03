/**
 * Incident data types for SafetyMap
 */

export type IncidentCategory =
  | 'kidnapping'
  | 'protest'
  | 'conflict'
  | 'gathering'
  | 'attack'
  | 'other';

export type IncidentSeverity = 'high' | 'medium' | 'low';

export interface IncidentLocation {
  lat: number;
  lng: number;
  name: string;
  region?: string;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  timestamp: Date;
  location: IncidentLocation;
  category: IncidentCategory;
  severity: IncidentSeverity;
  source?: string;
  sourceUrl?: string;
  hasFootage?: boolean;
  hasExactLocation?: boolean; // true if location was found in article text
}

export interface GdeltArticle {
  url: string;
  title: string;
  seendate: string;
  domain: string;
  language: string;
  sourcecountry: string;
}

export interface GdeltResponse {
  articles?: GdeltArticle[];
}

export interface IncidentStats {
  abductionCount: number;
  activeZones: number;
}
