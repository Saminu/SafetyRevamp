/**
 * Report Service for Community Reporting
 * Manages report submissions, storage, and verification
 */

import type {
    ReportSubmission,
    VerificationLevel,
    ReportCategory,
    ReportStatus
} from '../types/report-types';
import type { IncidentSeverity, IncidentLocation, Incident } from '../types/incidents';

const STORAGE_KEY = 'safetymap_reports';

export class ReportService {
    private reports: ReportSubmission[] = [];
    private listeners: ((reports: ReportSubmission[]) => void)[] = [];

    constructor() {
        this.loadFromStorage();
    }

    /**
     * Load reports from local storage
     */
    private loadFromStorage(): void {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                this.reports = parsed.map((r: ReportSubmission) => ({
                    ...r,
                    timestamp: new Date(r.timestamp),
                    submittedAt: new Date(r.submittedAt)
                }));
            }
        } catch (e) {
            console.warn('Failed to load reports from storage:', e);
            this.reports = [];
        }
    }

    /**
     * Save reports to local storage
     */
    private saveToStorage(): void {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.reports));
        } catch (e) {
            console.warn('Failed to save reports to storage:', e);
        }
    }

    /**
     * Generate unique ID
     */
    private generateId(): string {
        return `report-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Submit a new report
     */
    async submitReport(data: {
        title: string;
        description: string;
        category: ReportCategory;
        severity: IncidentSeverity;
        location: IncidentLocation;
        timestamp?: Date;
        isAnonymous?: boolean;
        submitterName?: string;
    }): Promise<ReportSubmission> {
        const report: ReportSubmission = {
            id: this.generateId(),
            title: data.title,
            description: data.description,
            category: data.category,
            severity: data.severity,
            location: data.location,
            timestamp: data.timestamp || new Date(),
            submittedAt: new Date(),
            isAnonymous: data.isAnonymous ?? true,
            submitterName: data.isAnonymous ? undefined : data.submitterName,
            verificationLevel: 'unverified',
            verificationScore: 0,
            status: 'pending',
            upvotes: 0,
            downvotes: 0,
            comments: 0
        };

        this.reports.unshift(report);
        this.saveToStorage();
        this.notifyListeners();

        // Simulate AI verification after a short delay
        setTimeout(() => this.performAIVerification(report.id), 2000);

        return report;
    }

    /**
     * Simulate AI verification
     */
    private performAIVerification(reportId: string): void {
        const report = this.reports.find(r => r.id === reportId);
        if (!report) return;

        // Simulate AI analysis
        const verificationScore = Math.floor(Math.random() * 40) + 30; // 30-70

        report.verificationLevel = 'ai_verified';
        report.verificationScore = verificationScore;
        report.status = 'under_review';

        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * Get all reports
     */
    getReports(): ReportSubmission[] {
        return [...this.reports];
    }

    /**
     * Get reports by status
     */
    getReportsByStatus(status: ReportStatus): ReportSubmission[] {
        return this.reports.filter(r => r.status === status);
    }

    /**
     * Update report verification
     */
    verifyReport(id: string, level: VerificationLevel, score?: number): void {
        const report = this.reports.find(r => r.id === id);
        if (!report) return;

        report.verificationLevel = level;
        if (score !== undefined) {
            report.verificationScore = score;
        }

        if (level === 'human_verified' || level === 'official') {
            report.status = 'verified';
        }

        this.saveToStorage();
        this.notifyListeners();
    }

    /**
     * Upvote a report
     */
    upvoteReport(id: string): void {
        const report = this.reports.find(r => r.id === id);
        if (report) {
            report.upvotes++;

            // Auto-upgrade to community verified if enough upvotes
            if (report.upvotes >= 5 && report.verificationLevel === 'ai_verified') {
                report.verificationLevel = 'community_verified';
                report.verificationScore = Math.min(report.verificationScore + 20, 100);
            }

            this.saveToStorage();
            this.notifyListeners();
        }
    }

    /**
     * Downvote a report
     */
    downvoteReport(id: string): void {
        const report = this.reports.find(r => r.id === id);
        if (report) {
            report.downvotes++;

            // Flag for review if too many downvotes
            if (report.downvotes >= 3 && report.downvotes > report.upvotes) {
                report.status = 'under_review';
                report.verificationScore = Math.max(report.verificationScore - 10, 0);
            }

            this.saveToStorage();
            this.notifyListeners();
        }
    }

    /**
     * Convert report to incident format
     */
    reportToIncident(report: ReportSubmission): Incident {
        return {
            id: report.id,
            title: report.title,
            description: report.description,
            timestamp: report.timestamp,
            location: report.location,
            category: report.category as Incident['category'],
            severity: report.severity,
            source: report.isAnonymous ? 'Community Report' : report.submitterName,
            hasFootage: report.media && report.media.length > 0
        };
    }

    /**
     * Get all verified reports as incidents
     */
    getVerifiedIncidents(): Incident[] {
        return this.reports
            .filter(r => r.verificationLevel !== 'unverified')
            .map(r => this.reportToIncident(r));
    }

    /**
     * Subscribe to report updates
     */
    subscribe(callback: (reports: ReportSubmission[]) => void): () => void {
        this.listeners.push(callback);
        return () => {
            this.listeners = this.listeners.filter(l => l !== callback);
        };
    }

    /**
     * Notify all listeners
     */
    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener(this.reports);
        }
    }

    /**
     * Get report statistics
     */
    getStats(): { total: number; verified: number; pending: number } {
        return {
            total: this.reports.length,
            verified: this.reports.filter(r => r.status === 'verified').length,
            pending: this.reports.filter(r => r.status === 'pending' || r.status === 'under_review').length
        };
    }
}

// Singleton instance
export const reportService = new ReportService();
