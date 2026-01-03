/**
 * Report Types for Community Reporting (OSINT)
 */

import type { IncidentCategory, IncidentSeverity, IncidentLocation } from './incidents';

/**
 * Verification levels for ground truth assessment
 */
export type VerificationLevel =
    | 'unverified'      // Just submitted, no verification
    | 'ai_verified'     // AI has analyzed and validated
    | 'community_verified'  // Multiple community members confirmed
    | 'human_verified'  // Verified by trusted human reviewer
    | 'official';       // Confirmed by official sources

/**
 * Report submission status
 */
export type ReportStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

/**
 * Extended categories for community reports
 */
export type ReportCategory = IncidentCategory
    | 'road_hazard'
    | 'suspicious_activity'
    | 'missing_person'
    | 'security_checkpoint'
    | 'infrastructure_damage';

/**
 * Media attachment for reports
 */
export interface ReportMedia {
    type: 'image' | 'video' | 'audio';
    url: string;
    thumbnail?: string;
    timestamp: Date;
}

/**
 * Report submission from community member
 */
export interface ReportSubmission {
    id: string;
    title: string;
    description: string;
    category: ReportCategory;
    severity: IncidentSeverity;
    location: IncidentLocation;
    timestamp: Date;
    submittedAt: Date;
    submitterId?: string;
    submitterName?: string;
    isAnonymous: boolean;
    verificationLevel: VerificationLevel;
    verificationScore: number; // 0-100
    status: ReportStatus;
    media?: ReportMedia[];
    upvotes: number;
    downvotes: number;
    comments: number;
}

/**
 * Verification badge info
 */
export interface VerificationBadge {
    level: VerificationLevel;
    label: string;
    color: string;
    icon: string;
    description: string;
}

/**
 * Get verification badge details
 */
export const VERIFICATION_BADGES: Record<VerificationLevel, VerificationBadge> = {
    unverified: {
        level: 'unverified',
        label: 'Unverified',
        color: '#6b7280',
        icon: '○',
        description: 'This report has not been verified yet'
    },
    ai_verified: {
        level: 'ai_verified',
        label: 'AI Verified',
        color: '#8b5cf6',
        icon: '◐',
        description: 'AI systems have analyzed and validated this report'
    },
    community_verified: {
        level: 'community_verified',
        label: 'Community Verified',
        color: '#3b82f6',
        icon: '◑',
        description: 'Multiple community members have confirmed this report'
    },
    human_verified: {
        level: 'human_verified',
        label: 'Verified',
        color: '#10b981',
        icon: '●',
        description: 'A trusted reviewer has verified this report'
    },
    official: {
        level: 'official',
        label: 'Official',
        color: '#f59e0b',
        icon: '★',
        description: 'Confirmed by official sources or authorities'
    }
};

/**
 * Category options for reporting
 */
export const REPORT_CATEGORIES: { value: ReportCategory; label: string; icon: string }[] = [
    { value: 'kidnapping', label: 'Kidnapping / Abduction', icon: '⚠️' },
    { value: 'attack', label: 'Attack / Violence', icon: '💥' },
    { value: 'conflict', label: 'Armed Conflict', icon: '⚔️' },
    { value: 'protest', label: 'Protest / Demonstration', icon: '📢' },
    { value: 'road_hazard', label: 'Road Hazard / Blockade', icon: '🚧' },
    { value: 'suspicious_activity', label: 'Suspicious Activity', icon: '👁️' },
    { value: 'missing_person', label: 'Missing Person', icon: '🔍' },
    { value: 'security_checkpoint', label: 'Security Checkpoint', icon: '🛡️' },
    { value: 'infrastructure_damage', label: 'Infrastructure Damage', icon: '🏚️' },
    { value: 'gathering', label: 'Public Gathering', icon: '👥' },
    { value: 'other', label: 'Other', icon: '📋' }
];

/**
 * Severity options for reporting
 */
export const SEVERITY_OPTIONS: { value: IncidentSeverity; label: string; color: string }[] = [
    { value: 'high', label: 'Critical / Life Threatening', color: '#ff4444' },
    { value: 'medium', label: 'Serious / Urgent', color: '#ff9500' },
    { value: 'low', label: 'Minor / Informational', color: '#00cc66' }
];
