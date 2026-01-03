/**
 * Report Modal Component
 * Form for community incident reporting
 */

import { reportService } from '../services/report-service';
import { REPORT_CATEGORIES, SEVERITY_OPTIONS, VERIFICATION_BADGES } from '../types/report-types';
import type { ReportCategory } from '../types/report-types';
import type { IncidentSeverity, IncidentLocation } from '../types/incidents';

export class ReportModal {
    private container: HTMLElement;
    private isOpen: boolean = false;
    private selectedLocation: IncidentLocation | null = null;
    private locationPickerMode: boolean = false;
    private onLocationPick?: (callback: (lngLat: { lng: number; lat: number }) => void) => void;

    constructor() {
        this.container = this.createModal();
        document.body.appendChild(this.container);
        this.setupEventListeners();
    }

    /**
     * Create the modal HTML structure
     */
    private createModal(): HTMLElement {
        const modal = document.createElement('div');
        modal.id = 'report-modal';
        modal.className = 'report-modal';

        const categoryOptions = REPORT_CATEGORIES.map(c =>
            `<option value="${c.value}">${c.icon} ${c.label}</option>`
        ).join('');

        const severityOptions = SEVERITY_OPTIONS.map(s =>
            `<option value="${s.value}">${s.label}</option>`
        ).join('');

        modal.innerHTML = `
            <div class="report-modal-backdrop"></div>
            <div class="report-modal-content">
                <div class="report-header">
                    <h2>Report Incident</h2>
                    <button class="report-close" title="Close">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
                
                <form class="report-form" id="report-form">
                    <div class="form-group">
                        <label for="report-title">Title *</label>
                        <input type="text" id="report-title" name="title" 
                            placeholder="Brief description of the incident" required />
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="report-category">Category *</label>
                            <select id="report-category" name="category" required>
                                <option value="">Select category...</option>
                                ${categoryOptions}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="report-severity">Severity *</label>
                            <select id="report-severity" name="severity" required>
                                ${severityOptions}
                            </select>
                        </div>
                    </div>

                    <div class="form-group">
                        <label for="report-description">Description *</label>
                        <textarea id="report-description" name="description" rows="4"
                            placeholder="Provide detailed information about the incident, including what happened, who was involved, and any other relevant details..." required></textarea>
                    </div>

                    <div class="form-group">
                        <label>Location *</label>
                        <div class="location-picker">
                            <div class="location-display" id="location-display">
                                <span class="location-placeholder">Click to select location on map</span>
                            </div>
                            <button type="button" class="location-btn" id="pick-location-btn">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                                    <circle cx="12" cy="10" r="3"/>
                                </svg>
                                Pick Location
                            </button>
                        </div>
                        <div class="location-coords" id="location-coords"></div>
                    </div>

                    <div class="form-group">
                        <label for="report-datetime">When did this happen?</label>
                        <input type="datetime-local" id="report-datetime" name="datetime" />
                    </div>

                    <div class="form-group checkbox-group">
                        <label class="checkbox-label">
                            <input type="checkbox" id="report-anonymous" name="anonymous" checked />
                            <span>Submit anonymously</span>
                        </label>
                    </div>

                    <div class="verification-info">
                        <div class="verification-header">
                            <span class="verification-icon">🛡️</span>
                            <span>Ground Truth Verification</span>
                        </div>
                        <p>Your report will go through our verification system:</p>
                        <div class="verification-levels">
                            ${Object.values(VERIFICATION_BADGES).map(badge => `
                                <div class="verification-level">
                                    <span class="level-icon" style="color: ${badge.color}">${badge.icon}</span>
                                    <span class="level-label">${badge.label}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="form-actions">
                        <button type="button" class="btn-secondary" id="report-cancel">Cancel</button>
                        <button type="submit" class="btn-primary" id="report-submit">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                            </svg>
                            Submit Report
                        </button>
                    </div>
                </form>

                <div class="report-success" id="report-success">
                    <div class="success-icon">✅</div>
                    <h3>Report Submitted</h3>
                    <p>Thank you for contributing to community safety. Your report is being processed and will appear on the map once verified.</p>
                    <div class="success-status">
                        <span class="status-badge pending">Pending Verification</span>
                    </div>
                    <button class="btn-primary" id="success-close">Close</button>
                </div>
            </div>
        `;
        return modal;
    }

    /**
     * Setup event listeners
     */
    private setupEventListeners(): void {
        // Close button
        const closeBtn = this.container.querySelector('.report-close');
        closeBtn?.addEventListener('click', () => this.close());

        // Backdrop click
        const backdrop = this.container.querySelector('.report-modal-backdrop');
        backdrop?.addEventListener('click', () => this.close());

        // Cancel button
        const cancelBtn = this.container.querySelector('#report-cancel');
        cancelBtn?.addEventListener('click', () => this.close());

        // Success close button
        const successCloseBtn = this.container.querySelector('#success-close');
        successCloseBtn?.addEventListener('click', () => this.close());

        // Location picker button
        const locationBtn = this.container.querySelector('#pick-location-btn');
        locationBtn?.addEventListener('click', () => this.startLocationPicker());

        // Form submission
        const form = this.container.querySelector('#report-form') as HTMLFormElement;
        form?.addEventListener('submit', (e) => this.handleSubmit(e));

        // Close on escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });
    }

    /**
     * Start location picker mode
     */
    private startLocationPicker(): void {
        if (this.onLocationPick) {
            this.locationPickerMode = true;
            this.container.classList.add('picking-location');

            this.onLocationPick((lngLat) => {
                this.setLocation({
                    lat: lngLat.lat,
                    lng: lngLat.lng,
                    name: `${lngLat.lat.toFixed(4)}, ${lngLat.lng.toFixed(4)}`
                });
                this.locationPickerMode = false;
                this.container.classList.remove('picking-location');
            });
        }
    }

    /**
     * Set selected location
     */
    setLocation(location: IncidentLocation): void {
        this.selectedLocation = location;

        const display = this.container.querySelector('#location-display');
        const coords = this.container.querySelector('#location-coords');

        if (display) {
            display.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                </svg>
                <span>${location.name || 'Selected Location'}</span>
            `;
            display.classList.add('has-location');
        }

