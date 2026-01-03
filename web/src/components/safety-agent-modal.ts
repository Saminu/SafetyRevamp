/**
 * Safety Agent Modal Component
 * Chat interface for AI-powered safety assistance
 */

import { aiService, type AIMessage } from '../services/ai-service';

export class SafetyAgentModal {
    private container: HTMLElement;
    private messagesContainer: HTMLElement;
    private inputField: HTMLInputElement;
    private isOpen: boolean = false;
    private isTyping: boolean = false;
    private incidentCount: number = 0;

    constructor() {
        this.container = this.createModal();
        this.messagesContainer = this.container.querySelector('.agent-messages')!;
        this.inputField = this.container.querySelector('.agent-input-field')!;

        document.body.appendChild(this.container);
        this.setupEventListeners();
    }

    /**
     * Create the modal HTML structure
     */
    private createModal(): HTMLElement {
        const modal = document.createElement('div');
        modal.id = 'safety-agent-modal';
        modal.className = 'agent-modal';
        modal.innerHTML = `
            <div class="agent-header">
                <div class="agent-header-left">
                    <div class="agent-avatar">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M12 16v-4M12 8h.01"/>
                        </svg>
                    </div>
                    <div class="agent-header-info">
                        <span class="agent-title">Safety Agent</span>
                        <span class="agent-status">
                            <span class="status-dot"></span>
                            AI-Powered Assistant
                        </span>
                    </div>
                </div>
                <div class="agent-header-actions">
                    <button class="agent-minimize" title="Minimize">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="5" y1="12" x2="19" y2="12"/>
                        </svg>
                    </button>
                    <button class="agent-close" title="Close">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="agent-messages">
                <!-- Messages will be inserted here -->
            </div>
            <div class="agent-quick-actions">
                <button class="quick-action-btn" data-query="What areas should I avoid?">⚠️ Avoid areas</button>
                <button class="quick-action-btn" data-query="Show me safe regions">✅ Safe regions</button>
                <button class="quick-action-btn" data-query="Travel safety tips">🚗 Travel tips</button>
                <button class="quick-action-btn" data-query="How to report an incident?">📝 Report help</button>
            </div>
            <div class="agent-input-container">
                <input type="text" class="agent-input-field" placeholder="Ask about safety, routes, or incidents..." />
                <button class="agent-send-btn" title="Send">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="22" y1="2" x2="11" y2="13"/>
                        <polygon points="22,2 15,22 11,13 2,9"/>
                    </svg>
                </button>
            </div>
        `;
        return modal;
    }

    /**
     * Setup event listeners
     */
    private setupEventListeners(): void {
        // Close button
        const closeBtn = this.container.querySelector('.agent-close');
        closeBtn?.addEventListener('click', () => this.close());

        // Minimize button
        const minimizeBtn = this.container.querySelector('.agent-minimize');
        minimizeBtn?.addEventListener('click', () => this.close());

        // Send button
        const sendBtn = this.container.querySelector('.agent-send-btn');
        sendBtn?.addEventListener('click', () => this.sendMessage());

        // Input field enter key
        this.inputField.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Quick action buttons
        const quickActionBtns = this.container.querySelectorAll('.quick-action-btn');
        quickActionBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const query = (btn as HTMLElement).dataset.query;
                if (query) {
                    this.inputField.value = query;
                    this.sendMessage();
                }
            });
        });

        // Close on escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });
    }

    /**
     * Send message
     */
    private async sendMessage(): Promise<void> {
        const query = this.inputField.value.trim();
        if (!query || this.isTyping) return;

        // Clear input
        this.inputField.value = '';

        // Add user message
        this.addMessage({
            id: `user-${Date.now()}`,
            role: 'user',
            content: query,
            timestamp: new Date()
        });

        // Show typing indicator
        this.showTypingIndicator();

        try {
            // Get AI response
            const response = await aiService.sendQuery(query, this.incidentCount);

            // Hide typing indicator and show response
            this.hideTypingIndicator();
            this.addMessage(response);
        } catch (error) {
            this.hideTypingIndicator();
            this.addMessage({
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: 'I apologize, but I encountered an error processing your request. Please try again.',
                timestamp: new Date()
            });
        }
    }

    /**
     * Add message to chat
     */
    private addMessage(message: AIMessage): void {
        const messageEl = document.createElement('div');
        messageEl.className = `agent-message ${message.role}-message`;

        const contentEl = document.createElement('div');
        contentEl.className = 'message-content';
        contentEl.innerHTML = this.formatMessage(message.content);

        const timeEl = document.createElement('span');
        timeEl.className = 'message-time';
        timeEl.textContent = this.formatTime(message.timestamp);

        messageEl.appendChild(contentEl);
        messageEl.appendChild(timeEl);

        this.messagesContainer.appendChild(messageEl);

        // Scroll to bottom
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    /**
     * Format message content (basic markdown support)
     */
    private formatMessage(content: string): string {
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>')
            .replace(/• /g, '&bull; ');
    }

    /**
     * Format timestamp
     */
    private formatTime(date: Date): string {
        return date.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
    }

    /**
     * Show typing indicator
     */
    private showTypingIndicator(): void {
        this.isTyping = true;
        const typingEl = document.createElement('div');
        typingEl.className = 'agent-message assistant-message typing-indicator';
        typingEl.id = 'typing-indicator';
        typingEl.innerHTML = `
            <div class="typing-dots">
                <span></span><span></span><span></span>
            </div>
        `;
        this.messagesContainer.appendChild(typingEl);
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    /**
     * Hide typing indicator
     */
    private hideTypingIndicator(): void {
        this.isTyping = false;
        const typingEl = document.getElementById('typing-indicator');
        typingEl?.remove();
    }

    /**
     * Show welcome message
     */
    private showWelcomeMessage(): void {
        if (this.messagesContainer.children.length === 0) {
            this.addMessage({
                id: 'welcome',
                role: 'assistant',
                content: `👋 **Welcome to Safety Agent!**\n\nI'm your AI-powered safety assistant, analyzing real-time data to help keep you informed.\n\n**I can help you with:**\n• Route safety analysis\n• Regional threat assessment\n• Incident reporting guidance\n• Emergency response tips\n\nWhat would you like to know?`,
                timestamp: new Date()
            });
        }
    }

    /**
     * Open the modal
     */
    open(incidentCount?: number): void {
        if (incidentCount !== undefined) {
            this.incidentCount = incidentCount;
        }
        this.container.classList.add('open');
        this.isOpen = true;
        this.showWelcomeMessage();
        this.inputField.focus();
    }

    /**
     * Close the modal
     */
    close(): void {
        this.container.classList.remove('open');
        this.isOpen = false;
    }

    /**
     * Toggle the modal
     */
    toggle(incidentCount?: number): void {
        if (this.isOpen) {
            this.close();
        } else {
            this.open(incidentCount);
        }
    }

    /**
     * Check if modal is open
     */
    isVisible(): boolean {
        return this.isOpen;
    }
}
