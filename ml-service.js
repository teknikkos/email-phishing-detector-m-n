/**
 * Machine Learning Service for Phishing Detection
 * Uses TensorFlow.js for client-side ML processing
 */
class MLService {
    constructor() {
        this.models = {
            use: null,           // Universal Sentence Encoder
            toxicity: null,      // Toxicity classifier
            phishingClassifier: null  // Custom phishing classifier
        };

        this.isInitialized = false;
        this.trainingData = this.loadTrainingData();
        this.featureExtractor = null;
    }

    /**
     * Initialize ML models
     */
    async initialize() {
        if (this.isInitialized) return;

        try {
            console.log('Initializing ML models...');

            // Load Universal Sentence Encoder for text embeddings
            this.models.use = await use.load();
            console.log('✅ Universal Sentence Encoder loaded');

            // Load toxicity model for content analysis
            this.models.toxicity = await toxicity.load(0.7);
            console.log('✅ Toxicity model loaded');

            // Initialize custom phishing classifier
            await this.initializePhishingClassifier();

            this.isInitialized = true;
            console.log('✅ ML Service initialized successfully');

        } catch (error) {
            console.error('Failed to initialize ML models:', error);
            throw new Error('ML initialization failed');
        }
    }

    /**
     * Initialize custom phishing classifier using logistic regression
     */
    async initializePhishingClassifier() {
        try {
            // Create a simple neural network for phishing classification
            this.models.phishingClassifier = tf.sequential();

            // Input layer (512 dimensions from USE)
            this.models.phishingClassifier.add(tf.layers.dense({
                inputShape: [512],
                units: 256,
                activation: 'relu'
            }));

            // Hidden layers
            this.models.phishingClassifier.add(tf.layers.dropout({ rate: 0.3 }));
            this.models.phishingClassifier.add(tf.layers.dense({
                units: 128,
                activation: 'relu'
            }));

            this.models.phishingClassifier.add(tf.layers.dropout({ rate: 0.2 }));
            this.models.phishingClassifier.add(tf.layers.dense({
                units: 64,
                activation: 'relu'
            }));

            // Output layer (binary classification: phishing vs legitimate)
            this.models.phishingClassifier.add(tf.layers.dense({
                units: 1,
                activation: 'sigmoid'
            }));

            // Compile the model
            this.models.phishingClassifier.compile({
                optimizer: tf.train.adam(0.001),
                loss: 'binaryCrossentropy',
                metrics: ['accuracy']
            });

            console.log('✅ Phishing classifier model created');

        } catch (error) {
            console.error('Failed to initialize phishing classifier:', error);
            throw error;
        }
    }

    /**
     * Analyze text using ML models
     */
    async analyzeText(text) {
        try {
            await this.initialize();

            const results = {
                phishingProbability: 0,
                confidence: 0,
                toxicityScore: 0,
                embeddings: null,
                features: {}
            };

            // Get text embeddings
            const embeddings = await this.getTextEmbeddings(text);
            results.embeddings = embeddings;

            // Classify phishing probability with both embeddings and text
            results.phishingProbability = await this.classifyPhishing(embeddings, text);

            // Analyze toxicity/content quality
            const toxicityResults = await this.analyzeToxicity(text);
            results.toxicityScore = toxicityResults.toxicity;
            results.features = toxicityResults.features;

            // Calculate overall confidence
            results.confidence = this.calculateConfidence(results);

            return results;

        } catch (error) {
            console.error('ML text analysis failed:', error);
            return {
                phishingProbability: 0.5, // Neutral
                confidence: 0,
                toxicityScore: 0,
                error: error.message
            };
        }
    }

    /**
     * Get text embeddings using Universal Sentence Encoder
     */
    async getTextEmbeddings(text) {
        try {
            const embeddings = await this.models.use.embed([text]);
            return embeddings.arraySync()[0]; // Return first (only) embedding
        } catch (error) {
            console.error('Failed to get text embeddings:', error);
            return new Array(512).fill(0); // Return zero vector on failure
        }
    }

    /**
     * Classify phishing probability using embeddings and pattern matching
     */
    async classifyPhishing(embeddings, text) {
        try {
            // Use rule-based scoring with embeddings for better accuracy
            return this.ruleBasedPhishingScore(text, embeddings);

        } catch (error) {
            console.error('Phishing classification failed:', error);
            return 0.3; // Conservative default
        }
    }