        if (coords) {
            coords.textContent = `Lat: ${location.lat.toFixed(6)}, Lng: ${location.lng.toFixed(6)}`;
        }
    }

    /**
     * Handle form submission
     */
    private async handleSubmit(e: Event): Promise<void> {
        e.preventDefault();

        if (!this.selectedLocation) {
            alert('Please select a location on the map');
            return;
        }

        const form = e.target as HTMLFormElement;
        const formData = new FormData(form);

        const title = formData.get('title') as string;
        const description = formData.get('description') as string;
        const category = formData.get('category') as ReportCategory;
        const severity = formData.get('severity') as IncidentSeverity;
        const datetime = formData.get('datetime') as string;
        const isAnonymous = formData.get('anonymous') === 'on';

        try {
            await reportService.submitReport({
                title,
                description,
                category,
                severity,
                location: this.selectedLocation,
                timestamp: datetime ? new Date(datetime) : new Date(),
                isAnonymous
            });

            // Show success message
            this.showSuccess();
        } catch (error) {
            console.error('Failed to submit report:', error);
            alert('Failed to submit report. Please try again.');
        }
    }

    /**
     * Show success message
     */
    private showSuccess(): void {
        const form = this.container.querySelector('.report-form') as HTMLElement;
        const success = this.container.querySelector('#report-success') as HTMLElement;

        if (form) form.style.display = 'none';
        if (success) success.style.display = 'flex';
    }

    /**
     * Reset form
     */
    private resetForm(): void {
        const form = this.container.querySelector('#report-form') as HTMLFormElement;
        const success = this.container.querySelector('#report-success') as HTMLElement;
        const display = this.container.querySelector('#location-display');
        const coords = this.container.querySelector('#location-coords');

        if (form) {
            form.reset();
            form.style.display = 'block';
        }
        if (success) success.style.display = 'none';
        if (display) {
            display.innerHTML = '<span class="location-placeholder">Click to select location on map</span>';
            display.classList.remove('has-location');
        }
        if (coords) coords.textContent = '';

        this.selectedLocation = null;
    }

    /**
     * Set location picker callback
     */
    setLocationPickerCallback(callback: (onPick: (lngLat: { lng: number; lat: number }) => void) => void): void {
        this.onLocationPick = callback;
    }

    /**
     * Open the modal
     */
    open(): void {
        this.resetForm();
        this.container.classList.add('open');
        this.isOpen = true;
    }

    /**
     * Close the modal
     */
    close(): void {
        this.container.classList.remove('open');
        this.isOpen = false;
        this.locationPickerMode = false;
    }

    /**
     * Toggle the modal
     */
    toggle(): void {
        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    }

    /**
     * Check if modal is open
     */
    isVisible(): boolean {
        return this.isOpen;
    }

    /**
     * Check if in location picker mode
     */
    isPickingLocation(): boolean {
        return this.locationPickerMode;
    }
}
