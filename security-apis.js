class SecurityAPIs {
    constructor() {
        this.apiKeys = this.loadAPIKeys();
        this.endpoints = {
            virusTotal: 'https://www.virustotal.com/api/v3',
            emailValidation: 'https://api.email-validator.net/api/verify',
            urlScan: 'https://urlscan.io/api/v1',
            abuseIPDB: 'https://api.abuseipdb.com/api/v2'
        };
    }

    loadAPIKeys() {
        // In a production environment, these would be loaded from environment variables
        // or a secure configuration file. For demo purposes, using placeholder keys.
        return {
            virusTotal: localStorage.getItem('vt_api_key') || '',
            emailValidation: localStorage.getItem('email_api_key') || '',
            urlScan: localStorage.getItem('urlscan_api_key') || '',
            abuseIPDB: localStorage.getItem('abuseipdb_api_key') || ''
        };
    }

    async scanURLWithVirusTotal(url) {
        if (!this.apiKeys.virusTotal) {
            console.warn('VirusTotal API key not configured');
            return { error: 'API key required' };
        }

        try {
            const response = await fetch(`${this.endpoints.virusTotal}/urls`, {
                method: 'POST',
                headers: {
                    'x-apikey': this.apiKeys.virusTotal,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: `url=${encodeURIComponent(url)}`
            });

            if (response.ok) {
                const data = await response.json();
                return {
                    scanId: data.data.id,
                    status: 'submitted',
                    message: 'URL submitted for analysis'
                };
            } else {
                throw new Error(`VirusTotal API error: ${response.status}`);
            }
        } catch (error) {
            console.error('VirusTotal scan failed:', error);
            return { error: error.message };
        }
    }

    async getVirusTotalReport(scanId) {
        if (!this.apiKeys.virusTotal) {
            return { error: 'API key required' };
        }

        try {
            const response = await fetch(`${this.endpoints.virusTotal}/analyses/${scanId}`, {
                headers: {
                    'x-apikey': this.apiKeys.virusTotal
                }
            });

            if (response.ok) {
                const data = await response.json();
                return {
                    malicious: data.data.attributes.stats.malicious,
                    suspicious: data.data.attributes.stats.suspicious,
                    harmless: data.data.attributes.stats.harmless,
                    undetected: data.data.attributes.stats.undetected,
                    status: data.data.attributes.status
                };
            } else {
                throw new Error(`VirusTotal API error: ${response.status}`);
            }
        } catch (error) {
            console.error('VirusTotal report failed:', error);
            return { error: error.message };
        }
    }

    async validateEmail(email) {
        if (!this.apiKeys.emailValidation) {
            // Fallback to basic regex validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return {
                valid: emailRegex.test(email),
                disposable: false,
                reason: 'Basic validation only - API key not configured'
            };
        }

        try {
            const response = await fetch(`${this.endpoints.emailValidation}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKeys.emailValidation}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            });

            if (response.ok) {
                return await response.json();
            } else {
                throw new Error(`Email validation API error: ${response.status}`);
            }
        } catch (error) {
            console.error('Email validation failed:', error);
            return {
                valid: false,
                error: error.message
            };
        }
    }

    async scanWithURLScan(url) {
        try {
            const response = await fetch(`${this.endpoints.urlScan}/scan/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'API-Key': this.apiKeys.urlScan
                },
                body: JSON.stringify({
                    url: url,
                    visibility: 'public'
                })
            });

            if (response.ok) {
                const data = await response.json();
                return {
                    uuid: data.uuid,
                    result: data.result,
                    status: 'submitted'
                };
            } else {
                throw new Error(`URLScan API error: ${response.status}`);
            }
        } catch (error) {
            console.error('URLScan failed:', error);
            return { error: error.message };
        }
    }

    async checkIPReputation(ip) {
        if (!this.apiKeys.abuseIPDB) {
            return {
                error: 'API key required',
                abuseConfidenceScore: 0,
                isWhitelisted: false
            };
        }

        try {
            const response = await fetch(`${this.endpoints.abuseIPDB}/check`, {
                headers: {
                    'Key': this.apiKeys.abuseIPDB,
                    'Accept': 'application/json'
                },
                body: new URLSearchParams({
                    ipAddress: ip,
                    maxAgeInDays: '90'
                })
            });

            if (response.ok) {
                const data = await response.json();
                return {
                    abuseConfidenceScore: data.data.abuseConfidenceScore,
                    isWhitelisted: data.data.isWhitelisted,
                    totalReports: data.data.totalReports,
                    lastReportedAt: data.data.lastReportedAt
                };
            } else {
                throw new Error(`AbuseIPDB API error: ${response.status}`);
            }
        } catch (error) {
            console.error('IP reputation check failed:', error);
            return { error: error.message };
        }
    }

    async performComprehensiveURLAnalysis(url) {
        const results = {
            timestamp: new Date().toISOString(),
            url: url,
            analyses: {}
        };

        // Extract domain/IP for additional checks
        try {
            const urlObj = new URL(url);
            const hostname = urlObj.hostname;

            // Check if hostname is an IP address
            const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
            if (ipRegex.test(hostname)) {
                results.analyses.ipReputation = await this.checkIPReputation(hostname);
            }
        } catch (error) {
            console.warn('Could not parse URL for additional analysis:', error);
        }

        // VirusTotal analysis
        try {
            const vtResult = await this.scanURLWithVirusTotal(url);
            if (vtResult.scanId) {
                // Wait a moment then get the report
                setTimeout(async () => {
                    const report = await this.getVirusTotalReport(vtResult.scanId);
                    results.analyses.virusTotal = report;
                }, 2000);
                results.analyses.virusTotal = vtResult;
            } else {
                results.analyses.virusTotal = vtResult;
            }
        } catch (error) {
            results.analyses.virusTotal = { error: error.message };
        }

        // URLScan analysis
        try {
            results.analyses.urlScan = await this.scanWithURLScan(url);
        } catch (error) {
            results.analyses.urlScan = { error: error.message };
        }

        return results;
    }

    // Configuration methods
    setAPIKey(service, key) {
        this.apiKeys[service] = key;
        localStorage.setItem(`${service}_api_key`, key);
    }

    removeAPIKey(service) {
        this.apiKeys[service] = '';
        localStorage.removeItem(`${service}_api_key`);
    }

    getAPIStatus() {
        return Object.keys(this.apiKeys).reduce((status, service) => {
            status[service] = {
                configured: !!this.apiKeys[service],
                key: this.apiKeys[service] ? '***configured***' : 'not set'
            };
            return status;
        }, {});
    }
}

// Export for use in main script
window.SecurityAPIs = SecurityAPIs;