    /**
     * Rule-based phishing classification with pattern matching
     */
    ruleBasedPhishingScore(text, embeddings) {
        if (!text) return 0.1;
        
        const lowerText = text.toLowerCase();
        let score = 0.0; // Start with low suspicion
        
        // High-risk phishing indicators (reduced weights for better calibration)
        const highRiskPatterns = [
            { pattern: /(account.*?(suspended|locked|terminated|closed)|suspended.*?account)/gi, weight: 0.20 },
            { pattern: /(urgent|immediately|asap|act now|right now)/gi, weight: 0.08 },
            { pattern: /(verify|confirm|validate).*?(account|identity|information)/gi, weight: 0.12 },
            { pattern: /(click here|click now|click below|click link)/gi, weight: 0.07 },
            { pattern: /(password|credentials).*?(expire|reset|update|change)/gi, weight: 0.10 },
            { pattern: /(security|suspicious).*?(alert|breach|activity|detected)/gi, weight: 0.08 },
            { pattern: /(win|won|winner|prize|lottery|claim|congratulations)/gi, weight: 0.10 },
            { pattern: /(wire transfer|bitcoin|crypto|send money|payment required)/gi, weight: 0.18 },
            { pattern: /(limited time|expire|hours|minutes).*?(offer|deal|access)/gi, weight: 0.07 },
            { pattern: /\$[0-9,]+(,000|million|billion)/gi, weight: 0.15 }
        ];
        
        // Medium-risk indicators
        const mediumRiskPatterns = [
            { pattern: /dear (customer|user|member|sir|madam)/gi, weight: 0.04 },
            { pattern: /(update|verify|confirm).*?(payment|billing|card)/gi, weight: 0.06 },
            { pattern: /(free|bonus|reward|gift|discount)/gi, weight: 0.03 },
            { pattern: /(unauthorized|unusual|suspicious).*?(access|activity|login)/gi, weight: 0.06 },
            { pattern: /\b(avoid|prevent).*?suspension/gi, weight: 0.08 }
        ];
        
        // Check high-risk patterns
        highRiskPatterns.forEach(({ pattern, weight }) => {
            const matches = (text.match(pattern) || []).length;
            score += matches * weight;
        });
        
        // Check medium-risk patterns
        mediumRiskPatterns.forEach(({ pattern, weight }) => {
            const matches = (text.match(pattern) || []).length;
            score += matches * weight;
        });
        
        // URL-based scoring
        const urlPattern = /(http|https):\/\/[^\s]+/gi;
        const urls = text.match(urlPattern) || [];
        urls.forEach(url => {
            const urlLower = url.toLowerCase();
            // Shortened URLs are suspicious
            if (/(bit\.ly|tinyurl|goo\.gl|t\.co|ow\.ly)/i.test(urlLower)) {
                score += 0.15;
            }
            // Suspicious TLDs
            if (/\.(tk|ml|ga|cf|gq|pw|cc|info|biz|xyz)($|\/)/i.test(urlLower)) {
                score += 0.12;
            }
            // IP addresses in URLs
            if (/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(urlLower)) {
                score += 0.18;
            }
            // Typosquatting common domains
            if (/(paypa1|g00gle|micr0soft|amaz0n|appl3)/i.test(urlLower)) {
                score += 0.10;
            }
        });
        
        // Capitalization abuse (ALL CAPS suggests urgency/scam)
        const capsWords = text.match(/\b[A-Z]{4,}\b/g) || [];
        if (capsWords.length > 3) {
            score += 0.06;
        }
        
        // Multiple exclamation marks
        const exclamationCount = (text.match(/!/g) || []).length;
        if (exclamationCount > 2) {
            score += Math.min(0.05, exclamationCount * 0.015);
        }
        
        // Embedding-based similarity (if embeddings are available)
        if (embeddings && embeddings.length === 512) {
            // Calculate average embedding magnitude as a proxy for semantic urgency
            const avgMagnitude = embeddings.reduce((sum, val) => sum + Math.abs(val), 0) / embeddings.length;
            // Higher magnitude can indicate more urgent/emotional language
            if (avgMagnitude > 0.15) {
                score += 0.05;
            }
        }
        
        // Normalize score using a gentler sigmoid curve
        // Lower multiplier (3 instead of 5) for smoother transitions
        // Adjusted midpoint (0.35 instead of 0.5) for better distribution
        const normalizedScore = 1 / (1 + Math.exp(-3 * (score - 0.35)));
        
        // Clamp between 0.05 and 0.95 to avoid extremes
        const clampedScore = Math.min(0.95, Math.max(0.05, normalizedScore));
        
        // Apply slight dampening to prevent overly confident predictions
        return clampedScore * 0.95 + 0.025;
    }

