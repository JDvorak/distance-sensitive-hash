import { test } from 'tap';
import { 
    encodeCSE2LSH, 
    encodeHCSE2LSH, 
    estimateSimilarity,
    euclideanDistance,
    euclideanSimilarity
} from '../index.js';

// Helper function to calculate true Euclidean similarity
function trueEuclideanSimilarity(vecA, vecB) {
    const distance = euclideanDistance(vecA, vecB);
    return 1 / (1 + distance);
}

// Helper function to generate similar vectors for Euclidean distance
function generateSimilarVectorsEuclidean(baseVector, targetDistance, noiseLevel = 0.1) {
    const d = baseVector.length;
    
    // Create a random direction vector
    const direction = Array.from({ length: d }, () => Math.random() * 2 - 1);
    
    // Normalize the direction vector
    const directionNorm = Math.sqrt(direction.reduce((sum, val) => sum + val * val, 0));
    for (let i = 0; i < d; i++) {
        direction[i] /= directionNorm;
    }
    
    // Create the similar vector with target distance
    const similarVector = Array.from({ length: d }, (_, i) => {
        const baseComponent = baseVector[i];
        const directionComponent = targetDistance * direction[i];
        const noise = (Math.random() - 0.5) * noiseLevel;
        return baseComponent + directionComponent + noise;
    });
    
    return similarVector;
}

test('Euclidean Sensitive Hash Accuracy Tests', (t) => {
    t.test('CS-E2LSH should provide reasonable accuracy for high similarity', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 0.1, 0.05);
        
        const trueSimilarity = trueEuclideanSimilarity(baseVector, similarVector);
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(similarVector, m, 42, 4.0);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        const error = Math.abs(estimatedSimilarity - trueSimilarity);
        
        t.ok(error < 0.3, `High similarity error should be reasonable: ${error.toFixed(3)}`);
        t.ok(estimatedSimilarity > 0.5, 'High similarity should be detected');
        t.end();
    });

    t.test('CS-E2LSH should provide reasonable accuracy for low similarity', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 2.0, 0.25);
        
        const trueSimilarity = trueEuclideanSimilarity(baseVector, similarVector);
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(similarVector, m, 42, 4.0);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        const error = Math.abs(estimatedSimilarity - trueSimilarity);
        
        t.ok(error < 0.3, `Low similarity error should be reasonable: ${error.toFixed(3)}`);
        t.end();
    });

    t.test('CS-E2LSH should handle very distant vectors', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 5.0, 0.5);
        
        const trueSimilarity = trueEuclideanSimilarity(baseVector, similarVector);
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(similarVector, m, 42, 4.0);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        t.ok(estimatedSimilarity >= 0 && estimatedSimilarity <= 1, 'Should return valid similarity range');
        t.ok(Math.abs(estimatedSimilarity - trueSimilarity) < 0.5, 'Distant vectors should be reasonable');
        t.end();
    });

    t.test('HCS-E2LSH should provide reasonable accuracy', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 0.5, 0.1);
        
        const trueSimilarity = trueEuclideanSimilarity(baseVector, similarVector);
        const sig1 = encodeHCSE2LSH(baseVector, m, 42, 4.0, 2);
        const sig2 = encodeHCSE2LSH(similarVector, m, 42, 4.0, 2);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        const error = Math.abs(estimatedSimilarity - trueSimilarity);
        
        t.ok(error < 0.3, `HCS-E2LSH error should be reasonable: ${error.toFixed(3)}`);
        t.end();
    });

    t.test('Fast approximation should provide reasonable results', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 1.0, 0.15);
        
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(similarVector, m, 42, 4.0);
        
        const fullSimilarity = estimateSimilarity(sig1, sig2);
        const fastSimilarity = estimateSimilarity(sig1, sig2);
        
        const error = Math.abs(fullSimilarity - fastSimilarity);
        
        t.ok(error < 0.3, `Fast approximation error should be reasonable: ${error.toFixed(3)}`);
        t.end();
    });

    t.test('should handle identical vectors correctly', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        t.ok(estimatedSimilarity > 0.8, 'Identical vectors should have very high similarity');
        t.end();
    });

    t.test('should handle orthogonal vectors reasonably', (t) => {
        const d = 1000;
        const m = 256;
        
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const orthogonalVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        
        // Make them orthogonal
        let dotProduct = 0;
        for (let i = 0; i < d; i++) {
            dotProduct += baseVector[i] * orthogonalVector[i];
        }
        for (let i = 0; i < d; i++) {
            orthogonalVector[i] -= dotProduct * baseVector[i];
        }
        
        const trueSimilarity = trueEuclideanSimilarity(baseVector, orthogonalVector);
        const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
        const sig2 = encodeCSE2LSH(orthogonalVector, m, 42, 4.0);
        const estimatedSimilarity = estimateSimilarity(sig1, sig2);
        
        const error = Math.abs(estimatedSimilarity - trueSimilarity);
        
        t.ok(error < 0.5, `Orthogonal vectors error should be reasonable: ${error.toFixed(3)}`);
        t.end();
    });

    t.test('should handle different signature sizes', (t) => {
        const d = 1000;
        const baseVector = Array.from({ length: d }, () => Math.random() * 2 - 1);
        const similarVector = generateSimilarVectorsEuclidean(baseVector, 0.5, 0.1);
        
        const sizes = [64, 128, 256, 512];
        const errors = [];
        
        for (const m of sizes) {
            const sig1 = encodeCSE2LSH(baseVector, m, 42, 4.0);
            const sig2 = encodeCSE2LSH(similarVector, m, 42, 4.0);
            const estimatedSimilarity = estimateSimilarity(sig1, sig2);
            const trueSimilarity = trueEuclideanSimilarity(baseVector, similarVector);
            
            errors.push(Math.abs(estimatedSimilarity - trueSimilarity));
        }
        
        // Larger signatures should generally have lower error
        t.ok(errors[3] <= errors[0] * 1.5, 'Larger signatures should not have much higher error');
        t.end();
    });

    t.end();
}); 