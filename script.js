class PhishingDetector {
    constructor() {
        console.log('🚀 Initializing PhishingDetector...');

        this.form = document.getElementById('emailForm');
        this.analyzeBtn = document.getElementById('analyzeBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.resultSection = document.getElementById('result');
        this.resultLabel = document.getElementById('label');
        this.resultExplain = document.getElementById('explain');
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.preview = document.getElementById('preview');
        this.uploadBtn = document.getElementById('uploadBtn');

        console.log('📋 DOM elements found:', {
            form: !!this.form,
            analyzeBtn: !!this.analyzeBtn,
            clearBtn: !!this.clearBtn,
            resultSection: !!this.resultSection
        });

        this.suspiciousKeywords = this.loadSuspiciousKeywords();
        this.suspiciousDomains = this.loadSuspiciousDomains();
        this.suspiciousPatterns = this.loadSuspiciousPatterns();
        this.legitimateDomains = this.loadLegitimateDomains();

        // Initialize ML service
        console.log('🤖 Initializing ML service...');
        console.log('mlService available:', typeof mlService);
        if (typeof mlService === 'undefined') {
            console.error('❌ mlService not available! ML features will be disabled.');
            this.mlService = null;
        } else {
            this.mlService = mlService;
            console.log('✅ mlService initialized');
        }

        // Initialize OCR worker (will be loaded when needed)
        this.ocrWorker = null;
        this.ocrInitialized = false;

        // Initialize security APIs
        this.securityAPIs = window.securityAPIs || null;

        // Show API config panel for development/demo
        if (window.location.search.includes('admin=true') || localStorage.getItem('show_api_config') === 'true') {
            const apiConfig = document.getElementById('apiConfig');
            if (apiConfig) apiConfig.style.display = 'block';
        }

        this.init();
        console.log('✅ PhishingDetector initialized');
    }

    init() {
        this.setupNavigation();
        this.setupEventListeners();
        this.setupDragAndDrop();
        this.setupPasteListener();
        this.setupRealTimeAnalysis();
        this.setupAPIConfig();
    }

    setupNavigation() {
        const getStartedBtn = document.getElementById('getStartedBtn');
        if (getStartedBtn) {
            getStartedBtn.addEventListener('click', () => {
                this.showDetector();
            });
        }
    }

        showDetector() {
        const landingPage = document.getElementById('landingPage');
        const detector = document.getElementById('detector');

        if (landingPage && detector) {
            landingPage.style.display = 'none';
            detector.style.display = 'block';
            window.scrollTo(0, 0);
        }
    }

    setupAPIConfig() {
        const saveBtn = document.getElementById('saveApiKeys');
        const clearBtn = document.getElementById('clearApiKeys');
        const statusBtn = document.getElementById('showApiStatus');
        const statusDiv = document.getElementById('apiStatus');

        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                const keys = {
                    virusTotal: document.getElementById('vtApiKey').value,
                    emailValidation: document.getElementById('emailApiKey').value,
                    urlScan: document.getElementById('urlscanApiKey').value,
                    abuseIPDB: document.getElementById('abuseipdbApiKey').value
                };

                Object.entries(keys).forEach(([service, key]) => {
                    if (key.trim()) {
                        this.securityAPIs.setAPIKey(service, key.trim());
                    }
                });

                this.showAPIStatus();
                alert('API keys saved successfully!');
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to clear all API keys?')) {
                    ['virusTotal', 'emailValidation', 'urlScan', 'abuseIPDB'].forEach(service => {
                        this.securityAPIs.removeAPIKey(service);
                        document.getElementById(service === 'virusTotal' ? 'vtApiKey' :
                                               service === 'emailValidation' ? 'emailApiKey' :
                                               service === 'urlScan' ? 'urlscanApiKey' : 'abuseipdbApiKey').value = '';
                    });
                    this.showAPIStatus();
                    alert('API keys cleared!');
                }
            });
        }

        if (statusBtn) {
            statusBtn.addEventListener('click', () => this.showAPIStatus());
        }

        // Load existing keys into form
        this.loadExistingAPIKeys();
    }

    loadExistingAPIKeys() {
        const keyInputs = {
            'vtApiKey': 'virusTotal',
            'emailApiKey': 'emailValidation',
            'urlscanApiKey': 'urlScan',
            'abuseipdbApiKey': 'abuseIPDB'
        };

        Object.entries(keyInputs).forEach(([inputId, service]) => {
            const input = document.getElementById(inputId);
            if (input && this.securityAPIs) {
                const key = this.securityAPIs.apiKeys[service];
                if (key) {
                    input.value = key;
                }
            }
        });
    }

    showAPIStatus() {
        const statusDiv = document.getElementById('apiStatus');
        if (statusDiv && this.securityAPIs) {
            const status = this.securityAPIs.getAPIStatus();
            let html = '<strong>API Status:</strong><br>';

            Object.entries(status).forEach(([service, config]) => {
                const icon = config.configured ? '✅' : '❌';
                html += `${icon} ${service}: ${config.key}<br>`;
            });

            statusDiv.innerHTML = html;
        }
    }

    setupEventListeners() {
        console.log('🔧 Setting up event listeners...');

        this.analyzeBtn.addEventListener('click', () => {
            console.log('🎯 Analyze button clicked!');
            this.analyzeEmail();
        });

        this.clearBtn.addEventListener('click', () => this.clearForm());
        this.uploadBtn.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // Form validation
        this.form.addEventListener('input', () => this.validateForm());

        // Test email buttons
        document.querySelectorAll('.test-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const riskLevel = btn.getAttribute('data-risk');
                
                // Add pulse effect
                btn.style.animation = 'pulse 0.4s ease';
                setTimeout(() => {
                    btn.style.animation = '';
                }, 400);
                
                this.loadTestEmail(riskLevel);
            });
        });

        // Share button functionality
        this.setupShareFeature();

        console.log('✅ Event listeners set up');
    }

    setupShareFeature() {
        const shareBtn = document.getElementById('shareBtn');
        const shareMenu = document.getElementById('shareMenu');
        
        if (shareBtn && shareMenu) {
            // Toggle share menu
            shareBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                shareMenu.style.display = shareMenu.style.display === 'none' ? 'block' : 'none';
            });

            // Close menu when clicking outside
            document.addEventListener('click', (e) => {
                if (!shareMenu.contains(e.target) && e.target !== shareBtn) {
                    shareMenu.style.display = 'none';
                }
            });

            // Handle share options
            document.querySelectorAll('.share-option').forEach(option => {
                option.addEventListener('click', (e) => {
                    const action = option.getAttribute('data-action');
                    this.handleShareAction(action);
                    shareMenu.style.display = 'none';
                });
            });
        }
    }

    async handleShareAction(action) {
        if (!this.currentAnalysis) {
            this.showNotification('No analysis results to share', 'error');
            return;
        }

        switch (action) {
            case 'copy-text':
                this.copyAsText();
                break;
            case 'download-pdf':
                this.downloadAsPDF();
                break;
            case 'copy-link':
                this.copyShareableLink();
                break;
            case 'screenshot':
                this.saveAsImage();
                break;
        }
    }

    copyAsText() {
        const analysis = this.currentAnalysis;
        const riskIcon = this.getRiskIcon(analysis.riskLevel);
        
        let text = `EMAIL PHISHING ANALYSIS REPORT\n`;
        text += `================================\n\n`;
        text += `RISK LEVEL: ${riskIcon} ${analysis.riskLevel.toUpperCase()} (${Math.round(analysis.riskScore)}/100)\n\n`;
        
        if (analysis.issues.length > 0) {
            text += `ISSUES DETECTED:\n`;
            analysis.issues.forEach((issue, i) => {
                text += `${i + 1}. [${issue.severity.toUpperCase()}] ${issue.message}\n`;
            });
            text += `\n`;
        }
        
        if (analysis.recommendations.length > 0) {
            text += `RECOMMENDATIONS:\n`;
            analysis.recommendations.forEach((rec, i) => {
                text += `${i + 1}. ${rec}\n`;
            });
            text += `\n`;
        }
        
        if (analysis.mlResults && !analysis.mlResults.error) {
            const ml = analysis.mlResults;
            text += `MACHINE LEARNING ANALYSIS:\n`;
            text += `- Phishing Probability: ${Math.round(ml.phishingProbability * 100)}%\n`;
            text += `- Content Toxicity: ${Math.round(ml.toxicityScore * 100)}%\n`;
            text += `- AI Confidence: ${Math.round(ml.confidence * 100)}%\n\n`;
        }
        
        text += `Generated by Email Phishing Detector\n`;
        text += `Date: ${new Date().toLocaleString()}\n`;
        
        navigator.clipboard.writeText(text).then(() => {
            this.showNotification('Report copied to clipboard!', 'success');
        }).catch(() => {
            this.showNotification('Failed to copy report', 'error');
        });
    }

    downloadAsPDF() {
        // Simple HTML-to-PDF approach using print
        const analysis = this.currentAnalysis;
        const printWindow = window.open('', '_blank');
        
        let html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Phishing Analysis Report</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; }
                    h1 { color: #FF6B6B; border-bottom: 3px solid #FF6B6B; padding-bottom: 10px; }
                    .risk-badge { display: inline-block; padding: 10px 20px; border: 2px solid; border-radius: 5px; margin: 20px 0; }
                    .risk-low { border-color: #6BCF7F; color: #6BCF7F; }
                    .risk-medium { border-color: #FFD93D; color: #FFD93D; }
                    .risk-high { border-color: #FF6B6B; color: #FF6B6B; }
                    .issue { padding: 15px; margin: 10px 0; border-left: 3px solid; background: #f9f9f9; }
                    .severity-high { border-left-color: #FF6B6B; }
                    .severity-medium { border-left-color: #FFD93D; }
                    .severity-low { border-left-color: #6BCF7F; }
                    .rec { padding: 10px; margin: 5px 0; border-left: 3px solid #FF6B6B; }
                    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ccc; font-size: 12px; color: #666; }
                </style>
            </head>
            <body>
                <h1>EMAIL PHISHING ANALYSIS REPORT</h1>
                <div class="risk-badge risk-${analysis.riskLevel.toLowerCase()}">
                    ${this.getRiskIcon(analysis.riskLevel)} ${analysis.riskLevel.toUpperCase()} RISK - Score: ${Math.round(analysis.riskScore)}/100
                </div>
        `;
        
        if (analysis.issues.length > 0) {
            html += `<h2>Issues Detected</h2>`;
            analysis.issues.forEach(issue => {
                html += `<div class="issue severity-${issue.severity}">
                    <strong>[${issue.severity.toUpperCase()}]</strong> ${issue.message}
                </div>`;
            });
        }
        
        if (analysis.recommendations.length > 0) {
            html += `<h2>Recommendations</h2>`;
            analysis.recommendations.forEach(rec => {
                html += `<div class="rec">→ ${rec}</div>`;
            });
        }
        
        if (analysis.mlResults && !analysis.mlResults.error) {
            const ml = analysis.mlResults;
            html += `<h2>Machine Learning Analysis</h2>`;
            html += `<p><strong>Phishing Probability:</strong> ${Math.round(ml.phishingProbability * 100)}%</p>`;
            html += `<p><strong>Content Toxicity:</strong> ${Math.round(ml.toxicityScore * 100)}%</p>`;
            html += `<p><strong>AI Confidence:</strong> ${Math.round(ml.confidence * 100)}%</p>`;
        }
        
        html += `
                <div class="footer">
                    Generated by Email Phishing Detector<br>
                    Date: ${new Date().toLocaleString()}
                </div>
            </body>
            </html>
        `;
        
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
        }, 250);
        
        this.showNotification('Opening print dialog...', 'success');
    }

    copyShareableLink() {
        // Create a shareable link with analysis data encoded in URL hash
        const analysis = this.currentAnalysis;
        const data = {
            risk: analysis.riskLevel,
            score: Math.round(analysis.riskScore),
            issues: analysis.issues.length,
            timestamp: Date.now()
        };
        
        const encoded = btoa(JSON.stringify(data));
        const shareUrl = `${window.location.origin}${window.location.pathname}#report=${encoded}`;
        
        navigator.clipboard.writeText(shareUrl).then(() => {
            this.showNotification('Shareable link copied!', 'success');
        }).catch(() => {
            this.showNotification('Failed to copy link', 'error');
        });
    }

    async saveAsImage() {
        // Use html2canvas library if available, otherwise show instruction
        if (typeof html2canvas === 'undefined') {
            this.showNotification('Screenshot feature requires html2canvas library', 'error');
            return;
        }
        
        const resultPanel = document.getElementById('result');
        
        try {
            const canvas = await html2canvas(resultPanel, {
                backgroundColor: '#000000',
                scale: 2
            });
            
            canvas.toBlob((blob) => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `phishing-analysis-${Date.now()}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                this.showNotification('Image saved!', 'success');
            });
        } catch (error) {
            console.error('Screenshot failed:', error);
            this.showNotification('Failed to save image', 'error');
        }
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        const color = type === 'success' ? '#6BCF7F' : type === 'error' ? '#FF6B6B' : '#FFD93D';
        
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.95);
            border: 1px solid ${color};
            color: white;
            padding: 15px 25px;
            border-radius: 6px;
            z-index: 10000;
            animation: slideInRight 0.3s ease;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    setupDragAndDrop() {
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('dragover');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('dragover');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('dragover');
            const files = Array.from(e.dataTransfer.files);
            if (files.length > 0) {
                this.handleFileUpload(files[0]);
            }
        });
    }

    setupPasteListener() {
        document.addEventListener('paste', (e) => {
            const items = Array.from(e.clipboardData.items);
            const imageItem = items.find(item => item.type.startsWith('image/'));

            if (imageItem) {
                e.preventDefault();
                const file = imageItem.getAsFile();
                this.handleFileUpload(file);
            }
        });
    }

    setupRealTimeAnalysis() {
        const inputs = this.form.querySelectorAll('input, textarea');
        inputs.forEach(input => {
            input.addEventListener('input', () => this.debounceAnalyze());
        });
    }

    validateForm() {
        const sender = document.getElementById('sender').value.trim();
        const subject = document.getElementById('subject').value.trim();
        const body = document.getElementById('body').value.trim();

        const isValid = sender && subject && body;
        console.log('🔍 Form validation:', { sender: !!sender, subject: !!subject, body: !!body, isValid });

        this.analyzeBtn.disabled = !isValid;
        this.analyzeBtn.style.opacity = isValid ? '1' : '0.5';
    }

    async analyzeEmail() {
        console.log('🔍 Starting email analysis...');
        this.setAnalyzingState();

        try {
            const emailData = this.getEmailData();
            console.log('📧 Email data:', emailData);

            const analysis = await this.performAnalysis(emailData);
            console.log('✅ Analysis completed:', analysis);

            this.displayResults(analysis);
        } catch (error) {
            console.error('❌ Analysis failed:', error);
            this.displayError('Analysis failed. Please try again.');
        }
    }

    getEmailData() {
        return {
            sender: document.getElementById('sender').value.trim(),
            subject: document.getElementById('subject').value.trim(),
            body: document.getElementById('body').value.trim(),
            links: document.getElementById('links').value.trim(),
            uploadedFile: this.preview.src
        };
    }

    async performAnalysis(emailData) {
        console.log('🔄 Starting performAnalysis...');

        const analysis = {
            riskScore: 0,
            riskLevel: 'Low',
            issues: [],
            recommendations: [],
            timestamp: new Date().toISOString()
        };

        // Client-side analysis
        console.log('📝 Running client-side analysis...');
        analysis.issues.push(...this.analyzeSender(emailData.sender));
        analysis.issues.push(...this.analyzeSubject(emailData.subject, emailData.sender));
        analysis.issues.push(...this.analyzeBody(emailData.body, emailData.sender));
        analysis.issues.push(...this.analyzeLinks(emailData.links));
        console.log('📊 Found', analysis.issues.length, 'issues');

        // Machine Learning analysis
        console.log('🤖 Running ML analysis...');
        if (!this.mlService) {
            console.log('⚠️ ML service not available, skipping ML analysis');
            analysis.mlResults = { error: 'ML analysis unavailable' };
        } else {
            try {
                const combinedText = `${emailData.subject} ${emailData.body}`.trim();
                if (combinedText) {
                    const mlResults = await this.mlService.analyzeText(combinedText);
                    analysis.mlResults = mlResults;

                // Add ML-based issues
                if (mlResults.phishingProbability > 0.7) {
                    analysis.issues.push({
                        type: 'ml_analysis',
                        severity: 'high',
                        message: `🤖 ML detected high phishing probability (${(mlResults.phishingProbability * 100).toFixed(1)}%)`
                    });
                } else if (mlResults.phishingProbability > 0.5) {
                    analysis.issues.push({
                        type: 'ml_analysis',
                        severity: 'medium',
                        message: `🤖 ML detected moderate phishing probability (${(mlResults.phishingProbability * 100).toFixed(1)}%)`
                    });
                }

                if (mlResults.toxicityScore > 0.7) {
                    analysis.issues.push({
                        type: 'ml_analysis',
                        severity: 'medium',
                        message: `🤖 Content appears aggressive or threatening (${(mlResults.toxicityScore * 100).toFixed(1)}% confidence)`
                    });
                }
            }
        } catch (error) {
            console.warn('ML analysis failed:', error);
            analysis.mlResults = { error: 'ML analysis unavailable' };
        }
    }

        // OCR analysis if image is uploaded
        if (emailData.uploadedFile && this.preview.src && this.preview.complete && this.preview.naturalHeight > 0) {
            try {
                const extractedText = await this.extractTextFromImage(this.preview);
                if (extractedText && extractedText.trim()) {
                    console.log('Extracted text from image:', extractedText.substring(0, 200) + '...');

                    // Analyze the extracted text with ML
                    const ocrMlResults = await this.mlService.analyzeText(extractedText);
                    analysis.ocrMlResults = ocrMlResults;

                    // Analyze the extracted text
                    const ocrIssues = this.analyzeBody(extractedText, emailData.sender);
                    analysis.issues.push(...ocrIssues.map(issue => ({
                        ...issue,
                        type: 'image_text',
                        message: `📷 ${issue.message}`
                    })));

                    // Add OCR ML-based issues
                    if (ocrMlResults.phishingProbability > 0.7) {
                        analysis.issues.push({
                            type: 'image_ml_analysis',
                            severity: 'high',
                            message: `📷🤖 ML detected high phishing probability in image (${(ocrMlResults.phishingProbability * 100).toFixed(1)}%)`
                        });
                    }

                    // Add OCR results to analysis
                    analysis.ocrResults = {
                        extractedText: extractedText,
                        confidence: 'Text extracted from uploaded image',
                        timestamp: new Date().toISOString()
                    };
                }
            } catch (error) {
                console.warn('OCR analysis failed:', error);
                analysis.ocrResults = {
                    error: 'Failed to extract text from image',
                    timestamp: new Date().toISOString()
                };
            }
        }

        // Calculate risk score with sender context
        const riskAnalysis = {
            sender: emailData.sender,
            mlResults: analysis.mlResults,
            ocrMlResults: analysis.ocrMlResults
        };
        analysis.riskScore = this.calculateRiskScore(analysis.issues, riskAnalysis);

        // Store analysis for potential future use
        this.lastAnalysis = analysis;

        // Determine risk level
        analysis.riskLevel = this.determineRiskLevel(analysis.riskScore);

        // Generate recommendations
        analysis.recommendations = this.generateRecommendations(analysis.issues, emailData);

        // API analysis (if available)
        try {
            const apiAnalysis = await this.performAPIAnalysis(emailData);
            analysis.apiResults = apiAnalysis;
        } catch (error) {
            console.warn('API analysis failed:', error);
        }

        return analysis;
    }

    analyzeSender(sender) {
        const issues = [];
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(sender)) {
            issues.push({
                type: 'sender',
                severity: 'medium',
                message: 'Invalid email format'
            });
        }

        // Check if sender is from a legitimate domain
        const isLegitimate = this.isFromLegitimateDomain(sender);

        if (isLegitimate) {
            issues.push({
                type: 'sender',
                severity: 'low',
                message: 'Sender from known legitimate domain ✅'
            });
        } else {
            // Check for suspicious patterns in sender only if not legitimate
            if (this.suspiciousPatterns.some(pattern => pattern.test(sender))) {
                issues.push({
                    type: 'sender',
                    severity: 'high',
                    message: 'Suspicious sender pattern detected'
                });
            }

            // Check for common phishing sender patterns only if not legitimate
            const phishingSenders = [
                'support@', 'admin@', 'security@', 'no-reply@',
                'noreply@', 'notification@', 'alert@', 'service@'
            ];

            const isGeneric = phishingSenders.some(pattern => sender.toLowerCase().includes(pattern));

            if (isGeneric) {
                issues.push({
                    type: 'sender',
                    severity: 'medium',
                    message: 'Generic sender address - verify authenticity'
                });
            }

            // Check for suspicious TLDs
            try {
                const domain = sender.split('@')[1]?.toLowerCase();
                if (domain) {
                    const suspiciousTlds = ['.tk', '.ml', '.ga', '.cf', '.top', '.xyz', '.club'];
                    if (suspiciousTlds.some(tld => domain.endsWith(tld))) {
                        issues.push({
                            type: 'sender',
                            severity: 'high',
                            message: `Suspicious sender domain: ${domain}`
                        });
                    }

                    // Check for numbers in domain (often used in phishing)
                    if (/\d/.test(domain)) {
                        issues.push({
                            type: 'sender',
                            severity: 'medium',
                            message: 'Sender domain contains numbers (unusual)'
                        });
                    }
                }
            } catch (error) {
                // Ignore domain parsing errors
            }
        }
        return issues;
    }

    analyzeSubject(subject, sender) {
        const issues = [];

        // Check sender legitimacy first
        const isFromLegitimateSender = this.isFromLegitimateDomain(sender);

        // Check for urgent or threatening language with context
        const urgentKeywords = [
            { word: 'urgent', risk: 'medium' },
            { word: 'immediate', risk: 'medium' },
            { word: 'action required', risk: 'medium' },
            { word: 'account suspension', risk: 'high' },
            { word: 'security alert', risk: 'medium' },
            { word: 'account suspended', risk: 'high' },
            { word: 'security breach', risk: 'high' },
            { word: 'unauthorized access', risk: 'high' }
        ];

        urgentKeywords.forEach(({ word, risk }) => {
            if (subject.toLowerCase().includes(word)) {
                let severity = risk;
                // Reduce severity for legitimate senders
                if (isFromLegitimateSender && risk === 'medium') {
                    severity = 'low';
                }

                issues.push({
                    type: 'subject',
                    severity: severity,
                    message: `Urgent/threatening language: "${word}" ${isFromLegitimateSender ? '(from known sender)' : ''}`
                });
            }
        });

        // Check for suspicious patterns only if not from legitimate sender
        if (!isFromLegitimateSender) {
            if (this.suspiciousPatterns.some(pattern => pattern.test(subject))) {
                issues.push({
                    type: 'subject',
                    severity: 'medium',
                    message: 'Suspicious subject pattern detected'
                });
            }
        }

        return issues;
    }

    analyzeBody(body, sender) {
        const issues = [];
        const text = body.toLowerCase();

        // Check sender legitimacy first - if from known safe domain, reduce severity
        const isFromLegitimateSender = this.isFromLegitimateDomain(sender);

        // Analyze keywords with context
        const keywordResults = this.analyzeKeywordsWithContext(text, isFromLegitimateSender);
        issues.push(...keywordResults.issues);

        // Check for common phishing phrases with context
        const phraseResults = this.analyzePhishingPhrases(text, isFromLegitimateSender);
        issues.push(...phraseResults.issues);

        // Check for suspicious patterns
        const suspiciousPatternsFound = this.suspiciousPatterns.filter(pattern =>
            pattern.test(body)
        );

        if (suspiciousPatternsFound.length > 0) {
            const severity = isFromLegitimateSender ? 'low' : 'medium';
            issues.push({
                type: 'body',
                severity: severity,
                message: `Suspicious patterns detected: ${suspiciousPatternsFound.length} pattern(s) found`
            });
        }

        // Enhanced grammar and structure analysis
        const structureIssues = this.analyzeTextStructure(body, isFromLegitimateSender);
        issues.push(...structureIssues);

        return issues;
    }

    // Check if sender is from a legitimate domain
    isFromLegitimateDomain(sender) {
        if (!sender) return false;

        try {
            const domain = sender.split('@')[1]?.toLowerCase();
            if (!domain) return false;

            const isLegitimate = this.legitimateDomains.some(legitDomain =>
                domain === legitDomain || domain.endsWith('.' + legitDomain)
            );

            return isLegitimate;
        } catch (error) {
            return false;
        }
    }

    // Contextual keyword analysis
    analyzeKeywordsWithContext(text, isLegitimateSender) {
        const results = { issues: [], keywordCounts: { high: 0, medium: 0, low: 0 } };

        // Check high-risk keywords (always concerning)
        this.suspiciousKeywords.high.forEach(keyword => {
            if (text.includes(keyword.toLowerCase())) {
                results.keywordCounts.high++;
                results.issues.push({
                    type: 'body',
                    severity: 'high',
                    message: `High-risk keyword detected: "${keyword}"`
                });
            }
        });

        // Check medium-risk keywords (context matters)
        this.suspiciousKeywords.medium.forEach(keyword => {
            if (text.includes(keyword.toLowerCase())) {
                results.keywordCounts.medium++;
                const severity = isLegitimateSender ? 'low' : 'medium';
                results.issues.push({
                    type: 'body',
                    severity: severity,
                    message: `Potentially concerning phrase: "${keyword}" ${isLegitimateSender ? '(from known sender)' : ''}`
                });
            }
        });

        // Check low-risk keywords (usually legitimate)
        this.suspiciousKeywords.low.forEach(keyword => {
            if (text.includes(keyword.toLowerCase())) {
                results.keywordCounts.low++;
                // Only flag if multiple low-risk keywords AND not from legitimate sender
                if (results.keywordCounts.low > 2 && !isLegitimateSender) {
                    results.issues.push({
                        type: 'body',
                        severity: 'low',
                        message: `Multiple security-related terms detected`
                    });
                }
            }
        });

        return results;
    }

    // Analyze phishing phrases with context
    analyzePhishingPhrases(text, isLegitimateSender) {
        const results = { issues: [] };
        const phrases = [
            { text: 'click here', risk: 'medium', context: 'Avoids direct links' },
            { text: 'verify your account', risk: 'low', context: 'Common legitimate request' },
            { text: 'update your information', risk: 'low', context: 'Common legitimate request' },
            { text: 'login to your account', risk: 'low', context: 'Common legitimate request' },
            { text: 'password reset', risk: 'low', context: 'Common legitimate request' },
            { text: 'security update', risk: 'low', context: 'Common legitimate request' },
            { text: 'confirm your identity', risk: 'medium', context: 'May be phishing' },
            { text: 'suspicious activity detected', risk: 'high', context: 'Strong phishing indicator' },
            { text: 'account has been suspended', risk: 'high', context: 'Strong phishing indicator' },
            { text: 'limited time offer', risk: 'high', context: 'Common scam tactic' }
        ];

        phrases.forEach(phrase => {
            if (text.includes(phrase.text)) {
                let severity = phrase.risk;

                // Reduce severity for legitimate senders
                if (isLegitimateSender && ['low', 'medium'].includes(severity)) {
                    severity = 'low';
                }

                results.issues.push({
                    type: 'body',
                    severity: severity,
                    message: `"${phrase.text}" - ${phrase.context} ${isLegitimateSender ? '(from known sender)' : ''}`
                });
            }
        });

        return results;
    }

    // Analyze text structure and grammar
    analyzeTextStructure(body, isLegitimateSender) {
        const issues = [];

        // Skip structure analysis for known legitimate senders
        if (isLegitimateSender) return issues;

        const sentences = body.split(/[.!?]+/);
        const words = body.split(/\s+/);

        // Check for very short sentences (potential poor grammar or urgency tactics)
        const shortSentences = sentences.filter(s => s.trim().length < 8 && s.trim().length > 0);
        if (shortSentences.length > sentences.length * 0.4 && sentences.length > 3) {
            issues.push({
                type: 'body',
                severity: 'low',
                message: 'Unusual sentence structure detected (many short sentences)'
            });
        }

        // Check for excessive capitalization (shouting)
        const capsWords = words.filter(word => word.length > 3 && word === word.toUpperCase());
        if (capsWords.length > words.length * 0.1) {
            issues.push({
                type: 'body',
                severity: 'low',
                message: 'Excessive capitalization detected'
            });
        }

        // Check for excessive punctuation
        const punctuationCount = (body.match(/[!]{2,}|\?{2,}|\.{2,}/g) || []).length;
        if (punctuationCount > 3) {
            issues.push({
                type: 'body',
                severity: 'low',
                message: 'Excessive punctuation detected'
            });
        }

        return issues;
    }

    analyzeLinks(linksString) {
        const issues = [];

        if (!linksString.trim()) return issues;

        const links = linksString.split(',').map(link => link.trim());

        links.forEach(link => {
            if (link) {
                const urlIssues = this.analyzeURL(link);
                issues.push(...urlIssues);
            }
        });

        return issues;
    }

    analyzeURL(url) {
        const issues = [];

        try {
            const urlObj = new URL(url);
            const hostname = urlObj.hostname.toLowerCase();

            const isLegitimate = this.legitimateDomains.some(domain =>
                hostname === domain || hostname.endsWith('.' + domain)
            );

            if (isLegitimate) {
                return [{
                    type: 'url',
                    severity: 'low',
                    message: 'Known legitimate domain detected'
                }];
            }

            // Check for suspicious TLDs
            const suspiciousTlds = ['.tk', '.ml', '.ga', '.cf'];
            if (suspiciousTlds.some(tld => urlObj.hostname.endsWith(tld))) {
                issues.push({
                    type: 'url',
                    severity: 'high',
                    message: `Suspicious TLD: ${urlObj.hostname}`
                });
            }

            // Check for IP address instead of domain
            const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
            if (ipRegex.test(urlObj.hostname)) {
                issues.push({
                    type: 'url',
                    severity: 'high',
                    message: 'IP address used instead of domain name'
                });
            }

            // Check for suspicious patterns in URL
            if (this.suspiciousPatterns.some(pattern => pattern.test(url))) {
                issues.push({
                    type: 'url',
                    severity: 'medium',
                    message: 'Suspicious URL pattern detected'
                });
            }

            // Check for HTTPS
            if (urlObj.protocol !== 'https:') {
                issues.push({
                    type: 'url',
                    severity: 'low',
                    message: 'Non-HTTPS connection'
                });
            }

        } catch (error) {
            issues.push({
                type: 'url',
                severity: 'high',
                message: 'Invalid URL format'
            });
        }

        return issues;
    }

    calculateRiskScore(issues, analysis = null) {
        let score = 0;

        // Get sender legitimacy
        const isFromLegitimateSender = analysis && analysis.sender ?
            this.isFromLegitimateDomain(analysis.sender) : false;

        // Base score from rule-based analysis with adjusted weights
        issues.forEach(issue => {
            let weight = 1;

            // Reduce weight for legitimate senders
            if (isFromLegitimateSender && issue.severity !== 'high') {
                weight = 0.3; // Reduce impact by 70% for known good senders
            }

            switch (issue.severity) {
                case 'high': score += 20 * weight; break;
                case 'medium': score += 8 * weight; break;
                case 'low': score += 2 * weight; break;
            }
        });

        // ML enhancement (if available) - reduced weight for legitimate senders
        if (analysis && analysis.mlResults && !analysis.mlResults.error) {
            const mlScore = analysis.mlResults.phishingProbability * 30; // Reduced from 40
            const mlWeight = isFromLegitimateSender ? 0.5 : 1.0;
            score += mlScore * mlWeight;

            // Add toxicity score contribution - reduced weight
            const toxicityScore = analysis.mlResults.toxicityScore * 10; // Reduced from 15
            score += toxicityScore;
        }

        // OCR ML enhancement (if available)
        if (analysis && analysis.ocrMlResults && !analysis.ocrMlResults.error) {
            const ocrMlScore = analysis.ocrMlResults.phishingProbability * 25; // Reduced from 30
            const ocrWeight = isFromLegitimateSender ? 0.5 : 1.0;
            score += ocrMlScore * ocrWeight;
        }

        // Bonus reduction for legitimate senders
        if (isFromLegitimateSender) {
            score *= 0.7; // Additional 30% reduction for known good domains
        }

        return Math.min(score, 100);
    }

    determineRiskLevel(score) {
        // Adjusted thresholds for more nuanced detection
        if (score >= 60) return 'High';
        if (score >= 30) return 'Medium';  // Was 40
        return 'Low';
    }

    generateRecommendations(issues, emailData) {
        const recommendations = [];

        if (issues.some(i => i.type === 'sender' && i.severity === 'high')) {
            recommendations.push('Verify the sender\'s email address through official channels');
        }

        if (issues.some(i => i.type === 'subject' && i.severity === 'high')) {
            recommendations.push('Ignore urgent requests and contact the organization directly');
        }

        if (issues.some(i => i.type === 'url')) {
            recommendations.push('Hover over links to verify destination before clicking');
        }

        if (issues.some(i => i.type === 'body' && i.severity === 'high')) {
            recommendations.push('Avoid entering credentials on suspicious websites');
        }

        if (issues.some(i => i.type === 'image_text' && i.severity === 'high')) {
            recommendations.push('Be cautious of text content in uploaded images');
        }

        // General recommendations
        recommendations.push('Enable two-factor authentication when available');
        recommendations.push('Use antivirus software with email scanning');
        recommendations.push('Report suspicious emails to your IT security team');

        return [...new Set(recommendations)];
    }

    async performAPIAnalysis(emailData) {
        const results = {
            timestamp: new Date().toISOString(),
            services: this.securityAPIs ? this.securityAPIs.getAPIStatus() : {}
        };

        if (!this.securityAPIs) return results;

        // Email validation
        if (emailData.sender) {
            results.emailValidation = await this.securityAPIs.validateEmail(emailData.sender);
        }

        // URL analysis for any links provided
        if (emailData.links) {
            const links = emailData.links.split(',').map(link => link.trim()).filter(link => link);
            if (links.length > 0) {
                results.urlAnalysis = await this.securityAPIs.performComprehensiveURLAnalysis(links[0]);
            }
        }

        return results;
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.handleFileUpload(file);
        }
    }

    handleFileUpload(file) {
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file');
            return;
        }

        if (file.size > 5 * 1024 * 1024) { // 5MB limit
            alert('File size must be less than 5MB');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            this.preview.src = e.target.result;
            this.preview.style.display = 'block';
            this.uploadArea.style.border = '2px solid #FF6B6B';
        };
        reader.readAsDataURL(file);
    }

    displayResults(analysis) {
        const riskColor = this.getRiskColor(analysis.riskLevel);
        const riskIcon = this.getRiskIcon(analysis.riskLevel);
        const roundedScore = Math.round(analysis.riskScore);

        // Modern risk badge with score
        this.resultLabel.innerHTML = `
            <div class="result-header-modern">
                <div class="risk-badge risk-badge-${analysis.riskLevel.toLowerCase()}">
                    <span class="risk-icon">${riskIcon}</span>
                    <div class="risk-info">
                        <div class="risk-title">${analysis.riskLevel.toUpperCase()} RISK</div>
                        <div class="risk-score">${roundedScore}/100</div>
                    </div>
                </div>
                <div class="analysis-status">✓ Analysis Complete</div>
            </div>
        `;

        let explanation = '';

        // Issues section with modern cards
        if (analysis.issues.length > 0) {
            explanation += `<div class="result-section">`;
            explanation += `<h3 class="section-title">🔍 Issues Detected</h3>`;
            explanation += `<div class="issues-grid">`;
            analysis.issues.forEach(issue => {
                const severityClass = `severity-${issue.severity}`;
                explanation += `
                    <div class="issue-card ${severityClass}">
                        <div class="issue-severity">${issue.severity.toUpperCase()}</div>
                        <div class="issue-message">${issue.message}</div>
                    </div>
                `;
            });
            explanation += `</div></div>`;
        } else {
            explanation += `
                <div class="result-section">
                    <div class="no-issues-card">
                        <div class="no-issues-icon">✓</div>
                        <div class="no-issues-text">No suspicious patterns detected</div>
                    </div>
                </div>
            `;
        }

        // Recommendations with modern styling
        if (analysis.recommendations.length > 0) {
            explanation += `<div class="result-section">`;
            explanation += `<h3 class="section-title">💡 Recommendations</h3>`;
            explanation += `<div class="recommendations-list">`;
            analysis.recommendations.forEach(rec => {
                explanation += `
                    <div class="recommendation-item">
                        <span class="rec-bullet">→</span>
                        <span class="rec-text">${rec}</span>
                    </div>
                `;
            });
            explanation += `</div></div>`;
        }

        // Display ML analysis results if available
        if (analysis.mlResults && !analysis.mlResults.error) {
            const ml = analysis.mlResults;
            const phishingPercent = Math.round(ml.phishingProbability * 100);
            const toxicityPercent = Math.round(ml.toxicityScore * 100);
            const confidencePercent = Math.round(ml.confidence * 100);
            const phishingColor = ml.phishingProbability > 0.7 ? '#ff6b6b' :
                                 ml.phishingProbability > 0.5 ? '#ffd93d' : '#6bcf7f';
            
            explanation += `<div class="result-section ml-section">`;
            explanation += `<h3 class="section-title">🤖 Machine Learning Analysis</h3>`;
            explanation += `<div class="ml-stats-grid">`;
            
            // Phishing probability card
            explanation += `
                <div class="ml-stat-card">
                    <div class="ml-stat-label">Phishing Probability</div>
                    <div class="ml-stat-value" style="color: ${phishingColor}">${phishingPercent}%</div>
                    <div class="ml-progress-bar">
                        <div class="ml-progress-fill" style="width: ${phishingPercent}%; background: ${phishingColor};"></div>
                    </div>
                </div>
            `;
            
            // Toxicity card
            const toxicityColor = ml.toxicityScore > 0.5 ? '#ff6b6b' : '#6bcf7f';
            explanation += `
                <div class="ml-stat-card">
                    <div class="ml-stat-label">Content Toxicity</div>
                    <div class="ml-stat-value" style="color: ${toxicityColor}">${toxicityPercent}%</div>
                    <div class="ml-progress-bar">
                        <div class="ml-progress-fill" style="width: ${toxicityPercent}%; background: ${toxicityColor};"></div>
                    </div>
                </div>
            `;
            
            // Confidence card
            explanation += `
                <div class="ml-stat-card">
                    <div class="ml-stat-label">AI Confidence</div>
                    <div class="ml-stat-value" style="color: #FF6B6B">${confidencePercent}%</div>
                    <div class="ml-progress-bar">
                        <div class="ml-progress-fill" style="width: ${confidencePercent}%; background: #FF6B6B;"></div>
                    </div>
                </div>
            `;
            
            explanation += `</div>`;
            explanation += `<div class="ml-note">💡 Advanced AI models detect subtle phishing patterns</div>`;
            explanation += `</div>`;
        }

        // Display OCR results if available
        if (analysis.ocrResults) {
            explanation += `<p><strong>📷 Image Analysis:</strong></p>`;
            explanation += `<details><summary>Text Extracted from Image</summary>`;

            if (analysis.ocrResults.error) {
                explanation += `<p style="color: #ff6b6b;">❌ ${analysis.ocrResults.error}</p>`;
            } else if (analysis.ocrResults.extractedText) {
                explanation += `<div style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 4px; margin: 10px 0; max-height: 150px; overflow-y: auto;">`;
                explanation += `<strong>Extracted Text:</strong><br>`;
                explanation += `<pre style="white-space: pre-wrap; font-size: 12px; margin: 5px 0;">${analysis.ocrResults.extractedText}</pre>`;
                explanation += `</div>`;

                // Show OCR ML results if available
                if (analysis.ocrMlResults && !analysis.ocrMlResults.error) {
                    const ocrMl = analysis.ocrMlResults;
                    const ocrPhishingPercent = (ocrMl.phishingProbability * 100).toFixed(1);
                    explanation += `<div style="background: rgba(0,255,0,0.1); padding: 8px; border-radius: 4px; margin: 8px 0;">`;
                    explanation += `<strong>📷🤖 Image ML Analysis:</strong> Phishing probability ${ocrPhishingPercent}%`;
                    explanation += `</div>`;
                }

                explanation += `<p><small>💡 Text from uploaded images is analyzed for suspicious patterns</small></p>`;
            }

            explanation += `</details>`;
        }

        this.resultExplain.innerHTML = explanation;
        this.resultSection.style.display = 'block';
        this.resultSection.classList.add('show', `risk-${analysis.riskLevel.toLowerCase()}`);

        // Show share section
        const shareSection = document.getElementById('shareSection');
        if (shareSection) {
            shareSection.style.display = 'block';
        }

        // Store analysis for sharing
        this.currentAnalysis = analysis;

        // Remove analyzing class after completion
        this.analyzeBtn.classList.remove('analyzing');
        this.analyzeBtn.disabled = false;
        this.analyzeBtn.textContent = 'ANALYZE EMAIL';
    }

    displayError(message) {
        this.resultLabel.innerHTML = `<span style="color: #ff6b6b">❌ Analysis Failed</span>`;
        this.resultExplain.innerHTML = `<p>${message}</p>`;
        this.analyzeBtn.classList.remove('analyzing');
        this.analyzeBtn.disabled = false;
        this.analyzeBtn.textContent = 'ANALYZE EMAIL';
    }

    setAnalyzingState() {
        this.analyzeBtn.disabled = true;
        this.analyzeBtn.textContent = 'ANALYZING...';
        this.analyzeBtn.classList.add('analyzing');
        this.resultLabel.textContent = '🔄 Analyzing...';
        this.resultExplain.textContent = 'Please wait while we analyze the email content.';
    }

    clearForm() {
        this.form.reset();
        this.preview.style.display = 'none';
        this.preview.src = '';
        this.uploadArea.style.border = '2px dashed rgba(255, 255, 255, 0.2)';
        this.resultSection.style.display = 'none';
        this.resultSection.classList.remove('show', 'risk-high', 'risk-medium', 'risk-low');
        this.analyzeBtn.disabled = true;
        this.analyzeBtn.style.opacity = '0.5';
        this.analyzeBtn.textContent = 'ANALYZE EMAIL';
        this.analyzeBtn.classList.remove('analyzing');
        
        // Hide share section
        const shareSection = document.getElementById('shareSection');
        if (shareSection) {
            shareSection.style.display = 'none';
        }
        
        // Clear stored analysis
        this.currentAnalysis = null;
    }

    loadTestEmail(riskLevel) {
        const testEmails = {
            low: {
                sender: 'notifications@company.com',
                subject: 'Your monthly newsletter - January 2025',
                body: 'Hello! Here is your monthly newsletter with updates about our products and services. We appreciate your continued support and wanted to share some exciting news about our upcoming features. Thank you for being a valued customer.',
                links: 'https://company.com/newsletter/january-2025'
            },
            medium: {
                sender: 'security@paypa1.com',
                subject: 'Account Security Alert',
                body: 'Dear customer, we noticed unusual activity on your account from a new location. Please verify your recent login attempt by reviewing your account activity. If this was not you, please update your password.',
                links: 'http://paypa1-secure.com/verify'
            },
            high: {
                sender: 'admin@secure-bank-verify.tk',
                subject: 'URGENT: Account SUSPENDED - Immediate Action Required!!!',
                body: 'Your account has been suspended due to suspicious activity detected on your account. Click here immediately to verify your identity and restore access now! Failure to act within 2 hours will result in permanent account closure and wire transfer of $500 will be required for verification. Act now to claim your account!',
                links: 'http://bit.ly/3xY9zK1, http://192.168.1.1/secure-login, http://bank-verify.tk/urgent'
            }
        };

        const email = testEmails[riskLevel];
        if (email) {
            document.getElementById('sender').value = email.sender;
            document.getElementById('subject').value = email.subject;
            document.getElementById('body').value = email.body;
            document.getElementById('links').value = email.links;
            
            this.validateForm();
            
            // Show notification
            const notification = document.createElement('div');
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: rgba(255, 255, 255, 0.1);
                border: 1px solid ${riskLevel === 'low' ? '#6BCF7F' : riskLevel === 'medium' ? '#FFD93D' : '#FF6B6B'};
                color: white;
                padding: 15px 25px;
                border-radius: 4px;
                z-index: 10000;
                animation: slideInRight 0.3s ease;
            `;
            notification.textContent = `${riskLevel.toUpperCase()} risk test email loaded`;
            document.body.appendChild(notification);
            
            setTimeout(() => {
                notification.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => notification.remove(), 300);
            }, 2000);
        }
    }

    debounceAnalyze() {
        clearTimeout(this.analyzeTimeout);
        this.analyzeTimeout = setTimeout(() => {
            this.validateForm();
        }, 500);
    }

    // Enhanced suspicious keywords with context
    loadSuspiciousKeywords() {
        return {
            // High-risk keywords (strong phishing indicators)
            high: [
                'suspicious activity', 'account suspended', 'security breach',
                'unauthorized access', 'password expired', 'account locked',
                'verify immediately', 'action required now', 'limited time offer',
                'claim your prize', 'won lottery', 'inheritance claim',
                'wire transfer', 'money laundering', 'bitcoin', 'crypto'
            ],

            // Medium-risk keywords (may be legitimate in context)
            medium: [
                'urgent', 'immediate action', 'security alert', 'verify',
                'confirm your identity', 'update required', 'login attempt',
                'password reset', 'account verification', 'suspicious login'
            ],

            // Low-risk keywords (often legitimate)
            low: [
                'password', 'login', 'account', 'security', 'update',
                'bank', 'credit', 'payment', 'transfer', 'money',
                'prize', 'winner', 'claim', 'free', 'gift', 'offer'
            ]
        };
    }

    loadSuspiciousPatterns() {
        return [
            // High-risk patterns (strong indicators)
            /account\s+(?:has\s+been\s+)?(?:suspended|locked|terminated)/gi,
            /security\s+breach/gi,
            /unauthorized\s+access/gi,
            /verify\s+(?:your\s+)?(?:identity|account)\s+immediately/gi,
            /limited\s+time\s+(?:offer|deal)/gi,
            /won\s+(?:a\s+)?(?:lottery|prize|contest)/gi,
            /inheritance\s+claim/gi,
            /wire\s+transfer\s+required/gi,

            // Medium-risk patterns (context-dependent)
            /[^\w\s]login[^\w\s]/gi,
            /[^\w\s]password[^\w\s]/gi,
            /[^\w\s]urgent[^\w\s]/gi,
            /[^\w\s]verify[^\w\s]/gi,
            /\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}/g, // Credit card pattern
            /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g // Email pattern
        ];
    }

    loadSuspiciousDomains() {
        return [
            // Suspicious domains commonly used in phishing
            'bitly.com', 'tinyurl.com', 'goo.gl', 't.co',
            'suspicious-site.com', 'fake-bank.com', 'phishing-example.com'
        ];
    }

    loadLegitimateDomains() {
        return [
            // Major tech companies
            'google.com', 'gmail.com', 'youtube.com', 'googletagmanager.com',
            'microsoft.com', 'outlook.com', 'hotmail.com', 'live.com', 'office.com',
            'apple.com', 'icloud.com', 'me.com', 'mac.com',
            'amazon.com', 'aws.amazon.com',

            // Job sites
            'jobstreet.com', 'jobstreet.co.id', 'jobstreet.com.ph', 'jobstreet.com.sg',
            'indeed.com', 'linkedin.com', 'glassdoor.com', 'monster.com',
            'dice.com', 'careerbuilder.com',

            // Financial institutions (major banks)
            'chase.com', 'bankofamerica.com', 'wellsfargo.com', 'citibank.com',
            'paypal.com', 'venmo.com', 'stripe.com', 'square.com',

            // Social media & communication
            'facebook.com', 'instagram.com', 'twitter.com', 'x.com',
            'whatsapp.com', 'telegram.org', 'slack.com', 'discord.com',

            // Email providers
            'yahoo.com', 'aol.com', 'protonmail.com', 'mail.com',
            'zoho.com', 'yandex.com', 'gmx.com',

            // Development & tech
            'github.com', 'stackoverflow.com', 'gitlab.com', 'bitbucket.org',
            'npmjs.com', 'pypi.org', 'docker.com',

            // Government & education
            'gov', 'edu', 'ac.uk', 'edu.au', // TLD patterns
            'irs.gov', 'hmrc.gov.uk', 'ssa.gov'
        ];
    }

    getRiskColor(level) {
        switch (level) {
            case 'High': return '#ff6b6b';
            case 'Medium': return '#ffd93d';
            default: return '#6bcf7f';
        }
    }

    getRiskIcon(level) {
        switch (level) {
            case 'High': return '🚨';
            case 'Medium': return '⚠️';
            default: return '✅';
        }
    }

    getSeverityIcon(severity) {
        switch (severity) {
            case 'high': return '🔴';
            case 'medium': return '🟡';
            default: return '🟢';
        }
    }

    async initializeOCR() {
        if (this.ocrInitialized) return;

        try {
            // Check if Tesseract is available
            if (typeof Tesseract === 'undefined') {
                throw new Error('Tesseract.js not loaded. Please check your internet connection.');
            }

            // Create worker for Tesseract.js v5
            this.ocrWorker = await Tesseract.createWorker('eng');
            this.ocrInitialized = true;
            console.log('✅ OCR initialized successfully with Tesseract.js v5');

        } catch (error) {
            console.error('❌ Failed to initialize OCR:', error);
            throw new Error(`OCR initialization failed: ${error.message}`);
        }
    }

    async extractTextFromImage(imageElement) {
        try {
            await this.initializeOCR();

            // Show OCR progress
            this.showOCRProgress('Preprocessing image...');

            // Preprocess image for better OCR
            const processedBlob = await this.preprocessImage(imageElement);

            this.showOCRProgress('Extracting text...');

            // Add timeout protection for OCR (reduced from 30s to 15s for better UX)
            const ocrPromise = this.ocrWorker.recognize(processedBlob);
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('OCR timeout after 15 seconds')), 15000)
            );

            const result = await Promise.race([ocrPromise, timeoutPromise]);

            this.hideOCRProgress();

            // Extract text from Tesseract.js v5 result
            const text = result?.data?.text || '';

            // Validate extracted text
            if (!text || text.trim().length === 0) {
                throw new Error('No text detected in image. Try using a clearer image with larger text.');
            }

            console.log(`✅ OCR extracted ${text.length} characters`);
            return text;

        } catch (error) {
            console.error('❌ OCR failed:', error);
            this.hideOCRProgress();

            // Provide user-friendly error messages
            let userMessage = 'Failed to extract text from image';
            if (error.message.includes('timeout')) {
                userMessage = 'OCR timed out. Try using a smaller image or clearer text.';
            } else if (error.message.includes('No text detected')) {
                userMessage = error.message;
            } else if (error.message.includes('not loaded')) {
                userMessage = 'OCR library failed to load. Check your internet connection.';
            }

            throw new Error(userMessage);
        }
    }

    async preprocessImage(imageElement) {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // Set canvas size (optimize for OCR)
            const maxWidth = 1200;
            const maxHeight = 800;

            let { width, height } = imageElement;

            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }

            if (height > maxHeight) {
                width = (width * maxHeight) / height;
                height = maxHeight;
            }

            canvas.width = width;
            canvas.height = height;

            // Draw and enhance image for better OCR
            ctx.drawImage(imageElement, 0, 0, width, height);

            // Apply image enhancements for better OCR accuracy
            const imageData = ctx.getImageData(0, 0, width, height);
            const data = imageData.data;

            // Increase contrast
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];

                // Convert to grayscale
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;

                // Apply contrast enhancement
                const enhanced = gray > 128 ? Math.min(255, gray * 1.2) : Math.max(0, gray * 0.8);

                data[i] = enhanced;
                data[i + 1] = enhanced;
                data[i + 2] = enhanced;
            }

            ctx.putImageData(imageData, 0, 0);

            canvas.toBlob((blob) => {
                resolve(blob);
            }, 'image/jpeg', 0.9);
        });
    }

    showOCRProgress(message) {
        const uploadArea = this.uploadArea;
        uploadArea.innerHTML = `
            <div style="text-align: center; color: var(--muted);">
                <div style="margin-bottom: 10px;">🔍 ${message}</div>
                <div class="ocr-spinner" style="
                    width: 20px; height: 20px; border: 2px solid var(--outline);
                    border-top: 2px solid var(--accent); border-radius: 50%;
                    animation: spin 1s linear infinite; margin: 0 auto;
                "></div>
            </div>
        `;
    }

    hideOCRProgress() {
        // Restore original upload area content
        const uploadArea = this.uploadArea;
        uploadArea.innerHTML = `
            <div class="upload-content">
              <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              <p class="upload-title">Upload Screenshot</p>
              <p class="upload-hint">or press <kbd>Ctrl + V</kbd> to paste</p>
              <input type="file" id="fileInput" accept="image/*" hidden />
              <button id="uploadBtn" type="button" class="upload-btn">
                CHOOSE FILE
              </button>
            </div>
            <img id="preview" alt="Screenshot preview" style="display: none" />
        `;

        // Re-setup DOM references and event listeners
        this.fileInput = document.getElementById('fileInput');
        this.uploadBtn = document.getElementById('uploadBtn');
        this.preview = document.getElementById('preview');
        this.setupEventListeners();
        this.setupDragAndDrop();
        this.setupPasteListener();
    }

    // Cleanup method to free resources
    cleanup() {
        if (this.ocrWorker) {
            this.ocrWorker.terminate();
            this.ocrWorker = null;
            this.ocrInitialized = false;
            console.log('OCR worker terminated successfully');
        }

        // Clear any timeouts
        if (this.analyzeTimeout) {
            clearTimeout(this.analyzeTimeout);
        }

        console.log('PhishingDetector resources cleaned up');
    }
}

// Global test function for debugging
window.testAnalysis = async function() {
    console.log('🧪 Running test analysis...');

    if (!window.phishingDetector) {
        console.error('❌ PhishingDetector not initialized');
        return;
    }

    const testEmail = {
        sender: 'support@google.com',
        subject: 'Security Update Required',
        body: 'Your Google account security settings need updating. Please verify your information.',
        links: ''
    };

    try {
        console.log('📧 Testing with:', testEmail);
        const result = await window.phishingDetector.performAnalysis(testEmail);
        console.log('✅ Test analysis result:', result);
        return result;
    } catch (error) {
        console.error('❌ Test analysis failed:', error);
        return null;
    }
};

// Initialize the phishing detector when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.phishingDetector = new PhishingDetector();
    
    // Setup page navigation
    setupPageNavigation();
});

// Page Navigation Handler
function setupPageNavigation() {
    const landingPage = document.getElementById('landingPage');
    const showcase = document.getElementById('showcase');
    const detector = document.getElementById('detector');
    const getStartedBtn = document.getElementById('getStartedBtn');
    const tryDetectorBtn = document.getElementById('tryDetectorBtn');
    const scrollHint = document.querySelector('.scroll-hint');
    
    // Get Started button - show showcase
    if (getStartedBtn) {
        getStartedBtn.addEventListener('click', () => {
            landingPage.style.display = 'none';
            showcase.style.display = 'block';
            detector.style.display = 'none';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
    
    // Scroll hint - show showcase
    if (scrollHint) {
        scrollHint.addEventListener('click', () => {
            landingPage.style.display = 'none';
            showcase.style.display = 'block';
            detector.style.display = 'none';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        
        // Make it look clickable
        scrollHint.style.cursor = 'pointer';
    }
    
    // Try Detector button - show detector
    if (tryDetectorBtn) {
        tryDetectorBtn.addEventListener('click', () => {
            landingPage.style.display = 'none';
            showcase.style.display = 'none';
            detector.style.display = 'block';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
}

// Cleanup resources when page unloads
window.addEventListener('beforeunload', () => {
    if (window.phishingDetector && window.phishingDetector.cleanup) {
        window.phishingDetector.cleanup();
    }
});