    /**
     * Analyze text toxicity and content quality
     */
    async analyzeToxicity(text) {
        try {
            const predictions = await this.models.toxicity.classify([text]);

            const results = {
                toxicity: 0,
                features: {}
            };

            // Calculate overall toxicity score
            predictions.forEach(prediction => {
                if (prediction.label === 'toxicity') {
                    results.toxicity = prediction.results[0].probabilities[1]; // Probability of being toxic
                }
                results.features[prediction.label] = prediction.results[0].probabilities[1];
            });

            return results;

        } catch (error) {
            console.error('Toxicity analysis failed:', error);
            return { toxicity: 0, features: {} };
        }
    }

    /**
     * Calculate overall confidence score
     */
    calculateConfidence(results) {
        const { phishingProbability, toxicityScore } = results;

        // Combine multiple factors for confidence
        const factors = [
            Math.abs(phishingProbability - 0.5) * 2, // Distance from neutral (0.5)
            toxicityScore,
            results.features?.threat || 0,
            results.features?.insult || 0
        ];

        // Average confidence across factors
        const avgConfidence = factors.reduce((sum, factor) => sum + factor, 0) / factors.length;

        return Math.min(1.0, avgConfidence);
    }

    /**
     * Train the phishing classifier with new data
     */
    async trainPhishingClassifier(trainingData, epochs = 50) {
        try {
            console.log('Training phishing classifier...');

            const { inputs, labels } = trainingData;

            // Convert to tensors
            const inputTensor = tf.tensor2d(inputs);
            const labelTensor = tf.tensor2d(labels, [labels.length, 1]);

            // Train the model
            await this.models.phishingClassifier.fit(inputTensor, labelTensor, {
                epochs: epochs,
                batchSize: 32,
                validationSplit: 0.2,
                callbacks: {
                    onEpochEnd: (epoch, logs) => {
                        console.log(`Epoch ${epoch + 1}: loss = ${logs.loss.toFixed(4)}, accuracy = ${logs.acc.toFixed(4)}`);
                    }
                }
            });

            // Clean up tensors
            inputTensor.dispose();
            labelTensor.dispose();

            console.log('✅ Phishing classifier training completed');

        } catch (error) {
            console.error('Training failed:', error);
            throw error;
        }
    }

    /**
     * Save model to local storage
     */
    async saveModel() {
        try {
            if (this.models.phishingClassifier) {
                await this.models.phishingClassifier.save('localstorage://phishing-model');
                console.log('✅ Model saved to local storage');
            }
        } catch (error) {
            console.error('Failed to save model:', error);
        }
    }

    /**
     * Load model from local storage
     */
    async loadModel() {
        try {
            this.models.phishingClassifier = await tf.loadLayersModel('localstorage://phishing-model');
            console.log('✅ Model loaded from local storage');
        } catch (error) {
            console.log('No saved model found, using default');
        }
    }

    /**
     * Get training data (placeholder - in real app this would come from a database)
     */
    loadTrainingData() {
        return {
            legitimate: [
                "Thank you for your job application. We will review it shortly.",
                "Your account has been successfully updated.",
                "Welcome to our newsletter. Here's this week's update.",
                "Your order has been shipped and will arrive soon.",
                "Please find attached the invoice for your recent purchase."
            ],
            phishing: [
                "URGENT: Your account will be suspended unless you verify now!",
                "Security Alert: Click here to reset your password immediately",
                "Your PayPal account needs verification. Login now to avoid suspension.",
                "Congratulations! You've won $1,000,000. Click to claim your prize.",
                "Bank Alert: Unusual activity detected. Verify your identity now."
            ]
        };
    }

    /**
     * Get ML analysis status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            models: {
                use: !!this.models.use,
                toxicity: !!this.models.toxicity,
                phishingClassifier: !!this.models.phishingClassifier
            }
        };
    }

    /**
     * Cleanup resources
     */
    dispose() {
        try {
            if (this.models.phishingClassifier) {
                this.models.phishingClassifier.dispose();
            }
            this.isInitialized = false;
            console.log('✅ ML resources disposed');
        } catch (error) {
            console.error('Failed to dispose ML resources:', error);
        }
    }
}

// Global ML service instance
const mlService = new MLService();
